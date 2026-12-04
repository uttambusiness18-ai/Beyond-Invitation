const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");

const input = {
  deliveryCountryCode: "GB",
  deliveryPostalCode: "SW1A 1AA",
  weightKg: 0.5,
  declaredValueInr: 1000,
};

// Reduced from the official International > Serviceability success example:
// https://apidocs.shiprocket.in/?version=latest
const success = () => ({
  status: 200,
  currency: "",
  data: {
    available_courier_companies: [{
      courier_company_id: 140,
      courier_name: "SRX Premium",
      blocked: 0,
      estimated_delivery_days: "10 - 15",
      rate: { courier_id: 140, rate: "108.01" },
    }],
  },
});

function setup(t, reply = success(), status = 200) {
  const environment = {
    SHIPROCKET_EMAIL: "test@example.test",
    SHIPROCKET_PASSWORD: "test-password",
    SHIPROCKET_PICKUP_LOCATION: "test-warehouse",
  };
  const previous = Object.fromEntries(Object.keys(environment).map((key) => [key, process.env[key]]));
  Object.assign(process.env, environment);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const parsed = new URL(url);
    calls.push({ url: parsed, options });
    if (parsed.pathname.endsWith("/auth/login")) return Response.json({ token: "test-token" });
    if (parsed.pathname.endsWith("/settings/company/pickup")) {
      return Response.json({ data: { shipping_address: [{
        id: 1, pickup_location: environment.SHIPROCKET_PICKUP_LOCATION, pin_code: "110030",
      }] } });
    }
    return Response.json(reply, { status });
  });
  return { ...load("lib/shiprocket.ts"), calls };
}

test("international rates use documented read-only parameters and preserve country scope/currency uncertainty", async (t) => {
  const { getShiprocketInternationalRates, calls } = setup(t);
  const rates = await getShiprocketInternationalRates(input);
  assert.equal(rates.quoteScope, "country");
  assert.equal(rates.currency, null);
  assert.equal(rates.deliveryPostalCode, "SW1A 1AA");
  assert.deepEqual(rates.couriers, [{ id: 140, name: "SRX Premium", rate: 108.01, estimatedDeliveryDays: null }]);
  const lookup = calls.at(-1);
  assert.equal(lookup.url.pathname, "/v1/external/international/courier/serviceability");
  assert.deepEqual(Object.fromEntries(lookup.url.searchParams), {
    pickup_postcode: "110030", delivery_country: "GB", weight: "0.5", cod: "0",
  });
  assert.equal(lookup.options.method, "GET");
  assert.equal(lookup.options.cache, "no-store");
  assert.equal(lookup.options.body, undefined);
  assert.equal(calls.filter((call) => call.options.method === "POST").length, 1);
  assert.ok(calls[0].url.pathname.endsWith("/auth/login"));
});

test("explicit INR rates retain currency and exclude blocked couriers", async (t) => {
  const reply = success();
  reply.currency = "INR";
  reply.data.available_courier_companies.push({ courier_company_id: 999, blocked: 1 });
  const { getShiprocketInternationalRates } = setup(t, reply);
  const rates = await getShiprocketInternationalRates(input);
  assert.equal(rates.currency, "INR");
  assert.equal(rates.couriers.length, 1);
});

test("international no-service reply has a safe, specific failure and does not change domestic failures", async (t) => {
  const { getShiprocketInternationalRates, getShiprocketRates } = setup(t, {
    message: "No serviceable couriers available for given weight.",
  }, 400);
  await assert.rejects(() => getShiprocketInternationalRates(input), { code: "INTERNATIONAL_UNSERVICEABLE", httpStatus: 400 });
  await assert.rejects(() => getShiprocketRates({ deliveryPincode: "110030", weightKg: 0.5 }), { code: "REQUEST_FAILED", httpStatus: 400 });
});

test("unrecognized international failures do not expose provider bodies", async (t) => {
  const { getShiprocketInternationalRates } = setup(t, { message: "private-provider-detail" }, 400);
  await assert.rejects(() => getShiprocketInternationalRates(input), (error) => {
    assert.equal(error.code, "REQUEST_FAILED");
    assert.ok(!error.message.includes("private-provider-detail"));
    return true;
  });
});

test("empty international courier list is unavailable, never a free quote", async (t) => {
  const reply = success();
  reply.data.available_courier_companies = [];
  const { getShiprocketInternationalRates } = setup(t, reply);
  await assert.rejects(() => getShiprocketInternationalRates(input), { code: "INTERNATIONAL_UNSERVICEABLE" });
});

test("invalid destinations and weights fail before authentication", async (t) => {
  const { getShiprocketInternationalRates, calls } = setup(t);
  for (const invalid of [
    { deliveryCountryCode: "IN" }, { deliveryCountryCode: "GB&cod=1" },
    { deliveryPostalCode: "SW1A\n1AA" }, { weightKg: 0 }, { weightKg: Infinity },
    { declaredValueInr: -1 },
  ]) await assert.rejects(() => getShiprocketInternationalRates({ ...input, ...invalid }), { code: "INVALID_INPUT" });
  assert.equal(calls.length, 0);
});

test("malformed monetary data or a foreign currency cannot become INR rates", async (t) => {
  for (const change of [
    (reply) => { reply.currency = "USD"; },
    (reply) => { reply.data.available_courier_companies[0].rate.rate = "invalid"; },
    (reply) => { reply.data.available_courier_companies[0].rate.rate = 0; },
    (reply) => { reply.data.available_courier_companies[0].rate.courier_id = 999; },
    (reply) => { reply.data.available_courier_companies[0].rate = 108.01; },
  ]) {
    await t.test("rejects invalid provider data", async (subtest) => {
      const reply = success();
      change(reply);
      const { getShiprocketInternationalRates } = setup(subtest, reply);
      await assert.rejects(() => getShiprocketInternationalRates(input), { code: "INVALID_RESPONSE" });
    });
  }
});
