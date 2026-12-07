-- Run once as the database owner. This migration only creates shopping activity objects.
BEGIN;

CREATE FUNCTION public.valid_website_shopping_snapshot(p_cart jsonb, p_wishlist text[])
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  entry jsonb;
  product_slug text;
  seen text[] := '{}';
BEGIN
  IF p_cart IS NULL OR jsonb_typeof(p_cart) IS DISTINCT FROM 'array' OR jsonb_array_length(p_cart) > 500
     OR p_wishlist IS NULL OR cardinality(p_wishlist) > 500 OR coalesce(array_ndims(p_wishlist), 1) <> 1 THEN RETURN false; END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(p_cart) LOOP
    IF jsonb_typeof(entry) IS DISTINCT FROM 'object' OR jsonb_typeof(entry->'slug') IS DISTINCT FROM 'string'
       OR jsonb_typeof(entry->'quantity') IS DISTINCT FROM 'number'
       OR (SELECT count(*) FROM jsonb_object_keys(entry)) <> 2 THEN RETURN false; END IF;
    product_slug := entry->>'slug';
    IF product_slug IS NULL OR product_slug !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,199}$'
       OR product_slug = ANY(seen) OR (entry->>'quantity')::numeric < 1
       OR (entry->>'quantity')::numeric > 1000000000
       OR trunc((entry->>'quantity')::numeric) <> (entry->>'quantity')::numeric THEN RETURN false; END IF;
    seen := array_append(seen, product_slug);
  END LOOP;
  seen := '{}';
  FOREACH product_slug IN ARRAY p_wishlist LOOP
    IF product_slug IS NULL OR product_slug !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,199}$'
       OR product_slug = ANY(seen) THEN RETURN false; END IF;
    seen := array_append(seen, product_slug);
  END LOOP;
  RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END;
$$;

CREATE TABLE public.website_shopping_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id uuid NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_key text GENERATED ALWAYS AS (coalesce(user_id::text, 'guest')) STORED,
  cart jsonb NOT NULL DEFAULT '[]',
  wishlist text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (visitor_id, owner_key),
  CONSTRAINT website_shopping_snapshot_valid CHECK (public.valid_website_shopping_snapshot(cart, wishlist))
);
CREATE INDEX website_shopping_sessions_updated_idx ON public.website_shopping_sessions (updated_at DESC, id DESC);

CREATE TABLE public.website_shopping_events (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.website_shopping_sessions(id) ON DELETE CASCADE,
  request_snapshot jsonb NOT NULL,
  changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'array' AND jsonb_array_length(changes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX website_shopping_events_session_created_idx ON public.website_shopping_events (session_id, created_at DESC, id DESC);
CREATE INDEX website_shopping_events_retention_idx ON public.website_shopping_events (created_at);

COMMENT ON TABLE public.website_shopping_sessions IS
  'Last observed consented cart and wishlist per browser and authenticated owner. Contains product references and quantities only; guest identifiers do not identify a person.';
COMMENT ON TABLE public.website_shopping_events IS
  'Idempotent snapshot receipts and server-derived changes. Initial observations are present, not additions. Empty changes are retry receipts and hidden from history. Not proof of checkout abandonment or conversion.';

ALTER TABLE public.website_shopping_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_shopping_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.website_shopping_sessions, public.website_shopping_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.website_shopping_sessions, public.website_shopping_events TO service_role;

-- Bounded cleanup affects only these new activity tables. Repeated runs drain a backlog.
CREATE FUNCTION public.prune_website_shopping_activity(p_batch integer DEFAULT 500)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  cutoff timestamptz := clock_timestamp() - interval '90 days';
  batch_size integer := greatest(1, least(coalesce(p_batch, 500), 500));
  event_count integer;
  session_count integer;
BEGIN
  WITH expired AS (
    SELECT id FROM public.website_shopping_events WHERE created_at < cutoff
    ORDER BY created_at, id LIMIT batch_size FOR UPDATE SKIP LOCKED
  ) DELETE FROM public.website_shopping_events e USING expired WHERE e.id = expired.id;
  GET DIAGNOSTICS event_count = ROW_COUNT;
  -- Avoid unbounded cascades: sessions are removed only after their event backlog is drained.
  WITH expired AS (
    SELECT s.id FROM public.website_shopping_sessions s
    WHERE s.updated_at < cutoff AND NOT EXISTS (SELECT 1 FROM public.website_shopping_events e WHERE e.session_id = s.id)
    ORDER BY s.updated_at, s.id LIMIT batch_size FOR UPDATE OF s SKIP LOCKED
  ) DELETE FROM public.website_shopping_sessions s USING expired WHERE s.id = expired.id;
  GET DIAGNOSTICS session_count = ROW_COUNT;
  RETURN jsonb_build_object('events', event_count, 'sessions', session_count);
END;
$$;

CREATE FUNCTION public.record_website_shopping_snapshot(
  p_request_id uuid, p_visitor_id uuid, p_user_id uuid, p_cart jsonb, p_wishlist text[]
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_session public.website_shopping_sessions%ROWTYPE;
  previous_receipt public.website_shopping_events%ROWTYPE;
  previous_owner public.website_shopping_sessions%ROWTYPE;
  snapshot jsonb;
  normalized_cart jsonb;
  normalized_wishlist text[];
  changes jsonb := '[]';
  line record;
  first_observation boolean;
  observed_at timestamptz;
BEGIN
  IF p_request_id IS NULL OR p_visitor_id IS NULL OR NOT public.valid_website_shopping_snapshot(p_cart, p_wishlist) THEN
    RAISE EXCEPTION 'Invalid shopping snapshot' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(value ORDER BY value->>'slug' COLLATE "C"), '[]') INTO normalized_cart FROM jsonb_array_elements(p_cart);
  SELECT coalesce(array_agg(value ORDER BY value COLLATE "C"), '{}') INTO normalized_wishlist FROM unnest(p_wishlist) AS value;
  snapshot := jsonb_build_object('cart', normalized_cart, 'wishlist', to_jsonb(normalized_wishlist));

  PERFORM public.prune_website_shopping_activity(100);
  -- A request UUID is globally unique; locks prevent races even across different owners.
  PERFORM pg_advisory_xact_lock(hashtextextended('shopping-request:' || p_request_id::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('shopping-session:' || p_visitor_id::text || ':' || coalesce(p_user_id::text, 'guest'), 0));

  SELECT * INTO previous_receipt FROM public.website_shopping_events WHERE id = p_request_id;
  IF FOUND THEN
    SELECT * INTO previous_owner FROM public.website_shopping_sessions WHERE id = previous_receipt.session_id;
    IF previous_owner.visitor_id IS DISTINCT FROM p_visitor_id OR previous_owner.user_id IS DISTINCT FROM p_user_id
       OR previous_receipt.request_snapshot IS DISTINCT FROM snapshot THEN
      RAISE EXCEPTION 'Activity reference already used' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('session_id', previous_owner.id, 'recorded', false);
  END IF;

  SELECT * INTO current_session FROM public.website_shopping_sessions
  WHERE visitor_id = p_visitor_id AND owner_key = coalesce(p_user_id::text, 'guest') FOR UPDATE;
  first_observation := NOT FOUND;
  IF first_observation AND jsonb_array_length(normalized_cart) = 0 AND cardinality(normalized_wishlist) = 0 THEN
    RETURN jsonb_build_object('session_id', NULL, 'recorded', false);
  END IF;
  -- Capture time after serialization so an older request cannot move updated_at backwards.
  observed_at := clock_timestamp();
  IF first_observation THEN
    INSERT INTO public.website_shopping_sessions (visitor_id, user_id, cart, wishlist, created_at, updated_at)
      VALUES (p_visitor_id, p_user_id, normalized_cart, normalized_wishlist, observed_at, observed_at)
      RETURNING * INTO current_session;
    FOR line IN SELECT value->>'slug' AS slug, (value->>'quantity')::bigint AS quantity FROM jsonb_array_elements(normalized_cart) LOOP
      changes := changes || jsonb_build_array(jsonb_build_object('kind', 'cart_present', 'slug', line.slug, 'quantity', line.quantity, 'previousQuantity', 0));
    END LOOP;
    FOR line IN SELECT value AS slug FROM unnest(normalized_wishlist) AS value LOOP
      changes := changes || jsonb_build_array(jsonb_build_object('kind', 'wishlist_present', 'slug', line.slug, 'quantity', 1, 'previousQuantity', 0));
    END LOOP;
  ELSE
    FOR line IN
      WITH old_cart AS (SELECT value->>'slug' AS slug, (value->>'quantity')::bigint AS qty FROM jsonb_array_elements(current_session.cart)),
           new_cart AS (SELECT value->>'slug' AS slug, (value->>'quantity')::bigint AS qty FROM jsonb_array_elements(normalized_cart))
      SELECT coalesce(n.slug, o.slug) AS slug, coalesce(n.qty, 0) AS quantity, coalesce(o.qty, 0) AS previous_quantity,
             CASE WHEN o.slug IS NULL THEN 'cart_added' WHEN n.slug IS NULL THEN 'cart_removed' ELSE 'cart_quantity' END AS kind
      FROM old_cart o FULL JOIN new_cart n USING (slug) WHERE o.qty IS DISTINCT FROM n.qty ORDER BY coalesce(n.slug, o.slug)
    LOOP
      changes := changes || jsonb_build_array(jsonb_build_object('kind', line.kind, 'slug', line.slug, 'quantity', line.quantity, 'previousQuantity', line.previous_quantity));
    END LOOP;
    FOR line IN
      SELECT value AS slug, 'wishlist_added' AS kind, 1 AS quantity, 0 AS previous_quantity FROM unnest(normalized_wishlist) AS value WHERE NOT (value = ANY(current_session.wishlist))
      UNION ALL
      SELECT value AS slug, 'wishlist_removed' AS kind, 0 AS quantity, 1 AS previous_quantity FROM unnest(current_session.wishlist) AS value WHERE NOT (value = ANY(normalized_wishlist))
    LOOP
      changes := changes || jsonb_build_array(jsonb_build_object('kind', line.kind, 'slug', line.slug, 'quantity', line.quantity, 'previousQuantity', line.previous_quantity));
    END LOOP;
    IF jsonb_array_length(changes) > 0 THEN
      UPDATE public.website_shopping_sessions SET cart = normalized_cart, wishlist = normalized_wishlist, updated_at = observed_at WHERE id = current_session.id;
    END IF;
  END IF;
  INSERT INTO public.website_shopping_events (id, session_id, request_snapshot, changes, created_at)
    VALUES (p_request_id, current_session.id, snapshot, changes, observed_at);
  RETURN jsonb_build_object('session_id', current_session.id, 'recorded', jsonb_array_length(changes) > 0);
END;
$$;

REVOKE ALL ON FUNCTION public.valid_website_shopping_snapshot(jsonb, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prune_website_shopping_activity(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_website_shopping_snapshot(uuid, uuid, uuid, jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valid_website_shopping_snapshot(jsonb, text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.prune_website_shopping_activity(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_website_shopping_snapshot(uuid, uuid, uuid, jsonb, text[]) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
