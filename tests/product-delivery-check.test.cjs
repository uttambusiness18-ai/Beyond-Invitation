const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

async function mount(t, { country = "IN", pincode = "" } = {}) {
  const dom = new JSDOM("<!doctype html><div id='root'></div>", { url: "https://example.test/products/cream-card" });
  const document = dom.window.document;
  const requests = [];
  const savedDestinations = [];
  const globals = {
    window: dom.window, document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLSelectElement: dom.window.HTMLSelectElement, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options) => {
      assert.equal(url, "/api/shipping/quote");
      const body = JSON.parse(options.body);
      requests.push(body);
      return Response.json({ quote: {
        country: body.country, pincode: body.pincode, service: "standard",
        subtotalPaise: 100000, amountPaise: 5000, totalPaise: 105000,
        currency: "INR", weightKg: 1, courierId: 1, courierName: "Test courier",
        estimatedDeliveryDays: 7, expiresAt: Date.now() + 60000,
        ...(body.country !== "IN" ? { quoteScope: "country", checkoutAvailable: false } : {}),
      } });
    },
  };
  const originals = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const Cart = React.createContext(null);
  let destination;
  let replaceDestination;
  const ProductDeliveryCheck = load("components/ProductDeliveryCheck.tsx", {
    "./CartProvider": { useCart: () => React.useContext(Cart) },
    "next/link": ({ children, href, ...props }) => React.createElement("a", { ...props, href }, children),
  }).default;
  function Host() {
    const [saved, setSaved] = React.useState({ country, pincode });
    destination = saved;
    replaceDestination = setSaved;
    const setDeliveryDestination = React.useCallback((nextCountry, nextPincode) => {
      const next = { country: nextCountry, pincode: nextPincode };
      savedDestinations.push(next);
      setSaved(next);
    }, []);
    return React.createElement(Cart.Provider, {
      value: { deliveryCountry: saved.country, deliveryPincode: saved.pincode, setDeliveryDestination },
    }, React.createElement(ProductDeliveryCheck, { slug: "cream-card", itemCode: "CARD01", quantity: 50 }));
  }
  await React.act(async () => root.render(React.createElement(Host)));
  const change = (element, value) => React.act(async () => {
    const prototype = element.tagName === "SELECT" ? dom.window.HTMLSelectElement.prototype : dom.window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
    element.dispatchEvent(new dom.window.Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
  return {
    document, requests, savedDestinations,
    get destination() { return destination; },
    country: () => document.querySelector('select[name="delivery-country"]'),
    postal: () => document.querySelector('input[name="delivery-pincode"]'),
    status: () => document.querySelector('[role="status"]').textContent,
    change,
    setSavedDestination: next => React.act(async () => replaceDestination(next)),
    check: () => React.act(async () => document.querySelector('button[type="submit"]').click()),
    settle: () => React.act(async () => new Promise(resolve => setTimeout(resolve, 450))),
  };
}

test("the product delivery checker preserves leading-zero US ZIP codes and saves their country together", async t => {
  const h = await mount(t);
  await h.change(h.country(), "US");
  await h.change(h.postal(), "00501");
  assert.equal(h.postal().value, "00501");
  await h.check();
  assert.deepEqual(h.destination, { country: "US", pincode: "00501" });
  await h.settle();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].country, "US");
  assert.equal(h.requests[0].pincode, "00501");
  assert.deepEqual(h.requests[0].items, [{ slug: "cream-card", itemCode: "CARD01", quantity: 50 }]);
  assert.ok(h.savedDestinations.length > 0);
  assert.ok(h.savedDestinations.every(saved => saved.country === "US" && saved.pincode === "00501"), "country and postal code are persisted in one update without a mixed destination");
});

test("UK postcode spaces remain typeable and international country quotes never promise exact delivery", async t => {
  const h = await mount(t);
  await h.change(h.country(), "GB");
  assert.equal(h.postal().inputMode, "text");
  await h.change(h.postal(), "sw1a ");
  assert.equal(h.postal().value, "SW1A ");
  await h.change(h.postal(), "sw1a 1aa");
  assert.equal(h.postal().value, "SW1A 1AA");
  await h.settle();
  assert.equal(h.requests.length, 0, "typing does not run an availability check before submission");
  await h.check();
  await h.settle();
  assert.equal(h.requests[0].country, "GB");
  assert.equal(h.requests[0].pincode, "SW1A 1AA");
  assert.match(h.status(), /Shipping estimate for United Kingdom/);
  assert.match(h.status(), /does not confirm delivery to your exact address/);
  assert.doesNotMatch(h.status(), /Delivery available/);
  assert.deepEqual(h.destination, { country: "GB", pincode: "SW1A 1AA" });
});

test("a destination without postal codes still requires an explicit product delivery check", async t => {
  const h = await mount(t, { country: "AE", pincode: "" });
  assert.equal(h.country().value, "AE");
  assert.equal(h.postal().required, false);
  await h.settle();
  assert.equal(h.requests.length, 0, "a valid empty postcode must not trigger a check on mount");
  assert.equal(h.savedDestinations.length, 0);
  await h.check();
  await h.settle();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].country, "AE");
  assert.equal(h.requests[0].pincode, "");
  assert.deepEqual(h.destination, { country: "AE", pincode: "" });
  assert.match(h.status(), /Shipping estimate for United Arab Emirates/);
  assert.doesNotMatch(h.status(), /Delivery available/);
});

test("switching product delivery countries clears the previous availability result immediately", async t => {
  const h = await mount(t, { country: "IN", pincode: "700001" });
  await h.check();
  await h.settle();
  assert.match(h.status(), /Delivery available to 700001, India/);
  await h.change(h.country(), "US");
  assert.equal(h.postal().value, "");
  assert.doesNotMatch(h.status(), /Delivery available/);
  assert.doesNotMatch(h.status(), /700001/);
  await h.settle();
  assert.equal(h.requests.length, 1, "changing country must wait for a new explicit check");
});

test("a new cart destination clears a checked result when untouched product fields are prefilled", async t => {
  const h = await mount(t, { country: "IN", pincode: "700001" });
  await h.check();
  await h.settle();
  assert.match(h.status(), /Delivery available to 700001, India/);
  await h.setSavedDestination({ country: "US", pincode: "00501" });
  assert.equal(h.country().value, "US");
  assert.equal(h.postal().value, "00501");
  assert.doesNotMatch(h.status(), /Delivery available/);
  assert.doesNotMatch(h.status(), /700001/);
  await h.settle();
  assert.equal(h.requests.length, 1, "prefilling a new destination still waits for an explicit check");
});
