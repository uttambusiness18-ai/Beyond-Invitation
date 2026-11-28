const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./helper.cjs");

const empty = { account: null, dataSources: null, products: null, lastSuccessAt: null, lastError: null, lastRun: null };
const product = index => ({
  name: `accounts/123/products/en~IN~offer-${index}`, offerId: `offer-${index}`, contentLanguage: "en", feedLabel: "IN", legacyLocal: false,
  title: `Card design ${index}`, description: `Description ${index}`, price: { amountMicros: "12500000", currencyCode: "INR" }, availability: "in_stock",
  productTypes: ["Wedding cards"], googleProductCategory: index === 0 ? "Greeting Cards" : "Invitations", link: `https://example.test/products/${index}`, imageLink: `https://example.test/image-${index}.jpg`, dataSource: "accounts/123/dataSources/456",
  destinations: index === 0 ? [{ reportingContext: "SHOPPING_ADS", approvedCountries: ["IN"], pendingCountries: ["GB"], disapprovedCountries: ["US"] }] : [],
  issues: index === 0 ? [{ code: "image_warning", severity: "DEMOTED", reportingContext: "SHOPPING_ADS", description: "Review image", detail: "Image detail", documentation: null, applicableCountries: ["US"], attribute: "image_link" }] : [],
  retrievedAt: "2026-11-28T00:00:00.000Z", mapping: { status: index === 0 ? "ambiguous" : "unmatched", internalProductId: null, designNumber: null, evidence: [], candidateIds: index === 0 ? ["a", "b"] : [] },
});

async function render(t, data, { storedDrafts = {}, saveError = null, transfer = {}, snapshotStore = { value: null }, request, strictMode = false } = {}) {
  if (data.mode === "mock" && !data.snapshot.account) data = { ...data, snapshot: { ...data.snapshot, account: { name: "accounts/123", accountId: "123", accountName: "Sample test account", timeZone: null, languageCode: "en" } } };
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://example.test/admin/channels/google-merchant" });
  const originals = new Map();
  for (const [name, value] of Object.entries({ window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const previousFetch = global.fetch;
  const fetches = [];
  const saves = [];
  const loads = [];
  global.fetch = async (url, options) => { fetches.push([url, options]); return request ? request(url, options, fetches.length) : Response.json(data); };
  const css = { __esModule: true, default: new Proxy({}, { get: (_target, name) => String(name) }) };
  const Dashboard = load("components/admin/GoogleMerchantDashboard.tsx", {
    "next/link": props => React.createElement("a", props),
    "next/image": ({ unoptimized, priority, ...props }) => React.createElement("img", props),
    "./ItemDashboard.module.css": css,
    "./GoogleMerchantDashboard.module.css": css,
    "@/lib/channels/google-merchant/draft-store": {
      loadDrafts: async scope => { loads.push(scope); return storedDrafts; },
      saveDrafts: async (scope, changes) => { saves.push({ scope, changes }); if (saveError) throw new Error(saveError); },
    },
    "@/lib/channels/google-merchant/transfer": transfer,
    "@/lib/channels/google-merchant/snapshot-store": {
      loadRememberedSnapshot: async () => { snapshotStore.loads = (snapshotStore.loads ?? 0) + 1; if (snapshotStore.loadError) throw new Error(snapshotStore.loadError); return snapshotStore.read ? snapshotStore.read() : snapshotStore.value; },
      saveRememberedSnapshot: async snapshot => { snapshotStore.saves = (snapshotStore.saves ?? 0) + 1; if (snapshotStore.saveError) throw new Error(snapshotStore.saveError); snapshotStore.value = snapshot; },
      clearRememberedSnapshot: async () => { snapshotStore.clears = (snapshotStore.clears ?? 0) + 1; if (snapshotStore.clearError) throw new Error(snapshotStore.clearError); snapshotStore.value = null; },
    },
  }).default;
  const { createRoot } = require("react-dom/client");
  const root = createRoot(dom.window.document.getElementById("root"));
  let closed = false;
  const unmount = async () => {
    if (closed) return;
    closed = true;
    await React.act(async () => root.unmount());
    global.fetch = previousFetch;
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
    dom.window.close();
  };
  t.after(unmount);
  await React.act(async () => root.render(strictMode ? React.createElement(React.StrictMode, null, React.createElement(Dashboard)) : React.createElement(Dashboard)));
  const document = dom.window.document;
  const listing = () => document.querySelector('[aria-label="Merchant product listing"]');
  const click = async element => React.act(async () => element.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })));
  const select = async (label, value) => {
    const element = [...document.querySelectorAll("label")].find(node => node.firstChild.textContent === label).querySelector("select");
    await React.act(async () => { element.value = value; element.dispatchEvent(new dom.window.Event("change", { bubbles: true })); });
  };
  const input = async (element, value) => {
    const prototype = element.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
    await React.act(async () => { Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value); element.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
  };
  const button = (text, root = document) => [...root.querySelectorAll("button")].find(node => node.textContent === text || node.textContent.startsWith(text));
  dom.window.confirm = () => true;
  return { document, listing, click, select, input, button, fetches, saves, loads, dom, unmount, snapshotStore };
}

test("dashboard renders unavailable counts separately from a verified empty snapshot", async t => {
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "not_configured", snapshot: empty });
  const statistics = h.document.querySelector('[aria-label="Product statistics"]');
  assert.equal(statistics.querySelectorAll("strong").length, 8);
  assert.ok([...statistics.querySelectorAll("strong")].every(value => value.textContent === "Unavailable"));
  assert.match(h.listing().textContent, /unavailable until a complete retrieval/);
  assert.equal(h.fetches.length, 1);
  assert.equal(h.fetches[0][1].method, "GET");
});

test("initial loading is distinct from a settled workspace with unavailable data", async t => {
  let finishRequest;
  const h = await render(t, {}, { request: () => new Promise(resolve => { finishRequest = resolve; }) });
  assert.ok([...h.document.querySelectorAll('[aria-label="Product statistics"] strong')].every(value => value.textContent === "Loading…"));
  assert.ok([...h.document.querySelectorAll('[aria-label="Connection and retrieval status"] strong')].every(value => value.textContent === "Loading…"));
  assert.match(h.listing().textContent, /Loading Merchant products/);
  assert.doesNotMatch(h.listing().textContent, /Products are unavailable/);
  await React.act(async () => finishRequest(Response.json({ mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty })));
  assert.ok([...h.document.querySelectorAll('[aria-label="Product statistics"] strong')].every(value => value.textContent === "Unavailable"));
  assert.match(h.listing().textContent, /Products are unavailable/);
  assert.doesNotMatch(h.listing().textContent, /Loading Merchant products/);
});

test("mock dashboard labels every product view, preserves conflicting country eligibility and shows zero honestly", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, dataSources: [], products: [product(0)] } });
  assert.match(h.document.body.textContent, /LOCAL MOCK DATA/);
  assert.equal(h.listing().querySelector("tbody img").getAttribute("src"), "https://example.test/image-0.jpg");
  assert.match(h.listing().querySelector("tbody").textContent, /approved, disapproved, pending/);
  const stats = [...h.document.querySelectorAll('[aria-label="Product statistics"] > div')];
  assert.equal(stats.find(node => node.textContent.startsWith("Unmatched")).querySelector("strong").textContent, "0");
  await h.click(h.listing().querySelector("tbody button"));
  const detail = h.document.querySelector('[aria-label="Details for offer-0"]');
  assert.match(detail.textContent, /SHOPPING_ADS/);
  assert.deepEqual([...detail.querySelectorAll("tbody td")].map(node => node.textContent), ["SHOPPING_ADS", "IN", "US", "GB"]);
  assert.match(detail.textContent, /Legacy local identityNo/);
  assert.match(detail.textContent, /No automatic reassignment was made/);
  assert.match(h.document.body.textContent, /LOCAL MOCK DATA/);
  assert.equal(h.fetches.length, 1);
});

test("listing pagination and combined eligibility, issue, category and matching filters use the full snapshot", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: Array.from({ length: 23 }, (_, index) => product(index)) } });
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 20);
  await h.click([...h.listing().querySelectorAll("button")].find(node => node.textContent === "Next"));
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 3);
  assert.match(h.listing().textContent, /Page 2 of 2/);
  await h.select("Eligibility", "disapproved");
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 1);
  assert.match(h.listing().textContent, /Page 1 of 1/);
  await h.select("Issues", "with");
  await h.select("Google category", "Greeting Cards");
  await h.select("Website match", "ambiguous");
  assert.match(h.listing().querySelector("tbody").textContent, /offer-0/);
  await h.select("Website match", "matched");
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 0);
  assert.match(h.listing().textContent, /No products match these filters/);
  for (const label of ["Eligibility", "Issues", "Google category", "Website match"]) await h.select(label, "all");
  const search = h.document.querySelector('input[type="search"]');
  await React.act(async () => {
    Object.getOwnPropertyDescriptor(h.dom.window.HTMLInputElement.prototype, "value").set.call(search, "Card design 22");
    search.dispatchEvent(new h.dom.window.Event("input", { bubbles: true }));
  });
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 1);
  assert.match(h.listing().querySelector("tbody").textContent, /offer-22/);
  assert.equal(h.fetches.length, 1);
});

test("verified empty result displays zero product counts", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [], dataSources: [] } });
  assert.ok([...h.document.querySelectorAll('[aria-label="Product statistics"] strong')].every(value => value.textContent === "0"));
  assert.match(h.listing().textContent, /0 matching product/);
});

test("individual editor compares current and proposed values, saves locally and filters edited products", async t => {
  const item = product(0);
  const original = structuredClone(item);
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [item, product(1)] } });
  await h.click(h.listing().querySelector("tbody button"));
  const editor = h.document.querySelector('[aria-label="Edit offer-0"]');
  assert.match(editor.textContent, /Current Google Merchant value/);
  assert.match(editor.textContent, /Card design 0/);
  await h.input(editor.querySelector("#merchant-edit-title"), "Ivory invitation draft");
  assert.equal(h.saves.length, 0);
  await h.click(h.button("Save draft", editor));
  assert.equal(h.saves.length, 1);
  assert.equal(h.saves[0].scope, "mock:123");
  assert.equal(h.saves[0].changes[item.name].changes.title, "Ivory invitation draft");
  assert.deepEqual(item, original);
  assert.match(h.listing().textContent, /Draft edited/);
  assert.match(h.document.body.textContent, /Saved 1 local draft update/);
  await h.select("Optimization", "edited");
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 1);
  await h.select("Optimization", "unchanged");
  assert.equal(h.listing().querySelectorAll("tbody tr").length, 1);
  assert.match(h.listing().querySelector("tbody").textContent, /offer-1/);
});

test("invalid identifiers never save and discard restores the last saved proposal", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [product(0)] } });
  await h.click(h.listing().querySelector("tbody button"));
  const editor = h.document.querySelector('[aria-label="Edit offer-0"]');
  await h.input(editor.querySelector("#merchant-edit-gtin"), "123");
  await h.click(h.button("Save draft", editor));
  assert.equal(h.saves.length, 0);
  assert.match(editor.textContent, /manufacturer-assigned GTINs/);
  await h.click(h.button("Discard unsaved edits", editor));
  assert.equal(editor.querySelector("#merchant-edit-gtin").value, "");
  assert.equal(editor.querySelectorAll('[role="alert"]').length, 0);
});

test("bulk selection spans pages and preview precedes a single atomic local save", async t => {
  const items = Array.from({ length: 23 }, (_, index) => product(index));
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: items } });
  await h.click(h.button("Select all 23 filtered"));
  await h.click(h.button("Bulk edit selected"));
  const bulk = h.document.querySelector('[aria-label="Bulk editor"]');
  await h.input(bulk.querySelector("textarea"), "Premium ");
  await h.click(h.button("Preview bulk changes", bulk));
  const preview = h.document.querySelector('[aria-label="Bulk change preview"]');
  assert.match(preview.textContent, /23 product\(s\) affected/);
  assert.equal(h.saves.length, 0);
  await h.click(h.button("Apply 23 accepted", preview));
  assert.equal(h.saves.length, 1);
  assert.equal(Object.keys(h.saves[0].changes).length, 23);
  assert.equal(h.saves[0].changes[items[22].name].changes.title, "Premium Card design 22");
  assert.equal(h.document.querySelector('[aria-label="Bulk editor"]'), null);
  assert.match(h.listing().querySelector("tbody").textContent, /Premium Card design/);
});

test("sorting and column visibility change table presentation without changing products", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [product(0), product(1), product(2)] } });
  await h.click(h.document.querySelector('[aria-label="Toggle sort direction"]'));
  assert.match(h.listing().querySelector("tbody tr").textContent, /Card design 2/);
  const label = [...h.document.querySelectorAll("label")].find(node => node.textContent === "Description" && node.querySelector('input[type="checkbox"]'));
  await h.click(label.querySelector("input"));
  assert.ok(![...h.listing().querySelectorAll("thead th")].some(node => node.textContent === "Description"));
  assert.equal(h.saves.length, 0);
});

test("storage failures leave proposed editor values visible and do not claim success", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [product(0)] } }, { saveError: "Browser storage is full." });
  await h.click(h.listing().querySelector("tbody button"));
  const editor = h.document.querySelector('[aria-label="Edit offer-0"]');
  await h.input(editor.querySelector("#merchant-edit-title"), "Unsaved new title");
  await h.click(h.button("Save draft", editor));
  assert.match(h.document.querySelector('[role="alert"]').textContent, /storage is full/);
  assert.equal(editor.querySelector("#merchant-edit-title").value, "Unsaved new title");
  assert.doesNotMatch(h.listing().textContent, /Draft edited/);
  assert.doesNotMatch(h.document.body.textContent, /Saved 1 local draft/);
});

test("changing products prompts before losing unsaved editor values", async t => {
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [product(0), product(1)] } });
  const rows = h.listing().querySelectorAll("tbody tr");
  await h.click(rows[0].querySelector("button"));
  await h.input(h.document.querySelector("#merchant-edit-title"), "Keep this unsaved title");
  let confirmations = 0;
  h.dom.window.confirm = () => { confirmations++; return false; };
  await h.click(rows[1].querySelector("button"));
  assert.equal(confirmations, 1);
  assert.ok(h.document.querySelector('[aria-label="Edit offer-0"]'));
  assert.equal(h.document.querySelector("#merchant-edit-title").value, "Keep this unsaved title");
});

test("spreadsheet import previews accepted and rejected rows before applying local drafts", async t => {
  const item = product(0);
  const { createDraft, getCurrentValues } = load("lib/channels/google-merchant/drafts.ts");
  const draft = createDraft(item, { ...getCurrentValues(item), brand: "Verified brand" });
  const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products: [item] } }, { transfer: {
    previewMerchantImport: async () => ({ accepted: [{ row: 2, productName: item.name, changes: draft.changes, draft }], rejected: [{ row: 3, productName: "unknown-offer", errors: ["Unknown Merchant identity"] }], unchanged: 0, total: 2 }),
  } });
  const upload = h.document.querySelector('[aria-label="Import edited Merchant spreadsheet"]');
  Object.defineProperty(upload, "files", { configurable: true, value: [{ name: "drafts.csv", size: 10, arrayBuffer: async () => new ArrayBuffer(10) }] });
  await React.act(async () => upload.dispatchEvent(new h.dom.window.Event("change", { bubbles: true })));
  const preview = h.document.querySelector('[aria-label="Spreadsheet import preview"]');
  assert.match(preview.textContent, /1 product\(s\) affected/);
  assert.match(preview.textContent, /Unknown Merchant identity/);
  assert.equal(h.saves.length, 0);
  await h.click(h.button("Apply 1 accepted", preview));
  assert.equal(h.saves.length, 1);
  assert.equal(h.saves[0].changes[item.name].changes.brand, "Verified brand");
  assert.equal(h.document.querySelector('[aria-label="Spreadsheet import preview"]'), null);
});

test("public file workspace opens without a login prompt and keeps retrieval unavailable", async t => {
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty });
  assert.match(h.document.body.textContent, /Local file workspace/);
  assert.match(h.document.body.textContent, /Open a retrieval file to review products and edit drafts\. Files and drafts stay in this browser\./);
  assert.doesNotMatch(h.document.body.textContent, /sign in|administrator login|mock mode/i);
  assert.equal(h.document.querySelector('a[href*="sign-in"]'), null);
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.equal(h.button("Open retrieval file").disabled, false);
  assert.equal(h.button("Retrieve from Google"), undefined);
  assert.ok([...h.document.querySelectorAll('[aria-label="Product statistics"] strong')].every(value => value.textContent === "Unavailable"));
  assert.deepEqual(h.loads, []);
  assert.deepEqual(h.saves, []);
});

test("public file workspace imports a complete local snapshot and saves a draft without another HTTP request", async t => {
  const item = product(1);
  const account = { name: "accounts/123", accountId: "123", accountName: "Imported account", timeZone: null, languageCode: "en" };
  const timestamp = "2026-11-28T10:00:00.000Z";
  const envelope = {
    format: "beyond-invitation-merchant-snapshot", version: 1, mode: "live",
    snapshot: { ...empty, account, products: [item], dataSources: [], lastSuccessAt: timestamp, lastRun: { status: "complete", startedAt: timestamp, completedAt: timestamp } },
  };
  const fileText = JSON.stringify(envelope);
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty });
  const upload = h.document.querySelector('[aria-label="Open Merchant retrieval JSON"]');
  Object.defineProperty(upload, "files", { configurable: true, value: [{ name: "retrieval.json", size: fileText.length, text: async () => fileText }] });
  await React.act(async () => upload.dispatchEvent(new h.dom.window.Event("change", { bubbles: true })));
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.match(h.document.body.textContent, /LOCAL RETRIEVAL FILE/);
  assert.match(h.document.body.textContent, /Imported account/);
  assert.match(h.listing().textContent, /Card design 1/);
  assert.deepEqual(h.loads, ["live:123"]);
  assert.equal(h.button("Retrieve from Google"), undefined);
  await h.click(h.listing().querySelector("tbody button"));
  const editor = h.document.querySelector('[aria-label="Edit offer-1"]');
  await h.input(editor.querySelector("#merchant-edit-title"), "Locally edited invitation");
  await h.click(h.button("Save draft", editor));
  assert.equal(h.saves.length, 1);
  assert.equal(h.saves[0].scope, "live:123");
  assert.equal(h.saves[0].changes[item.name].changes.title, "Locally edited invitation");
  assert.equal(h.fetches.length, 1);
  assert.equal(h.fetches[0][1].method, "GET");
  assert.equal(item.title, "Card design 1");
});

function completeSnapshot(index = 1) {
  const timestamp = "2026-11-28T10:00:00.000Z";
  return { ...empty, account: { name: "accounts/123", accountId: "123", accountName: "Remembered account", timeZone: null, languageCode: "en" }, products: [product(index)], dataSources: [], lastSuccessAt: timestamp, lastRun: { status: "complete", startedAt: timestamp, completedAt: timestamp } };
}

async function openRetrieval(h, snapshot) {
  const text = JSON.stringify({ format: "beyond-invitation-merchant-snapshot", version: 1, mode: "live", snapshot });
  const upload = h.document.querySelector('[aria-label="Open Merchant retrieval JSON"]');
  Object.defineProperty(upload, "files", { configurable: true, value: [{ name: "retrieval.json", size: text.length, text: async () => text }] });
  await React.act(async () => upload.dispatchEvent(new h.dom.window.Event("change", { bubbles: true })));
}

test("imported retrieval is remembered locally and restored after a fresh mount", async t => {
  const snapshotStore = { value: null };
  const response = { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty };
  const first = await render(t, response, { snapshotStore });
  await openRetrieval(first, completeSnapshot());
  assert.match(first.document.body.textContent, /Opened and remembered/);
  assert.equal(snapshotStore.saves, 1);
  assert.equal(snapshotStore.value.account.accountId, "123");
  await first.unmount();
  const second = await render(t, response, { snapshotStore });
  assert.match(second.document.body.textContent, /Restored the last imported retrieval/);
  assert.match(second.listing().textContent, /Card design 1/);
  assert.match(second.document.body.textContent, /LOCAL RETRIEVAL FILE/);
  assert.equal(second.fetches.length, 1);
  assert.deepEqual(second.loads, ["live:123"]);
  assert.equal(second.button("Retrieve from Google"), undefined);
});

test("forget is a separate confirmed action that removes the file without deleting drafts or immediately restoring it", async t => {
  const snapshotStore = { value: completeSnapshot() };
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore });
  assert.match(h.listing().textContent, /Card design 1/);
  assert.equal(h.button("Return to configured data"), undefined);
  assert.ok(h.button("Forget imported snapshot").closest("details"));
  let confirmations = 0;
  h.dom.window.confirm = () => { confirmations++; return false; };
  await h.click(h.button("Forget imported snapshot"));
  assert.equal(snapshotStore.clears ?? 0, 0);
  assert.match(h.listing().textContent, /Card design 1/);
  h.dom.window.confirm = () => { confirmations++; return true; };
  await h.click(h.button("Forget imported snapshot"));
  assert.equal(confirmations, 2);
  assert.equal(snapshotStore.value, null);
  assert.equal(snapshotStore.clears, 1);
  assert.equal(snapshotStore.loads, 1);
  assert.deepEqual(h.saves, []);
  assert.equal(h.fetches.length, 1);
  assert.match(h.document.body.textContent, /Your saved drafts remain/);
  assert.match(h.document.body.textContent, /Local file workspace/);
  assert.doesNotMatch(h.document.body.textContent, /LOCAL RETRIEVAL FILE/);
});

test("failed snapshot persistence retains tab data with an honest refresh warning", async t => {
  const snapshotStore = { value: null, saveError: "Quota exceeded" };
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore });
  await openRetrieval(h, completeSnapshot());
  assert.match(h.listing().textContent, /Card design 1/);
  assert.match(h.document.querySelector('[role="alert"]').textContent, /could not be remembered.*reopen the file after refreshing/);
  assert.doesNotMatch(h.document.body.textContent, /Opened and remembered/);
  assert.equal(snapshotStore.value, null);
  assert.equal(h.listing().querySelector("tbody button").disabled, false);
});

test("available server and mock snapshots take priority over a remembered import, including verified zero", async t => {
  for (const products of [[product(2)], []]) {
    const snapshotStore = { value: completeSnapshot() };
    const h = await render(t, { mode: "mock", retrievalEnabled: false, connectionStatus: "local_mock", snapshot: { ...empty, products, dataSources: [] } }, { snapshotStore });
    assert.equal(snapshotStore.loads, 1);
    assert.match(h.document.body.textContent, /LOCAL MOCK DATA/);
    assert.doesNotMatch(h.document.body.textContent, /LOCAL RETRIEVAL FILE/);
    assert.equal(h.listing().querySelectorAll("tbody tr").length, products.length);
    assert.equal(snapshotStore.value.products[0].offerId, "offer-1");
    await h.unmount();
  }
});

test("a late remembered read cannot replace a newly imported retrieval", async t => {
  let finishRestore;
  const snapshotStore = { value: null, read: () => new Promise(resolve => { finishRestore = resolve; }) };
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore });
  await openRetrieval(h, completeSnapshot(2));
  await React.act(async () => finishRestore(completeSnapshot(1)));
  assert.match(h.listing().textContent, /Card design 2/);
  assert.doesNotMatch(h.listing().textContent, /Card design 1/);
  assert.equal(snapshotStore.value.products[0].offerId, "offer-2");
});

test("Refresh snapshot preserves the imported file and drafts across a fresh mount", async t => {
  const snapshot = completeSnapshot();
  const { createDraft, getCurrentValues } = load("lib/channels/google-merchant/drafts.ts");
  const item = snapshot.products[0];
  const storedDrafts = { [item.name]: createDraft(item, { ...getCurrentValues(item), title: "Preserved local draft" }) };
  const snapshotStore = { value: null };
  const response = { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty };
  const first = await render(t, response, { snapshotStore, storedDrafts });
  await openRetrieval(first, snapshot);
  let confirmations = 0;
  first.dom.window.confirm = () => { confirmations++; return true; };
  await first.click(first.button("Refresh snapshot"));
  assert.equal(confirmations, 0);
  assert.equal(snapshotStore.clears ?? 0, 0);
  assert.equal(snapshotStore.value.products[0].offerId, item.offerId);
  assert.match(first.listing().textContent, /Preserved local draft/);
  assert.deepEqual(first.saves, []);
  await first.unmount();
  const second = await render(t, response, { snapshotStore, storedDrafts });
  assert.match(second.listing().textContent, /Preserved local draft/);
  assert.match(second.document.body.textContent, /Restored the last imported retrieval/);
  assert.deepEqual(second.saves, []);
});

test("network, HTTP, unreadable and malformed responses retain a remembered retrieval with an honest warning", async t => {
  const requests = [
    async () => { throw new Error("Network unavailable"); },
    async () => Response.json({ error: "Server unavailable" }, { status: 500 }),
    async () => new Response("<!doctype html><title>Unavailable</title>", { status: 500 }),
    async () => Response.json({ mode: "live", snapshot: {} }),
  ];
  for (const request of requests) {
    const snapshotStore = { value: completeSnapshot() };
    const h = await render(t, {}, { snapshotStore, request });
    assert.match(h.listing().textContent, /Card design 1/);
    assert.match(h.document.querySelector('[role="alert"]').textContent, /Configured data could not be refreshed\. Showing the imported retrieval instead/);
    assert.doesNotMatch(h.document.body.textContent, /Unexpected token|<!doctype/);
    assert.equal(snapshotStore.clears ?? 0, 0);
    assert.equal(h.button("Refresh snapshot").disabled, false);
    await h.unmount();
  }
});

test("a failed request without a remembered import shows unavailable counts and an actionable error", async t => {
  const h = await render(t, {}, { request: async () => { throw new Error("Network unavailable"); } });
  assert.ok([...h.document.querySelectorAll('[aria-label="Product statistics"] strong')].every(value => value.textContent === "Unavailable"));
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Network unavailable/);
  assert.doesNotMatch(h.document.body.textContent, /Restored|Showing the imported retrieval/);
  assert.equal(h.button("Open retrieval file").disabled, false);
});

test("remembered products display while a slow request is pending, then authoritative server products take priority", async t => {
  let finishRequest;
  const h = await render(t, {}, { snapshotStore: { value: completeSnapshot() }, request: () => new Promise(resolve => { finishRequest = resolve; }) });
  assert.match(h.listing().textContent, /Card design 1/);
  assert.match(h.document.body.textContent, /Loading Merchant information/);
  const server = { mode: "live", retrievalEnabled: false, connectionStatus: "snapshot_available", snapshot: completeSnapshot(2) };
  await React.act(async () => finishRequest(Response.json(server)));
  assert.match(h.listing().textContent, /Card design 2/);
  assert.doesNotMatch(h.listing().textContent, /Card design 1/);
  assert.doesNotMatch(h.document.body.textContent, /LOCAL RETRIEVAL FILE/);
});

function captureRequestTimeouts(t) {
  const originalSetTimeout = global.setTimeout;
  const originalClearTimeout = global.clearTimeout;
  const pending = new Map();
  global.setTimeout = (callback, delay, ...args) => {
    const handle = originalSetTimeout(callback, delay, ...args);
    if (delay === 20_000 || delay === 60_000) pending.set(handle, () => callback(...args));
    return handle;
  };
  global.clearTimeout = handle => { pending.delete(handle); originalClearTimeout(handle); };
  t.after(() => { for (const handle of pending.keys()) originalClearTimeout(handle); global.setTimeout = originalSetTimeout; global.clearTimeout = originalClearTimeout; });
  return { pending, expire: () => { for (const [handle, callback] of pending) { global.clearTimeout(handle); callback(); } } };
}

test("a hung request times out without hiding the immediately restored file", async t => {
  const timer = captureRequestTimeouts(t);
  const h = await render(t, {}, { snapshotStore: { value: completeSnapshot() }, request: (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("Aborted")), { once: true })) });
  assert.match(h.listing().textContent, /Card design 1/);
  assert.equal(timer.pending.size, 1);
  await React.act(async () => timer.expire());
  assert.match(h.listing().textContent, /Card design 1/);
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Showing the imported retrieval instead.*request took too long/);
  assert.equal(h.button("Refresh snapshot").disabled, false);
});

test("the network timeout ends before a delayed local read completes", async t => {
  const timer = captureRequestTimeouts(t);
  let finishRead;
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore: { read: () => new Promise(resolve => { finishRead = resolve; }) } });
  assert.equal(timer.pending.size, 0);
  await React.act(async () => finishRead(completeSnapshot()));
  assert.match(h.listing().textContent, /Card design 1/);
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.equal(h.button("Refresh snapshot").disabled, false);
});

test("a late server response cannot replace a newer manually imported retrieval", async t => {
  let finishRequest;
  const h = await render(t, {}, { request: () => new Promise(resolve => { finishRequest = resolve; }) });
  await openRetrieval(h, completeSnapshot(2));
  await React.act(async () => finishRequest(Response.json({ mode: "live", retrievalEnabled: false, connectionStatus: "snapshot_available", snapshot: completeSnapshot(1) })));
  assert.match(h.listing().textContent, /Card design 2/);
  assert.doesNotMatch(h.listing().textContent, /Card design 1/);
  assert.match(h.document.body.textContent, /LOCAL RETRIEVAL FILE/);
});

test("StrictMode restores safely and refreshes without deleting the remembered file", async t => {
  const snapshotStore = { value: completeSnapshot() };
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore, strictMode: true });
  assert.equal(h.fetches.length, 2);
  assert.match(h.listing().textContent, /Card design 1/);
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  await h.click(h.button("Refresh snapshot"));
  assert.equal(snapshotStore.clears ?? 0, 0);
  assert.match(h.listing().textContent, /Card design 1/);
});

test("a failed explicit forget retains the current retrieval and saved drafts", async t => {
  const snapshotStore = { value: completeSnapshot(), clearError: "Storage unavailable" };
  const h = await render(t, { mode: "disabled", retrievalEnabled: false, connectionStatus: "file_workspace", snapshot: empty }, { snapshotStore });
  await h.click(h.button("Forget imported snapshot"));
  assert.match(h.listing().textContent, /Card design 1/);
  assert.match(h.document.querySelector('[role="alert"]').textContent, /could not be forgotten.*still open/);
  assert.equal(snapshotStore.value.products.length, 1);
  assert.deepEqual(h.saves, []);
  assert.equal(h.fetches.length, 1);
});
