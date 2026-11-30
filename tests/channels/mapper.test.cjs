const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helper.cjs");
const { normalizeMerchantProduct, matchMerchantProduct, productEligibility, summarizeProducts, safeMerchantUrl } = load("lib/channels/google-merchant/mapper.ts");

const raw = (patch = {}) => ({
  name: "accounts/123/products/en~IN~card-1", offerId: "card-1", contentLanguage: "en", feedLabel: "IN",
  productAttributes: { title: "Same title", link: "https://shop.example/products/card-1", price: { amountMicros: "12500000", currencyCode: "INR" } },
  ...patch,
});
const local = (id, designNumber = id, url = "https://shop.example/products/card-1") => ({ id, designNumber, url });
const product = patch => normalizeMerchantProduct(raw(patch), "123", "2026-11-28T00:00:00.000Z");

test("v1 normalization preserves full identity, exact micros and unavailable attributes", () => {
  const value = product({ legacyLocal: true, name: "accounts/123/products/local~en~IN~card-1" });
  assert.equal(value.name, "accounts/123/products/local~en~IN~card-1");
  assert.equal(value.legacyLocal, true);
  assert.deepEqual(value.price, { amountMicros: "12500000", currencyCode: "INR" });
  assert.equal(value.googleProductCategory, null);
  assert.equal(value.availability, null);
  assert.deepEqual(productEligibility(value), ["unknown"]);
  assert.equal(product({ productAttributes: undefined }).price, null);
});

test("invalid cross-account resources and malformed status/price payloads fail closed", () => {
  for (const patch of [
    { name: "accounts/456/products/en~IN~card-1" },
    { offerId: "" }, { productAttributes: [] }, { legacyLocal: "true" },
    { dataSource: "accounts/456/dataSources/1" },
    { dataSource: "accounts/123/dataSources/" },
    { productAttributes: { price: { amountMicros: "NaN", currencyCode: "INR" } } },
    { productAttributes: { price: { amountMicros: "9223372036854775808", currencyCode: "INR" } } },
    { productStatus: { destinationStatuses: "bad" } },
    { productStatus: { destinationStatuses: [{ reportingContext: "SHOPPING_ADS", approvedCountries: [17] }] } },
    { productStatus: { destinationStatuses: [{ reportingContext: "SHOPPING_ADS", approvedCountries: ["not-a-country"] }] } },
  ]) assert.throws(() => product(patch), { code: "INVALID_RESPONSE" });
});

test("existing structured Merchant content is readable without generating AI content", () => {
  const value = product({ productAttributes: { structuredTitle: { content: "Existing title" }, structuredDescription: { content: "Existing description" } } });
  assert.equal(value.title, "Existing title");
  assert.equal(value.description, "Existing description");
});

test("eligibility preserves conflicting country and destination outcomes; counts overlap", () => {
  const value = product({ productStatus: {
    destinationStatuses: [
      { reportingContext: "SHOPPING_ADS", approvedCountries: ["IN"], disapprovedCountries: ["US"] },
      { reportingContext: "FREE_LISTINGS", pendingCountries: ["IN"] },
    ],
    itemLevelIssues: [{ code: "warning", severity: "DEMOTED", description: "Limited visibility", applicableCountries: ["IN"], reportingContext: "SHOPPING_ADS" }],
  } });
  assert.deepEqual(productEligibility(value).sort(), ["approved", "disapproved", "pending"]);
  assert.deepEqual(value.destinations[0].disapprovedCountries, ["US"]);
  assert.equal(value.issues[0].severity, "DEMOTED");
  assert.deepEqual(summarizeProducts([value, product()]), { total: 2, approved: 1, disapproved: 1, pending: 1, unknown: 1, warnings: 1, unmatched: 2, ambiguous: 0 });
});

test("exact canonical URL matching strips tracking only and never infers offer conventions", () => {
  const value = product({ productAttributes: { link: "https://shop.example/products/card-1/?utm_source=google&gclid=test#section" } });
  assert.equal(matchMerchantProduct(value, [local("id-1")]).internalProductId, "id-1");
  const offerOnly = product({ productAttributes: { title: "Same title" } });
  assert.equal(matchMerchantProduct(offerOnly, [local("card-1")]).status, "unmatched");
  assert.equal(matchMerchantProduct(offerOnly, [local("card-1")], undefined, { offerIdStrategy: "internal_id" }).status, "matched");
  assert.equal(matchMerchantProduct(offerOnly, [local("id-1", "card-1")], undefined, { offerIdStrategy: "design_number" }).status, "matched");
  assert.equal(matchMerchantProduct(product({ productAttributes: { link: "https://other.example/products/card-1" } }), [local("id-1")]).status, "unmatched");
  assert.equal(matchMerchantProduct(product({ productAttributes: { link: "https://shop.example/products/card-1?variant=2" } }), [local("id-1")]).status, "unmatched");
});

test("duplicate slugs, duplicate designs and conflicting identifiers remain ambiguous", () => {
  const value = product();
  const matches = matchMerchantProduct(value, [local("id-1"), local("id-2")]);
  assert.equal(matches.status, "ambiguous");
  assert.equal(matches.internalProductId, null);
  assert.deepEqual(matches.candidateIds, ["id-1", "id-2"]);
  const conflict = matchMerchantProduct(value, [local("id-1"), local("card-1", "other", "https://shop.example/products/other")], undefined, { offerIdStrategy: "internal_id" });
  assert.equal(conflict.status, "ambiguous");
  const duplicateDesign = matchMerchantProduct(product({ productAttributes: {} }), [local("id-1", "card-1"), local("id-2", "card-1")], undefined, { offerIdStrategy: "design_number" });
  assert.equal(duplicateDesign.status, "ambiguous");
});

test("previous mappings are retained only for known products; conflicts are reviewable", () => {
  const persisted = { status: "matched", internalProductId: "old-id", designNumber: "old", evidence: ["exact_product_url"], candidateIds: ["old-id"] };
  assert.equal(matchMerchantProduct(product({ productAttributes: {} }), [local("old-id")], persisted).internalProductId, "old-id");
  const missing = matchMerchantProduct(product(), [local("new-id")], persisted);
  assert.equal(missing.status, "ambiguous");
  assert.ok(missing.evidence.includes("previous_mapping_missing_from_catalogue"));
  const conflicting = matchMerchantProduct(product(), [local("new-id"), local("old-id", "old", "https://shop.example/products/old")], persisted);
  assert.equal(conflicting.status, "ambiguous");
});

test("untrusted Merchant URLs cannot create script or credential-bearing links", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,hello", "https://user:secret@example.test/product", "/relative"])
    assert.equal(safeMerchantUrl(url), null);
  assert.equal(safeMerchantUrl("https://shop.example/products/a"), "https://shop.example/products/a");
});

test("mock fixtures are explicit, isolated and rejected in production", async () => {
  const previous = { mode: process.env.GOOGLE_MERCHANT_MODE, node: process.env.NODE_ENV, vercel: process.env.VERCEL_ENV };
  const restore = (key, value) => value === undefined ? delete process.env[key] : process.env[key] = value;
  try {
    process.env.NODE_ENV = "test";
    delete process.env.VERCEL_ENV;
    process.env.GOOGLE_MERCHANT_MODE = "mock";
    const mock = load("lib/channels/google-merchant/mock.ts");
    const snapshot = await mock.getMockMerchantSnapshot();
    assert.equal(snapshot.account.accountName, "LOCAL SAMPLE ACCOUNT");
    assert.equal(snapshot.lastSuccessAt, null);
    assert.equal(snapshot.products.length, 5);
    assert.equal(summarizeProducts(snapshot.products).ambiguous, 1);
    process.env.NODE_ENV = "production";
    await assert.rejects(mock.getMockMerchantSnapshot(), { code: "MOCK_DISABLED" });
    process.env.NODE_ENV = "test";
    process.env.VERCEL_ENV = "production";
    assert.throws(mock.createMockMerchantAdapter, { code: "MOCK_DISABLED" });
    delete process.env.VERCEL_ENV;
    process.env.GOOGLE_MERCHANT_MODE = "live";
    assert.throws(mock.createMockMerchantAdapter, { code: "MOCK_DISABLED" });
  } finally {
    restore("GOOGLE_MERCHANT_MODE", previous.mode); restore("NODE_ENV", previous.node); restore("VERCEL_ENV", previous.vercel);
  }
});
