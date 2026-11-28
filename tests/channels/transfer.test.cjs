const test = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
const { parse } = require("csv-parse/browser/esm/sync");
const { load } = require("./helper.cjs");
const transfer = load("lib/channels/google-merchant/transfer.ts");
const drafts = load("lib/channels/google-merchant/drafts.ts");

const product = (id = "001", patch = {}) => ({
  name: `accounts/123/products/en~IN~${id}`, offerId: id, contentLanguage: "en", feedLabel: "IN", legacyLocal: false,
  title: `Card ${id}`, description: 'Wedding invitation, ivory\nWith "quoted" details and বাংলা text.',
  price: { amountMicros: "10000000", currencyCode: "INR" }, availability: "IN_STOCK", productTypes: ["Stationery > Cards"], googleProductCategory: "Greeting Cards",
  attributes: { brand: "", mpn: "", gtins: ["012345678905"], color: "", material: "", customLabels: ["", "", "", "", ""], sizes: [], pattern: "", ageGroup: "", gender: "", condition: "NEW" },
  link: `https://example.test/products/${id}`, imageLink: `https://example.test/images/${id}.jpg`, dataSource: "accounts/123/dataSources/5", destinations: [], issues: [], retrievedAt: "2026-11-28T00:00:00.000Z",
  mapping: { status: "matched", internalProductId: "00000000-0000-4000-8000-000000000001", designNumber: id, candidateIds: [], evidence: ["exact_product_url"] }, ...patch,
});
const csvFile = data => ({ name: "merchant.csv", data });
const writeCsv = rows => "\uFEFF" + rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
function editCsv(source, mutate) {
  const rows = parse(source, { bom: true });
  mutate(rows, key => rows[0].indexOf(key));
  return writeCsv(rows);
}
async function editWorkbook(bytes, mutate) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(bytes));
  const sheet = workbook.getWorksheet("Merchant products");
  const column = key => sheet.getRow(1).values.indexOf(key);
  mutate(sheet, column, workbook);
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

test("CSV exports selected identities and current/proposed fields; Unicode and multiline data round-trip", async () => {
  const p = product();
  const draft = drafts.createDraft(p, { ...drafts.getCurrentValues(p), title: "Proposed card" });
  const csv = transfer.exportMerchantCsv([p], { [p.name]: draft });
  assert.ok(csv.startsWith("\uFEFF"));
  const rows = parse(csv, { bom: true });
  assert.equal(rows[1][rows[0].indexOf("current_title")], "Card 001");
  assert.equal(rows[1][rows[0].indexOf("draft_title")], "Proposed card");
  assert.equal(rows[1][rows[0].indexOf("draft_gtin")], "012345678905");
  assert.equal(rows[1][rows[0].indexOf("current_description")], p.description);
  const preview = await transfer.previewMerchantImport(csvFile(csv), [p], { [p.name]: draft });
  assert.deepEqual({ accepted: preview.accepted.length, rejected: preview.rejected.length, unchanged: preview.unchanged }, { accepted: 0, rejected: 0, unchanged: 1 });
  assert.equal(p.title, "Card 001");
});

test("CSV preview validates edits and never mutates the snapshot or saves drafts", async () => {
  const p = product();
  const csv = editCsv(transfer.exportMerchantCsv([p]), (rows, col) => {
    rows[1][col("draft_title")] = "Better invitation title";
    rows[1][col("draft_custom_label_0")] = "Review November";
  });
  const result = await transfer.previewMerchantImport(csvFile(csv), [p]);
  assert.equal(result.accepted.length, 1);
  assert.deepEqual(result.accepted[0].changes, { title: "Better invitation title", customLabel0: "Review November" });
  assert.equal(p.title, "Card 001");
  assert.equal(result.accepted[0].draft.productName, p.name);
});

test("CSV formula protection is reversible without corrupting genuine apostrophes", async () => {
  for (const title of ["=HYPERLINK(\"https://evil.test\")", "+Sample", "-Sample", "@Sample", "  =SUM(1)", "'A literal apostrophe", "''Two apostrophes"]) {
    const p = product("001", { title });
    const csv = transfer.exportMerchantCsv([p]);
    const rows = parse(csv, { bom: true });
    const exported = rows[1][rows[0].indexOf("current_title")];
    assert.equal(exported, `'${title}`);
    const result = await transfer.previewMerchantImport(csvFile(csv), [p]);
    assert.equal(result.unchanged, 1);
    assert.equal(result.rejected.length, 0);
  }
});

test("every duplicate import identity is rejected rather than last-row-wins", async () => {
  const p = product();
  const csv = editCsv(transfer.exportMerchantCsv([p]), (rows, col) => { rows[1][col("draft_title")] = "Edited"; rows.push([...rows[1]]); });
  const result = await transfer.previewMerchantImport(csvFile(csv), [p]);
  assert.equal(result.accepted.length, 0);
  assert.equal(result.rejected.length, 2);
  assert.ok(result.rejected.every(row => row.errors.some(error => /Duplicate/.test(error))));
});

test("account, dimensions and local identity mismatches are rejected", async () => {
  const p = product();
  for (const column of ["merchant_account_id", "merchant_product_id", "offer_id", "feed_label", "content_language", "legacy_local", "internal_product_uuid", "design_number"]) {
    const csv = editCsv(transfer.exportMerchantCsv([p]), (rows, col) => { rows[1][col(column)] = "wrong"; rows[1][col("draft_title")] = "Edited"; });
    const result = await transfer.previewMerchantImport(csvFile(csv), [p]);
    assert.equal(result.accepted.length, 0, column);
    assert.equal(result.rejected.length, 1, column);
  }
});

test("unknown and stale products are rejected without creating or overwriting website products", async () => {
  const p = product();
  const csv = editCsv(transfer.exportMerchantCsv([p]), (rows, col) => { rows[1][col("draft_title")] = "Edited"; });
  assert.equal((await transfer.previewMerchantImport(csvFile(csv), [])).rejected.length, 1);
  const stale = await transfer.previewMerchantImport(csvFile(csv), [{ ...p, title: "Changed at Google" }]);
  assert.match(stale.rejected[0].errors.join(" "), /Current title differs/);
  const existingDraft = drafts.createDraft(p, { ...drafts.getCurrentValues(p), title: "Old proposal" });
  const newerProduct = { ...p, title: "New Google title" };
  const freshFileWithOldDraft = transfer.exportMerchantCsv([newerProduct], { [p.name]: existingDraft });
  const oldDraft = await transfer.previewMerchantImport(csvFile(freshFileWithOldDraft), [newerProduct], { [p.name]: existingDraft });
  assert.match(oldDraft.rejected[0].errors.join(" "), /older Google values/);
});

test("optional blank values reset drafts; omitted editable columns preserve unrelated draft fields", async () => {
  const p = product();
  const draft = drafts.createDraft(p, { ...drafts.getCurrentValues(p), brand: "Known brand" });
  const existing = { [p.name]: draft };
  const reset = editCsv(transfer.exportMerchantCsv([p], existing), (rows, col) => { rows[1][col("draft_brand")] = ""; });
  const result = await transfer.previewMerchantImport(csvFile(reset), [p], existing);
  assert.equal(result.accepted.length, 1);
  assert.equal(result.accepted[0].draft, null);
  const partial = editCsv(transfer.exportMerchantCsv([p], existing), (rows, col) => {
    rows[1][col("draft_title")] = "Updated title";
    const remove = rows[0].map((key, index) => key.startsWith("draft_") && key !== "draft_title" ? index : -1).filter(index => index >= 0).reverse();
    for (const row of rows) for (const index of remove) row.splice(index, 1);
  });
  const partialResult = await transfer.previewMerchantImport(csvFile(partial), [p], existing);
  assert.deepEqual(partialResult.accepted[0].changes, { title: "Updated title", brand: "Known brand" });
});

test("invalid draft field values and unknown data columns appear as rejected preview rows", async () => {
  const p = product();
  const csv = editCsv(transfer.exportMerchantCsv([p]), (rows, col) => {
    rows[1][col("draft_title")] = "x".repeat(151);
    rows[1][col("draft_gtin")] = "123";
  });
  const result = await transfer.previewMerchantImport(csvFile(csv), [p]);
  assert.match(result.rejected[0].errors.join(" "), /title.*exceeds/);
  assert.match(result.rejected[0].errors.join(" "), /GTIN/);
  const unknown = editCsv(transfer.exportMerchantCsv([p]), rows => { rows[0].push("website_price"); rows[1].push("1"); });
  assert.match((await transfer.previewMerchantImport(csvFile(unknown), [p])).rejected[0].errors.join(" "), /Unsupported column/);
});

test("malformed templates, encoding and transfer limits fail with actionable errors", async () => {
  const p = product();
  await assert.rejects(transfer.previewMerchantImport({ name: "data.csv", data: new Uint8Array([0xff, 0xfe, 0xfd]) }, [p]), /UTF-8/);
  await assert.rejects(transfer.previewMerchantImport({ name: "data.xls", data: "hello" }, [p]), /CSV or XLSX/);
  await assert.rejects(transfer.previewMerchantImport({ name: "data.csv", data: new Uint8Array(transfer.MAX_TRANSFER_BYTES + 1) }, [p]), /10 MB/);
  const malformed = editCsv(transfer.exportMerchantCsv([p]), rows => { rows[0][0] = "merchant_product_id"; });
  await assert.rejects(transfer.previewMerchantImport(csvFile(malformed), [p]), /distinct template/);
  const missing = editCsv(transfer.exportMerchantCsv([p]), rows => { for (const row of rows) row.splice(1, 1); });
  await assert.rejects(transfer.previewMerchantImport(csvFile(missing), [p]), /Required identity/);
  const unnamed = editCsv(transfer.exportMerchantCsv([p]), rows => { rows[0].push("", ""); rows[1].push("hidden data", ""); });
  await assert.rejects(transfer.previewMerchantImport(csvFile(unnamed), [p]), /without a header/);
  assert.throws(() => transfer.exportMerchantCsv([]), /Select between/);
  assert.throws(() => transfer.exportMerchantCsv([p, p]), /Duplicate Merchant/);
});

test("Excel exports text identifiers and values, not formulas, and round-trips editable fields", async () => {
  const p = product("001", { title: "=SUM(1)" });
  const output = await transfer.exportMerchantExcel([p]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(output));
  const sheet = workbook.getWorksheet("Merchant products");
  const column = key => sheet.getRow(1).values.indexOf(key);
  assert.equal(sheet.getRow(2).getCell(column("current_title")).type, ExcelJS.ValueType.String);
  assert.equal(sheet.getRow(2).getCell(column("draft_gtin")).value, "012345678905");
  const unchanged = await transfer.previewMerchantImport({ name: "merchant.xlsx", data: output }, [p]);
  assert.equal(unchanged.unchanged, 1);
  const edited = await editWorkbook(output, (data, col) => { data.getRow(2).getCell(col("draft_title")).value = "Edited workbook title"; });
  const preview = await transfer.previewMerchantImport({ name: "merchant.xlsx", data: edited }, [p]);
  assert.equal(preview.accepted[0].changes.title, "Edited workbook title");
});

test("Excel formulas, hyperlinks and numeric identifiers are rejected without evaluating them", async () => {
  const p = product();
  const output = await transfer.exportMerchantExcel([p]);
  for (const [key, value] of [["draft_title", { formula: 'HYPERLINK("https://evil.test")', result: "cached" }], ["draft_title", { text: "title", hyperlink: "https://evil.test" }], ["draft_gtin", 12345678905], ["offer_id", 1]]) {
    const edited = await editWorkbook(output, (sheet, col) => { sheet.getRow(2).getCell(col(key)).value = value; });
    const preview = await transfer.previewMerchantImport({ name: "merchant.xlsx", data: edited }, [p]);
    assert.equal(preview.accepted.length, 0);
    assert.equal(preview.rejected.length, 1);
  }
});

test("workbook ZIP size metadata is checked before decompression", async () => {
  const p = product();
  const output = await transfer.exportMerchantExcel([p]);
  const bytes = new Uint8Array(output);
  const view = new DataView(bytes.buffer);
  for (let offset = 0; offset < bytes.length - 46; offset++) {
    if (view.getUint32(offset, true) === 0x02014b50) { view.setUint32(offset + 24, 100 * 1024 * 1024, true); break; }
  }
  await assert.rejects(transfer.previewMerchantImport({ name: "merchant.xlsx", data: bytes }, [p]), /too large when expanded/);
});
