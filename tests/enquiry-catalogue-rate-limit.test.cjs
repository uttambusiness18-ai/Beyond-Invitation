const assert = require("node:assert/strict");
const test = require("node:test");
const { load } = require("./channels/helper.cjs");

function environment(t, values) {
  const previous = new Map(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test("catalogue allowance accepts 60 reads per minute per IP and remains separate from chat", t => {
  environment(t, { ENQUIRY_CATALOGUE_DAILY_LIMIT: undefined, CHATBOT_DAILY_LIMIT: undefined });
  const { takeEnquiryCatalogueAllowance } = load("lib/enquiry-catalogue-rate-limit.ts");
  const { takeChatAllowance } = load("lib/chatbot/rate-limit.ts");
  const headers = new Headers({ "x-forwarded-for": "192.0.2.1" });
  for (let i = 0; i < 60; i++) assert.equal(takeEnquiryCatalogueAllowance(headers), true);
  assert.equal(takeEnquiryCatalogueAllowance(headers), false);
  assert.equal(takeEnquiryCatalogueAllowance(new Headers({ "x-forwarded-for": "192.0.2.2" })), true);
  for (let i = 0; i < 8; i++) assert.equal(takeChatAllowance(headers), true);
  assert.equal(takeChatAllowance(headers), false);
});

test("rolling minute, per-client daily and global daily quotas reset only at their boundaries", () => {
  const { RequestRateLimiter } = load("lib/request-rate-limit.ts");
  const limiter = new RequestRateLimiter(2, 3);
  const now = Date.parse("2026-12-07T12:00:00Z");
  assert.equal(limiter.take("first", 4, now), true);
  assert.equal(limiter.take("first", 4, now), true);
  assert.equal(limiter.take("first", 4, now + 59_999), false);
  assert.equal(limiter.take("first", 4, now + 60_000), true);
  assert.equal(limiter.take("first", 4, now + 120_000), false);
  assert.equal(limiter.take("second", 4, now + 120_000), true);
  assert.equal(limiter.take("third", 4, now + 120_000), false);
  assert.equal(limiter.take("first", 4, now + 86_400_000), true);
});

test("the shared limiter keeps chat's existing forty reads per day", () => {
  const { ChatRateLimiter } = load("lib/chatbot/rate-limit.ts");
  const limiter = new ChatRateLimiter();
  const now = Date.parse("2026-12-07T12:00:00Z");
  for (let i = 0; i < 40; i++) assert.equal(limiter.take("first", 800, now + i * 60_000), true);
  assert.equal(limiter.take("first", 800, now + 41 * 60_000), false);
  assert.equal(limiter.take("second", 800, now + 41 * 60_000), true);
});

test("configured catalogue daily cap is independent of IP and zero disables access", t => {
  environment(t, { ENQUIRY_CATALOGUE_DAILY_LIMIT: "2" });
  const { takeEnquiryCatalogueAllowance } = load("lib/enquiry-catalogue-rate-limit.ts");
  for (let i = 0; i < 2; i++) {
    assert.equal(takeEnquiryCatalogueAllowance(new Headers({ "x-real-ip": `192.0.2.${i}` })), true);
  }
  assert.equal(takeEnquiryCatalogueAllowance(new Headers({ "x-real-ip": "192.0.2.3" })), false);
  process.env.ENQUIRY_CATALOGUE_DAILY_LIMIT = "0";
  const disabled = load("lib/enquiry-catalogue-rate-limit.ts");
  assert.equal(disabled.takeEnquiryCatalogueAllowance(new Headers()), false);
});

test("invalid configured catalogue caps use the default instead of bypassing limits", t => {
  environment(t, { ENQUIRY_CATALOGUE_DAILY_LIMIT: undefined });
  for (const value of ["invalid", "-1", "1.5", "Infinity"]) {
    process.env.ENQUIRY_CATALOGUE_DAILY_LIMIT = value;
    const { takeEnquiryCatalogueAllowance } = load("lib/enquiry-catalogue-rate-limit.ts");
    for (let i = 0; i < 60; i++) assert.equal(takeEnquiryCatalogueAllowance(new Headers()), true);
    assert.equal(takeEnquiryCatalogueAllowance(new Headers()), false);
  }
});

test("forwarded IP selection uses hosting precedence and retains only a salted hash", t => {
  environment(t, { VERCEL: "1" });
  const { requestRateLimitKey } = load("lib/request-rate-limit.ts");
  const salt = Buffer.alloc(32, 1);
  const headers = new Headers({
    "x-vercel-forwarded-for": "192.0.2.1, 192.0.2.99",
    "x-forwarded-for": "192.0.2.2",
    "x-real-ip": "192.0.2.3",
  });
  const expected = requestRateLimitKey(new Headers({ "x-forwarded-for": "192.0.2.1" }), salt);
  assert.equal(requestRateLimitKey(headers, salt), expected);
  assert.match(expected, /^[a-f0-9]{64}$/);
  assert.notEqual(requestRateLimitKey(headers, Buffer.alloc(32, 2)), expected);
  delete process.env.VERCEL;
  assert.equal(requestRateLimitKey(headers, salt), requestRateLimitKey(new Headers({ "x-real-ip": "192.0.2.2" }), salt));
  assert.equal(requestRateLimitKey(new Headers(), salt), requestRateLimitKey(new Headers({ "x-forwarded-for": "local" }), salt));
});

test("memory remains bounded even when the configured global limit is very large", () => {
  const { RequestRateLimiter } = load("lib/request-rate-limit.ts");
  const limiter = new RequestRateLimiter(60, 10_000);
  const now = Date.parse("2026-12-07T12:00:00Z");
  for (let i = 0; i < 10_000; i++) assert.equal(limiter.take(`client-${i}`, Number.MAX_SAFE_INTEGER, now), true);
  assert.equal(limiter.take("one-too-many", Number.MAX_SAFE_INTEGER, now), false);
  assert.equal(limiter.take("client-0", Number.MAX_SAFE_INTEGER, now), true);
});
