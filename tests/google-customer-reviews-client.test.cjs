const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const payload = (id = "order-one") => ({
  merchant_id: 5898273309,
  order_id: id,
  email: "fixture-buyer@example.test",
  delivery_country: "IN",
  estimated_delivery_date: "2026-12-21",
});

async function harness(t, { strict = false, Reviews: suppliedReviews } = {}) {
  // Resource loading and script execution are disabled. Google is always mocked;
  // neither fixture details nor real customer data can leave this test process.
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/checkout/success#receipt=private-fixture",
  });
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document,
    HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const Reviews = suppliedReviews || load("components/checkout/GoogleCustomerReviews.tsx").default;
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  const render = async (optIn, key = "same-component") => {
    const component = React.createElement(Reviews, { optIn, key });
    await React.act(async () => root.render(strict ? React.createElement(React.StrictMode, null, component) : component));
  };
  const remove = async () => React.act(async () => root.render(null));
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  };
  t.after(close);
  const calls = [];
  const pending = [];
  function provider({ delayed = false, throwLoad = false, throwRender = false } = {}) {
    dom.window.gapi = {
      load(module, callback) {
        assert.equal(module, "surveyoptin");
        if (throwLoad) throw new Error("Module blocked");
        if (delayed) pending.push(callback);
        else callback();
      },
      surveyoptin: {
        render(options) {
          calls.push(options);
          if (throwRender) throw new Error("Dialog blocked");
        },
      },
    };
  }
  const ready = async () => React.act(async () => dom.window.beyondGoogleCustomerReviewsReady?.());
  const flush = async () => React.act(async () => { while (pending.length) pending.shift()(); });
  return { Reviews, close, dom, document: dom.window.document, render, remove, provider, ready, flush, calls, pending };
}

test("no payload loads no Google script, then delayed confirmation offers the verified payload", async t => {
  const h = await harness(t);
  await h.render(null);
  assert.equal(h.document.querySelectorAll("script").length, 0);
  assert.equal(h.dom.window.beyondGoogleCustomerReviewsReady, undefined);
  const order = payload();
  await h.render(order);
  const script = h.document.querySelector("script");
  assert.equal(script.src, "https://apis.google.com/js/platform.js?onload=beyondGoogleCustomerReviewsReady");
  assert.equal(script.async, true);
  assert.equal(script.defer, true);
  assert.equal(script.referrerPolicy, "no-referrer");
  assert.ok(!script.outerHTML.includes(order.email));
  assert.equal(typeof h.dom.window.beyondGoogleCustomerReviewsReady, "function");
  assert.deepEqual(h.calls, []);
  h.provider();
  await h.ready();
  assert.deepEqual(h.calls, [order]);
  assert.equal(h.dom.window.localStorage.length, 0);
  assert.equal(h.dom.window.sessionStorage.length, 0);
});

test("StrictMode, repeated callbacks, rerenders and remounts render an order only once per page", async t => {
  const h = await harness(t, { strict: true });
  await h.render(payload());
  assert.equal(h.document.querySelectorAll("script").length, 1);
  h.provider({ delayed: true });
  await h.ready();
  const callback = h.pending[0];
  await h.flush();
  await React.act(async () => callback());
  await h.render({ ...payload() });
  await h.remove();
  await h.render(payload(), "remount");
  await h.flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.document.querySelectorAll("script").length, 1);
});

test("navigation to a new order reuses the loaded platform and cancels the previous order callback", async t => {
  const h = await harness(t);
  await h.render(payload("previous-order"));
  h.provider({ delayed: true });
  await h.ready();
  await h.render(payload("current-order"));
  await h.flush();
  assert.deepEqual(h.calls.map(call => call.order_id), ["current-order"]);
  assert.equal(h.document.querySelectorAll("script").length, 1);
});

test("a payload removed before the platform loads cannot show a survey later", async t => {
  const h = await harness(t);
  await h.render(payload());
  await h.render(null);
  h.provider();
  await h.ready();
  assert.deepEqual(h.calls, []);
});

test("unmount cancels an already requested survey module callback", async t => {
  const h = await harness(t);
  h.provider({ delayed: true });
  await h.render(payload());
  await h.remove();
  await h.flush();
  assert.deepEqual(h.calls, []);
});

test("script errors leave the receipt usable and a later mount can retry", async t => {
  const h = await harness(t);
  await h.render(payload());
  await React.act(async () => h.document.querySelector("script").dispatchEvent(new h.dom.window.Event("error")));
  assert.deepEqual(h.calls, []);
  assert.equal(h.document.querySelectorAll("script").length, 0);
  assert.equal(h.dom.window.beyondGoogleCustomerReviewsReady, undefined);
  await h.remove();
  await h.render(payload());
  h.provider();
  await h.ready();
  assert.equal(h.calls.length, 1);
});

test("Google load and render errors do not escape into checkout", async t => {
  const h = await harness(t);
  h.provider({ throwLoad: true });
  await h.render(payload("load-error"));
  assert.deepEqual(h.calls, []);
  h.provider({ throwRender: true });
  await h.render(payload("render-error"));
  await h.remove();
  await h.render(payload("render-error"));
  assert.equal(h.calls.length, 1);
});

test("deduplication does not suppress a survey in a new browser document", async t => {
  const h = await harness(t);
  h.provider();
  await h.render(payload());
  assert.equal(h.calls.length, 1);
  await h.close();
  const nextPage = await harness(t, { Reviews: h.Reviews });
  nextPage.provider();
  await nextPage.render(payload());
  assert.equal(nextPage.calls.length, 1);
});
