import { EDITABLE_FIELDS, validateDraftChanges, type MerchantDraft } from "./drafts";

const DATABASE = "beyond-invitation-merchant-drafts";
const STORE = "drafts";
interface StoredDraft { key: [string, string]; scope: string; draft: MerchantDraft }

function accountOf(scope: string): string {
  const match = /^(mock|live):(\d{1,30})$/.exec(scope);
  if (!match) throw new Error("Invalid draft workspace. Reload the Merchant snapshot.");
  return match[2];
}

function validDraft(draft: MerchantDraft, scope: string, name: string): boolean {
  return !!draft && draft.version === 1 && draft.productName === name && name.startsWith(`accounts/${accountOf(scope)}/products/`) &&
    name.length <= 4096 && Number.isFinite(Date.parse(draft.updatedAt)) && !!draft.base &&
    EDITABLE_FIELDS.every((field) => typeof draft.base[field] === "string" && draft.base[field].length <= 20000) &&
    validateDraftChanges(draft.changes).length === 0;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Browser draft storage is unavailable. Use a browser with IndexedDB enabled.")); return; }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: "key" });
      store.createIndex("scope", "scope", { unique: false });
    };
    request.onerror = () => reject(new Error("Could not open browser draft storage. Check browser storage permissions."));
    request.onblocked = () => reject(new Error("Draft storage is blocked by another tab. Close other Merchant tabs and retry."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

export async function loadDrafts(scope: string): Promise<Record<string, MerchantDraft>> {
  accountOf(scope);
  const db = await openDatabase();
  try {
    return await new Promise<Record<string, MerchantDraft>>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readonly");
      const request = transaction.objectStore(STORE).index("scope").getAll(scope);
      transaction.onerror = () => reject(new Error("Could not read saved drafts. Your browser data has not been changed."));
      transaction.onabort = transaction.onerror;
      transaction.oncomplete = () => {
        try {
          const records = request.result as StoredDraft[];
          const result: Record<string, MerchantDraft> = Object.create(null);
          for (const record of records) {
            if (record.scope !== scope || !Array.isArray(record.key) || record.key.length !== 2 || record.key[0] !== scope || typeof record.key[1] !== "string" || Object.hasOwn(result, record.key[1]) || !validDraft(record.draft, scope, record.key[1])) throw new Error("A saved draft could not be validated. Export your working values before clearing browser storage.");
            result[record.key[1]] = { ...record.draft, validation: validateDraftChanges(record.draft.changes) };
          }
          resolve(result);
        } catch (error) { reject(error); }
      };
    });
  } finally { db.close(); }
}

/** A batch is committed in one IndexedDB transaction; failures never claim a saved draft. */
export async function saveDrafts(scope: string, updates: Record<string, MerchantDraft | null>): Promise<void> {
  const accountId = accountOf(scope);
  const entries = Object.entries(updates);
  if (entries.length > 10000) throw new Error("Save at most 10,000 drafts per batch.");
  for (const [name, draft] of entries) {
    if (!name.startsWith(`accounts/${accountId}/products/`) || (draft !== null && !validDraft(draft, scope, name))) throw new Error("Draft identity or values are invalid. Nothing was saved.");
  }
  if (!entries.length) return;
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error("Drafts could not be saved. Browser storage may be full or unavailable; export the proposed values and retry."));
      transaction.onabort = transaction.onerror;
      try {
        for (const [name, draft] of entries) {
          if (draft === null) store.delete([scope, name]);
          else store.put({ key: [scope, name], scope, draft: {
            version: 1, productName: name, updatedAt: draft.updatedAt, validation: [],
            base: Object.fromEntries(EDITABLE_FIELDS.map((field) => [field, draft.base[field]])) as MerchantDraft["base"],
            changes: Object.fromEntries(EDITABLE_FIELDS.filter((field) => draft.changes[field] !== undefined).map((field) => [field, draft.changes[field]])),
          } } satisfies StoredDraft);
        }
      } catch {
        transaction.abort();
        reject(new Error("Drafts could not be saved. No changes in this batch were committed."));
      }
    });
  } finally { db.close(); }
}
