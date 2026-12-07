const assert = require("node:assert/strict");
const test = require("node:test");
const { webcrypto } = require("node:crypto");
const React = require("react");
const { JSDOM, VirtualConsole } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const product = {
  slug: "fixture-potli-01",
  name: "Fixture embroidered potli bag",
  designNo: "FIXTURE-P01",
  subject: "Potli Bags",
};
const receipt = "11111111-2222-4333-8444-555555555555";
const response = (status, result) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => result,
});

async function harness(t, options = {}) {
  // No resources/scripts are loaded; every fetch is replaced before rendering.
  // All form data is synthetic and remains inside this test process.
  const virtualConsole = new VirtualConsole();
  virtualConsole.sendTo(console, { omitJSDOMErrors: true });
  virtualConsole.on("jsdomError", error => {
    // jsdom 25 cannot parse React Aria's injected @layer touch-action rule.
    if (error.type === "css parsing" && String(error.detail).includes("data-react-aria-pressable")) return;
    console.error(error);
  });
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/products/fixture-potli-01",
    pretendToBeVisual: true,
    virtualConsole,
  });
  const { document } = dom.window;
  document.body.style.overflow = "auto";
  document.body.style.paddingRight = "5px";
  Object.defineProperty(document.documentElement, "clientWidth", { value: 1000 });
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  dom.window.scrollTo = () => {};
  const calls = [];
  const contactSignals = [];
  dom.window.addEventListener("shopping-contact-saved", event => contactSignals.push(event.detail));
  let handler = options.fetch || (async () => response(200, { success: true, id: receipt }));
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window,
    document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    NodeFilter: dom.window.NodeFilter,
    Document: dom.window.Document,
    ShadowRoot: dom.window.ShadowRoot,
    SVGElement: dom.window.SVGElement,
    HTMLInputElement: dom.window.HTMLInputElement,
    HTMLButtonElement: dom.window.HTMLButtonElement,
    HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
    HTMLSelectElement: dom.window.HTMLSelectElement,
    HTMLFormElement: dom.window.HTMLFormElement,
    HTMLAnchorElement: dom.window.HTMLAnchorElement,
    MutationObserver: dom.window.MutationObserver,
    CSS: { escape: (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, character => `\\${character}`), supports: () => false },
    CustomEvent: dom.window.CustomEvent,
    navigator: dom.window.navigator,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    FormData: dom.window.FormData,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    crypto: webcrypto,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, init) => {
      const call = { url, init, payload: JSON.parse(init.body) };
      calls.push(call);
      return handler(call);
    },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const Consultation = load("components/ProductConsultation.tsx").default;
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  const component = React.createElement(Consultation, { product });
  await React.act(async () => root.render(options.strict ? React.createElement(React.StrictMode, null, component) : component));
  let removed = false;
  const unmount = async () => {
    if (removed) return;
    removed = true;
    await React.act(async () => root.unmount());
  };
  t.after(async () => {
    await unmount();
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  const trigger = () => document.querySelector("#root button");
  const dialog = () => document.querySelector('[role="dialog"]');
  const nextFrame = () => new Promise(resolve => dom.window.requestAnimationFrame(resolve));
  const open = async () => {
    await React.act(async () => { trigger().focus(); trigger().click(); });
    await React.act(nextFrame);
  };
  const close = async () => {
    await React.act(async () => document.querySelector('button[aria-label="Close consultation form"]').click());
    await React.act(nextFrame);
  };
  const fill = async (overrides = {}) => {
    const data = {
      name: "Fixture Customer",
      mobile: "+91 90000 00000",
      email: "consultation-fixture@example.test",
      notes: "Please discuss 100 bags and gold printing.",
      ...overrides,
    };
    await React.act(async () => {
      for (const [name, value] of Object.entries(data)) {
        const input = document.querySelector(`[name="${name}"]`);
        const prototype = input.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value);
        input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      }
    });
  };
  const submit = async () => React.act(async () => {
    document.querySelector("form").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  });
  return { dom, document, calls, contactSignals, trigger, dialog, open, close, fill, submit, unmount, nextFrame, setFetch: (value) => { handler = value; } };
}

test("callback dialog opens accessibly, omits scheduling, and restores focus and scrolling on Escape", async t => {
  const h = await harness(t, { strict: true });
  assert.equal(h.dialog(), null);
  await h.open();
  assert.ok(h.dialog());
  assert.equal(h.document.activeElement.name, "name");
  assert.equal(h.document.documentElement.style.overflow, "hidden");
  assert.ok(h.document.getElementById(h.dialog().getAttribute("aria-labelledby")));
  assert.ok(h.document.getElementById(h.dialog().getAttribute("aria-describedby")));
  assert.equal(h.document.querySelectorAll('input[type="date"], input[type="time"], input[type="datetime-local"]').length, 0);
  assert.match(h.dialog().textContent, /Fixture embroidered potli bag/);
  await React.act(async () => h.document.activeElement.dispatchEvent(new h.dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
  await React.act(h.nextFrame);
  assert.equal(h.dialog(), null);
  assert.equal(h.document.activeElement, h.trigger());
  assert.equal(h.document.body.style.overflow, "auto");
  assert.equal(h.document.body.style.paddingRight, "5px");
  assert.deepEqual(h.calls, []);
});

test("missing name, malformed email, and invalid Indian mobile never send a request", async t => {
  const h = await harness(t);
  await h.open();
  await h.fill({ name: "" });
  await h.submit();
  assert.equal(h.calls.length, 0);
  await h.fill({ email: "invalid email" });
  await h.submit();
  assert.equal(h.calls.length, 0);
  await h.fill({ mobile: "12345" });
  await h.submit();
  assert.equal(h.calls.length, 0);
  const mobile = h.document.querySelector('[name="mobile"]');
  assert.equal(mobile.getAttribute("aria-invalid"), "true");
  assert.equal(h.document.activeElement, mobile);
  assert.match(h.document.getElementById(mobile.getAttribute("aria-describedby")).textContent, /10-digit Indian mobile/);
  await h.fill({ name: "   " });
  await h.submit();
  assert.equal(h.calls.length, 0);
  assert.equal(h.document.activeElement.name, "name");
  assert.equal(h.contactSignals.length, 0);
});

test("pending submission blocks duplicates and only a saved receipt shows the 24-hour confirmation", async t => {
  let resolveFetch;
  const h = await harness(t, { fetch: () => new Promise(resolve => { resolveFetch = resolve; }) });
  await h.open();
  await h.fill();
  await h.submit();
  assert.equal(h.calls.length, 1);
  assert.equal(h.document.querySelector('button[type="submit"]').disabled, true);
  assert.equal(h.document.querySelector("fieldset").disabled, true);
  assert.equal(h.document.querySelector("form").getAttribute("aria-busy"), "true");
  assert.doesNotMatch(h.dialog().textContent, /Request received/);
  assert.equal(h.contactSignals.length, 0);
  await h.submit();
  assert.equal(h.calls.length, 1);
  const sent = h.calls[0];
  assert.equal(sent.url, "/api/contact-lead");
  assert.equal(sent.init.method, "POST");
  assert.equal(sent.payload.requirement, "Design Consultation");
  assert.equal(sent.payload.mobile, "9000000000");
  assert.deepEqual(sent.payload.consultation.product, product);
  assert.equal(sent.payload.consultation.notes, "Please discuss 100 bags and gold printing.");
  assert.ok(!("preferredDate" in sent.payload.consultation));
  assert.ok(!("preferredTime" in sent.payload.consultation));
  await React.act(async () => resolveFetch(response(200, { success: true, id: receipt })));
  assert.equal(h.document.querySelector("form"), null);
  assert.deepEqual(h.contactSignals, [undefined]);
  assert.match(h.dialog().textContent, /Request received/);
  assert.match(h.dialog().textContent, /Our team will contact you within 24 hours/);
  assert.equal(h.document.activeElement.textContent, "Request received");
  await h.close();
  await h.open();
  assert.match(h.dialog().textContent, /Request received/);
  assert.equal(h.document.querySelector("form"), null);
  assert.equal(h.calls.length, 1);
});

test("failed save preserves details across close/reopen and retries the same request UUID", async t => {
  const h = await harness(t, { fetch: async () => response(503, { success: false, message: "Fixture storage unavailable." }) });
  await h.open();
  await h.fill();
  await h.submit();
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Fixture storage unavailable/);
  assert.equal(h.document.querySelector('[name="notes"]').value, "Please discuss 100 bags and gold printing.");
  assert.equal(h.document.querySelector('button[type="submit"]').disabled, false);
  assert.doesNotMatch(h.dialog().textContent, /Request received/);
  await h.close();
  await h.open();
  assert.equal(h.document.querySelector('[name="name"]').value, "Fixture Customer");
  assert.equal(h.document.querySelector('[name="mobile"]').value, "+91 90000 00000");
  h.setFetch(async () => response(200, { success: true }));
  await h.submit();
  assert.ok(h.document.querySelector('[role="alert"]'));
  assert.ok(h.document.querySelector("form"), "success without a durable receipt is not accepted");
  assert.equal(h.contactSignals.length, 0);
  h.setFetch(async () => response(200, { success: true, id: receipt }));
  await h.submit();
  assert.equal(h.calls.length, 3);
  assert.ok(h.calls.every(call => call.payload.requestId === h.calls[0].payload.requestId));
  assert.match(h.dialog().textContent, /Request received/);
  assert.deepEqual(h.contactSignals, [undefined], "A durable retry refreshes shopping activity without sharing its receipt");
});

test("changing a failed request creates a new UUID while closing a pending request preserves its result", async t => {
  const h = await harness(t, { fetch: async () => response(503, { success: false }) });
  await h.open();
  await h.fill();
  await h.submit();
  let resolveFetch;
  h.setFetch(() => new Promise(resolve => { resolveFetch = resolve; }));
  await h.fill({ notes: "Please discuss 200 bags instead." });
  await h.submit();
  assert.notEqual(h.calls[0].payload.requestId, h.calls[1].payload.requestId);
  await h.close();
  assert.equal(h.dialog(), null);
  await React.act(async () => resolveFetch(response(200, { success: true, id: receipt })));
  await h.open();
  assert.match(h.dialog().textContent, /Request received/);
  assert.equal(h.calls.length, 2);
});

test("unmount cancels an in-flight request without allowing real network traffic", async t => {
  const h = await harness(t, { fetch: ({ init }) => new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("Fixture aborted")), { once: true });
  }) });
  await h.open();
  await h.fill();
  await h.submit();
  await h.unmount();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].init.signal.aborted, true);
  assert.equal(h.document.body.style.overflow, "auto");
});
