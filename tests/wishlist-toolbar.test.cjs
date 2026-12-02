const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM, VirtualConsole } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const product = (slug, price, extra = {}) => ({
  slug, name: `Design ${slug}`, price, mrp: price > 0 ? price + 10 : 0,
  images: [], emoji: "", category: "wedding", description: "", ...extra,
});

async function harness(t, props, options = {}) {
  const virtualConsole = new VirtualConsole();
  virtualConsole.sendTo(console, { omitJSDOMErrors: true });
  virtualConsole.on("jsdomError", (error) => {
    if (error.type === "css parsing" && String(error.detail).includes("data-react-aria-pressable")) return;
    console.error(error);
  });
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/wishlist", pretendToBeVisual: true, virtualConsole,
  });
  dom.window.matchMedia = () => ({ matches: !!options.mobile, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  Object.defineProperty(dom.window.navigator, "maxTouchPoints", { value: options.mobile ? 1 : 0 });
  const copied = [];
  const shared = [];
  if (options.clipboard !== false) Object.defineProperty(dom.window.navigator, "clipboard", {
    value: { writeText: async (url) => { copied.push(url); if (options.copy) await options.copy(url); } },
  });
  if (options.nativeShare) Object.defineProperty(dom.window.navigator, "share", {
    value: async (data) => { shared.push(data); await options.nativeShare(data); },
  });
  const scheduled = new Map();
  const originalSetTimeout = dom.window.setTimeout.bind(dom.window);
  const originalClearTimeout = dom.window.clearTimeout.bind(dom.window);
  let timerId = 100000;
  dom.window.setTimeout = (callback, delay, ...args) => {
    if ([1500, 2500].includes(delay)) { const id = timerId++; scheduled.set(id, { callback, delay }); return id; }
    return originalSetTimeout(callback, delay, ...args);
  };
  dom.window.clearTimeout = (id) => { scheduled.delete(id); originalClearTimeout(id); };
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node,
    NodeFilter: dom.window.NodeFilter, Document: dom.window.Document, ShadowRoot: dom.window.ShadowRoot,
    SVGElement: dom.window.SVGElement, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLButtonElement: dom.window.HTMLButtonElement, HTMLAnchorElement: dom.window.HTMLAnchorElement,
    MutationObserver: dom.window.MutationObserver, CustomEvent: dom.window.CustomEvent,
    CSS: { escape: (value) => String(value), supports: () => false },
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: () => assert.fail("Wishlist toolbar must not make network requests"),
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const additions = [];
  const Toolbar = load("components/wishlist/WishlistToolbar.tsx", {
    "@/components/CartProvider": { useCart: () => ({ addItem: (...args) => additions.push(args) }) },
  }).default;
  const document = dom.window.document;
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  const render = async (next) => React.act(async () => root.render(React.createElement(Toolbar, next)));
  await render(props);
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  const addButton = () => [...document.querySelectorAll("button")].find((button) => /Add all to cart|Added to cart/.test(button.textContent));
  const shareButton = () => document.querySelector('button[aria-label="Copy or share wishlist link"]');
  const emailLink = () => document.querySelector('[aria-label="Share wishlist by email"]');
  const click = async (element, times = 1) => React.act(async () => { for (let i = 0; i < times; i++) element.click(); });
  const expire = async (delay) => React.act(async () => {
    for (const [id, timer] of [...scheduled]) if (timer.delay === delay) { scheduled.delete(id); timer.callback(); }
  });
  return { dom, document, additions, copied, shared, render, click, expire, addButton, shareButton, emailLink };
}

test("add all deduplicates products, excludes invalid prices and preserves minimum-quantity metadata", async (t) => {
  const potli = product("potli", 30, { subject: "Potli Bags", itemCode: "P-1", printName: "Florals" });
  const box = product("box", 120, { subject: "Wedding Box", itemCode: "B-1" });
  const products = [potli, box, potli, product("zero", 0), product("negative", -1), product("nan", NaN), product("infinity", Infinity)];
  const slugs = ["potli", "box", "zero", "negative", "nan", "infinity", "unpublished"];
  const original = structuredClone({ products, slugs });
  const h = await harness(t, { products, slugs });
  await h.click(h.addButton(), 2);
  assert.equal(h.additions.length, 2);
  assert.deepEqual(h.additions, [[potli], [box]], "one-argument calls use CartProvider's product-specific minimum quantities");
  assert.strictEqual(h.additions[0][0], potli);
  assert.equal(h.addButton().disabled, true);
  assert.match(h.document.body.textContent, /Added 2 designs to cart at their minimum quantities/);
  assert.match(h.document.body.textContent, /Skipped 4 unpriced designs and 1 unavailable design/);
  assert.deepEqual({ products, slugs }, original);
  await h.expire(1500);
  assert.equal(h.addButton().disabled, false);
  await h.click(h.addButton());
  assert.equal(h.additions.length, 4, "a later intentional press can add another minimum batch");
});

test("disabled and entirely unpriced lists cannot add, while shared lists keep bulk add without re-sharing", async (t) => {
  const priced = product("one", 50);
  const h = await harness(t, { products: [priced], slugs: ["one"], disabled: true });
  await h.click(h.addButton());
  assert.equal(h.additions.length, 0);
  assert.equal(h.shareButton().disabled, true);
  await h.render({ products: [product("one", 0)], slugs: ["one", "gone"] });
  assert.equal(h.addButton().disabled, true);
  assert.match(h.document.body.textContent, /No priced designs are available to add/);
  await h.render({ products: [priced], slugs: ["one"], shared: true });
  assert.equal(h.shareButton(), null);
  assert.equal(h.emailLink(), null);
  await h.click(h.addButton());
  assert.deepEqual(h.additions, [[priced]]);
});

test("desktop sharing copies the first forty designs and prepares an email without sending it", async (t) => {
  const slugs = Array.from({ length: 42 }, (_, index) => `design-${index}`);
  const h = await harness(t, { products: [product(slugs[0], 50)], slugs });
  const mail = new URL(h.emailLink().href);
  assert.equal(mail.protocol, "mailto:");
  assert.equal(mail.searchParams.get("subject"), "My Beyond Invitation wishlist");
  assert.match(mail.searchParams.get("body"), /first 40 designs/);
  assert.deepEqual(h.copied, []);
  assert.deepEqual(h.shared, []);
  await h.click(h.shareButton());
  assert.equal(h.copied.length, 1);
  const sharedUrl = new URL(h.copied[0]);
  assert.equal(sharedUrl.origin, "https://example.test");
  assert.equal(sharedUrl.pathname, "/wishlist");
  assert.deepEqual(sharedUrl.searchParams.get("items").split(","), slugs.slice(0, 40));
  assert.ok(mail.searchParams.get("body").includes(h.copied[0]));
  assert.match(h.document.body.textContent, /Link copied \(first 40 designs\)/);
  assert.deepEqual(h.additions, []);
});

test("native mobile sharing preserves the shared URL and guards repeated presses while pending", async (t) => {
  let resolveShare;
  const h = await harness(t, { products: [product("one", 50)], slugs: ["one"] }, {
    mobile: true, nativeShare: () => new Promise((resolve) => { resolveShare = resolve; }),
  });
  await h.click(h.shareButton(), 2);
  assert.equal(h.shared.length, 1);
  assert.equal(h.shared[0].url, "https://example.test/wishlist?items=one");
  assert.equal(h.shareButton().disabled, true);
  assert.deepEqual(h.copied, []);
  await React.act(async () => resolveShare());
  assert.equal(h.shareButton().disabled, false);
  assert.match(h.document.body.textContent, /Wishlist link shared/);
});

test("clipboard failure offers a selectable URL and an email link", async (t) => {
  const h = await harness(t, { products: [product("one", 50)], slugs: ["one"] }, { clipboard: false });
  await h.click(h.shareButton());
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Copy the link below, or use the email button/);
  const fallback = h.document.querySelector('input[aria-label="Wishlist sharing link"]');
  assert.equal(fallback.readOnly, true);
  assert.equal(fallback.value, "https://example.test/wishlist?items=one");
  await React.act(async () => fallback.focus());
  assert.equal(fallback.selectionStart, 0);
  assert.equal(fallback.selectionEnd, fallback.value.length);
  assert.ok(h.emailLink().href.startsWith("mailto:"));
});

test("canceling native sharing does not claim success or show an error", async (t) => {
  const h = await harness(t, { products: [product("one", 50)], slugs: ["one"] }, {
    mobile: true, nativeShare: async () => { throw Object.assign(new Error("Canceled"), { name: "AbortError" }); },
  });
  await h.click(h.shareButton());
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.doesNotMatch(h.document.body.textContent, /Wishlist link shared/);
  assert.equal(h.shareButton().disabled, false);
});
