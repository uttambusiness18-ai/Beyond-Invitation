const assert = require("node:assert/strict");
const test = require("node:test");
const { load } = require("./channels/helper.cjs");

function payload(overrides = {}) {
  return {
    result: "success",
    base_code: "INR",
    time_last_update_unix: Math.floor(Date.now() / 1000),
    rates: { INR: 1, USD: 0.012, GBP: 0.009, JPY: 1.7 },
    ...overrides,
  };
}

test("country mapping uses current currencies after recent currency changes", () => {
  const { currencyForCountry, isCurrencyCode } = load("lib/currency.ts");
  assert.equal(currencyForCountry("BG"), "EUR");
  assert.equal(currencyForCountry("HR"), "EUR");
  assert.equal(currencyForCountry("CW"), "XCG");
  assert.equal(currencyForCountry("SX"), "XCG");
  assert.equal(currencyForCountry("ZW"), "ZWG");
  assert.equal(currencyForCountry("SL"), "SLE");
  assert.equal(isCurrencyCode("BGN"), false);
  assert.equal(isCurrencyCode("ANG"), false);
});

test("exchange rates are fetched with a bounded timeout and shared upstream cache without visitor data", async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const data = payload({ rates: { INR: 1, USD: 0.012, GBP: 0.009, JPY: 1.7, bad: 9, EUR: -1, CAD: 0, AUD: "1", XXX: Infinity } });
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return Response.json(data);
  };
  const { getExchangeRates } = load("lib/currency-rates.ts");
  assert.deepEqual(await getExchangeRates(), {
    rates: { INR: 1, USD: 0.012, GBP: 0.009, JPY: 1.7 },
    updatedAt: new Date(data.time_last_update_unix * 1000).toISOString(),
  });
  assert.equal(requests[0].url, "https://open.er-api.com/v6/latest/INR");
  assert.equal(requests[0].options.next.revalidate, 43200);
  assert.equal(requests[0].options.cache, "force-cache");
  assert.ok(requests[0].options.signal instanceof AbortSignal);
  assert.deepEqual(requests[0].options.headers, { Accept: "application/json" });
});

test("invalid, stale and unavailable rates fall back to INR without a fabricated conversion", async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const { getExchangeRates } = load("lib/currency-rates.ts");
  for (const data of [
    null, [], {}, payload({ result: "error" }), payload({ base_code: "USD" }),
    payload({ time_last_update_unix: "today" }),
    payload({ time_last_update_unix: Math.floor(Date.now() / 1000) - 4 * 86400 }),
    payload({ time_last_update_unix: Math.floor(Date.now() / 1000) + 3600 }),
    payload({ rates: null }), payload({ rates: [] }), payload({ rates: { USD: 0.01 } }),
    payload({ rates: { INR: 0.5, USD: 0.01 } }), payload({ rates: { INR: 1, USD: 0 } }),
  ]) {
    globalThis.fetch = async () => Response.json(data);
    assert.deepEqual(await getExchangeRates(), { rates: { INR: 1 }, updatedAt: null }, JSON.stringify(data));
  }
  globalThis.fetch = async () => new Response("rate limited", { status: 429 });
  assert.deepEqual(await getExchangeRates(), { rates: { INR: 1 }, updatedAt: null });
  globalThis.fetch = async () => { throw new Error("network unavailable"); };
  assert.deepEqual(await getExchangeRates(), { rates: { INR: 1 }, updatedAt: null });
  globalThis.fetch = async () => new Response("not JSON", { status: 200 });
  assert.deepEqual(await getExchangeRates(), { rates: { INR: 1 }, updatedAt: null });
});

test("currency endpoint detects each visitor independently, skips unknown regions and disables response caching", async () => {
  const exchange = { rates: { INR: 1, USD: 0.012 }, updatedAt: new Date().toISOString() };
  const { GET } = load("app/api/currency/route.ts", {
    "@/lib/currency-rates": { getExchangeRates: async () => exchange },
    "next/server": { NextResponse: { json: (body, init) => Response.json(body, init) } },
  });
  for (const [headers, country] of [
    [{ "x-vercel-ip-country": "US" }, "US"],
    [{ "cf-ipcountry": "gb" }, "GB"],
    [{ "cloudfront-viewer-country": "JP" }, "JP"],
    [{ "x-vercel-ip-country": "IN", "cf-ipcountry": "US" }, "IN"],
    [{ "x-vercel-ip-country": "ZZ", "cf-ipcountry": "CA" }, "CA"],
    [{ "cf-ipcountry": "XX", "cloudfront-viewer-country": "DE" }, "DE"],
    [{ "cf-ipcountry": "T1" }, null],
    [{ "x-vercel-ip-country": "AA" }, null],
    [{ "x-vercel-ip-country": "USA" }, null],
    [{}, null],
  ]) {
    const response = await GET(new Request("https://example.test/api/currency", { headers }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), { country, ...exchange });
  }
});
