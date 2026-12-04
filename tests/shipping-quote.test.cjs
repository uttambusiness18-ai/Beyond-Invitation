const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

function quoteFor(body, overrides = {}) {
  return {
    country: body.country, pincode: body.pincode, service: "standard",
    subtotalPaise: 100000, amountPaise: 5000, totalPaise: 105000,
    currency: "INR", weightKg: 1, courierId: 1, courierName: "Test courier",
    estimatedDeliveryDays: 7, expiresAt: Date.now() + 60000, ...overrides,
  };
}

async function mount(t, initial, respond = body => Response.json({ quote: quoteFor(body) })) {
  const dom = new JSDOM("<!doctype html><div id='root'></div>");
  const requests = [];
  const globals = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options) => {
      assert.equal(url, "/api/shipping/quote");
      const body = JSON.parse(options.body);
      requests.push({ body, signal: options.signal });
      return respond(body);
    },
  };
  const originals = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const { useShippingQuote } = load("components/useShippingQuote.ts");
  let destination = initial;
  let value;
  function Probe() {
    value = useShippingQuote([{ slug: "cream-card", quantity: 50 }], destination.pincode, { service: "standard", country: destination.country });
    return null;
  }
  const render = () => React.act(async () => root.render(React.createElement(Probe)));
  await render();
  return {
    requests,
    get value() { return value; },
    setDestination: async next => { destination = next; await render(); },
    settle: () => React.act(async () => new Promise(resolve => setTimeout(resolve, 450))),
    act: callback => React.act(async () => callback()),
  };
}

test("changing country invalidates an existing quote even when the postal code is unchanged", async t => {
  const h = await mount(t, { country: "US", pincode: "10001" });
  await h.settle();
  assert.equal(h.value.quote.country, "US");
  assert.equal(h.requests[0].body.country, "US");
  await h.setDestination({ country: "FR", pincode: "10001" });
  assert.equal(h.value.quote, null, "an old destination quote must disappear before the next request finishes");
  assert.equal(h.value.loading, true);
  assert.equal(h.requests[0].signal.aborted, true);
  await h.settle();
  assert.equal(h.requests[1].body.country, "FR");
  assert.equal(h.value.quote.country, "FR");
});

test("countries without postcodes can request rates with an empty postcode", async t => {
  const h = await mount(t, { country: "AE", pincode: "" });
  assert.equal(h.value.validPincode, true);
  await h.settle();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].body.country, "AE");
  assert.equal(h.requests[0].body.pincode, "");
  assert.equal(h.value.quote.country, "AE");
});

test("international quote requests preserve alphanumeric postal codes and normalize case", async t => {
  const h = await mount(t, { country: "CA", pincode: " k1a 0b1 " });
  await h.settle();
  assert.equal(h.requests[0].body.pincode, "K1A 0B1");
  assert.equal(h.requests[0].body.country, "CA");
  assert.equal(h.value.quote.pincode, "K1A 0B1");
});

test("quotes for another country are rejected even if the postcode and totals match", async t => {
  const h = await mount(t, { country: "FR", pincode: "10001" }, body => Response.json({ quote: quoteFor(body, { country: "US" }) }));
  await h.settle();
  assert.equal(h.value.quote, null);
  assert.equal(h.value.loading, false);
  assert.match(h.value.error, /Shipping could not be calculated/);
});

test("a late response for an earlier country cannot overwrite the current quote", async t => {
  let resolveOld;
  const h = await mount(t, { country: "US", pincode: "10001" }, body => body.country === "US"
    ? new Promise(resolve => { resolveOld = () => resolve(Response.json({ quote: quoteFor(body) })); })
    : Response.json({ quote: quoteFor(body) }));
  await h.settle();
  assert.equal(h.value.quote, null);
  await h.setDestination({ country: "FR", pincode: "10001" });
  await h.settle();
  assert.equal(h.value.quote.country, "FR");
  await h.act(() => resolveOld());
  assert.equal(h.value.quote.country, "FR");
  assert.equal(h.requests[0].signal.aborted, true);
});
