const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { retrieveSnapshot, parseArguments, validateOutputPath, writeSnapshotFile, formatRetrievalError } = require("../../scripts/merchant-retrieve.cjs");

const account = { name: "accounts/123", accountId: "123", accountName: "Test", timeZone: null, languageCode: "en" };
const product = index => ({ name: `accounts/123/products/en~IN~offer-${index}`, offerId: `offer-${index}`, link: `https://example.test/products/design-${index}`, contentLanguage: "en", feedLabel: "IN", legacyLocal: false, title: "Example", destinations: [], issues: [] });
const adapter = pages => ({ mode: "live", getAccount: async () => account, listDataSources: async () => ({ values: [] }), listProducts: async token => pages[token === undefined ? 0 : Number(token)] });

test("CLI retrieves thousands across opaque pages into a complete local envelope without DB", async () => {
  const pages = [{ values: Array.from({ length: 1000 }, (_, index) => product(index)), nextPageToken: "1" }, { values: [product(1000)] }];
  const result = await retrieveSnapshot(adapter(pages), { accountId: "123", identities: [{ id: "00000000-0000-4000-8000-000000000001", designNumber: "D-0", url: "https://example.test/products/design-0" }] });
  assert.equal(result.format, "beyond-invitation-merchant-snapshot");
  assert.equal(result.mode, "live");
  assert.equal(result.snapshot.products.length, 1001);
  assert.equal(result.snapshot.products[0].mapping.designNumber, "D-0");
  assert.equal(result.snapshot.products[1].mapping.status, "unmatched");
  assert.equal(result.snapshot.lastRun.status, "complete");
});

test("CLI rejects incomplete, duplicate, cross-account and over-limit retrieval", async () => {
  for (const pages of [
    [{ values: [product(0)], nextPageToken: "1" }, { values: [product(0)] }],
    [{ values: [], nextPageToken: "1" }, { values: [], nextPageToken: "1" }],
    [{ values: [{ ...product(0), name: "accounts/999/products/en~IN~other" }] }],
  ]) await assert.rejects(retrieveSnapshot(adapter(pages), { accountId: "123" }));
  await assert.rejects(retrieveSnapshot(adapter([{ values: [product(0), product(1)] }]), { accountId: "123", maxProducts: 1 }), { code: "RETRIEVAL_LIMIT" });
  await assert.rejects(retrieveSnapshot({ ...adapter([]), mode: "mock" }, { accountId: "123" }), { code: "LIVE_ACCOUNT_REQUIRED" });
});

test("CLI honors caller cancellation and never treats missing identity evidence as a match", async () => {
  const controller = new AbortController(); controller.abort();
  await assert.rejects(retrieveSnapshot(adapter([{ values: [product(0)] }]), { accountId: "123", signal: controller.signal }));
  const result = await retrieveSnapshot(adapter([{ values: [product(0)] }]), { accountId: "123" });
  assert.equal(result.snapshot.products[0].mapping.status, "unmatched");
});

test("CLI arguments require explicit live intent and private JSON output", () => {
  assert.equal(parseArguments(["--allow-live", "--output", "snapshot.json", "--force"]).force, true);
  assert.equal(parseArguments([]).allowLive, false);
  assert.throws(() => parseArguments(["--publish"]), { code: "INVALID_ARGUMENTS" });
  assert.throws(() => parseArguments(["--output"]), { code: "INVALID_ARGUMENTS" });
  for (const file of ["public/snapshot.json", "app/snapshot.json", ".next/snapshot.json", ".next-dev/snapshot.json"])
    assert.throws(() => validateOutputPath(file), { code: "PUBLIC_OUTPUT_FORBIDDEN" });
  assert.throws(() => validateOutputPath("snapshot.csv"), { code: "JSON_OUTPUT_REQUIRED" });
});

test("CLI publishes files atomically and requires explicit force to overwrite", t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "merchant-cli-test-"));
  const output = path.join(directory, "snapshot.json");
  t.after(() => { if (fs.existsSync(output)) fs.unlinkSync(output); fs.rmdirSync(directory); });
  writeSnapshotFile(output, '{"version":1}');
  assert.equal(fs.readFileSync(output, "utf8"), '{"version":1}');
  assert.throws(() => validateOutputPath(output), { code: "OUTPUT_EXISTS" });
  assert.throws(() => writeSnapshotFile(output, '{"version":2}'), { code: "EEXIST" });
  assert.equal(fs.readFileSync(output, "utf8"), '{"version":1}');
  writeSnapshotFile(output, '{"version":2}', true);
  assert.equal(fs.readFileSync(output, "utf8"), '{"version":2}');
  assert.deepEqual(fs.readdirSync(directory), ["snapshot.json"]);
});

test("CLI setup guidance is actionable and never includes upstream messages or metadata", () => {
  for (const [code, pattern] of [
    ["API_NOT_ENABLED", /Enable Merchant API.*project/],
    ["DEVELOPER_REGISTRATION_REQUIRED", /Complete Merchant API developer registration.*project/],
    ["ACCESS_DENIED", /Verify GOOGLE_MERCHANT_ACCOUNT_ID.*GOOGLE_MERCHANT_CLIENT_EMAIL.*Merchant Center account/],
  ]) {
    const message = formatRetrievalError({ code, message: "private-provider-secret", metadata: { token: "private-provider-secret" } });
    assert.match(message, new RegExp(`Merchant retrieval stopped: ${code}\\.`));
    assert.match(message, pattern);
    assert.match(message, /No complete output was saved/);
    assert.doesNotMatch(message, /private-provider-secret|metadata/);
  }
  for (const error of [new Error("private-provider-secret"), { code: "invalid\nprivate-provider-secret" }, null]) {
    assert.match(formatRetrievalError(error), /Merchant retrieval stopped: RETRIEVAL_FAILED\./);
    assert.doesNotMatch(formatRetrievalError(error), /private-provider-secret/);
  }
  assert.match(formatRetrievalError({ code: "AUTHENTICATION_FAILED", message: "private-provider-secret" }), /AUTHENTICATION_FAILED.*Check local configuration/);
});
