export const SHOPPING_CONTACT_EVENT = "shopping-contact-saved";
let channel: BroadcastChannel | null = null;
let subscribers = 0;

function signalCurrentTab() {
  window.dispatchEvent(new window.Event(SHOPPING_CONTACT_EVENT));
}

export function subscribeShoppingContactSaved(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SHOPPING_CONTACT_EVENT, callback);
  subscribers += 1;
  if (!channel && typeof window.BroadcastChannel === "function") {
    try {
      channel = new window.BroadcastChannel(SHOPPING_CONTACT_EVENT);
      channel.onmessage = (event) => { if (event.data === "saved") signalCurrentTab(); };
    } catch { /* Same-tab notifications still work if channels are unavailable. */ }
  }
  return () => {
    window.removeEventListener(SHOPPING_CONTACT_EVENT, callback);
    subscribers -= 1;
    if (subscribers === 0) {
      channel?.close();
      channel = null;
    }
  };
}

/** The server owns the HttpOnly contact reference; the browser sends only a signal. */
export function notifyShoppingContactSaved(): void {
  if (typeof window === "undefined") return;
  try {
    signalCurrentTab();
    if (channel) channel.postMessage("saved");
    else if (typeof window.BroadcastChannel === "function") {
      const signal = new window.BroadcastChannel(SHOPPING_CONTACT_EVENT);
      signal.postMessage("saved");
      signal.close();
    }
  } catch {
    // A reporting failure must never change a saved enquiry into a form error.
  }
}
