-- Apply as database owner. Independent of catalogue/order migrations.
-- Stores counters and expiring leases only: no messages, replies, IPs or credentials.
BEGIN;

CREATE TABLE public.website_enquiry_chat_days (
  utc_day date PRIMARY KEY,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0)
);

CREATE TABLE public.website_enquiry_chat_principals (
  scope text NOT NULL CHECK (scope IN ('session', 'client')),
  key text NOT NULL,
  utc_day date NOT NULL,
  daily_count integer NOT NULL DEFAULT 0 CHECK (daily_count >= 0),
  minute_start timestamptz NOT NULL,
  minute_count integer NOT NULL DEFAULT 0 CHECK (minute_count >= 0),
  lease_id uuid,
  lease_until timestamptz,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (scope, key),
  CHECK ((lease_id IS NULL) = (lease_until IS NULL)),
  CHECK (scope = 'session' OR lease_id IS NULL)
);
CREATE INDEX website_enquiry_chat_principals_cleanup_idx
  ON public.website_enquiry_chat_principals (updated_at);

ALTER TABLE public.website_enquiry_chat_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_enquiry_chat_principals ENABLE ROW LEVEL SECURITY;
-- Only the narrowly scoped SECURITY DEFINER functions access these tables.
REVOKE ALL ON public.website_enquiry_chat_days, public.website_enquiry_chat_principals
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.acquire_enquiry_chat_guard(
  p_session_id uuid, p_client_key text, p_daily_limit integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_now timestamptz;
  v_day date;
  v_minute timestamptz;
  v_day_retry integer;
  v_minute_retry integer;
  v_count integer;
  v_session public.website_enquiry_chat_principals%ROWTYPE;
  v_client public.website_enquiry_chat_principals%ROWTYPE;
  v_lease uuid;
BEGIN
  IF p_session_id IS NULL OR p_client_key IS NULL
     OR p_client_key !~ '^[0-9a-f]{64}$'
     OR p_daily_limit IS NULL OR p_daily_limit < 0 OR p_daily_limit > 1000000 THEN
    RAISE EXCEPTION 'Invalid enquiry guard arguments';
  END IF;

  -- One transaction-wide lock serializes the check and increment across every
  -- function instance and session. No paid call occurs before this commits.
  PERFORM pg_catalog.pg_advisory_xact_lock(918241, 1);
  v_now := pg_catalog.clock_timestamp();
  v_day := (v_now AT TIME ZONE 'UTC')::date;
  v_minute := pg_catalog.date_trunc('minute', v_now, 'UTC');
  v_day_retry := GREATEST(1, CEIL(EXTRACT(EPOCH FROM
    (((v_day + 1)::timestamp AT TIME ZONE 'UTC') - v_now)))::integer);
  v_minute_retry := GREATEST(1, CEIL(EXTRACT(EPOCH FROM
    (v_minute + interval '1 minute' - v_now)))::integer);

  -- Bounded opportunistic cleanup; idle data otherwise remains until traffic resumes.
  DELETE FROM public.website_enquiry_chat_principals AS p
  WHERE (p.scope, p.key) IN (
    SELECT old.scope, old.key FROM public.website_enquiry_chat_principals AS old
    WHERE old.updated_at < v_now - interval '2 days'
      AND (old.lease_until IS NULL OR old.lease_until <= v_now)
    ORDER BY old.updated_at LIMIT 100
  );
  DELETE FROM public.website_enquiry_chat_days AS d
  WHERE d.utc_day IN (
    SELECT old.utc_day FROM public.website_enquiry_chat_days AS old
    WHERE old.utc_day < v_day - 2 ORDER BY old.utc_day LIMIT 100
  );

  INSERT INTO public.website_enquiry_chat_days (utc_day) VALUES (v_day)
    ON CONFLICT DO NOTHING;
  SELECT request_count INTO v_count FROM public.website_enquiry_chat_days
    WHERE utc_day = v_day FOR UPDATE;
  IF v_count >= p_daily_limit THEN
    RETURN pg_catalog.jsonb_build_object('allowed', false, 'reason', 'daily', 'retry_after', v_day_retry);
  END IF;

  -- Read first: denied requests with fresh cookies must not allocate new rows.
  -- Missing rows have NULL fields; the shared lock prevents an insert race.
  SELECT * INTO v_session FROM public.website_enquiry_chat_principals
    WHERE scope = 'session' AND key = p_session_id::text FOR UPDATE;
  SELECT * INTO v_client FROM public.website_enquiry_chat_principals
    WHERE scope = 'client' AND key = p_client_key FOR UPDATE;

  IF v_session.lease_until > v_now THEN
    RETURN pg_catalog.jsonb_build_object('allowed', false, 'reason', 'busy', 'retry_after',
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_session.lease_until - v_now)))::integer));
  END IF;

  IF (v_session.utc_day = v_day AND v_session.daily_count >= 40)
     OR (v_client.utc_day = v_day AND v_client.daily_count >= 80) THEN
    RETURN pg_catalog.jsonb_build_object('allowed', false, 'reason', 'rate', 'retry_after', v_day_retry);
  END IF;
  IF (v_session.minute_start = v_minute AND v_session.minute_count >= 6)
     OR (v_client.minute_start = v_minute AND v_client.minute_count >= 12) THEN
    RETURN pg_catalog.jsonb_build_object('allowed', false, 'reason', 'rate', 'retry_after', v_minute_retry);
  END IF;

  INSERT INTO public.website_enquiry_chat_principals
    (scope, key, utc_day, minute_start, updated_at)
  VALUES ('session', p_session_id::text, v_day, v_minute, v_now),
         ('client', p_client_key, v_day, v_minute, v_now)
    ON CONFLICT DO NOTHING;
  v_lease := pg_catalog.gen_random_uuid();
  UPDATE public.website_enquiry_chat_principals
    SET daily_count = CASE WHEN utc_day = v_day THEN daily_count + 1 ELSE 1 END,
        minute_count = CASE WHEN minute_start = v_minute THEN minute_count + 1 ELSE 1 END,
        utc_day = v_day, minute_start = v_minute, updated_at = v_now,
        lease_id = CASE WHEN scope = 'session' THEN v_lease ELSE NULL END,
        lease_until = CASE WHEN scope = 'session' THEN v_now + interval '120 seconds' ELSE NULL END
    WHERE (scope = 'session' AND key = p_session_id::text)
       OR (scope = 'client' AND key = p_client_key);
  UPDATE public.website_enquiry_chat_days SET request_count = request_count + 1
    WHERE utc_day = v_day;
  RETURN pg_catalog.jsonb_build_object('allowed', true, 'lease_id', v_lease);
END;
$$;

CREATE FUNCTION public.release_enquiry_chat_guard(p_session_id uuid, p_lease_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Matching the random token prevents delayed cleanup clearing a newer lease.
  UPDATE public.website_enquiry_chat_principals SET lease_id = NULL, lease_until = NULL
    WHERE scope = 'session' AND key = p_session_id::text AND lease_id = p_lease_id;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_enquiry_chat_guard(uuid, text, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_enquiry_chat_guard(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_enquiry_chat_guard(uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_enquiry_chat_guard(uuid, uuid) TO service_role;

COMMENT ON TABLE public.website_enquiry_chat_principals IS
  'Make enquiry guard: fixed minute and UTC daily counters; 120-second token leases; HMAC client identifiers; no conversation content. Old inactive rows cleaned in batches on reservation.';
COMMENT ON TABLE public.website_enquiry_chat_days IS
  'Shared UTC daily reservation counts. Includes failed attempts and is not an exact monetary spending cap.';

NOTIFY pgrst, 'reload schema';
COMMIT;
