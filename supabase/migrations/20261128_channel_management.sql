-- Phase 1: REVIEW ONLY. Do not apply to production without separate approval.
-- Requires existing public.items(id uuid) and Supabase auth.users(id uuid).
BEGIN;

CREATE TABLE public.channel_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  external_account_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_sources jsonb,
  active_run_id uuid,
  last_success_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, external_account_id),
  CHECK (jsonb_typeof(metadata) = 'object'),
  CHECK (data_sources IS NULL OR jsonb_typeof(data_sources) = 'array')
);

CREATE TABLE public.channel_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.channel_accounts(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('running', 'complete', 'failed', 'incomplete')),
  started_at timestamptz NOT NULL DEFAULT now(),
  lease_expires_at timestamptz NOT NULL,
  completed_at timestamptz,
  product_count integer CHECK (product_count >= 0),
  error_code text
);
ALTER TABLE public.channel_accounts ADD CONSTRAINT channel_accounts_active_run_fk
  FOREIGN KEY (active_run_id) REFERENCES public.channel_sync_runs(id) ON DELETE SET NULL;
CREATE INDEX channel_sync_runs_account_started_idx ON public.channel_sync_runs(account_id, started_at DESC, id DESC);
CREATE UNIQUE INDEX channel_sync_runs_one_running_idx ON public.channel_sync_runs(account_id) WHERE status = 'running';

CREATE TABLE public.merchant_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.channel_accounts(id) ON DELETE CASCADE,
  product_name text NOT NULL,
  snapshot jsonb NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  missing_since timestamptz,
  last_run_id uuid NOT NULL REFERENCES public.channel_sync_runs(id),
  UNIQUE (account_id, product_name),
  CHECK (jsonb_typeof(snapshot) = 'object'),
  CHECK (snapshot->>'name' = product_name)
);
CREATE INDEX merchant_products_present_idx ON public.merchant_products(account_id, product_name) WHERE missing_since IS NULL;

CREATE TABLE public.channel_product_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.channel_accounts(id) ON DELETE CASCADE,
  product_name text NOT NULL,
  -- Removing an item must not be blocked by the channel module; historical
  -- evidence remains in mapping JSON and is flagged missing on the next retrieval.
  internal_product_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  -- Reviewable deterministic evidence, not an approved content/publishing action.
  mapping jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, product_name),
  FOREIGN KEY (account_id, product_name) REFERENCES public.merchant_products(account_id, product_name) ON DELETE CASCADE,
  CHECK (jsonb_typeof(mapping) = 'object')
);
CREATE INDEX channel_product_mappings_item_idx ON public.channel_product_mappings(internal_product_id);

ALTER TABLE public.channel_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_product_mappings ENABLE ROW LEVEL SECURITY;
-- Deliberately no anon/authenticated policies. Browser sessions cannot read/write these tables.
REVOKE ALL ON public.channel_accounts, public.channel_sync_runs, public.merchant_products, public.channel_product_mappings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.channel_accounts, public.channel_sync_runs, public.merchant_products, public.channel_product_mappings TO service_role;

CREATE FUNCTION public.begin_merchant_sync(p_account jsonb, p_actor_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE account_row public.channel_accounts; run_id uuid; external_id text := p_account->>'accountId';
BEGIN
  IF external_id IS NULL OR external_id !~ '^[0-9]+$' OR p_account->>'name' IS DISTINCT FROM 'accounts/' || external_id THEN
    RAISE EXCEPTION 'CHANNEL_ACCOUNT_INVALID';
  END IF;
  INSERT INTO public.channel_accounts(channel, external_account_id, metadata)
    VALUES ('google-merchant', external_id, p_account)
    ON CONFLICT (channel, external_account_id) DO NOTHING;
  SELECT * INTO STRICT account_row FROM public.channel_accounts
    WHERE channel = 'google-merchant' AND external_account_id = external_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.channel_sync_runs WHERE account_id = account_row.id AND status = 'running' AND lease_expires_at > clock_timestamp()) THEN
    RAISE EXCEPTION 'CHANNEL_SYNC_BUSY';
  END IF;
  UPDATE public.channel_sync_runs SET status = 'incomplete', completed_at = clock_timestamp(), error_code = 'LEASE_EXPIRED'
    WHERE account_id = account_row.id AND status = 'running';
  INSERT INTO public.channel_sync_runs(account_id, actor_id, status, lease_expires_at)
    VALUES (account_row.id, p_actor_id, 'running', clock_timestamp() + interval '2 minutes') RETURNING id INTO run_id;
  UPDATE public.channel_accounts SET active_run_id = run_id, updated_at = clock_timestamp() WHERE id = account_row.id;
  RETURN run_id;
END;
$function$;

CREATE FUNCTION public.read_merchant_snapshot(p_external_account_id text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $function$
DECLARE account_row public.channel_accounts; latest_run public.channel_sync_runs; products jsonb;
BEGIN
  SELECT * INTO account_row FROM public.channel_accounts WHERE channel = 'google-merchant' AND external_account_id = p_external_account_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('account', NULL, 'dataSources', NULL, 'products', NULL, 'lastSuccessAt', NULL, 'lastError', NULL, 'lastRun', NULL);
  END IF;
  IF (SELECT count(*) FROM public.merchant_products WHERE account_id = account_row.id AND missing_since IS NULL) > 1000 THEN
    RAISE EXCEPTION 'CHANNEL_SNAPSHOT_LIMIT';
  END IF;
  IF account_row.last_success_at IS NOT NULL THEN
    SELECT coalesce(jsonb_agg(snapshot ORDER BY product_name), '[]'::jsonb) INTO products
      FROM public.merchant_products WHERE account_id = account_row.id AND missing_since IS NULL;
  END IF;
  SELECT * INTO latest_run FROM public.channel_sync_runs WHERE account_id = account_row.id ORDER BY started_at DESC, id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'account', account_row.metadata, 'dataSources', account_row.data_sources, 'products', products,
    'lastSuccessAt', account_row.last_success_at, 'lastError', account_row.last_error,
    'lastRun', CASE WHEN latest_run.id IS NULL THEN NULL ELSE jsonb_build_object('status', latest_run.status, 'startedAt', latest_run.started_at, 'completedAt', latest_run.completed_at) END);
END;
$function$;

CREATE FUNCTION public.read_merchant_mappings(p_external_account_id text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $function$
DECLARE account_uuid uuid; result jsonb;
BEGIN
  SELECT id INTO account_uuid FROM public.channel_accounts WHERE channel = 'google-merchant' AND external_account_id = p_external_account_id;
  IF (SELECT count(*) FROM public.channel_product_mappings WHERE account_id = account_uuid) > 10000 THEN
    RAISE EXCEPTION 'CHANNEL_MAPPING_LIMIT';
  END IF;
  SELECT coalesce(jsonb_object_agg(product_name, mapping), '{}'::jsonb) INTO result FROM public.channel_product_mappings WHERE account_id = account_uuid;
  RETURN result;
END;
$function$;

-- Read only identity fields through one statement snapshot. OFFSET pagination
-- could skip a duplicate URL when the master changes between page requests.
CREATE FUNCTION public.read_merchant_identities() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $function$
DECLARE identities jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(to_jsonb(identity_row) ORDER BY identity_row.id), '[]'::jsonb) INTO identities
    FROM (SELECT id, design_no, slug FROM public.v_web_products ORDER BY id LIMIT 10001) AS identity_row;
  IF jsonb_array_length(identities) > 10000 THEN RAISE EXCEPTION 'CHANNEL_IDENTITY_LIMIT'; END IF;
  RETURN identities;
END;
$function$;

CREATE FUNCTION public.publish_merchant_sync(p_run_id uuid, p_account jsonb, p_data_sources jsonb, p_products jsonb, p_deadline timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE run_row public.channel_sync_runs; account_row public.channel_accounts; product jsonb; source jsonb; received_at timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO STRICT run_row FROM public.channel_sync_runs WHERE id = p_run_id;
  SELECT * INTO STRICT account_row FROM public.channel_accounts WHERE id = run_row.account_id FOR UPDATE;
  -- Re-read after account lock so stale owners cannot publish after another run acquires the lease.
  SELECT * INTO STRICT run_row FROM public.channel_sync_runs WHERE id = p_run_id;
  IF account_row.active_run_id IS DISTINCT FROM p_run_id OR run_row.status <> 'running' OR run_row.lease_expires_at <= clock_timestamp() OR p_deadline IS NULL OR p_deadline <= clock_timestamp() THEN
    RAISE EXCEPTION 'CHANNEL_LEASE_INVALID';
  END IF;
  IF p_account->>'accountId' IS DISTINCT FROM account_row.external_account_id OR p_account->>'name' IS DISTINCT FROM 'accounts/' || account_row.external_account_id THEN
    RAISE EXCEPTION 'CHANNEL_ACCOUNT_INVALID';
  END IF;
  IF jsonb_typeof(p_products) IS DISTINCT FROM 'array' OR jsonb_typeof(p_data_sources) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'CHANNEL_SNAPSHOT_INVALID';
  END IF;
  IF jsonb_array_length(p_products) > 1000 OR jsonb_array_length(p_data_sources) > 100 THEN
    RAISE EXCEPTION 'CHANNEL_SNAPSHOT_LIMIT';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p_products)) <> (SELECT count(DISTINCT value->>'name') FROM jsonb_array_elements(p_products)) THEN
    RAISE EXCEPTION 'CHANNEL_DUPLICATE_PRODUCT';
  END IF;
  FOREACH source IN ARRAY ARRAY(SELECT value FROM jsonb_array_elements(p_data_sources)) LOOP
    IF source->>'name' IS NULL OR left(source->>'name', length('accounts/' || account_row.external_account_id || '/dataSources/')) <> 'accounts/' || account_row.external_account_id || '/dataSources/' THEN
      RAISE EXCEPTION 'CHANNEL_ACCOUNT_INVALID';
    END IF;
  END LOOP;
  FOREACH product IN ARRAY ARRAY(SELECT value FROM jsonb_array_elements(p_products)) LOOP
    IF product->>'name' IS NULL OR left(product->>'name', length('accounts/' || account_row.external_account_id || '/products/')) <> 'accounts/' || account_row.external_account_id || '/products/' THEN
      RAISE EXCEPTION 'CHANNEL_ACCOUNT_INVALID';
    END IF;
    INSERT INTO public.merchant_products(account_id, product_name, snapshot, last_seen_at, last_run_id)
      VALUES (account_row.id, product->>'name', product, received_at, p_run_id)
      ON CONFLICT (account_id, product_name) DO UPDATE SET snapshot = excluded.snapshot, last_seen_at = excluded.last_seen_at, last_run_id = excluded.last_run_id, missing_since = NULL;
    IF product->'mapping'->>'status' = 'matched' AND product->'mapping'->>'internalProductId' IS NOT NULL THEN
      INSERT INTO public.channel_product_mappings(account_id, product_name, internal_product_id, mapping)
        VALUES (account_row.id, product->>'name', (product->'mapping'->>'internalProductId')::uuid, product->'mapping')
        -- Existing exact-identity mapping remains reviewable and is never silently reassigned.
        ON CONFLICT (account_id, product_name) DO NOTHING;
    END IF;
  END LOOP;
  UPDATE public.merchant_products SET missing_since = received_at
    WHERE account_id = account_row.id AND last_run_id <> p_run_id AND missing_since IS NULL;
  UPDATE public.channel_sync_runs SET status = 'complete', completed_at = received_at, product_count = jsonb_array_length(p_products), error_code = NULL WHERE id = p_run_id;
  UPDATE public.channel_accounts SET metadata = p_account, data_sources = p_data_sources, last_success_at = received_at, last_error = NULL, active_run_id = NULL, updated_at = received_at WHERE id = account_row.id;
  -- Abort the whole transaction if bounded execution ended during publication.
  IF clock_timestamp() >= p_deadline OR clock_timestamp() >= run_row.lease_expires_at THEN RAISE EXCEPTION 'CHANNEL_LEASE_INVALID'; END IF;
  RETURN jsonb_build_object('account', p_account, 'dataSources', p_data_sources, 'products', p_products,
    'lastSuccessAt', received_at, 'lastError', NULL,
    'lastRun', jsonb_build_object('status', 'complete', 'startedAt', run_row.started_at, 'completedAt', received_at));
END;
$function$;

CREATE FUNCTION public.fail_merchant_sync(p_run_id uuid, p_error_code text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE run_row public.channel_sync_runs; account_row public.channel_accounts; safe_code text;
BEGIN
  SELECT * INTO STRICT run_row FROM public.channel_sync_runs WHERE id = p_run_id;
  SELECT * INTO STRICT account_row FROM public.channel_accounts WHERE id = run_row.account_id FOR UPDATE;
  SELECT * INTO STRICT run_row FROM public.channel_sync_runs WHERE id = p_run_id;
  IF account_row.active_run_id IS DISTINCT FROM p_run_id OR run_row.status <> 'running' THEN RETURN; END IF;
  safe_code := CASE WHEN p_error_code ~ '^[A-Z][A-Z0-9_]{0,63}$' THEN p_error_code ELSE 'RETRIEVAL_FAILED' END;
  UPDATE public.channel_sync_runs SET status = CASE WHEN safe_code IN ('RETRIEVAL_INCOMPLETE', 'RETRIEVAL_LIMIT', 'RETRIEVAL_TIMEOUT', 'PAGINATION_INVALID') THEN 'incomplete' ELSE 'failed' END, completed_at = clock_timestamp(), error_code = safe_code WHERE id = p_run_id;
  UPDATE public.channel_accounts SET active_run_id = NULL, last_error = safe_code, updated_at = clock_timestamp() WHERE id = account_row.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.begin_merchant_sync(jsonb, uuid), public.read_merchant_snapshot(text), public.read_merchant_mappings(text), public.read_merchant_identities(), public.publish_merchant_sync(uuid, jsonb, jsonb, jsonb, timestamptz), public.fail_merchant_sync(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_merchant_sync(jsonb, uuid), public.read_merchant_snapshot(text), public.read_merchant_mappings(text), public.read_merchant_identities(), public.publish_merchant_sync(uuid, jsonb, jsonb, jsonb, timestamptz), public.fail_merchant_sync(uuid, text) TO service_role;

COMMIT;
