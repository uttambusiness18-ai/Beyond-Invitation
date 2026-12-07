import {
  SHOPPING_ACTIVITY_ENDPOINT,
  SHOPPING_ACTIVITY_IDENTITY_HEADER,
  type ShoppingSnapshot,
} from "@/lib/shopping-activity-types";

/** Only product identifiers and quantities leave the browser. */
export function serializeShoppingSnapshot(snapshot: ShoppingSnapshot): string {
  return JSON.stringify({
    cart: snapshot.cart
      .map(({ slug, quantity }) => ({ slug, quantity }))
      .sort((a, b) => a.slug.localeCompare(b.slug)),
    wishlist: [...snapshot.wishlist].sort(),
  });
}

/** Keep writes ordered; identical retries reuse their receipt ID. */
export function createShoppingActivityReporter(
  owner: string,
  allowed: () => boolean,
) {
  let disposed = false;
  let latest: string | null = null;
  let acknowledged: string | null = null;
  let revision = 0;
  let acknowledgedRevision = -1;
  let pending: {
    snapshot: string;
    revision: number;
    requestId: string;
    attempts: number;
  } | null = null;
  let active: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function schedule(delay: number) {
    clearTimeout(timer);
    if (!disposed && allowed())
      timer = setTimeout(() => {
        void send();
      }, delay);
  }

  async function send() {
    clearTimeout(timer);
    if (
      disposed ||
      !allowed() ||
      active ||
      latest === null ||
      (latest === acknowledged && revision === acknowledgedRevision)
    )
      return;
    const snapshot = latest;
    const sentRevision = revision;
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 12_000);
    let retry = false;
    try {
      if (pending?.snapshot !== snapshot || pending.revision !== sentRevision) {
        pending = { snapshot, revision: sentRevision, requestId: crypto.randomUUID(), attempts: 0 };
      }
      pending.attempts += 1;
      const body = JSON.stringify({
        ...JSON.parse(snapshot),
        requestId: pending.requestId,
      });
      const response = await fetch(SHOPPING_ACTIVITY_ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          [SHOPPING_ACTIVITY_IDENTITY_HEADER]: owner,
        },
        body,
        // Browser keepalive queues are limited to 64 KiB across pending requests.
        keepalive: new TextEncoder().encode(body).byteLength < 60_000,
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success === true) {
        acknowledged = snapshot;
        acknowledgedRevision = sentRevision;
        pending = null;
      } else {
        retry = response.status === 429 || response.status >= 500;
      }
    } catch {
      retry = true;
    } finally {
      clearTimeout(timeout);
      active = null;
      if (!disposed && allowed()) {
        if (latest !== snapshot || revision !== sentRevision) schedule(0);
        else if (retry && pending && pending.attempts < 3)
          schedule(pending.attempts * 1_000);
      }
    }
  }

  return {
    observe(snapshot: ShoppingSnapshot, options: { force?: boolean } = {}) {
      if (disposed || !allowed()) return;
      const serialized = serializeShoppingSnapshot(snapshot);
      if (serialized === latest && !options.force) return;
      latest = serialized;
      revision += 1;
      if (!active) schedule(300);
    },
    flush() {
      if (pending && !active) pending.attempts = 0;
      void send();
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      active?.abort();
      pending = null;
      latest = null;
    },
  };
}

export function clearShoppingActivityCookie() {
  // Expiring the HttpOnly cookie still works after optional cookies are declined.
  void fetch(SHOPPING_ACTIVITY_ENDPOINT, {
    method: "DELETE",
    credentials: "same-origin",
    keepalive: true,
  }).catch(() => {});
}
