const assert = require("node:assert/strict");
const test = require("node:test");
const { load } = require("./helper.cjs");

const { normalizeMerchantProduct } = load("lib/channels/google-merchant/mapper.ts");
function snapshot(offerId = "card-1") {
  const time = "2026-11-28T10:00:00.000Z";
  return {
    account: { name: "accounts/123", accountId: "123", accountName: "Local account", timeZone: null, languageCode: "en" },
    products: [normalizeMerchantProduct({ name: `accounts/123/products/en~IN~${offerId}`, offerId, contentLanguage: "en", feedLabel: "IN", productAttributes: { title: "Card", description: "Retrieved description" } }, "123", time)],
    dataSources: [], lastSuccessAt: time, lastError: null, lastRun: { status: "complete", startedAt: time, completedAt: time },
  };
}

/** Small transaction double: writes commit together only on transaction completion. */
function memoryStorage(t) {
  const previous = Object.getOwnPropertyDescriptor(global, "indexedDB");
  const state = { records: new Map(), opened: [], stores: [], closes: 0, failWrites: false, cancelAfterPut: null };
  let created = false;
  const db = {
    createObjectStore(name) { state.stores.push(name); return {}; },
    close() { state.closes++; },
    transaction(name, mode) {
      assert.equal(name, "imports");
      let aborted = false;
      let scheduled = false;
      const writes = [];
      const transaction = {
        abort() { aborted = true; queueMicrotask(() => transaction.onabort?.()); },
        objectStore() {
          const finish = () => {
            if (scheduled) return;
            scheduled = true;
            queueMicrotask(() => {
              if (aborted) { transaction.onabort?.(); return; }
              if (mode === "readwrite" && state.failWrites) { transaction.onerror?.(); return; }
              for (const [key, value] of writes) { if (value === null) state.records.delete(key); else state.records.set(key, value); }
              transaction.oncomplete?.();
            });
          };
          return {
            get(key) { const request = { result: structuredClone(state.records.get(key)) }; finish(); return request; },
            put(value, key) { writes.push([key, structuredClone(value)]); finish(); state.cancelAfterPut?.(); },
            delete(key) { writes.push([key, null]); finish(); },
          };
        },
      };
      return transaction;
    },
  };
  Object.defineProperty(global, "indexedDB", { configurable: true, value: {
    open(name, version) {
      state.opened.push([name, version]);
      const request = { result: db };
      queueMicrotask(() => { if (!created) { created = true; request.onupgradeneeded?.(); } request.onsuccess?.(); });
      return request;
    },
  } });
  t.after(() => { if (previous) Object.defineProperty(global, "indexedDB", previous); else delete global.indexedDB; });
  return state;
}

test("snapshot storage saves, validates, restores and clears only its separate local database", async t => {
  const state = memoryStorage(t);
  const store = load("lib/channels/google-merchant/snapshot-store.ts");
  assert.equal(await store.loadRememberedSnapshot(), null);
  const original = snapshot();
  await store.saveRememberedSnapshot(original);
  original.products[0].title = "Unsaved mutation";
  const restored = await store.loadRememberedSnapshot();
  assert.equal(restored.products[0].title, "Card");
  assert.equal(restored.account.accountId, "123");
  await store.clearRememberedSnapshot();
  assert.equal(await store.loadRememberedSnapshot(), null);
  assert.deepEqual(state.stores, ["imports"]);
  assert.ok(state.opened.every(([name, version]) => name === "beyond-invitation-merchant-snapshots" && version === 1));
  assert.equal(state.closes, state.opened.length);
});

test("invalid or corrupted snapshots are rejected without replacing previous browser data", async t => {
  const state = memoryStorage(t);
  const store = load("lib/channels/google-merchant/snapshot-store.ts");
  const invalid = snapshot(); invalid.lastRun.status = "incomplete";
  await assert.rejects(store.saveRememberedSnapshot(invalid), /valid complete Merchant snapshot/);
  assert.equal(state.opened.length, 0);
  state.records.set("last-import", { snapshot: "broken" });
  await assert.rejects(store.loadRememberedSnapshot(), /remembered retrieval file is invalid/);
  assert.deepEqual(state.records.get("last-import"), { snapshot: "broken" });
});

test("failed writes retain the previous committed retrieval and report storage failure", async t => {
  const state = memoryStorage(t);
  const store = load("lib/channels/google-merchant/snapshot-store.ts");
  await store.saveRememberedSnapshot(snapshot("previous"));
  state.failWrites = true;
  await assert.rejects(store.saveRememberedSnapshot(snapshot("replacement")), /could not be changed/);
  await assert.rejects(store.clearRememberedSnapshot(), /could not be changed/);
  assert.equal((await store.loadRememberedSnapshot()).products[0].offerId, "previous");
});

test("cancelled imports do not replace a remembered snapshot", async t => {
  const state = memoryStorage(t);
  const store = load("lib/channels/google-merchant/snapshot-store.ts");
  await store.saveRememberedSnapshot(snapshot("previous"));
  const controller = new AbortController();
  state.cancelAfterPut = () => controller.abort();
  await assert.rejects(store.saveRememberedSnapshot(snapshot("cancelled"), controller.signal), /could not be changed/);
  assert.equal((await store.loadRememberedSnapshot()).products[0].offerId, "previous");
  const openCount = state.opened.length;
  await assert.rejects(store.clearRememberedSnapshot(controller.signal), { name: "AbortError" });
  assert.equal(state.opened.length, openCount);
});

test("missing IndexedDB is reported honestly instead of silently claiming persistence", async () => {
  const store = load("lib/channels/google-merchant/snapshot-store.ts");
  await assert.rejects(store.loadRememberedSnapshot(), /storage is unavailable/);
  await assert.rejects(store.saveRememberedSnapshot(snapshot()), /storage is unavailable/);
  await assert.rejects(store.clearRememberedSnapshot(), /storage is unavailable/);
});
