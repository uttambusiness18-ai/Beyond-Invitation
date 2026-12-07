const assert = require("node:assert/strict");
const test = require("node:test");
const { webcrypto } = require("node:crypto");
const React = require("react");
const { JSDOM, VirtualConsole } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const receipt = "11111111-2222-4333-8444-555555555555";
const response = (status, result) => ({
  ok: status >= 200 && status < 300,
  json: async () => result,
});

async function harness(t, options = {}) {
  // Synthetic details only; no resources load and every fetch is intercepted.
  const virtualConsole = new VirtualConsole();
  virtualConsole.sendTo(console, { omitJSDOMErrors: true });
  virtualConsole.on("jsdomError", error => {
    if (error.type === "css parsing" && String(error.detail).includes("data-react-aria-pressable")) return;
    console.error(error);
  });
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/", pretendToBeVisual: true, virtualConsole,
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
    window: dom.window, document,
    HTMLElement: dom.window.HTMLElement, Element: dom.window.Element,
    Node: dom.window.Node, NodeFilter: dom.window.NodeFilter,
    Document: dom.window.Document, ShadowRoot: dom.window.ShadowRoot,
    SVGElement: dom.window.SVGElement, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLButtonElement: dom.window.HTMLButtonElement, HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
    HTMLSelectElement: dom.window.HTMLSelectElement, HTMLFormElement: dom.window.HTMLFormElement,
    HTMLAnchorElement: dom.window.HTMLAnchorElement, MutationObserver: dom.window.MutationObserver,
    CSS: { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, character => `\\${character}`), supports: () => false },
    CustomEvent: dom.window.CustomEvent, navigator: dom.window.navigator,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    FormData: dom.window.FormData, getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    crypto: webcrypto, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, init) => {
      const call = { url, init, payload: JSON.parse(init.body) };
      calls.push(call);
      return handler(call);
    },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const WelcomeEnquiry = load("components/contact/WelcomeEnquiry.tsx", {
    "next/link": ({ children, ...props }) => React.createElement("a", props, children),
    "@/lib/google-tracking": { trackLeadConversion: () => true },
  }).default;
  let setOpen;
  function Host() {
    const [open, updateOpen] = React.useState(true);
    setOpen = updateOpen;
    return React.createElement(WelcomeEnquiry, { isOpen: open, onOpenChange: updateOpen });
  }
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  const component = React.createElement(Host);
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  await React.act(async () => root.render(options.strict ? React.createElement(React.StrictMode, null, component) : component));
  const nextFrame = () => new Promise(resolve => dom.window.requestAnimationFrame(resolve));
  await React.act(nextFrame);
  const dialog = () => document.querySelector('[role="dialog"]');
  const open = async () => {
    await React.act(async () => setOpen(true));
    await React.act(nextFrame);
  };
  const close = async () => {
    await React.act(async () => document.querySelector('button[aria-label="Close enquiry form"]').click());
    await React.act(nextFrame);
  };
  const fill = async (overrides = {}) => {
    const data = {
      name: "Fixture Customer", mobile: "+91 90000 00000",
      email: "enquiry-fixture@example.test", message: "Please help us choose invitations for 200 guests.",
      ...overrides,
    };
    await React.act(async () => {
      for (const [name, value] of Object.entries(data)) {
        const input = document.querySelector(`[name="${name}"]`);
        assert.ok(input, `Expected ${name} field`);
        const prototype = input.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype
          : input.tagName === "SELECT" ? dom.window.HTMLSelectElement.prototype : dom.window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value);
        input.dispatchEvent(new dom.window.Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
      }
    });
  };
  const submit = async () => React.act(async () => {
    document.querySelector('form[aria-label="Send an enquiry"]').dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  });
  return { dom, document, calls, contactSignals, dialog, open, close, fill, submit, nextFrame, setFetch: value => { handler = value; } };
}

test("welcome enquiry is open on mount without interaction and Escape restores scrolling", async t => {
  const h = await harness(t, { strict: true });
  assert.ok(h.dialog());
  assert.equal(h.document.getElementById(h.dialog().getAttribute("aria-labelledby")).textContent, "Request a Quote");
  assert.equal(h.dialog().getAttribute("aria-describedby"), null);
  assert.equal(h.document.documentElement.style.overflow, "hidden");
  assert.ok(h.dialog().contains(h.document.activeElement));
  assert.match(h.dialog().textContent, /Continue browsing/);
  await React.act(async () => h.document.activeElement.dispatchEvent(new h.dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
  await React.act(h.nextFrame);
  assert.equal(h.dialog(), null);
  assert.equal(h.document.documentElement.style.overflow, "");
  assert.equal(h.document.body.style.overflow, "auto");
  assert.equal(h.document.body.style.paddingRight, "5px");
  assert.deepEqual(h.calls, []);
});

test("invalid contact details are explained inline without sending an enquiry", async t => {
  const h = await harness(t);
  for (const [field, value] of [["name", "   "], ["mobile", "12345"], ["email", "invalid email"]]) {
    await h.fill({ [field]: value });
    await h.submit();
    assert.equal(h.calls.length, 0);
    assert.equal(h.contactSignals.length, 0);
    const input = h.document.querySelector(`[name="${field}"]`);
    assert.equal(input.getAttribute("aria-invalid"), "true");
    assert.ok(h.document.getElementById(input.getAttribute("aria-describedby")));
  }
});

test("pending enquiries block duplicate submissions and only a saved receipt shows success", async t => {
  let resolveFetch;
  const h = await harness(t, { fetch: () => new Promise(resolve => { resolveFetch = resolve; }) });
  await h.fill();
  await h.submit();
  await h.submit();
  assert.equal(h.calls.length, 1);
  assert.equal(h.document.querySelector('button[type="submit"]').disabled, true);
  assert.equal(h.document.querySelector("fieldset").disabled, true);
  assert.equal(h.document.querySelector("form").getAttribute("aria-busy"), "true");
  assert.doesNotMatch(h.dialog().textContent, /Enquiry received/);
  assert.equal(h.contactSignals.length, 0);
  const sent = h.calls[0];
  assert.equal(sent.url, "/api/contact-lead");
  assert.equal(sent.init.method, "POST");
  assert.equal(sent.payload.mobile, "9000000000");
  assert.equal(sent.payload.requirement, "Wedding Cards");
  assert.equal(sent.payload.subRequirement, "None Of The Above");
  assert.equal(sent.payload.message, "Please help us choose invitations for 200 guests.");
  assert.match(sent.payload.requestId, /^[0-9a-f-]{36}$/i);
  await React.act(async () => resolveFetch(response(200, { success: true, id: receipt })));
  assert.equal(h.document.querySelector("form"), null);
  assert.deepEqual(h.contactSignals, [undefined], "The saved-contact signal includes no contact details or receipt");
  assert.match(h.dialog().textContent, /Enquiry received/);
  assert.ok(h.document.getElementById(h.dialog().getAttribute("aria-describedby")));
  await h.close();
  assert.equal(h.dialog(), null);
});

test("failed saves retain details and identical retries reuse the request UUID", async t => {
  const h = await harness(t, { fetch: async () => response(503, { success: false, message: "Fixture storage unavailable." }) });
  await h.fill();
  await h.submit();
  assert.match(h.document.querySelector('[role="alert"]').textContent, /Fixture storage unavailable/);
  assert.equal(h.document.querySelector('[name="name"]').value, "Fixture Customer");
  assert.equal(h.document.querySelector('[name="message"]').value, "Please help us choose invitations for 200 guests.");
  assert.equal(h.document.querySelector('button[type="submit"]').disabled, false);
  h.setFetch(async () => response(200, { success: true }));
  await h.submit();
  assert.ok(h.document.querySelector('[role="alert"]'));
  assert.ok(h.document.querySelector("form"), "A missing receipt must not be accepted as a saved enquiry");
  assert.equal(h.contactSignals.length, 0);
  h.setFetch(async () => response(200, { success: true, id: receipt }));
  await h.submit();
  assert.equal(h.calls.length, 3);
  assert.ok(h.calls.every(call => call.payload.requestId === h.calls[0].payload.requestId));
  assert.match(h.dialog().textContent, /Enquiry received/);
  assert.deepEqual(h.contactSignals, [undefined], "A successful retry refreshes shopping activity");
});

test("honeypot success responses never signal a saved contact", async t => {
  const h = await harness(t, { fetch: async () => response(200, { success: true }) });
  await h.fill();
  h.document.querySelector('[name="website"]').value = "https://fixture.invalid";
  await h.submit();
  assert.equal(h.calls[0].payload.website, "https://fixture.invalid");
  assert.equal(h.contactSignals.length, 0);
  assert.ok(h.document.querySelector("form"));
});
