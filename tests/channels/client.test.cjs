const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, createVerify } = require("node:crypto");
const { load } = require("./helper.cjs");
const clientModule = () => load("lib/channels/google-merchant/client.ts", {
  "./mapper": { normalizeMerchantProduct: (raw, accountId, retrievedAt) => ({ ...raw, accountId, retrievedAt }) },
});
const response = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const tokenProvider = { getAccessToken: async () => "test-access-token" };
const account = { name: "accounts/123", accountId: "123", accountName: "Test merchant" };

test("configuration defaults disabled, rejects invalid IDs/modes and production mocks", () => {
  const { getMerchantConfig } = load("lib/channels/google-merchant/config.ts");
  assert.deepEqual(getMerchantConfig({}), { mode: "disabled", accountId: null, retrievalEnabled: false });
  assert.equal(getMerchantConfig({ GOOGLE_MERCHANT_MODE: "mock", NODE_ENV: "test" }).mode, "mock");
  for (const env of [{ GOOGLE_MERCHANT_MODE: "other" }, { GOOGLE_MERCHANT_ACCOUNT_ID: "123/evil" }, { GOOGLE_MERCHANT_MODE: "mock", NODE_ENV: "production" }, { GOOGLE_MERCHANT_MODE: "mock", VERCEL_ENV: "production" }]) assert.throws(() => getMerchantConfig(env));
  assert.equal(getMerchantConfig({ GOOGLE_MERCHANT_ENABLE_RETRIEVAL: "TRUE" }).retrievalEnabled, false);
});

test("missing/malformed service account credentials fail safely", () => {
  const { readServiceAccountCredentials, ServiceAccountTokenProvider } = load("lib/channels/google-merchant/auth.ts");
  assert.throws(() => readServiceAccountCredentials({}), { code: "MISSING_CREDENTIALS" });
  assert.throws(() => readServiceAccountCredentials({ GOOGLE_MERCHANT_CLIENT_EMAIL: "invalid", GOOGLE_MERCHANT_PRIVATE_KEY: "secret" }), { code: "INVALID_CREDENTIALS" });
  assert.throws(() => new ServiceAccountTokenProvider({ clientEmail: "s@project.iam.gserviceaccount.com", privateKey: "secret-not-a-key" }), error => error.code === "INVALID_CREDENTIALS" && !error.message.includes("secret-not"));
});

test("OAuth signs the expected JWT and reuses only a valid cached token", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const { ServiceAccountTokenProvider } = load("lib/channels/google-merchant/auth.ts");
  let calls = 0;
  let time = Date.parse("2026-11-28T00:00:00Z");
  const provider = new ServiceAccountTokenProvider({ clientEmail: "s@project.iam.gserviceaccount.com", privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n") }, {
    now: () => time,
    fetchImpl: async (url, init) => {
      calls++;
      assert.equal(url, "https://oauth2.googleapis.com/token");
      assert.equal(init.method, "POST");
      assert.equal(init.redirect, "error");
      const params = new URLSearchParams(init.body);
      assert.equal(params.get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer");
      const [header, payload, signature] = params.get("assertion").split(".");
      const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
      assert.deepEqual(JSON.parse(Buffer.from(header, "base64url").toString()), { alg: "RS256", typ: "JWT" });
      assert.equal(claims.scope, "https://www.googleapis.com/auth/content");
      assert.equal(claims.aud, url);
      assert.equal(claims.iss, "s@project.iam.gserviceaccount.com");
      assert.equal(claims.exp - claims.iat, 3600);
      assert.equal(claims.sub, undefined);
      const verifier = createVerify("RSA-SHA256"); verifier.update(`${header}.${payload}`); verifier.end();
      assert.equal(verifier.verify(publicKey, Buffer.from(signature, "base64url")), true);
      return response({ access_token: `token-${calls}`, token_type: "Bearer", expires_in: 3600 });
    },
  });
  assert.equal(await provider.getAccessToken(), "token-1");
  assert.equal(await provider.getAccessToken(), "token-1");
  time += 3541_000;
  assert.equal(await provider.getAccessToken(), "token-2");
  assert.equal(calls, 2);
});

test("GET client preserves page token and uses fixed read-only endpoints", async () => {
  const { GoogleMerchantClient } = clientModule();
  const calls = [];
  const client = new GoogleMerchantClient("123", { tokenProvider, pageSize: 100, fetchImpl: async (url, init) => {
    calls.push({ url: new URL(url), init });
    return response(calls.length === 1 ? { products: [], nextPageToken: "next+/=" } : { products: [] });
  } });
  const first = await client.listProducts();
  assert.equal(first.nextPageToken, "next+/=");
  await client.listProducts(first.nextPageToken);
  assert.equal(calls[1].url.searchParams.get("pageToken"), "next+/=");
  for (const call of calls) {
    assert.equal(call.url.origin, "https://merchantapi.googleapis.com");
    assert.equal(call.url.pathname, "/products/v1/accounts/123/products");
    assert.equal(call.url.searchParams.get("pageSize"), "100");
    assert.equal(call.init.method, "GET");
    assert.equal(call.init.body, undefined);
    assert.equal(call.init.cache, "no-store");
  }
  assert.equal(client.insertProduct, undefined);
  assert.equal(client.deleteProduct, undefined);
});

test("account/data source whitelists omit unneeded or sensitive fields", async () => {
  const { GoogleMerchantClient } = clientModule();
  const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async url => response(url.includes("/dataSources") ? {
    dataSources: [{ name: "accounts/123/dataSources/4", dataSourceId: "4", displayName: "Main", input: "FILE", fileInput: { fetchSettings: { password: "private-value" } }, primaryProductDataSource: { countries: ["IN"], feedLabel: "IN", contentLanguage: "en" } }],
  } : { ...account, privateField: "private-value", timeZone: { id: "Asia/Kolkata" } }) });
  const result = [await client.getAccount(), await client.listDataSources()];
  assert.equal(JSON.stringify(result).includes("private-value"), false);
  assert.equal(result[0].timeZone, "Asia/Kolkata");
  assert.deepEqual(result[1].values[0].countries, ["IN"]);
});

test("authentication and access failures are sanitized and never retried", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const status of [401, 403]) {
    let calls = 0;
    const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async () => { calls++; return response({ error: { message: "sensitive-google-message" } }, status); } });
    await assert.rejects(client.getAccount(), error => error.code === (status === 401 ? "AUTHENTICATION_FAILED" : "ACCESS_DENIED") && !error.message.includes("sensitive"));
    assert.equal(calls, 1);
  }
});

test("structured Google setup reasons override generic authentication failures without leaking provider data", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const [reason, code] of [
    ["SERVICE_DISABLED", "API_NOT_ENABLED"],
    ["GCP_NOT_REGISTERED", "DEVELOPER_REGISTRATION_REQUIRED"],
    ["PERMISSION_DENIED_ACCOUNTS", "ACCESS_DENIED"],
    ["PERMISSION_DENIED", "ACCESS_DENIED"],
  ]) {
    for (const status of [401, 403]) {
      for (const nested of [false, true]) {
        let calls = 0;
        const detail = { "@type": "type.googleapis.com/google.rpc.ErrorInfo", metadata: { privateKey: "private-provider-secret", token: "private-provider-secret" }, ...(nested ? {} : { reason }) };
        if (nested) detail.metadata.REASON = reason;
        const client = new GoogleMerchantClient("123", { tokenProvider, sleep: async () => assert.fail("setup errors must not retry"), fetchImpl: async () => {
          calls++;
          return response({ error: { status: "UNAUTHENTICATED", message: "private-provider-secret", details: [detail] } }, status);
        } });
        await assert.rejects(client.getAccount(), error => {
          assert.equal(error.code, code);
          assert.equal(error.retryable, false);
          assert.doesNotMatch(`${error.message} ${JSON.stringify(error)}`, /private-provider-secret|privateKey|UNAUTHENTICATED/);
          return true;
        });
        assert.equal(calls, 1);
      }
    }
  }
});

test("unrecognized or malformed Google reasons retain safe HTTP error classification", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const detail of [null, { reason: "private-provider-secret" }, { reason: { secret: "private-provider-secret" }, metadata: { REASON: [] } }]) {
    const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async () => response({ error: { message: "private-provider-secret", details: [detail] } }, 401) });
    await assert.rejects(client.getAccount(), error => error.code === "AUTHENTICATION_FAILED" && !error.message.includes("private-provider-secret"));
  }
});

test("transient rate limit retries honor retry hints with bounded attempts", async () => {
  const { GoogleMerchantClient } = clientModule();
  let calls = 0;
  const waits = [];
  const client = new GoogleMerchantClient("123", { tokenProvider, random: () => 0, sleep: async delay => waits.push(delay), fetchImpl: async () => {
    calls++;
    return calls < 3 ? response({ error: {} }, 429, { "Retry-After": "2" }) : response(account);
  } });
  await client.getAccount();
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2000, 2000]);
});

test("daily quota exhaustion and long retry hints stop the bounded run", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const daily of [false, true]) {
    let calls = 0;
    const client = new GoogleMerchantClient("123", { tokenProvider, sleep: async () => assert.fail("should not sleep"), fetchImpl: async () => {
      calls++;
      return response({ error: { details: daily ? [{ metadata: { REASON: "QUOTA_TOO_MANY_REQUESTS" } }] : [] } }, 429, daily ? {} : { "Retry-After": "60" });
    } });
    await assert.rejects(client.getAccount(), { code: daily ? "DAILY_QUOTA_EXCEEDED" : "RATE_LIMITED" });
    assert.equal(calls, 1);
  }
});

test("timeouts retry at most three times and do not leak transport errors", async () => {
  const { GoogleMerchantClient } = clientModule();
  let calls = 0;
  const client = new GoogleMerchantClient("123", { tokenProvider, timeoutMs: 2, maxAttempts: 8, sleep: async () => {}, fetchImpl: async (_url, init) => {
    calls++;
    return new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("private timeout message")), { once: true }));
  } });
  await assert.rejects(client.getAccount(), error => error.code === "REQUEST_TIMEOUT" && !error.message.includes("private"));
  assert.equal(calls, 3);
});

test("caller cancellation stops retries and aborts in-flight requests", async () => {
  const { GoogleMerchantClient } = clientModule();
  const controller = new AbortController();
  let calls = 0;
  const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async (_url, init) => {
    calls++;
    queueMicrotask(() => controller.abort());
    return new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }));
  } });
  await assert.rejects(client.getAccount(controller.signal), { code: "RETRIEVAL_ABORTED" });
  assert.equal(calls, 1);
  await assert.rejects(client.getAccount(controller.signal), { code: "RETRIEVAL_ABORTED" });
  assert.equal(calls, 1);
});

test("malformed pages, tokens and cross-account metadata fail closed", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const payload of [{ products: "invalid" }, { products: null }, { products: [], nextPageToken: 42 }, { products: [], nextPageToken: "bad\nvalue" }]) {
    const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async () => response(payload) });
    await assert.rejects(client.listProducts(), { code: "INVALID_RESPONSE" });
  }
  const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async () => response({ ...account, accountId: "456" }) });
  await assert.rejects(client.getAccount(), { code: "INVALID_RESPONSE" });
  await assert.rejects(client.listProducts("bad\nvalue"), { code: "INVALID_RESPONSE" });
});

test("transport rejects arbitrary origins and Merchant mutation verbs", async () => {
  const { requestGoogleJson } = load("lib/channels/google-merchant/auth.ts");
  for (const [url, method] of [["https://example.com/products", "GET"], ["https://merchantapi.googleapis.com/arbitrary", "GET"], ["https://merchantapi.googleapis.com/products/v1/accounts/123/products", "POST"], ["https://oauth2.googleapis.com/token", "GET"]]) {
    await assert.rejects(requestGoogleJson(url, { method }, { fetchImpl: async () => assert.fail("unsafe network request") }), { code: "UNSAFE_REQUEST" });
  }
});

test("OAuth invalid_grant and malformed token responses never expose upstream secrets", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const { ServiceAccountTokenProvider } = load("lib/channels/google-merchant/auth.ts");
  for (const body of [{ error: "invalid_grant", error_description: "private-value" }, { access_token: "private-value", token_type: "Bearer", expires_in: -1 }]) {
    let calls = 0;
    const provider = new ServiceAccountTokenProvider({ clientEmail: "s@project.iam.gserviceaccount.com", privateKey: privateKey.export({ type: "pkcs8", format: "pem" }) }, { fetchImpl: async () => { calls++; return response(body, body.error ? 400 : 200); } });
    await assert.rejects(provider.getAccessToken(), error => error.code === (body.error ? "AUTHENTICATION_FAILED" : "INVALID_TOKEN_RESPONSE") && !error.message.includes("private-value"));
    assert.equal(calls, 1);
  }
});

test("non-JSON server failures retry and Google RetryInfo is respected", async () => {
  const { GoogleMerchantClient } = clientModule();
  let calls = 0;
  const waits = [];
  const client = new GoogleMerchantClient("123", { tokenProvider, random: () => 0, sleep: async delay => waits.push(delay), fetchImpl: async () => {
    calls++;
    if (calls === 1) return new Response("temporarily unavailable", { status: 503 });
    if (calls === 2) return response({ error: { details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "3.5s" }] } }, 429);
    return response(account);
  } });
  await client.getAccount();
  assert.deepEqual(waits, [500, 3500]);
});

test("runtime factory requires explicit live mode and retrieval enablement", () => {
  const { createGoogleMerchantClient } = load("lib/channels/google-merchant/client.ts", {
    "./config": { getMerchantConfig: () => ({ mode: "live", accountId: "123", retrievalEnabled: false }) },
    "./mapper": {},
  });
  assert.throws(() => createGoogleMerchantClient(), { code: "RETRIEVAL_DISABLED" });
});

test("oversized response streams are cancelled before consuming their full body", async () => {
  const { GoogleMerchantClient } = clientModule();
  for (const declared of [false, true]) {
    let pulls = 0;
    let cancelled = false;
    let requests = 0;
    const stream = new ReadableStream({
      pull(controller) {
        pulls++;
        if (pulls > 20) controller.close();
        else controller.enqueue(new Uint8Array(1_000_000));
      },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    const client = new GoogleMerchantClient("123", { tokenProvider, fetchImpl: async () => {
      requests++;
      return new Response(stream, { headers: declared ? { "Content-Length": "20000000" } : {} });
    } });
    await assert.rejects(client.getAccount(), { code: "INVALID_RESPONSE" });
    assert.equal(pulls, declared ? 0 : 6);
    assert.equal(cancelled, true);
    assert.equal(requests, 1);
  }
});
