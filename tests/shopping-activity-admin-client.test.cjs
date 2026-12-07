const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const idA = "11111111-1111-4111-8111-111111111111";
const idB = "22222222-2222-4222-8222-222222222222";
const eventA = "33333333-3333-4333-8333-333333333333";
const eventB = "44444444-4444-4444-8444-444444444444";
const product = { slug: "fixture-card", name: "Fixture wedding card", itemCode: "FIX-01", image: null, price: 20, available: true };
const visitor = (id, name, overrides = {}) => ({
  id, visitorLabel: `Guest ${id.slice(0, 8)}`, userId: null, customerName: name, customerEmail: null,
  customerPhone: null, phoneSource: null,
  cart: [{ ...product, quantity: 100 }], wishlist: [], createdAt: "2026-12-07T03:00:00Z", updatedAt: "2026-12-07T04:00:00Z", ...overrides,
});
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const history = (id, name) => ({ events: [{ id, createdAt: "2026-12-07T04:00:00Z", changes: [{ kind: "cart_added", slug: product.slug, name, quantity: 100, previousQuantity: 0 }] }], nextCursor: null });

async function harness(t, fetchHandler) {
  // All data is synthetic. Fetch is replaced before the dashboard is mounted.
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://example.test/admin/shopping-activity" });
  const originals = new Map();
  const calls = [];
  let handler = fetchHandler;
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
    HTMLInputElement: dom.window.HTMLInputElement, Node: dom.window.Node, navigator: dom.window.navigator,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, init) => { const call = { url, init }; calls.push(call); return handler(call); },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const Dashboard = load("components/admin/ShoppingActivityDashboard.tsx", {
    "next/link": ({ children, ...props }) => React.createElement("a", props, children),
    "next/image": ({ unoptimized, ...props }) => React.createElement("img", props),
  }).default;
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  await React.act(async () => root.render(React.createElement(Dashboard)));
  const document = dom.window.document;
  const button = label => [...document.querySelectorAll("button")].find(button => button.textContent === label);
  const click = button => React.act(async () => button.click());
  const search = value => React.act(async () => {
    const input = document.querySelector('[aria-label="Search loaded visitors and products"]');
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  return { dom, document, calls, button, click, search, setFetch: value => { handler = value; } };
}

test("shopping dashboard loads directly and keeps normal retry behavior without sign-in controls", async t => {
  const h = await harness(t, async ({ url }) => url === "/api/admin/shopping-activity"
    ? response(200, { sessions: [visitor(idA, "Fixture Customer", { userId: idA, customerEmail: "fixture@example.test" })], nextCursor: null })
    : response(200, { events: [], nextCursor: null }));
  assert.equal(h.calls[0].url, "/api/admin/shopping-activity");
  assert.ok(h.document.querySelector('[aria-label="Loaded activity counts"]'));
  assert.match(h.document.body.textContent, /fixture@example.test/);
  assert.equal(h.document.querySelector('a[href^="/sign-in"]'), null);
  assert.equal(h.document.querySelector('a[href="/account"]'), null);
  h.setFetch(async () => response(503, { error: "Fixture storage unavailable." }));
  await h.click(h.button("Refresh"));
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Fixture storage unavailable/);
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Showing previously loaded activity/);
  assert.ok(h.button("Retry"));
  assert.match(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /Fixture Customer/);
  assert.equal(h.document.querySelector('a[href^="/sign-in"]'), null);
  h.setFetch(async ({ url }) => url === "/api/admin/shopping-activity"
    ? response(200, { sessions: [], nextCursor: null })
    : response(200, { events: [], nextCursor: null }));
  await h.click(h.button("Retry"));
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.match(h.document.body.textContent, /No shopping activity yet/);
});

test("shopping dashboard paginates visitors, filters loaded products, and preserves unavailable products", async t => {
  const unavailable = { ...product, slug: "removed-card", name: "Removed design", available: false, price: null };
  const h = await harness(t, async ({ url }) => {
    if (url === "/api/admin/shopping-activity") return response(200, { sessions: [visitor(idA, "First visitor")], nextCursor: "fixture-cursor" });
    if (url === "/api/admin/shopping-activity?cursor=fixture-cursor") return response(200, { sessions: [visitor(idB, "Second visitor", { cart: [], wishlist: [unavailable], updatedAt: "2026-12-07T05:00:00Z" })], nextCursor: null });
    return response(200, { events: [], nextCursor: null });
  });
  assert.match(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /Qty 100/);
  assert.match(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /₹2,000/);
  await h.click(h.button("Load more visitors"));
  assert.equal(h.document.querySelectorAll('[aria-label="Visitor activity"] li').length, 2);
  await React.act(async () => {
    const filter = h.document.querySelector("select");
    filter.value = "wishlist";
    filter.dispatchEvent(new h.dom.window.Event("change", { bubbles: true }));
  });
  assert.equal(h.document.querySelectorAll('[aria-label="Visitor activity"] > ul > li').length, 1);
  const detail = h.document.querySelector('[aria-label="Selected visitor activity"]');
  assert.match(detail.textContent, /Second visitor|Removed design|No longer in catalogue|Price unavailable/);
  assert.equal(detail.querySelector('a[href="/products/removed-card"]'), null);
  assert.equal(h.button("Load more visitors"), undefined);
});

test("switching visitors ignores stale history and distinguishes saved observations from additions", async t => {
  let resolveA;
  let resolveB;
  const h = await harness(t, async ({ url }) => {
    if (url === "/api/admin/shopping-activity") return response(200, { sessions: [visitor(idA, "First visitor"), visitor(idB, "Second visitor")], nextCursor: null });
    if (url.endsWith(idA)) return new Promise(resolve => { resolveA = resolve; });
    if (url.endsWith(idB)) return new Promise(resolve => { resolveB = resolve; });
    throw new Error(`Unexpected fixture URL: ${url}`);
  });
  const second = [...h.document.querySelectorAll('[aria-label="Visitor activity"] button')].find(button => button.textContent.includes("Second visitor"));
  await h.click(second);
  assert.equal(h.calls.find(call => call.url.endsWith(idA)).init.signal.aborted, true);
  await React.act(async () => resolveA(response(200, history(eventA, "Stale private history"))));
  assert.doesNotMatch(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /Stale private history/);
  const current = history(eventB, "Second visitor card");
  current.events[0].changes[0].kind = "cart_present";
  await React.act(async () => resolveB(response(200, current)));
  assert.match(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /Second visitor card/);
  assert.match(h.document.querySelector('[aria-label="Selected visitor activity"]').textContent, /Already in cart when tracking started/);
});

test("provided phone numbers are searchable and expose manual call and WhatsApp links for guests", async t => {
  const sessions = [
    visitor(idA, "Guest with enquiry", { customerPhone: "+919876543210", phoneSource: "enquiry" }),
    visitor(idB, "Account customer", { userId: idB, customerPhone: "+442079460000", phoneSource: "account" }),
  ];
  const h = await harness(t, async ({ url }) => url === "/api/admin/shopping-activity"
    ? response(200, { sessions, nextCursor: null })
    : response(200, { events: [], nextCursor: null }));
  const guest = [...h.document.querySelectorAll('[aria-label="Visitor activity"] button')].find(button => button.textContent.includes("Guest with enquiry"));
  assert.match(guest.textContent, /\+91 98765 43210/);
  await h.click(guest);
  const detail = h.document.querySelector('[aria-label="Selected visitor activity"]');
  const contact = detail.querySelector('[aria-label="Visitor phone contact"]');
  assert.match(detail.textContent, /Guest/);
  assert.match(contact.textContent, /\+91 98765 43210Enquiry/);
  assert.equal(contact.querySelector('a[href^="tel:"]').getAttribute("href"), "tel:+919876543210");
  const whatsapp = contact.querySelector('a[href^="https://wa.me/"]');
  assert.equal(whatsapp.getAttribute("href"), "https://wa.me/919876543210");
  assert.equal(whatsapp.getAttribute("target"), "_blank");
  assert.match(whatsapp.getAttribute("rel"), /noopener/);
  assert.ok(h.calls.every(call => call.url.startsWith("/api/admin/shopping-activity")));
  assert.equal(h.document.querySelector('a[href^="/sign-in"]'), null);

  await h.search("+91 98765 43210");
  assert.equal(h.document.querySelectorAll('[aria-label="Visitor activity"] > ul > li').length, 1);
  assert.match(h.document.querySelector('[aria-label="Visitor activity"]').textContent, /Guest with enquiry/);
  await h.search("2079 460000");
  assert.equal(h.document.querySelectorAll('[aria-label="Visitor activity"] > ul > li').length, 1);
  const account = h.document.querySelector('[aria-label="Visitor phone contact"]');
  assert.match(account.textContent, /\+442079460000Account/);
  assert.equal(account.querySelector('a[href^="https://wa.me/"]').getAttribute("href"), "https://wa.me/442079460000");

  sessions[1] = { ...sessions[1], phoneSource: "checkout" };
  await h.click(h.button("Refresh"));
  assert.match(h.document.querySelector('[aria-label="Visitor phone contact"]').textContent, /Checkout/);
});

test("absent and malformed phones never create contact links", async t => {
  let customerPhone = null;
  const h = await harness(t, async ({ url }) => url === "/api/admin/shopping-activity"
    ? response(200, { sessions: [visitor(idA, "Visitor without phone", { customerPhone, phoneSource: customerPhone ? "enquiry" : null })], nextCursor: null })
    : response(200, { events: [], nextCursor: null }));
  assert.match(h.document.querySelector('[aria-label="Visitor phone contact"]').textContent, /Phone not provided/);
  assert.equal(h.document.querySelector('a[href^="tel:"], a[href^="https://wa.me/"]'), null);
  for (const malformed of ["javascript:+919876543210", "+919876543210?text=hello", "919876543210", "+0123456789", "+123", "+1234567890123456"]) {
    customerPhone = malformed;
    await h.click(h.button("Refresh"));
    assert.match(h.document.querySelector('[aria-label="Visitor phone contact"]').textContent, /Phone unavailable/);
    assert.equal(h.document.querySelector('a[href^="tel:"], a[href^="https://wa.me/"]'), null, malformed);
  }
});
