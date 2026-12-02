const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM, VirtualConsole } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const fixture = (overrides = {}) => ({
  slug: "fixture-card", name: "Fixture Invitation", printName: "F01",
  price: 80, mrp: 100, images: [], emoji: "", category: "wedding",
  description: "Fixture product", subject: "Wedding Card", itemCode: "F01",
  ...overrides,
});

async function environment(t) {
  const virtualConsole = new VirtualConsole();
  virtualConsole.sendTo(console, { omitJSDOMErrors: true });
  virtualConsole.on("jsdomError", error => {
    // jsdom 25 lacks @layer parsing for React Aria's pressable touch-action rule.
    if (error.type === "css parsing" && String(error.detail).includes("data-react-aria-pressable")) return;
    console.error(error);
  });
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/wishlist", pretendToBeVisual: true, virtualConsole,
  });
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  const originals = new Map();
  const network = [];
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    localStorage: dom.window.localStorage, HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element, Node: dom.window.Node, NodeFilter: dom.window.NodeFilter,
    Document: dom.window.Document, ShadowRoot: dom.window.ShadowRoot,
    SVGElement: dom.window.SVGElement, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLButtonElement: dom.window.HTMLButtonElement, HTMLAnchorElement: dom.window.HTMLAnchorElement,
    MutationObserver: dom.window.MutationObserver,
    CSS: { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, char => `\\${char}`), supports: () => false },
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (...args) => { network.push(args); throw new Error("Unexpected fixture network request"); },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
    assert.deepEqual(network, [], "wishlist tests must not make network requests");
  });
  const Link = React.forwardRef(function Link({ href, children, prefetch, ...props }, ref) {
    return React.createElement("a", { ...props, href, ref }, children);
  });
  const Image = ({ fill, sizes, ...props }) => React.createElement("img", props);
  const mocks = { "next/link": Link, "@/components/ProductImage": { default: Image } };
  return {
    dom, document: dom.window.document, mocks,
    render: async component => React.act(async () => root.render(component)),
    click: async button => { assert.ok(button, "expected an actionable button"); await React.act(async () => button.click()); },
  };
}

async function cardHarness(t, initialProps = {}) {
  const env = await environment(t);
  const cart = load("components/CartProvider.tsx", {
    "@/lib/shipping": { isValidIndianPincode: value => /^[1-9]\d{5}$/.test(value) },
  });
  let cartValue;
  function CartProbe() { cartValue = cart.useCart(); return null; }
  const toggles = [];
  const wishlist = { slugs: [], ready: true, syncing: false, toggleItem: slug => toggles.push(slug) };
  const wishlistMock = { useWishlist: () => wishlist };
  const Card = load("components/wishlist/WishlistCard.tsx", {
    ...env.mocks, "@/components/CartProvider": cart,
    "./WishlistProvider": wishlistMock, "@/components/WishlistProvider": wishlistMock,
  }).default;
  let props = { product: fixture(), ...initialProps };
  const render = async changes => {
    props = { ...props, ...changes };
    await env.render(React.createElement(cart.CartProvider, null,
      React.createElement(Card, props), React.createElement(CartProbe)));
  };
  await render();
  return { ...env, render, cart: () => cartValue, toggles, wishlist };
}

test("wishlist remove supplies the exact product slug and article, and disabled cards do not act", async t => {
  const removed = [];
  const h = await cardHarness(t, { onRemove: (...args) => removed.push(args) });
  const article = h.document.querySelector("article");
  const remove = () => h.document.querySelector('button[aria-label^="Remove "]');
  await h.click(remove());
  assert.equal(removed.length, 1);
  assert.equal(removed[0][0], "fixture-card");
  assert.equal(removed[0][1], article);
  assert.equal(article.isConnected, true);
  await h.render({ disabled: true });
  assert.equal(remove().disabled, true);
  const add = h.document.querySelector('button[aria-label^="Add "]');
  assert.equal(add.disabled, true);
  await h.click(remove());
  await h.click(add);
  assert.equal(removed.length, 1);
  assert.deepEqual(h.cart().items, []);
  await h.render({ disabled: false, onRemove: undefined });
  assert.equal(remove().disabled, true);
});

test("per-card add uses real CartProvider minimum quantities and prevents an immediate duplicate", async t => {
  for (const [subject, minimum] of [["Wedding Card", 50], ["Wedding Box", 25], ["Potli Bags", 10]]) {
    await t.test(subject, async t => {
      const product = fixture({ subject, slug: `fixture-${minimum}`, price: 75 });
      const h = await cardHarness(t, { product });
      const button = h.document.querySelector('button[aria-label^="Add "]');
      assert.match(button.getAttribute("aria-label"), new RegExp(`Add ${minimum} pieces`));
      await h.click(button);
      assert.equal(h.cart().items.length, 1);
      const saved = h.cart().items[0];
      assert.equal(saved.slug, product.slug);
      assert.equal(saved.subject, product.subject);
      assert.equal(saved.itemCode, product.itemCode);
      assert.equal(saved.price, product.price);
      assert.equal(saved.quantity, minimum);
      assert.equal(h.cart().totalPrice, minimum * product.price);
      assert.equal(button.disabled, true);
      assert.match(button.textContent, /Added to cart/);
      await h.click(button);
      assert.equal(h.cart().items[0].quantity, minimum);
    });
  }
});

test("unpriced cards offer a product-specific enquiry and never add to cart", async t => {
  const h = await cardHarness(t, { product: fixture({ price: 0 }) });
  assert.equal(h.document.querySelector('button[aria-label^="Add "]'), null);
  const enquiry = Array.from(h.document.querySelectorAll("a")).find(link => link.textContent === "Enquire for price");
  assert.ok(enquiry);
  assert.equal(enquiry.getAttribute("href"), "/contact?product=fixture-card");
  assert.match(h.document.body.textContent, /Price on request/);
  assert.deepEqual(h.cart().items, []);
});

test("a shared card saves to the viewer's wishlist without a personal remove callback", async t => {
  const removed = [];
  const h = await cardHarness(t, { mode: "shared", onRemove: (...args) => removed.push(args) });
  assert.equal(h.document.querySelector('button[aria-label^="Remove Fixture"]'), null);
  const save = h.document.querySelector('button[aria-label="Add to wishlist"]');
  assert.ok(save);
  assert.equal(save.getAttribute("aria-pressed"), "false");
  await h.click(save);
  assert.deepEqual(h.toggles, ["fixture-card"]);
  assert.deepEqual(removed, []);
});

async function pageHarness(t, options = {}) {
  const env = await environment(t);
  const Context = React.createContext(null);
  const removals = [];
  const toggles = [];
  const animation = [];
  let retries = 0;
  let lookupRetries = 0;
  let setWishlist;
  let lookup = { products: options.products || [], loading: false, error: "", ...options.lookup };
  const params = new URLSearchParams(options.query || "");
  function Provider({ children }) {
    const [state, setState] = React.useState({
      slugs: options.slugs || [], ready: true, syncing: false, signedIn: false, error: "", ...options.wishlist,
    });
    setWishlist = patch => setState(current => ({ ...current, ...patch }));
    const value = {
      ...state,
      retry: () => { retries++; },
      removeItem: slug => { removals.push(slug); setState(current => ({ ...current, slugs: current.slugs.filter(item => item !== slug) })); },
      toggleItem: slug => toggles.push(slug),
    };
    return React.createElement(Context.Provider, { value }, children);
  }
  const wishlistMock = { useWishlist: () => React.useContext(Context) };
  const lookupMock = { useWishlistProducts: slugs => ({
    ...lookup, products: lookup.products.filter(product => slugs.includes(product.slug)), retry: () => { lookupRetries++; },
  }) };
  const motionMock = {
    WishlistMotion: ({ children, phase }) => React.createElement("div", { "data-fixture-phase": phase }, children),
    useWishlistMotion: () => ({ removeCard: (element, complete) => animation.push({ element, complete }) }),
  };
  const Page = load("app/wishlist/page.tsx", {
    ...env.mocks,
    "next/navigation": { useSearchParams: () => params },
    "@/components/WishlistProvider": wishlistMock, "./WishlistProvider": wishlistMock,
    "@/components/CartProvider": { useCart: () => ({ addItem: () => {} }) },
    "@/components/wishlist/useWishlistProducts": lookupMock, "./useWishlistProducts": lookupMock,
    "@/components/wishlist/WishlistMotion": motionMock, "./WishlistMotion": motionMock,
  }).default;
  const render = async () => env.render(React.createElement(Provider, null, React.createElement(Page)));
  await render();
  return {
    ...env, removals, toggles, animation, retries: () => retries, lookupRetries: () => lookupRetries,
    updateWishlist: async patch => React.act(async () => setWishlist(patch)),
    updateLookup: async patch => { lookup = { ...lookup, ...patch }; await render(); },
    finishRemoval: async () => React.act(async () => animation.shift().complete()),
  };
}

test("an empty personal wishlist has its heading and message without product actions", async t => {
  const h = await pageHarness(t);
  assert.equal(h.document.querySelector("h1").textContent, "Wishlist");
  assert.match(h.document.querySelector("header").textContent, /Save your favorite products for later/);
  assert.match(h.document.querySelector('[role="status"]').textContent, /Your Wishlist is empty/);
  assert.equal(h.document.querySelectorAll("article, button").length, 0);
});

test("loading and lookup errors show retryable states without a false empty wishlist", async t => {
  const h = await pageHarness(t, { slugs: ["fixture-card"], lookup: { loading: true } });
  assert.match(h.document.querySelector('[role="status"]').textContent, /Loading your wishlist/);
  assert.doesNotMatch(h.document.body.textContent, /Your Wishlist is empty/);
  assert.equal(h.document.querySelectorAll("article,button").length, 0);
  await h.updateLookup({ loading: false, error: "Fixture catalogue unavailable." });
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Fixture catalogue unavailable/);
  await h.click(Array.from(h.document.querySelectorAll("button")).find(button => button.textContent === "Try again"));
  assert.equal(h.lookupRetries(), 1);
  assert.doesNotMatch(h.document.body.textContent, /Your Wishlist is empty/);
});

test("wishlist-provider errors use its retry action before any catalogue result is shown", async t => {
  const h = await pageHarness(t, { wishlist: { ready: false, error: "Fixture sync failed" } });
  assert.match(h.document.body.textContent, /We could not load your saved wishlist/);
  assert.doesNotMatch(h.document.body.textContent, /Your Wishlist is empty/);
  await h.click(Array.from(h.document.querySelectorAll("button")).find(button => button.textContent === "Try again"));
  assert.equal(h.retries(), 1);
  assert.equal(h.lookupRetries(), 0);
});

test("the final product is removed only after animation and then the minimal empty state replaces the toolbar", async t => {
  const h = await pageHarness(t, { slugs: ["fixture-card"], products: [fixture()] });
  const article = h.document.querySelector("article");
  await h.click(h.document.querySelector('button[aria-label^="Remove Fixture"]'));
  assert.equal(h.animation.length, 1);
  assert.equal(h.animation[0].element, article);
  assert.deepEqual(h.removals, []);
  assert.equal(h.document.querySelector('button[aria-label^="Remove Fixture"]').disabled, true);
  await h.finishRemoval();
  assert.deepEqual(h.removals, ["fixture-card"]);
  assert.equal(h.document.querySelector("article"), null);
  assert.match(h.document.querySelector('[role="status"]').textContent, /Your Wishlist is empty/);
  assert.equal(h.document.querySelectorAll("button").length, 0);
});

test("unavailable saved products remain distinguishable from an empty wishlist and can be removed", async t => {
  const h = await pageHarness(t, { slugs: ["fixture-unavailable"] });
  const unavailable = h.document.querySelector('[aria-label="Unavailable saved designs"]');
  assert.ok(unavailable);
  assert.match(unavailable.textContent, /1 saved item is no longer available/);
  assert.doesNotMatch(h.document.body.textContent, /Your Wishlist is empty/);
  const addAll = Array.from(h.document.querySelectorAll("button")).find(button => button.textContent === "Add all to cart");
  assert.equal(addAll.disabled, true);
  await h.click(h.document.querySelector('button[aria-label="Remove unavailable design fixture-unavailable"]'));
  assert.deepEqual(h.removals, ["fixture-unavailable"]);
  assert.match(h.document.querySelector('[role="status"]').textContent, /Your Wishlist is empty/);
});

test("shared wishlist routes display shared products and save hearts without personal removal", async t => {
  const h = await pageHarness(t, { query: "items=fixture-card", products: [fixture()] });
  assert.equal(h.document.querySelector("h1").textContent.replace(/\u00a0/g, " "), "Shared Wishlist");
  assert.equal(h.document.querySelectorAll("article").length, 1);
  assert.ok(h.document.querySelector('a[href="/wishlist"]'));
  assert.equal(h.document.querySelector('button[aria-label^="Remove Fixture"]'), null);
  await h.click(h.document.querySelector('button[aria-label="Add to wishlist"]'));
  assert.deepEqual(h.toggles, ["fixture-card"]);
  assert.deepEqual(h.removals, []);
});
