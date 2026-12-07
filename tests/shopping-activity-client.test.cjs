const assert = require("node:assert/strict");
const test = require("node:test");
const { webcrypto } = require("node:crypto");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const CONSENT_EVENT = "cookie-consent-change";
const CONTACT_EVENT = "shopping-contact-saved";
const response = (status = 200, result = { success: true }) => ({
  status, ok: status >= 200 && status < 300, json: async () => result,
});
const settle = () => new Promise(resolve => setImmediate(resolve));

// A local clock exercises debounce/retry/timeout boundaries without wall-clock sleeps.
function clock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    setTimeout(callback, delay = 0) {
      const id = nextId++;
      timers.set(id, { callback, at: now + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    async advance(ms) {
      const until = now + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= until)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        now = next[1].at;
        timers.delete(next[0]);
        next[1].callback();
        await settle();
      }
      now = until;
      await settle();
    },
  };
}

function environment(t, globals = {}) {
  const time = clock();
  const calls = [];
  let handler = async () => response();
  const originals = new Map();
  const values = {
    crypto: webcrypto,
    setTimeout: time.setTimeout,
    clearTimeout: time.clearTimeout,
    fetch: async (url, init) => {
      const call = { url, init, payload: init.body ? JSON.parse(init.body) : null };
      calls.push(call);
      return handler(call);
    },
    ...globals,
  };
  for (const [name, value] of Object.entries(values)) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  const restore = () => {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  };
  return { time, calls, restore, posts: () => calls.filter(call => call.init.method === "POST"), setFetch: next => { handler = next; } };
}

function reporterHarness(t, owner = "guest") {
  const h = environment(t);
  let allowed = true;
  const { createShoppingActivityReporter } = load("lib/shopping-activity-client.ts");
  const reporter = createShoppingActivityReporter(owner, () => allowed);
  t.after(() => { reporter.dispose(); h.restore(); });
  return { ...h, reporter, allow: value => { allowed = value; } };
}

async function trackerHarness(t, initial = {}) {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://example.test/" });
  if (initial.BroadcastChannel) dom.window.BroadcastChannel = initial.BroadcastChannel;
  if (initial.cookie) dom.window.document.cookie = initial.cookie;
  if (initial.savedConsent) dom.window.localStorage.setItem("beyond_invitation_cookie_consent", JSON.stringify(initial.savedConsent));
  const h = environment(t, {
    window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node, navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true,
  });
  let consent = initial.consent ?? null;
  let auth = initial.auth ?? { ready: true, user: null };
  let cart = initial.cart ?? { ready: true, items: [] };
  let wishlist = initial.wishlist ?? { ready: true, syncing: false, slugs: [] };
  const consentApi = initial.realConsent ? load("lib/cookie-consent.ts") : {
    COOKIE_CONSENT_EVENT: CONSENT_EVENT,
    getCookieConsent: () => consent,
    hasMarketingConsent: () => consent === "accepted",
  };
  const contactEvents = load("lib/shopping-activity-events.ts");
  const Tracker = load("components/ShoppingActivityTracker.tsx", {
    "@/components/AuthProvider": { useAuth: () => auth },
    "@/components/CartProvider": { useCart: () => cart },
    "@/components/WishlistProvider": { useWishlist: () => wishlist },
    "@/lib/cookie-consent": consentApi,
    "@/lib/shopping-activity-events": contactEvents,
  }).default;
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  const render = () => root.render(React.createElement(React.StrictMode, null, React.createElement(Tracker)));
  let removed = false;
  const unmount = async () => {
    if (removed) return;
    removed = true;
    await React.act(async () => root.unmount());
  };
  t.after(async () => {
    await unmount();
    dom.window.close();
    h.restore();
  });
  await React.act(async () => render());
  return {
    ...h, dom, unmount,
    advance: ms => React.act(async () => h.time.advance(ms)),
    update: next => React.act(async () => {
      if (next.auth) auth = next.auth;
      if (next.cart) cart = next.cart;
      if (next.wishlist) wishlist = next.wishlist;
      render();
    }),
    consent: next => React.act(async () => {
      if (initial.realConsent) consentApi.saveCookieConsent(next);
      else {
        consent = next;
        dom.window.dispatchEvent(new dom.window.Event(CONSENT_EVENT));
      }
    }),
    event: name => React.act(async () => { dom.window.dispatchEvent(new dom.window.Event(name)); await settle(); }),
    contactSaved: () => React.act(async () => { contactEvents.notifyShoppingContactSaved(); await settle(); }),
  };
}

test("reporter debounces canonical product-only snapshots and does not duplicate reordered state", async t => {
  const h = reporterHarness(t, USER_A);
  h.reporter.observe({ cart: [{ slug: "z", quantity: 2, email: "private@example.test", notes: "private" }], wishlist: ["z", "a"], name: "Private Customer" });
  await h.time.advance(100);
  h.reporter.observe({ cart: [{ slug: "z", quantity: 4 }, { slug: "a", quantity: 1 }], wishlist: ["z", "a"] });
  await h.time.advance(299);
  assert.equal(h.posts().length, 0);
  await h.time.advance(1);
  const call = h.posts()[0];
  assert.equal(call.url, "/api/shopping-activity");
  assert.equal(call.init.headers["x-shopping-user"], USER_A);
  assert.equal(call.init.credentials, "same-origin");
  assert.deepEqual(call.payload.cart, [{ slug: "a", quantity: 1 }, { slug: "z", quantity: 4 }]);
  assert.deepEqual(call.payload.wishlist, ["a", "z"]);
  assert.deepEqual(Object.keys(call.payload).sort(), ["cart", "requestId", "wishlist"]);
  assert.doesNotMatch(call.init.body, /private|email|notes|name/i);
  assert.equal(call.init.keepalive, true);
  h.reporter.observe({ cart: [{ slug: "a", quantity: 1 }, { slug: "z", quantity: 4 }], wishlist: ["a", "z"] });
  await h.time.advance(1000);
  h.reporter.flush();
  await settle();
  assert.equal(h.posts().length, 1);
});

test("reporter serializes in-flight writes and sends the newest queued contents, including an emptied cart", async t => {
  const h = reporterHarness(t);
  let resolveFirst;
  h.setFetch(() => new Promise(resolve => { resolveFirst = resolve; }));
  h.reporter.observe({ cart: [{ slug: "card", quantity: 50 }], wishlist: ["saved"] });
  await h.time.advance(300);
  h.reporter.observe({ cart: [{ slug: "card", quantity: 100 }], wishlist: ["saved"] });
  h.reporter.observe({ cart: [], wishlist: [] });
  h.reporter.flush();
  await h.time.advance(500);
  assert.equal(h.posts().length, 1, "A second state cannot overtake an unfinished request");
  h.setFetch(async () => response());
  resolveFirst(response());
  await settle();
  await h.time.advance(0);
  assert.equal(h.posts().length, 2);
  assert.deepEqual(h.posts()[1].payload.cart, []);
  assert.deepEqual(h.posts()[1].payload.wishlist, []);
  assert.notEqual(h.posts()[0].payload.requestId, h.posts()[1].payload.requestId);
});

test("transient failures retry the same receipt and changed contents receive a new request ID", async t => {
  const h = reporterHarness(t);
  let attempt = 0;
  h.setFetch(async () => {
    attempt += 1;
    if (attempt === 1) return response(503, { success: false });
    if (attempt === 2) throw new Error("Fixture connection lost after a possible save");
    return response();
  });
  h.reporter.observe({ cart: [{ slug: "card", quantity: 50 }], wishlist: [] });
  await h.time.advance(300);
  await h.time.advance(1000);
  await h.time.advance(2000);
  assert.equal(h.posts().length, 3);
  assert.ok(h.posts().every(call => call.payload.requestId === h.posts()[0].payload.requestId));
  h.reporter.observe({ cart: [{ slug: "card", quantity: 75 }], wishlist: [] });
  await h.time.advance(300);
  assert.notEqual(h.posts()[3].payload.requestId, h.posts()[0].payload.requestId);
});

test("contact refresh during an in-flight write resends unchanged contents with a new receipt after the old acknowledgement", async t => {
  const h = reporterHarness(t);
  const snapshot = { cart: [{ slug: "card", quantity: 50 }], wishlist: ["saved"] };
  let resolveFirst;
  h.setFetch(() => new Promise(resolve => { resolveFirst = resolve; }));
  h.reporter.observe(snapshot);
  await h.time.advance(300);
  h.reporter.observe(snapshot, { force: true });
  await h.time.advance(1000);
  assert.equal(h.posts().length, 1, "The receipt refresh stays behind the pending write");
  h.setFetch(async () => response());
  resolveFirst(response());
  await settle();
  await h.time.advance(0);
  assert.equal(h.posts().length, 2, "An old acknowledgement cannot swallow the contact event");
  assert.deepEqual(h.posts()[1].payload.cart, snapshot.cart);
  assert.notEqual(h.posts()[1].payload.requestId, h.posts()[0].payload.requestId);
  h.reporter.observe(snapshot, { force: true });
  await h.time.advance(300);
  assert.equal(h.posts().length, 3);
  assert.notEqual(h.posts()[2].payload.requestId, h.posts()[1].payload.requestId);
});

test("contact refresh waits for consent and settled providers, and is ignored after revocation or unmount", async t => {
  const h = await trackerHarness(t, {
    cart: { ready: true, items: [{ slug: "card", quantity: 50 }] },
    wishlist: { ready: false, syncing: true, slugs: ["pending-card"] },
  });
  await h.contactSaved();
  await h.advance(1000);
  assert.equal(h.posts().length, 0);
  await h.consent("accepted");
  await h.advance(1000);
  assert.equal(h.posts().length, 0);
  await h.update({ wishlist: { ready: true, syncing: false, slugs: [] } });
  await h.advance(300);
  assert.equal(h.posts().length, 1);
  assert.deepEqual(h.posts()[0].payload.wishlist, []);
  await h.update({ wishlist: { ready: true, syncing: true, slugs: ["pending-card"] } });
  await h.contactSaved();
  await h.advance(1000);
  assert.equal(h.posts().length, 1);
  await h.update({ wishlist: { ready: true, syncing: false, slugs: [] } });
  await h.advance(300);
  assert.equal(h.posts().length, 2, "A contact refresh survives an optimistic rollback");
  assert.notEqual(h.posts()[1].payload.requestId, h.posts()[0].payload.requestId);
  assert.deepEqual(h.posts()[1].payload.wishlist, []);
  await h.contactSaved();
  await h.consent("declined");
  await h.contactSaved();
  await h.advance(1000);
  assert.equal(h.posts().length, 2);
  await h.consent("accepted");
  await h.advance(300);
  await h.contactSaved();
  await h.unmount();
  await h.contactSaved();
  await h.advance(1000);
  assert.equal(h.posts().length, 3, "Unmount cancels the queued forced refresh and removes its listener");
});

test("cross-tab contact signals carry only a marker and force one refresh without echoing the current tab", async t => {
  const channels = new Set();
  const messages = [];
  class SignalChannel {
    constructor(name) { this.name = name; channels.add(this); }
    postMessage(value) {
      messages.push(value);
      for (const peer of channels) if (peer !== this && peer.name === this.name) peer.onmessage?.({ data: value });
    }
    close() { channels.delete(this); }
  }
  const h = await trackerHarness(t, { consent: "accepted", BroadcastChannel: SignalChannel });
  const signals = [];
  h.dom.window.addEventListener(CONTACT_EVENT, event => signals.push(event.detail));
  await h.advance(300);
  await h.contactSaved();
  await h.advance(300);
  assert.equal(h.posts().length, 2);
  assert.deepEqual(signals, [undefined]);
  const otherTab = new SignalChannel(CONTACT_EVENT);
  await React.act(async () => otherTab.postMessage("saved"));
  await h.advance(300);
  assert.equal(h.posts().length, 3);
  assert.deepEqual(signals, [undefined, undefined]);
  assert.deepEqual(messages, ["saved", "saved"]);
  assert.equal(h.dom.window.localStorage.length, 0);
  assert.equal(h.dom.window.sessionStorage.length, 0);
  otherTab.close();
});

test("tracking waits for consent and provider hydration and never sends customer or checkout details", async t => {
  const h = await trackerHarness(t, {
    auth: { ready: false, user: { id: USER_A, email: "private@example.test" } },
    cart: { ready: false, items: [{ slug: "card", quantity: 50, name: "Private product name", price: 12 }], orderNote: "Private instructions" },
    wishlist: { ready: false, syncing: false, slugs: ["saved"] },
  });
  await h.advance(1000);
  assert.equal(h.calls.length, 0);
  await h.consent("declined");
  await h.advance(1000);
  assert.equal(h.posts().length, 0);
  assert.ok(h.calls.every(call => call.init.method === "DELETE"));
  await h.consent("accepted");
  await h.advance(1000);
  assert.equal(h.posts().length, 0);
  await h.update({ auth: { ready: true, user: { id: USER_A, email: "private@example.test" } } });
  await h.advance(1000);
  assert.equal(h.posts().length, 0);
  await h.update({ cart: { ready: true, items: [{ slug: "card", quantity: 50, name: "Private name", price: 12 }] }, wishlist: { ready: true, syncing: false, slugs: ["saved"] } });
  await h.advance(300);
  assert.equal(h.posts().length, 1);
  assert.equal(h.posts()[0].init.headers["x-shopping-user"], USER_A);
  assert.deepEqual(h.posts()[0].payload.cart, [{ slug: "card", quantity: 50 }]);
  assert.deepEqual(Object.keys(h.posts()[0].payload).sort(), ["cart", "requestId", "wishlist"]);
  assert.doesNotMatch(h.posts()[0].init.body, /private|email|price|note|name/i);
});

test("optimistic wishlist changes are excluded until the save settles and rollbacks create no activity", async t => {
  const h = await trackerHarness(t, { consent: "accepted" });
  await h.advance(300);
  assert.equal(h.posts().length, 1, "An initial empty snapshot can clear stale server contents");
  await h.update({ wishlist: { ready: true, syncing: true, slugs: ["pending-card"] } });
  await h.advance(1000);
  assert.equal(h.posts().length, 1);
  await h.update({ wishlist: { ready: true, syncing: false, slugs: [] } });
  await h.advance(1000);
  assert.equal(h.posts().length, 1, "A failed optimistic save returns to already acknowledged state");
  await h.update({ wishlist: { ready: true, syncing: false, slugs: ["saved-card"] } });
  await h.advance(300);
  assert.deepEqual(h.posts()[1].payload.wishlist, ["saved-card"]);
});

test("old v2 acceptance cannot authorize new shopping reporting without a renewed cookie choice", async t => {
  const h = await trackerHarness(t, {
    realConsent: true,
    cookie: "beyond_invitation_cookie_consent=v2%3Aaccepted; Path=/",
    savedConsent: { version: "v2", choice: "accepted", expiresAt: Date.now() + 86400000 },
    cart: { ready: true, items: [{ slug: "card", quantity: 50 }] },
  });
  await h.advance(1000);
  await h.event("focus");
  assert.equal(h.posts().length, 0);
  await h.consent("accepted");
  await h.advance(300);
  assert.equal(h.posts().length, 1);
  assert.match(h.dom.window.document.cookie, /v3%3Aaccepted/);
});

test("revoking consent aborts active work, expires the identifier, and prevents retries or later submissions", async t => {
  const h = await trackerHarness(t, { consent: "accepted", cart: { ready: true, items: [{ slug: "card", quantity: 50 }] } });
  h.setFetch(({ init }) => init.method === "DELETE" ? Promise.resolve(response()) : new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("Fixture aborted")), { once: true });
  }));
  await h.advance(300);
  await h.consent("declined");
  assert.equal(h.posts()[0].init.signal.aborted, true);
  assert.ok(h.calls.some(call => call.init.method === "DELETE"));
  await h.update({ cart: { ready: true, items: [{ slug: "card", quantity: 100 }] } });
  await h.event("pagehide");
  await h.event("focus");
  await h.advance(15000);
  assert.equal(h.posts().length, 1);
  h.setFetch(async () => response());
  await h.consent("accepted");
  await h.advance(300);
  assert.equal(h.posts().length, 2);
  assert.equal(h.posts()[1].payload.cart[0].quantity, 100);
});

test("account switches cancel old writes and wait for the new wishlist before flushing on page exit", async t => {
  const h = await trackerHarness(t, {
    consent: "accepted", auth: { ready: true, user: { id: USER_A } },
    cart: { ready: true, items: [{ slug: "card", quantity: 50 }] },
    wishlist: { ready: true, syncing: false, slugs: ["user-a-card"] },
  });
  h.setFetch(({ init }) => new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("Fixture aborted")), { once: true });
  }));
  await h.advance(300);
  await h.update({ auth: { ready: true, user: { id: USER_B } }, wishlist: { ready: false, syncing: true, slugs: [] } });
  assert.equal(h.posts()[0].init.signal.aborted, true);
  await h.advance(2000);
  assert.equal(h.posts().length, 1);
  h.setFetch(async () => response());
  await h.update({ wishlist: { ready: true, syncing: false, slugs: ["user-b-card"] } });
  await h.event("pagehide");
  assert.equal(h.posts().length, 2, "Exit flush does not wait for the debounce timer");
  assert.equal(h.posts()[1].init.headers["x-shopping-user"], USER_B);
  assert.deepEqual(h.posts()[1].payload.wishlist, ["user-b-card"]);
  assert.doesNotMatch(h.posts()[1].init.body, /user-a-card/);
  await h.update({ auth: { ready: true, user: null }, wishlist: { ready: true, syncing: false, slugs: [] } });
  await h.advance(300);
  assert.equal(h.posts()[2].init.headers["x-shopping-user"], "guest");
  assert.deepEqual(h.posts()[2].payload.wishlist, []);
});
