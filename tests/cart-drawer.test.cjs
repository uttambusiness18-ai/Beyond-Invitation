const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM, VirtualConsole } = require("jsdom");
const { load } = require("./channels/helper.cjs");
const { isValidPostalCode } = load("lib/postal-address.ts");

const fixture = (overrides = {}) => ({
  slug: "cream-card", name: "Cream floral invitation", printName: "F01",
  price: 80, mrp: 100, images: ["https://assets.example/cream.jpg"],
  emoji: "", category: "wedding", description: "A real catalogue fixture",
  subject: "Wedding Card", itemCode: "F01", ...overrides,
});

async function harness(t, { recommendations = [], fetchError = false, reducedMotion = true, strictMode = false, deferredMount = false } = {}) {
  const virtualConsole = new VirtualConsole();
  virtualConsole.sendTo(console, { omitJSDOMErrors: true });
  const dom = new JSDOM("<!doctype html><html><body><button id='cart-trigger'>Open cart</button><div id='root'></div></body></html>", {
    url: "https://example.test/wedding-cards", pretendToBeVisual: true, virtualConsole,
  });
  dom.window.matchMedia = () => ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  dom.window.scrollTo = () => {};
  // jsdom does not implement native modal dialog methods. Browser focus trapping
  // and the top layer require real browser verification; this stub tests event wiring.
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this._returnFocus = dom.window.document.activeElement;
    this.setAttribute("open", "");
  };
  dom.window.HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.removeAttribute("open");
    const dialog = this;
    dom.window.setTimeout(() => dialog.dispatchEvent(new dom.window.Event("close")), 0);
    this._returnFocus?.focus();
  };
  const requests = [];
  let shouldFail = fetchError;
  const originals = new Map();
  const globals = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage,
    HTMLElement: dom.window.HTMLElement, HTMLDialogElement: dom.window.HTMLDialogElement,
    Element: dom.window.Element, Node: dom.window.Node, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLTextAreaElement: dom.window.HTMLTextAreaElement, MutationObserver: dom.window.MutationObserver,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window), IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options) => {
      requests.push({ url: String(url), options });
      assert.equal(String(url), "/api/catalog/products?pricedOnly=true", "only the recommendation catalogue may be fetched in these tests");
      if (shouldFail) throw new Error("Catalogue temporarily unavailable");
      return { ok: true, json: async () => ({ products: recommendations, nextOffset: null, total: recommendations.length }) };
    },
  };
  for (const [name, value] of Object.entries(globals)) {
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
  });
  const cart = load("components/CartProvider.tsx");
  let value;
  function Probe() { value = cart.useCart(); return null; }
  const shippingCalls = [];
  const shipping = {
    quote: null, loading: false, error: "", validPincode: false,
    refresh: () => { shipping.refreshes += 1; }, refreshes: 0,
  };
  const Link = React.forwardRef(function Link({ href, children, prefetch, ...props }, ref) {
    return React.createElement("a", { ...props, href, ref }, children);
  });
  const Drawer = load("components/cart/CartDrawer.tsx", {
    "@/components/CartProvider": cart,
    "@/components/ProductImage": ({ storageTransform, ...props }) => React.createElement("img", props),
    "next/link": Link,
    "@/components/NavigationLink": { default: Link },
    "next/navigation": { usePathname: () => "/wedding-cards" },
    "@/components/useShippingQuote": {
      useShippingQuote: (items, pincode, selection) => {
        shippingCalls.push({ items, pincode, selection });
        return { ...shipping, validPincode: isValidPostalCode(pincode, selection.country) };
      },
    },
  }).default;
  const Trigger = load("components/CartButton.tsx", { "./CartProvider": cart }).default;
  const triggerStates = [];
  function DrawerHost() {
    const { isCartOpen } = cart.useCart();
    const [mounted, setMounted] = React.useState(!deferredMount);
    React.useEffect(() => { if (isCartOpen) setMounted(true); }, [isCartOpen]);
    return mounted ? React.createElement(Drawer) : null;
  }
  const render = () => React.act(async () => root.render(
    React.createElement(strictMode ? React.StrictMode : React.Fragment, null,
      React.createElement(cart.CartProvider, null,
        React.createElement(Trigger, { onNavigate: () => triggerStates.push(value.isCartOpen) }),
        React.createElement(DrawerHost), React.createElement(Probe))),
  ));
  await render();
  const click = async element => {
    assert.ok(element, "expected an actionable element");
    await React.act(async () => element.click());
  };
  const change = async (element, text) => {
    assert.ok(element, "expected an input element");
    const prototype = element.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype
      : element.tagName === "SELECT" ? dom.window.HTMLSelectElement.prototype : dom.window.HTMLInputElement.prototype;
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, text);
      element.dispatchEvent(new dom.window.Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
    });
  };
  const settleClose = () => React.act(async () => new Promise(resolve => setTimeout(resolve, 220)));
  return {
    dom, document: dom.window.document, cart: () => value, requests, shipping, shippingCalls, triggerStates,
    render, click, change, settleClose, recoverCatalogue: () => { shouldFail = false; },
    open: async () => React.act(async () => value.openCart()),
    add: async (product, quantity) => React.act(async () => value.addItem(product, quantity)),
  };
}

test("the cart trigger opens a named modal without navigating, and all close paths restore scroll", async t => {
  const h = await harness(t);
  h.document.body.style.overflow = "scroll";
  const trigger = h.document.querySelector('button[aria-haspopup="dialog"]');
  assert.equal(trigger.tagName, "BUTTON");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(h.requests.length, 0, "closed cart must not fetch recommendations");
  trigger.focus();
  await h.click(trigger);
  assert.deepEqual(h.triggerStates, [false], "navigation cleanup must run before opening the cart");
  const dialog = h.document.getElementById(trigger.getAttribute("aria-controls"));
  assert.ok(dialog instanceof h.dom.window.HTMLDialogElement);
  assert.equal(dialog.open, true);
  assert.ok(h.document.getElementById(dialog.getAttribute("aria-labelledby"))?.textContent.trim());
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(h.document.body.style.overflow, "hidden");
  await h.click(dialog.querySelector('[aria-label="Close cart"]'));
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, false);
  assert.equal(dialog.open, false);
  assert.equal(h.document.body.style.overflow, "scroll");

  await h.click(trigger);
  await React.act(async () => dialog.dispatchEvent(new h.dom.window.Event("cancel", { cancelable: true })));
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, false, "native Escape cancellation must synchronize context");
  assert.equal(dialog.open, false);
  assert.equal(h.document.body.style.overflow, "scroll");

  await h.click(trigger);
  await React.act(async () => dialog.dispatchEvent(new h.dom.window.MouseEvent("click", { bubbles: true, clientX: -1, clientY: -1 })));
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, false, "clicking the modal backdrop closes the cart");
  assert.equal(dialog.open, false);
  assert.equal(h.document.body.style.overflow, "scroll");
});

test("recommendations exclude current, unavailable, unpriced and imageless items and add the product minimum", async t => {
  const box = fixture({ slug: "rose-box", name: "Rose wedding box", subject: "Wedding Box", itemCode: "BOX01" });
  const h = await harness(t, { recommendations: [
    fixture(),
    fixture({ slug: "no-price", price: 0 }),
    fixture({ slug: "no-photo", images: [] }),
    fixture({ slug: "private-photo", images: ["/private/files/hidden.jpg"] }),
    fixture({ slug: "sold-out", stockStatus: "Out of Stock" }),
    box, { ...box },
    ...[1, 2, 3, 4].map(index => fixture({ slug: `design-${index}`, name: `Other invitation ${index}` })),
  ] });
  assert.equal(h.requests.length, 0);
  await h.add(fixture());
  const recommendations = () => h.document.querySelector('section[aria-label="You may also like"]');
  const recommendedLinks = () => [...recommendations().querySelectorAll('a[href^="/products/"]')].map(link => link.getAttribute("href"));
  assert.deepEqual([...new Set(recommendedLinks())], ["/products/rose-box", "/products/design-1", "/products/design-2", "/products/design-3"]);
  assert.equal(recommendations().querySelectorAll('button[aria-label^="Add "]').length, 4);
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].options.cache, "no-store", "recommendations must use current visitor pricing");
  await h.click(recommendations().querySelector('button[aria-label^="Add 25 of Rose wedding box"]'));
  assert.equal(h.cart().items.find(item => item.slug === "rose-box").quantity, 25);
  assert.equal(h.cart().isCartOpen, true);
  assert.equal(h.requests.length, 1, "editing the cart should filter existing results without another catalogue request");
  assert.ok(!recommendedLinks().includes("/products/rose-box"));
  assert.ok(recommendedLinks().includes("/products/design-4"));
  await h.click(h.document.querySelector('[aria-label="Close cart"]'));
  await h.settleClose();
  assert.equal(h.requests[0].options.signal.aborted, true, "closing cancels outstanding recommendation work");
});

test("a recommendation error is retryable without blocking the cart", async t => {
  const h = await harness(t, { recommendations: [fixture()], fetchError: true });
  await h.open();
  const recommendationSection = h.document.querySelector('section[aria-label="You may also like"]');
  const retry = [...recommendationSection.querySelectorAll("button")].find(button => button.textContent === "Try again");
  assert.ok(retry);
  assert.equal(h.document.querySelector("dialog").open, true);
  h.recoverCatalogue();
  await h.click(retry);
  assert.equal(h.requests.length, 2);
  assert.ok(recommendationSection.querySelector('button[aria-label^="Add 50 of"]'));
});

test("notes persist through panel changes and shipping runs only when explicitly expanded", async t => {
  const h = await harness(t);
  await h.add(fixture());
  assert.equal(h.shippingCalls.length, 0, "opening the cart must not initiate shipping quotes");
  const noteButton = h.document.querySelector('button[aria-controls="cart-drawer-note"]');
  const shippingButton = h.document.querySelector('button[aria-controls="cart-drawer-shipping"]');
  await h.click(noteButton);
  assert.equal(noteButton.getAttribute("aria-expanded"), "true");
  await h.change(h.document.getElementById("cart-drawer-order-note"), "Please call before dispatch.");
  assert.equal(h.cart().orderNote, "Please call before dispatch.");
  assert.equal(h.dom.window.sessionStorage.getItem("beyond-invitation-cart-note"), "Please call before dispatch.");
  assert.equal(h.shippingCalls.length, 0);
  await h.click(shippingButton);
  assert.equal(shippingButton.getAttribute("aria-expanded"), "true");
  assert.equal(noteButton.getAttribute("aria-expanded"), "false");
  assert.equal(h.document.getElementById("cart-drawer-order-note"), null);
  assert.ok(h.shippingCalls.length > 0);
  const pincode = h.document.getElementById("cart-drawer-pincode");
  await h.change(pincode, "12");
  await h.click(pincode.form.querySelector('button[type="submit"]'));
  assert.equal(pincode.getAttribute("aria-invalid"), "true");
  assert.equal(h.shipping.refreshes, 0);
  await h.change(pincode, "700001");
  assert.equal(h.cart().deliveryPincode, "700001");
  await h.click(pincode.form.querySelector('button[type="submit"]'));
  assert.equal(h.shipping.refreshes, 1);
  h.shipping.quote = { amountPaise: 12500, estimatedDeliveryDays: 3 };
  await h.render();
  assert.match(h.document.getElementById("cart-drawer-shipping-status").textContent, /125\.00/);
  assert.match(h.document.getElementById("cart-drawer-shipping-status").textContent, /3 days after dispatch/);
  await h.click(noteButton);
  assert.equal(h.document.getElementById("cart-drawer-order-note").value, "Please call before dispatch.");
  const quoteCalls = h.shippingCalls.length;
  await h.click(h.document.querySelector('button[aria-label^="Increase quantity of"]'));
  assert.equal(h.shippingCalls.length, quoteCalls, "collapsed shipping panel must not refresh quotes when quantities change");
  const checkout = [...h.document.querySelectorAll("button")].find(button => button.textContent.trim() === "Checkout");
  assert.equal(h.document.querySelector('a[href="/checkout"]'), null, "checkout must stay on the current page");
  await h.click(checkout);
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, false);
  assert.equal(h.cart().isCheckoutOpen, true);
  assert.equal(h.dom.window.location.pathname, "/wedding-cards");
  assert.equal(h.cart().orderNote, "Please call before dispatch.", "checkout handoff must retain the note");
});

test("shipping country changes preserve international postal formats and support destinations without a postcode", async t => {
  const h = await harness(t);
  await h.add(fixture());
  await h.click(h.document.querySelector('button[aria-controls="cart-drawer-shipping"]'));
  const country = h.document.getElementById("cart-drawer-country");
  const postcode = h.document.getElementById("cart-drawer-pincode");
  const check = () => postcode.form.querySelector('button[type="submit"]');
  assert.equal(country.value, "IN");
  assert.equal(postcode.inputMode, "numeric");
  assert.equal(postcode.maxLength, 6);
  await h.change(postcode, "700001");
  await h.change(country, "CA");
  assert.equal(h.cart().deliveryCountry, "CA");
  assert.equal(postcode.value, "", "switching country must clear the previous country's code");
  assert.equal(postcode.inputMode, "text");
  await h.change(postcode, "k1a ");
  assert.equal(postcode.value, "K1A ", "typing a Canadian postal separator must work");
  await h.change(postcode, "k1a 0b1");
  assert.equal(h.cart().deliveryPincode, "K1A 0B1");
  await h.click(check());
  assert.equal(h.shipping.refreshes, 1);
  assert.deepEqual(h.shippingCalls.at(-1).selection, { service: "standard", country: "CA" });
  assert.equal(h.shippingCalls.at(-1).pincode, "K1A 0B1");
  await h.change(country, "US");
  await h.change(postcode, "02108-1234");
  assert.equal(postcode.value, "02108-1234", "ZIP+4 leading zero and hyphen survive input");
  await h.click(check());
  assert.equal(h.shipping.refreshes, 2);
  await h.change(country, "AE");
  assert.equal(postcode.value, "");
  assert.equal(postcode.required, false);
  await h.click(check());
  assert.equal(postcode.getAttribute("aria-invalid"), null);
  assert.equal(h.shipping.refreshes, 3, "a destination without postcodes can request a quote with an empty code");
  assert.deepEqual(h.shippingCalls.at(-1).selection, { service: "standard", country: "AE" });
});

test("international country estimates do not claim postal serviceability and shipping errors stay visible", async t => {
  const h = await harness(t);
  await h.add(fixture());
  await h.click(h.document.querySelector('button[aria-controls="cart-drawer-shipping"]'));
  await h.change(h.document.getElementById("cart-drawer-country"), "GB");
  await h.change(h.document.getElementById("cart-drawer-pincode"), "SW1A 1AA");
  h.shipping.quote = { amountPaise: 125000, estimatedDeliveryDays: 8, quoteScope: "country", checkoutAvailable: false };
  await h.render();
  const status = () => h.document.getElementById("cart-drawer-shipping-status").textContent;
  assert.match(status(), /Country-level shipping estimate/);
  assert.match(status(), /United Kingdom/);
  assert.match(status(), /final fee for your address need confirmation/);
  assert.doesNotMatch(status(), /available to SW1A/);
  h.shipping.quote = null;
  h.shipping.error = "International shipping rates are temporarily unavailable.";
  await h.render();
  assert.match(status(), /International shipping rates are temporarily unavailable/);
});

test("reopening during the close animation keeps the modal and scroll lock active", async t => {
  const h = await harness(t, { reducedMotion: false });
  h.document.body.style.overflow = "auto";
  h.document.body.style.paddingRight = "7px";
  await h.open();
  const dialog = h.document.querySelector("dialog");
  await h.click(dialog.querySelector('[aria-label="Close cart"]'));
  await h.open();
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, true);
  assert.equal(dialog.open, true);
  assert.equal(dialog.getAttribute("data-state"), "open");
  assert.equal(h.document.body.style.overflow, "hidden");
  await h.click(dialog.querySelector('[aria-label="Close cart"]'));
  await h.settleClose();
  assert.equal(h.document.body.style.overflow, "auto");
  assert.equal(h.document.body.style.paddingRight, "7px");
});

test("a drawer mounted on demand remains open under StrictMode effect replay", async t => {
  const h = await harness(t, { strictMode: true, deferredMount: true });
  assert.equal(h.document.querySelector("dialog"), null);
  await h.click(h.document.querySelector('button[aria-haspopup="dialog"]'));
  await h.settleClose();
  assert.equal(h.cart().isCartOpen, true);
  assert.equal(h.document.querySelector("dialog").open, true);
  assert.equal(h.document.body.style.overflow, "hidden");
});

test("drawer quantity controls honor card minimums and recalculate the subtotal before removal", async t => {
  const h = await harness(t);
  await h.add(fixture());
  assert.equal(h.cart().items[0].quantity, 50);
  assert.equal(h.cart().isCartOpen, true);
  const dialog = h.document.querySelector("dialog");
  const decrease = () => dialog.querySelector('button[aria-label^="Decrease quantity of"]');
  const increase = () => dialog.querySelector('button[aria-label^="Increase quantity of"]');
  assert.equal(decrease().disabled, true);
  assert.match(dialog.textContent, /4,000\.00/);
  await h.click(increase());
  assert.equal(h.cart().items[0].quantity, 75);
  assert.equal(decrease().disabled, false);
  assert.match(dialog.textContent, /6,000\.00/);
  await h.click(decrease());
  assert.equal(h.cart().items[0].quantity, 50);
  assert.equal(decrease().disabled, true);
  await h.click(dialog.querySelector('button[aria-label^="Remove "][aria-label$=" from cart"]'));
  assert.equal(h.cart().items.length, 0);
  assert.match(dialog.textContent, /cart is empty/i);
  const checkout = [...dialog.querySelectorAll("button")].find(button => button.textContent.trim() === "Checkout");
  assert.ok(checkout?.disabled, "empty cart must not expose an active checkout action");
});
