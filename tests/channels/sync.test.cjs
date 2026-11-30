const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

function loadModules(overrides = {}) {
  const cache = new Map();
  const mocks = {
    "server-only": {},
    "@/lib/supabase/admin": { getSupabaseAdminClient() { throw new Error("No database access is permitted by these tests"); } },
    ...overrides,
  };
  function load(relative) {
    if (cache.has(relative)) return cache.get(relative);
    const filename = path.resolve(__dirname, "../..", relative);
    const module = { exports: {} };
    const compiled = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function("require", "module", "exports", compiled)((name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
      return require(name);
    }, module, module.exports);
    cache.set(relative, module.exports);
    return module.exports;
  }
  return { ...load("lib/channels/google-merchant/sync.ts"), ...load("lib/channels/google-merchant/repository.ts"), ...load("lib/channels/core/types.ts") };
}

const { runMerchantSync, ChannelError } = loadModules();
const account = { name: "accounts/123", accountId: "123", accountName: "Test only", timeZone: null, languageCode: null };
const emptyMapping = { status: "unmatched", internalProductId: null, designNumber: null, evidence: [], candidateIds: [] };
const product = (id = "a") => ({
  name: `accounts/123/products/en~IN~${id}`, offerId: id, contentLanguage: "en", feedLabel: "IN", legacyLocal: false,
  title: "Test only", description: null, price: null, availability: null, productTypes: [], googleProductCategory: null,
  link: null, imageLink: null, dataSource: null, destinations: [], issues: [], retrievedAt: "2026-11-28T00:00:00.000Z", mapping: emptyMapping,
});

function harness(overrides = {}) {
  const prior = { account, dataSources: [], products: [product("old")], lastSuccessAt: "2026-11-27T00:00:00.000Z", lastError: null, lastRun: null };
  const state = { snapshot: structuredClone(prior), publications: 0, failures: [], tokens: [], begins: 0 };
  const repository = {
    async begin() { state.begins++; return "run-1"; },
    async identities() { return []; },
    async mappings() { return {}; },
    async publish(runId, acc, sources, products) {
      state.publications++;
      state.snapshot = { account: acc, dataSources: sources, products, lastSuccessAt: "2026-11-28T00:00:00.000Z", lastError: null, lastRun: { status: "complete", startedAt: "2026-11-28T00:00:00.000Z", completedAt: "2026-11-28T00:00:00.000Z" } };
      return state.snapshot;
    },
    async fail(runId, code) { state.failures.push(code); },
    ...overrides.repository,
  };
  const adapter = {
    mode: "live", async getAccount() { return account; }, async listDataSources() { return { values: [] }; },
    async listProducts(token) { state.tokens.push(token); return token ? { values: [product("b")] } : { values: [product()], nextPageToken: "opaque/next?=1" }; },
    ...overrides.adapter,
  };
  const run = (options = {}) => runMerchantSync(adapter, "actor", { accountId: "123", repository, ...options });
  return { state, prior, run, adapter, repository };
}

test("retrieves opaque pages and publishes one complete generation", async () => {
  const h = harness();
  const result = await h.run();
  assert.deepEqual(h.state.tokens, [undefined, "opaque/next?=1"]);
  assert.equal(h.state.publications, 1);
  assert.equal(result.products.length, 2);
  assert.equal(result.products.some(p => p.offerId === "old"), false);
});

test("verified empty final response is zero products rather than unavailable", async () => {
  const h = harness({ adapter: { async listProducts() { return { values: [] }; } } });
  assert.deepEqual((await h.run()).products, []);
  assert.equal(h.state.publications, 1);
});

test("duplicate identities preserve previous snapshot", async () => {
  const h = harness({ adapter: { async listProducts() { return { values: [product(), product()] }; } } });
  await assert.rejects(h.run(), { code: "DUPLICATE_PRODUCT" });
  assert.deepEqual(h.state.snapshot, h.prior);
  assert.deepEqual(h.state.failures, ["DUPLICATE_PRODUCT"]);
});

test("incomplete, over-limit and repeated pagination cannot publish or remove products", async () => {
  for (const [options, adapter, code] of [
    [{ maxPages: 1 }, {}, "RETRIEVAL_INCOMPLETE"],
    [{ maxProducts: 1 }, {}, "RETRIEVAL_LIMIT"],
    [{}, { async listProducts(token) { return { values: token ? [product("b")] : [product()], nextPageToken: "same" }; } }, "PAGINATION_INVALID"],
  ]) {
    const h = harness({ adapter });
    await assert.rejects(h.run(options), { code });
    assert.equal(h.state.publications, 0);
    assert.deepEqual(h.state.snapshot, h.prior);
  }
});

test("account and resource mismatches reject before publication", async () => {
  for (const adapter of [
    { async getAccount() { return { ...account, accountId: "456", name: "accounts/456" }; } },
    { async listProducts() { return { values: [{ ...product(), name: "accounts/456/products/en~IN~x" }] }; } },
    { async listDataSources() { return { values: [{ name: "accounts/456/dataSources/1" }] }; } },
  ]) {
    const h = harness({ adapter });
    await assert.rejects(h.run(), { code: "ACCOUNT_MISMATCH" });
    assert.equal(h.state.publications, 0);
  }
});

test("pre-account authentication failure is recorded using configured account", async () => {
  const h = harness({ adapter: { async getAccount() { throw new ChannelError("AUTHENTICATION_FAILED", "Authentication failed", 401); } } });
  await assert.rejects(h.run(), { code: "AUTHENTICATION_FAILED" });
  assert.equal(h.state.begins, 1);
  assert.deepEqual(h.state.failures, ["AUTHENTICATION_FAILED"]);
  assert.deepEqual(h.state.snapshot, h.prior);
});

test("timeout aborts work and cannot later publish even if an adapter ignores cancellation", async () => {
  let finish;
  const h = harness({ adapter: { async listProducts() { return new Promise(resolve => { finish = resolve; }); } } });
  await assert.rejects(h.run({ timeoutMs: 20 }), { code: "RETRIEVAL_TIMEOUT" });
  finish({ values: [product()] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.state.publications, 0);
  assert.deepEqual(h.state.failures, ["RETRIEVAL_TIMEOUT"]);
  assert.deepEqual(h.state.snapshot, h.prior);
});

test("database failure is sanitized and retains prior generation", async () => {
  const h = harness({ repository: { async publish() { throw new Error("secret diagnostic SQL"); } } });
  await assert.rejects(h.run(), error => error.code === "RETRIEVAL_FAILED" && !error.message.includes("secret"));
  assert.deepEqual(h.state.snapshot, h.prior);
  assert.deepEqual(h.state.failures, ["RETRIEVAL_FAILED"]);
});

test("lost publication response asks for a refresh and does not claim the old generation survived", async () => {
  const h = harness();
  h.repository.publish = async (_runId, acc, sources, products) => {
    h.state.snapshot = { ...h.prior, account: acc, dataSources: sources, products };
    throw new Error("Response lost after database commit");
  };
  await assert.rejects(h.run(), error => error.code === "RETRIEVAL_FAILED" && error.message.includes("check the saved result") && !error.message.includes("preserved"));
  assert.equal(h.state.snapshot.products[0].offerId, "a");
});

test("busy account cannot start or finish another run", async () => {
  const h = harness({ repository: { async begin() { throw new ChannelError("CHANNEL_SYNC_BUSY", "Busy", 409); } } });
  await assert.rejects(h.run(), { code: "CHANNEL_SYNC_BUSY" });
  assert.equal(h.state.publications, 0);
  assert.deepEqual(h.state.failures, []);
});

test("mock adapter is rejected before any database operation", async () => {
  const h = harness({ adapter: { mode: "mock" } });
  await assert.rejects(h.run(), { code: "MOCK_PERSISTENCE_FORBIDDEN" });
  assert.equal(h.state.begins, 0);
  assert.equal(h.state.publications, 0);
});

test("limits cannot be raised past reviewed production bounds", async () => {
  const h = harness();
  for (const options of [{ maxProducts: 1001 }, { timeoutMs: 45001 }, { maxPages: 21 }, { maxDataSources: 101 }, { maxProducts: 0 }]) {
    await assert.rejects(h.run(options), { code: "INVALID_SYNC_LIMIT" });
  }
  assert.equal(h.state.begins, 0);
});

test("data-source pagination and caps are bounded independently of products", async () => {
  const h = harness({ adapter: { async listDataSources() { return { values: [{ name: "accounts/123/dataSources/1" }, { name: "accounts/123/dataSources/2" }] }; } } });
  await assert.rejects(h.run({ maxDataSources: 1 }), { code: "RETRIEVAL_LIMIT" });
  assert.equal(h.state.publications, 0);
});

test("cached repository read distinguishes unavailable and verified empty; enforces bounds and timeout", async () => {
  let data = { account: null, products: null, dataSources: null, lastSuccessAt: null, lastError: null, lastRun: null };
  let observedSignal;
  const db = { rpc(name) {
    assert.equal(name, "read_merchant_snapshot");
    return { abortSignal(signal) { observedSignal = signal; return Promise.resolve({ data, error: null }); } };
  } };
  const { readMerchantSnapshot } = loadModules({ "@/lib/supabase/admin": { getSupabaseAdminClient: () => db } });
  assert.equal((await readMerchantSnapshot("123")).products, null);
  assert.ok(observedSignal instanceof AbortSignal);
  data = { ...data, account, products: [], dataSources: [], lastSuccessAt: "2026-11-28T00:00:00.000Z" };
  assert.deepEqual((await readMerchantSnapshot("123")).products, []);
  data = { ...data, products: Array(1001).fill(product()) };
  await assert.rejects(readMerchantSnapshot("123"), { code: "CHANNEL_DATABASE_UNAVAILABLE" });
});

test("identity reader uses one bounded RPC snapshot and rejects malformed or duplicate candidates", async () => {
  const identity = { id: "f8d062c5-01b6-4f33-85c6-aed8ca101692", design_no: "A/1", slug: "a-1" };
  let rows = [identity];
  let error = null;
  let calls = 0;
  const query = {
    abortSignal(signal) { assert.ok(signal instanceof AbortSignal); return this; },
    then(resolve, reject) { return Promise.resolve({ data: rows, error }).then(resolve, reject); },
  };
  const db = { rpc(name) { assert.equal(name, "read_merchant_identities"); calls++; return query; } };
  const { loadInternalIdentities } = loadModules({ "@/lib/supabase/admin": { getSupabaseAdminClient: () => db } });
  const [result] = await loadInternalIdentities();
  assert.equal(result.id, identity.id);
  assert.match(result.url, /\/products\/a-1$/);
  assert.equal(calls, 1);
  rows = [identity, { ...identity, id: "f8d062c5-01b6-4f33-85c6-aed8ca101693" }];
  const duplicateUrls = await loadInternalIdentities();
  assert.equal(duplicateUrls.length, 2);
  assert.equal(duplicateUrls[0].url, duplicateUrls[1].url, "same URL candidates must survive for ambiguous matching");
  for (const invalid of [{ ...identity, id: "not-a-uuid" }, { ...identity, slug: "../private" }, { ...identity, design_no: " " }]) {
    rows = [invalid];
    await assert.rejects(loadInternalIdentities(), { code: "CATALOGUE_IDENTITY_INVALID" });
  }
  rows = [identity, identity];
  await assert.rejects(loadInternalIdentities(), { code: "CATALOGUE_IDENTITY_INVALID" });
  rows = Array(10001).fill(identity);
  await assert.rejects(loadInternalIdentities(), { code: "CATALOGUE_LIMIT" });
  rows = null;
  error = { message: "CHANNEL_IDENTITY_LIMIT" };
  await assert.rejects(loadInternalIdentities(), { code: "CATALOGUE_LIMIT" });
});

test("migration has service-only access and atomic lease/missing safeguards (static review)", () => {
  const sql = readFileSync(path.resolve(__dirname, "../../supabase/migrations/20261128_channel_management.sql"), "utf8");
  for (const table of ["channel_accounts", "channel_sync_runs", "merchant_products", "channel_product_mappings"]) assert.ok(sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`));
  assert.match(sql, /FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /WHERE status = 'running'/);
  assert.match(sql, /account_row\.active_run_id IS DISTINCT FROM p_run_id/);
  assert.match(sql, /REFERENCES public\.items\(id\)/);
  assert.match(sql, /actor_id uuid REFERENCES auth\.users\(id\) ON DELETE SET NULL/);
  const identitiesBody = sql.slice(sql.indexOf("CREATE FUNCTION public.read_merchant_identities"), sql.indexOf("CREATE FUNCTION public.publish_merchant_sync"));
  assert.match(identitiesBody, /STABLE SECURITY INVOKER/);
  assert.match(identitiesBody, /SELECT id, design_no, slug FROM public\.v_web_products ORDER BY id LIMIT 10001/);
  assert.match(identitiesBody, /jsonb_array_length\(identities\) > 10000/);
  assert.match(sql, /REVOKE ALL ON FUNCTION[^;]+public\.read_merchant_identities\(\)[^;]+FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /UNIQUE \(account_id, product_name\)/);
  assert.match(sql, /IF clock_timestamp\(\) >= p_deadline/);
  const failureBody = sql.slice(sql.indexOf("CREATE FUNCTION public.fail_merchant_sync"));
  assert.equal(failureBody.includes("UPDATE public.merchant_products"), false);
});
