import type { MerchantSnapshot } from "@/lib/channels/core/types";
import { validateSnapshotImport } from "./snapshot-import";

const DATABASE = "beyond-invitation-merchant-snapshots";
const STORE = "imports";
const LAST_IMPORT = "last-import";
const envelope = (snapshot: MerchantSnapshot) => ({ format: "beyond-invitation-merchant-snapshot", version: 1, mode: "live", snapshot });

/** Separate from the draft database: forgetting a retrieval never removes saved edits. */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Browser snapshot storage is unavailable.")); return; }
    const request = indexedDB.open(DATABASE, 1);
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      reject(new Error("Could not open browser snapshot storage. Check storage permissions or close other Merchant tabs."));
    };
    const timer = setTimeout(fail, 5000);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = fail;
    request.onblocked = fail;
    request.onsuccess = () => {
      if (settled) { request.result.close(); return; }
      settled = true; clearTimeout(timer);
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

export async function loadRememberedSnapshot(): Promise<MerchantSnapshot | null> {
  const db = await openDatabase();
  try {
    return await new Promise<MerchantSnapshot | null>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readonly");
      const request = transaction.objectStore(STORE).get(LAST_IMPORT);
      transaction.onerror = () => reject(new Error("The remembered retrieval file could not be read. Open your retrieval file again."));
      transaction.onabort = transaction.onerror;
      transaction.oncomplete = () => {
        try { resolve(request.result === undefined ? null : validateSnapshotImport(request.result)); }
        catch { reject(new Error("The remembered retrieval file is invalid. Open a new complete retrieval file.")); }
      };
    });
  } finally { db.close(); }
}

async function writeRememberedSnapshot(value: unknown | null, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  const db = await openDatabase();
  try {
    signal?.throwIfAborted();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      const cancel = () => { try { transaction.abort(); } catch { /* A completed transaction cannot be cancelled. */ } };
      const cleanup = () => signal?.removeEventListener("abort", cancel);
      signal?.addEventListener("abort", cancel, { once: true });
      transaction.oncomplete = () => { cleanup(); resolve(); };
      transaction.onerror = () => { cleanup(); reject(new Error("The remembered retrieval file could not be changed. Browser storage may be full or unavailable.")); };
      transaction.onabort = transaction.onerror;
      try {
        const store = transaction.objectStore(STORE);
        if (value === null) store.delete(LAST_IMPORT);
        else store.put(value, LAST_IMPORT);
      } catch {
        transaction.abort();
        cleanup();
        reject(new Error("The remembered retrieval file could not be changed. Your previous saved file was retained."));
      }
    });
  } finally { db.close(); }
}

export async function saveRememberedSnapshot(snapshot: MerchantSnapshot, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  const validated = validateSnapshotImport(envelope(snapshot));
  await writeRememberedSnapshot(envelope(validated), signal);
}

export async function clearRememberedSnapshot(signal?: AbortSignal): Promise<void> {
  await writeRememberedSnapshot(null, signal);
}
