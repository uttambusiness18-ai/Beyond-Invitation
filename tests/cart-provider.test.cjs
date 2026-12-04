const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const CART_KEY = "beyond-invitation-cart-v2";
const DESTINATION_KEY = "beyond-invitation-delivery-destination";
const LEGACY_PINCODE_KEY = "beyond-invitation-delivery-pincode";
const { CART_NOTE_STORAGE_KEY, ORDER_NOTE_MAX_LENGTH } = load("lib/cart-note.ts");
const card = { slug: "card", name: "Wedding invitation", subject: "Wedding Card", price: 20, mrp: 25, images: [], emoji: "", itemCode: "CARD" };
const draft = {
  name: "Test Customer", email: "customer@example.test", contact: "9999999999",
  addressLine1: "Test address", addressLine2: "", city: "Kolkata", state: "West Bengal",
  pincode: "700001", country: "India", notes: "Older checkout instructions",
};

async function mount(t, { savedItems, savedNote, savedDraft, savedDestination, savedPincode, checkout = false, blockedStorage = false } = {}) {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://example.test/" });
  if (savedItems) dom.window.localStorage.setItem(CART_KEY, JSON.stringify(savedItems));
  if (savedDestination !== undefined) dom.window.localStorage.setItem(DESTINATION_KEY, JSON.stringify(savedDestination));
  if (savedPincode !== undefined) dom.window.localStorage.setItem(LEGACY_PINCODE_KEY, savedPincode);
  if (savedNote !== undefined) dom.window.sessionStorage.setItem(CART_NOTE_STORAGE_KEY, savedNote);
  if (savedDraft) dom.window.sessionStorage.setItem("beyond-checkout-draft", JSON.stringify({ expiresAt: Date.now() + 60000, form: savedDraft }));
  const unavailable = { getItem() { throw new Error("Storage unavailable"); }, setItem() { throw new Error("Storage unavailable"); }, removeItem() { throw new Error("Storage unavailable"); } };
  const globals = {
    window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement,
    Event: dom.window.Event, IS_REACT_ACT_ENVIRONMENT: true,
    localStorage: blockedStorage ? unavailable : dom.window.localStorage,
    sessionStorage: blockedStorage ? unavailable : dom.window.sessionStorage,
    fetch: async (url) => Response.json(String(url).includes("cities") ? { cities: ["Kolkata"] } : { states: ["West Bengal"] }),
  };
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const provider = load("components/CartProvider.tsx");
  let api;
  let payment;
  const renders = [];
  function Probe() {
    api = provider.useCart();
    renders.push({ ready: api.ready, count: api.items.length });
    return null;
  }
  const Checkout = checkout ? load("components/checkout/CheckoutContent.tsx", {
    "@/components/CartProvider": provider,
    "@/components/AuthProvider": { useAuth: () => ({ user: null }) },
    "@/components/ProductPrice": () => null,
    "next/link": ({ children, href }) => React.createElement("a", { href }, children),
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/components/useRazorpayCheckout": { useRazorpayCheckout: () => ({ loading: false, startCheckout: value => { payment = value; } }) },
    "@/components/useShippingQuote": { useShippingQuote: () => ({ quote: { totalPaise: 105000, subtotalPaise: 100000, amountPaise: 5000, expiresAt: Date.now() + 60000 }, loading: false, validPincode: true, refresh() {} }) },
  }).default : null;
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  const render = async () => React.act(async () => root.render(React.createElement(React.StrictMode, null,
    React.createElement(provider.CartProvider, null, React.createElement(Probe), Checkout && React.createElement(Checkout, { onBackToCart: () => api.openCart(), onComplete() {} })),
  )));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  await render();
  return {
    dom, renders, get api() { return api; }, get payment() { return payment; },
    act: async callback => React.act(async () => callback(api)),
    async remount() { await React.act(async () => root.render(null)); await render(); },
    async editNote(value) {
      const input = dom.window.document.querySelector("textarea");
      assert.ok(input);
      await React.act(async () => {
        Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(input, value);
        input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      });
    },
  };
}

test("cart hydrates before persisting, retains quantity rules, and opens only for valid additions", async (t) => {
  const h = await mount(t, { savedItems: [{ ...card, slug: "potli", subject: "Potli Bags", quantity: 11, minimumQuantity: 50, quantityStep: 50 }, { ...card, slug: "invalid", price: 0 }] });
  assert.equal(h.renders[0].ready, false);
  assert.equal(h.api.ready, true);
  assert.equal(h.api.items.length, 1);
  assert.equal(h.api.items[0].quantity, 10);
  assert.equal(h.api.items[0].quantityStep, 10);
  assert.equal(JSON.parse(localStorage.getItem(CART_KEY)).length, 1);
  const open = h.api.openCart;
  const close = h.api.closeCart;
  await h.act(api => api.addItem(card));
  assert.equal(h.api.isCartOpen, true);
  assert.equal(h.api.items.find(item => item.slug === "card").quantity, 50);
  await h.act(api => api.addItem(card, 76));
  assert.equal(h.api.items.find(item => item.slug === "card").quantity, 125);
  await h.act(api => api.setQuantity("card", 1));
  assert.equal(h.api.items.find(item => item.slug === "card").quantity, 50);
  await h.act(api => api.closeCart());
  await h.act(api => api.addItem({ ...card, slug: "box", subject: "Wedding Box" }, undefined, { openCart: false }));
  assert.equal(h.api.items.find(item => item.slug === "box").quantity, 25);
  assert.equal(h.api.isCartOpen, false);
  for (const price of [0, -1, NaN, Infinity]) await h.act(api => api.addItem({ ...card, slug: "unpriced", price }));
  assert.equal(h.api.items.some(item => item.slug === "unpriced"), false);
  assert.equal(h.api.isCartOpen, false);
  assert.equal(h.api.openCart, open);
  assert.equal(h.api.closeCart, close);
  await h.act(api => api.openCart());
  assert.equal(h.api.isCartOpen, true);
});

test("international delivery country and postal code persist together and changing country clears the old code", async (t) => {
  const h = await mount(t);
  await h.act(api => api.setDeliveryCountry("GB"));
  await h.act(api => api.setDeliveryPincode("sw1a "));
  assert.equal(h.api.deliveryPincode, "SW1A ", "typing spaces is preserved in the current input");
  assert.equal(localStorage.getItem(DESTINATION_KEY), null, "incomplete codes are not persisted");
  await h.act(api => api.setDeliveryPincode("sw1a 1aa"));
  assert.deepEqual(JSON.parse(localStorage.getItem(DESTINATION_KEY)), { country: "GB", pincode: "SW1A 1AA" });
  await h.remount();
  assert.equal(h.api.deliveryCountry, "GB");
  assert.equal(h.api.deliveryPincode, "SW1A 1AA");
  assert.equal(h.api.deliveryDestinationSet, true);
  await h.act(api => api.setDeliveryCountry("US"));
  assert.equal(h.api.deliveryPincode, "");
  assert.equal(localStorage.getItem(DESTINATION_KEY), null);
  await h.act(api => api.setDeliveryPincode("02108-1234"));
  await h.remount();
  assert.equal(h.api.deliveryCountry, "US");
  assert.equal(h.api.deliveryPincode, "02108-1234");
});

test("delivery destinations without postal codes retain an explicitly selected country on reload", async (t) => {
  const h = await mount(t, { savedDestination: { country: "AE", pincode: "" } });
  assert.equal(h.api.deliveryCountry, "AE");
  assert.equal(h.api.deliveryPincode, "");
  assert.equal(h.api.deliveryDestinationSet, true);
  await h.remount();
  assert.deepEqual(JSON.parse(localStorage.getItem(DESTINATION_KEY)), { country: "AE", pincode: "" });
  assert.equal(h.api.deliveryCountry, "AE");
});

test("legacy saved Indian PINs migrate to a country and postal-code pair", async (t) => {
  const h = await mount(t, { savedPincode: "700001" });
  assert.equal(h.api.deliveryCountry, "IN");
  assert.equal(h.api.deliveryPincode, "700001");
  assert.deepEqual(JSON.parse(localStorage.getItem(DESTINATION_KEY)), { country: "IN", pincode: "700001" });
  assert.equal(localStorage.getItem(LEGACY_PINCODE_KEY), null);
});

for (const destination of [{ country: "ZZ", pincode: "12345" }, { country: "CA", pincode: "700001" }]) {
  test(`invalid saved destination ${destination.country}/${destination.pincode} cannot become an Indian PIN`, async (t) => {
    const h = await mount(t, { savedDestination: destination, savedPincode: "700001" });
    assert.equal(h.api.deliveryCountry, "IN");
    assert.equal(h.api.deliveryPincode, "");
    assert.equal(h.api.deliveryDestinationSet, false);
    assert.equal(localStorage.getItem(DESTINATION_KEY), null);
    assert.equal(localStorage.getItem(LEGACY_PINCODE_KEY), null);
  });
}

test("cart and checkout openings are mutually exclusive without changing the current route", async (t) => {
  const h = await mount(t);
  const originalUrl = h.dom.window.location.href;
  await h.act(api => api.addItem(card));
  assert.equal(h.api.isCartOpen, true);
  assert.equal(h.api.isCheckoutOpen, false);
  const openCheckout = h.api.openCheckout;
  const closeCheckout = h.api.closeCheckout;
  await h.act(api => api.openCheckout());
  assert.equal(h.api.isCartOpen, false);
  assert.equal(h.api.isCheckoutOpen, true);
  await h.act(api => api.openCart());
  assert.equal(h.api.isCartOpen, true);
  assert.equal(h.api.isCheckoutOpen, false);
  await h.act(api => api.openCheckout());
  await h.act(api => api.closeCheckout());
  assert.equal(h.api.isCheckoutOpen, false);
  assert.equal(h.api.isCartOpen, false);
  assert.equal(h.api.openCheckout, openCheckout);
  assert.equal(h.api.closeCheckout, closeCheckout);
  assert.equal(h.dom.window.location.href, originalUrl);
});

test("session notes override older drafts, including explicit clears after reload", async (t) => {
  const h = await mount(t, { savedDraft: draft, savedNote: "New drawer instructions" });
  assert.equal(h.api.orderNote, "New drawer instructions");
  await h.act(api => api.setOrderNote(""));
  assert.equal(sessionStorage.getItem(CART_NOTE_STORAGE_KEY), "");
  assert.equal(localStorage.getItem(CART_NOTE_STORAGE_KEY), null);
  await h.remount();
  assert.equal(h.api.orderNote, "");
  await h.act(api => api.setOrderNote("x".repeat(ORDER_NOTE_MAX_LENGTH + 20)));
  assert.equal(h.api.orderNote.length, ORDER_NOTE_MAX_LENGTH);
  await h.act(api => api.clearCart());
  assert.equal(h.api.orderNote, "");
  await h.remount();
  assert.equal(h.api.orderNote, "");
});

test("existing unexpired checkout notes are retained when no cart note has been stored", async (t) => {
  const h = await mount(t, { savedDraft: draft });
  assert.equal(h.api.orderNote, draft.notes);
  assert.equal(sessionStorage.getItem(CART_NOTE_STORAGE_KEY), draft.notes);
});

test("checkout does not restore stale draft notes after the drawer note was cleared", async (t) => {
  const h = await mount(t, { savedItems: [{ ...card, quantity: 50 }], savedDraft: draft, savedNote: "", checkout: true });
  assert.equal(h.dom.window.document.querySelector("textarea").value, "");
  await h.remount();
  assert.equal(h.dom.window.document.querySelector("textarea").value, "");
  const pay = [...h.dom.window.document.querySelectorAll("button")].find(button => button.textContent === "Pay Now");
  await h.act(() => pay.click());
  assert.equal(h.payment.customer.notes, "");
});

test("cart and notes continue in memory when browser storage is unavailable", async (t) => {
  const h = await mount(t, { blockedStorage: true });
  assert.equal(h.api.ready, true);
  await h.act(api => { api.addItem(card); api.setOrderNote("Leave with reception"); });
  assert.equal(h.api.items[0].quantity, 50);
  assert.equal(h.api.orderNote, "Leave with reception");
  await h.act(api => api.clearCart());
  assert.equal(h.api.items.length, 0);
  assert.equal(h.api.orderNote, "");
});

test("checkout restores other draft fields without replacing the shared note and sends the latest note to payment", async (t) => {
  const h = await mount(t, { savedItems: [{ ...card, quantity: 50 }], savedDraft: draft, savedNote: "Latest drawer instructions", checkout: true });
  assert.equal(h.dom.window.document.querySelector("textarea").value, "Latest drawer instructions");
  await h.editNote("  Checkout instructions  ");
  assert.equal(h.api.orderNote, "  Checkout instructions  ");
  await h.remount();
  assert.equal(h.dom.window.document.querySelector("textarea").value, "  Checkout instructions  ");
  await h.act(api => api.setOrderNote("  Drawer edit after checkout opened  "));
  assert.equal(h.dom.window.document.querySelector("textarea").value, "  Drawer edit after checkout opened  ");
  const pay = [...h.dom.window.document.querySelectorAll("button")].find(button => button.textContent === "Pay Now");
  assert.equal(pay.disabled, false);
  await h.act(() => pay.click());
  assert.ok(h.payment);
  assert.equal(h.payment.customer.notes, "Drawer edit after checkout opened");
  assert.equal(h.payment.customer.name, draft.name);
  assert.equal(JSON.parse(sessionStorage.getItem("beyond-checkout-draft")).form.notes, "  Drawer edit after checkout opened  ");
  await h.act(() => h.payment.onSuccess({ paymentId: "test", websiteOrderId: "test", paymentPending: false }));
  assert.equal(h.api.items.length, 0);
  assert.equal(h.api.orderNote, "");
  assert.equal(sessionStorage.getItem("beyond-checkout-draft"), null);
});
