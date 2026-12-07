const assert = require("node:assert/strict");
const test = require("node:test");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { load, root } = require("./channels/helper.cjs");

const sessionId = "7f5795f9-a5bb-4ff9-a7cc-2439a3e8574d";
const leaseId = "fa9835d7-e9e9-409b-89c2-492f2f81f5cf";
const input = { sessionId, clientKey: "a".repeat(64), dailyLimit: 800 };
const genericError = "Enquiry chat limits are temporarily unavailable.";

function harness(result, failure) {
  const calls = [];
  const guard = load("lib/enquiry-chat/guard.ts", {
    "@/lib/supabase/admin": {
      getSupabaseAdminClient: () => ({
        rpc: (name, args) => {
          const call = { name, args };
          calls.push(call);
          const query = {
            abortSignal(signal) { call.signal = signal; return query; },
            then(resolve, reject) {
              return (failure ? Promise.reject(failure) : Promise.resolve(result)).then(resolve, reject);
            },
          };
          return query;
        },
      }),
    },
  });
  return { ...guard, calls };
}

test("guard reserves using the existing admin RPC and propagates the deadline signal", async () => {
  const h = harness({ data: { allowed: true, lease_id: leaseId }, error: null });
  const signal = new AbortController().signal;
  assert.deepEqual(await h.acquireEnquiryChatGuard(input, signal), { allowed: true, leaseId });
  assert.deepEqual(h.calls, [{
    name: "acquire_enquiry_chat_guard",
    args: { p_session_id: sessionId, p_client_key: input.clientKey, p_daily_limit: 800 },
    signal,
  }]);
});

test("guard preserves durable denial reasons and safe retry delays", async () => {
  for (const reason of ["busy", "rate", "daily"]) {
    const h = harness({ data: { allowed: false, reason, retry_after: 120 }, error: null });
    assert.deepEqual(await h.acquireEnquiryChatGuard(input), { allowed: false, reason, retryAfter: 120 });
    assert.equal(h.calls.length, 1);
  }
});

test("database errors, aborts and malformed RPC results fail closed without retries or internal details", async () => {
  const results = [
    { data: { allowed: true, lease_id: leaseId }, error: { message: "PRIVATE DATABASE SECRET" } },
    { data: null, error: null },
    { data: [], error: null },
    { data: { allowed: true }, error: null },
    { data: { allowed: true, lease_id: "untrusted" }, error: null },
    { data: { allowed: "true", lease_id: leaseId }, error: null },
    { data: { allowed: false, reason: "unknown", retry_after: 60 }, error: null },
    ...[0, -1, 86_401, 1.5, "60"].map(retry_after => ({
      data: { allowed: false, reason: "rate", retry_after }, error: null,
    })),
  ];
  for (const result of results) {
    const h = harness(result);
    await assert.rejects(h.acquireEnquiryChatGuard(input), { message: genericError });
    assert.equal(h.calls.length, 1);
  }
  for (const failure of [new Error("PRIVATE DATABASE SECRET"), new DOMException("aborted", "AbortError")]) {
    const h = harness(null, failure);
    await assert.rejects(h.acquireEnquiryChatGuard(input), { message: genericError });
    assert.equal(h.calls.length, 1);
  }
});

test("invalid guard arguments never reach the database; zero is a supported daily cap", async () => {
  const h = harness({ data: { allowed: false, reason: "daily", retry_after: 60 }, error: null });
  for (const invalid of [
    { sessionId: "browser-supplied" }, { clientKey: "raw-ip" },
    { dailyLimit: -1 }, { dailyLimit: 1.5 }, { dailyLimit: 1_000_001 }, { dailyLimit: NaN },
  ]) await assert.rejects(h.acquireEnquiryChatGuard({ ...input, ...invalid }), { message: genericError });
  assert.equal(h.calls.length, 0);
  assert.equal((await h.acquireEnquiryChatGuard({ ...input, dailyLimit: 0 })).allowed, false);
  assert.equal(h.calls.length, 1);
});

test("release uses the exact session and lease token, propagates abort and never refunds counters", async () => {
  const h = harness({ data: null, error: null });
  const signal = new AbortController().signal;
  await h.releaseEnquiryChatGuard(sessionId, leaseId, signal);
  assert.deepEqual(h.calls, [{
    name: "release_enquiry_chat_guard",
    args: { p_session_id: sessionId, p_lease_id: leaseId }, signal,
  }]);
  await assert.rejects(h.releaseEnquiryChatGuard(sessionId, "invalid"), { message: genericError });
  assert.equal(h.calls.length, 1);
  const broken = harness({ error: { message: "SECRET" } });
  await assert.rejects(broken.releaseEnquiryChatGuard(sessionId, leaseId), { message: genericError });
  assert.equal(broken.calls.length, 1);
});

// Optional, real Postgres verification without requiring a running/production DB.
// Install @electric-sql/pglite in a temporary directory and set this variable to
// its absolute package directory. It is intentionally not a runtime dependency.
test("Postgres migration enforces limits, session leases and service-only access", {
  skip: process.env.ENQUIRY_CHAT_PGLITE_PATH ? false : "Set ENQUIRY_CHAT_PGLITE_PATH for isolated Postgres verification",
}, async (t) => {
  const { PGlite } = require(process.env.ENQUIRY_CHAT_PGLITE_PATH);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261207_enquiry_chat_guards.sql"), "utf8"));
  const reset = () => db.exec("TRUNCATE public.website_enquiry_chat_principals, public.website_enquiry_chat_days;");
  const reserve = async (id = sessionId, key = "a".repeat(64), cap = 800) => (
    await db.query("SELECT public.acquire_enquiry_chat_guard($1::uuid, $2, $3) AS result", [id, key, cap])
  ).rows[0].result;
  const release = (id, lease) => db.query("SELECT public.release_enquiry_chat_guard($1::uuid, $2::uuid)", [id, lease]);
  const count = async () => (await db.query("SELECT request_count FROM public.website_enquiry_chat_days")).rows[0].request_count;

  await t.test("session lock rejects overlap, isolates sessions and expires; stale cleanup cannot release a successor", async () => {
    await reset();
    const first = await reserve();
    assert.equal(first.allowed, true);
    assert.deepEqual(await reserve(), { allowed: false, reason: "busy", retry_after: 120 });
    assert.equal((await reserve(randomUUID())).allowed, true);
    await release(sessionId, randomUUID());
    assert.equal((await reserve()).reason, "busy");
    await db.query("UPDATE public.website_enquiry_chat_principals SET lease_until = now() - interval '1 second' WHERE scope = 'session' AND key = $1", [sessionId]);
    const successor = await reserve();
    assert.equal(successor.allowed, true);
    assert.notEqual(successor.lease_id, first.lease_id);
    await release(sessionId, first.lease_id);
    assert.equal((await reserve()).reason, "busy");
    await release(sessionId, successor.lease_id);
    assert.equal((await reserve()).allowed, true);
    assert.equal(await count(), 4);
  });

  await t.test("daily ceiling is shared by independent callers and zero disables all reservations", async () => {
    await reset();
    const attempts = await Promise.all(Array.from({ length: 6 }, () => reserve(randomUUID(), "a".repeat(64), 2)));
    assert.equal(attempts.filter(value => value.allowed).length, 2);
    assert.ok(attempts.filter(value => !value.allowed).every(value => value.reason === "daily"));
    assert.equal(await count(), 2);
    await reset();
    assert.equal((await reserve(sessionId, "a".repeat(64), 0)).reason, "daily");
    assert.equal(await count(), 0);
  });

  await t.test("six session requests per minute and forty per UTC day survive released locks", async () => {
    await reset();
    for (let i = 0; i < 6; i++) {
      const value = await reserve();
      assert.equal(value.allowed, true);
      await release(sessionId, value.lease_id);
    }
    const minute = await reserve();
    assert.equal(minute.reason, "rate");
    assert.ok(minute.retry_after >= 1 && minute.retry_after <= 60);
    assert.equal(await count(), 6);
    await db.exec("UPDATE public.website_enquiry_chat_principals SET minute_start = now() - interval '2 minutes', daily_count = 40 WHERE scope = 'session';");
    const day = await reserve();
    assert.equal(day.reason, "rate");
    assert.ok(day.retry_after >= 1 && day.retry_after <= 86400);
    await db.exec("UPDATE public.website_enquiry_chat_principals SET utc_day = utc_day - 1 WHERE scope = 'session';");
    const renewed = await reserve();
    assert.equal(renewed.allowed, true);
    assert.equal((await db.query("SELECT daily_count FROM public.website_enquiry_chat_principals WHERE scope = 'session'")).rows[0].daily_count, 1);
  });

  await t.test("new sessions cannot bypass the client minute/day allowance", async () => {
    await reset();
    for (let i = 0; i < 12; i++) assert.equal((await reserve(randomUUID())).allowed, true);
    assert.equal((await reserve(randomUUID())).reason, "rate");
    assert.equal((await db.query("SELECT count(*)::int AS count FROM public.website_enquiry_chat_principals")).rows[0].count, 13);
    assert.equal((await reserve(randomUUID(), "b".repeat(64))).allowed, true);
    await db.exec("UPDATE public.website_enquiry_chat_principals SET minute_start = now() - interval '2 minutes', daily_count = 80 WHERE scope = 'client';");
    assert.equal((await reserve(randomUUID())).reason, "rate");
  });

  await t.test("cleanup is bounded and clears only old inactive metadata", async () => {
    await reset();
    await db.exec("INSERT INTO public.website_enquiry_chat_principals (scope,key,utc_day,minute_start,updated_at) SELECT 'session', gen_random_uuid()::text, current_date-3, now()-interval '3 days', now()-interval '3 days' FROM generate_series(1,105);");
    await reserve();
    assert.equal((await db.query("SELECT count(*)::int AS count FROM public.website_enquiry_chat_principals WHERE updated_at < now()-interval '2 days'")).rows[0].count, 5);
  });

  await t.test("anonymous and authenticated users cannot call guard functions or read counters", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role};`);
      try {
        await assert.rejects(reserve(), error => error.code === "42501");
        await assert.rejects(release(sessionId, leaseId), error => error.code === "42501");
        await assert.rejects(db.query("SELECT * FROM public.website_enquiry_chat_days"), error => error.code === "42501");
        await assert.rejects(db.query("SELECT * FROM public.website_enquiry_chat_principals"), error => error.code === "42501");
      } finally { await db.exec("RESET ROLE;"); }
    }
    await reset();
    await db.exec("SET ROLE service_role;");
    try { assert.equal((await reserve()).allowed, true); }
    finally { await db.exec("RESET ROLE;"); }
  });
});
