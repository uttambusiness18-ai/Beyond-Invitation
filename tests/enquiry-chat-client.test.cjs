const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const reply = (body, status = 200) => Response.json(body, { status });

async function harness(t, options = {}) {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/products/card", pretendToBeVisual: true,
  });
  const { document } = dom.window;
  Object.defineProperty(dom.window, "innerWidth", { configurable: true, writable: true, value: options.width ?? 1024 });
  const visualViewport = new dom.window.EventTarget();
  Object.assign(visualViewport, { height: 844, offsetTop: 0 });
  if (options.visualViewport) Object.defineProperty(dom.window, "visualViewport", { value: visualViewport });
  document.body.style.overflow = "auto";
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  const calls = [];
  const timers = [];
  let handler = options.fetch || (async () => reply({ reply: "Here are our product details." }));
  const setTimeout = dom.window.setTimeout.bind(dom.window);
  dom.window.setTimeout = (callback, duration, ...args) => {
    if (duration === 50_000) { timers.push(callback); return 123456; }
    return setTimeout(callback, duration, ...args);
  };
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
    MutationObserver: dom.window.MutationObserver,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, init) => {
      const call = { url, init, payload: init.body ? JSON.parse(init.body) : undefined };
      calls.push(call);
      return handler(call);
    },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const mocks = {
    "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) },
    "next/dynamic": { __esModule: true, default: () => () => options.widget
      ? React.createElement("div", { "data-testid": "retained-panel" }, "Existing transcript")
      : React.createElement("button", null, "Ask about our products") },
  };
  const Component = load(options.loader ? "components/enquiry-chat/EnquiryChatLoader.tsx" : options.widget ? "components/enquiry-chat/EnquiryChatWidget.tsx" : "components/enquiry-chat/EnquiryChatPanel.tsx", mocks).default;
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  let open = true;
  let removed = false;
  const render = async () => {
    await React.act(async () => root.render(React.createElement(Component, { open, onClose: () => {} })));
  };
  await render();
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
  const fill = async value => React.act(async () => {
    const input = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  const submit = async () => React.act(async () => {
    document.querySelector("form").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  });
  const resetButton = () => [...document.querySelectorAll("button")].find(button => button.textContent === "New conversation");
  return {
    dom, document, calls, timers, fill, submit, unmount, resetButton, visualViewport,
    setFetch: value => { handler = value; },
    toggle: async value => { open = value; await render(); },
    reset: async () => React.act(async () => resetButton().click()),
  };
}

test("runtime server flag alone controls launcher and fails closed", async t => {
  for (const data of [{ enabled: false }, {}, { enabled: "true" }, { enabled: true }]) {
    await t.test(JSON.stringify(data), async t => {
      const h = await harness(t, { loader: true, fetch: async () => reply(data) });
      assert.equal(!!h.document.querySelector("button"), data.enabled === true);
      assert.equal(h.calls.length, 1);
      assert.equal(h.calls[0].url, "/api/enquiry/chat");
      assert.equal(h.calls[0].init.cache, "no-store");
      assert.equal(h.calls[0].init.credentials, "same-origin");
    });
  }
  await t.test("configuration unavailable", async t => {
    const h = await harness(t, { loader: true, fetch: async () => { throw new Error("offline"); } });
    assert.equal(h.document.querySelector("button"), null);
    assert.equal(h.calls.length, 1);
  });
});

test("chat identifies AI, links to human help, and never implies an enquiry submission", async t => {
  const h = await harness(t);
  assert.match(h.document.body.textContent, /AI product assistant/);
  assert.match(h.document.body.textContent, /This chat does not submit an enquiry/);
  assert.equal(h.document.querySelector('a[href="/contact"]').textContent, "Contact our team");
  assert.equal(h.document.querySelector("dialog").getAttribute("aria-describedby"), "enquiry-chat-disclosure");
  assert.equal(h.document.body.style.overflow, "hidden");
  await h.toggle(false);
  assert.equal(h.document.body.style.overflow, "auto");
});

test("mobile dialog follows keyboard visual viewport and returns to desktop CSS positioning", async t => {
  const h = await harness(t, { width: 390, visualViewport: true });
  const dialog = h.document.querySelector("dialog");
  assert.equal(dialog.style.height, "844px");
  assert.equal(dialog.style.top, "0px");
  await React.act(async () => {
    h.visualViewport.height = 410;
    h.visualViewport.offsetTop = 28;
    h.visualViewport.dispatchEvent(new h.dom.window.Event("resize"));
  });
  assert.equal(dialog.style.height, "410px");
  assert.equal(dialog.style.top, "28px");
  assert.equal(dialog.style.bottom, "auto");
  await React.act(async () => {
    h.dom.window.innerWidth = 1024;
    h.dom.window.dispatchEvent(new h.dom.window.Event("resize"));
  });
  assert.equal(dialog.style.height, "");
  assert.equal(dialog.style.top, "");
  await h.toggle(false);
  assert.equal(dialog.style.height, "");
});

test("tall consent notice hides only the launcher and preserves the mounted transcript", async t => {
  const h = await harness(t, { widget: true, width: 390 });
  const launcher = [...h.document.querySelectorAll("button")].find(button => button.textContent.includes("Ask about our products"));
  await React.act(async () => launcher.click());
  const panel = h.document.querySelector('[data-testid="retained-panel"]');
  assert.ok(panel);
  const header = h.document.createElement("header");
  header.className = "sticky";
  header.getBoundingClientRect = () => ({ bottom: 64 });
  const notice = h.document.createElement("section");
  notice.setAttribute("aria-labelledby", "cookie-consent-title");
  notice.getBoundingClientRect = () => ({ top: 110 });
  await React.act(async () => {
    h.document.body.append(header, notice);
    h.dom.window.dispatchEvent(new h.dom.window.Event("resize"));
  });
  assert.equal(launcher.classList.contains("hidden"), true);
  assert.equal(h.document.querySelector('[data-testid="retained-panel"]'), panel);
  await React.act(async () => notice.remove());
  assert.equal(launcher.classList.contains("hidden"), false);
  assert.equal(h.document.querySelector('[data-testid="retained-panel"]'), panel);
});

test("sends only the current message with same-origin cookies and retains transcript across close/reopen", async t => {
  const h = await harness(t);
  await h.fill("  Wedding cards in blue  ");
  await h.submit();
  assert.deepEqual(h.calls[0].payload, { message: "Wedding cards in blue" });
  assert.equal(h.calls[0].url, "/api/enquiry/chat");
  assert.equal(h.calls[0].init.method, "POST");
  assert.equal(h.calls[0].init.credentials, "same-origin");
  assert.equal(h.calls[0].init.cache, "no-store");
  assert.deepEqual(h.calls[0].init.headers, { "Content-Type": "application/json" });
  await h.toggle(false);
  await h.toggle(true);
  assert.match(h.document.querySelector('[role="log"]').textContent, /Wedding cards in blue/);
  assert.match(h.document.querySelector('[role="log"]').textContent, /Here are our product details/);
  await h.fill("What is the minimum quantity?");
  await h.submit();
  assert.deepEqual(h.calls[1].payload, { message: "What is the minimum quantity?" });
  assert.equal(h.dom.window.localStorage.length, 0);
  assert.equal(h.dom.window.sessionStorage.length, 0);
});

test("empty and oversized messages never send; Unicode text up to 2,000 characters is accepted", async t => {
  const h = await harness(t);
  for (const value of ["", "   ", "a".repeat(2001), "🌸".repeat(2001)]) {
    await h.fill(value);
    await h.submit();
  }
  assert.equal(h.calls.length, 0);
  assert.equal(h.document.querySelector('button[type="submit"]').disabled, true);
  assert.equal(h.document.querySelector("textarea").getAttribute("aria-invalid"), "true");
  await h.fill("🌸".repeat(2000));
  await h.submit();
  assert.equal(h.calls.length, 1);
  assert.equal(Array.from(h.calls[0].payload.message).length, 2000);
});

test("waiting state blocks simultaneous submissions and reset synchronously", async t => {
  let resolve;
  const h = await harness(t, { fetch: () => new Promise(done => { resolve = done; }) });
  await h.fill("Show me cards");
  await h.submit();
  await h.submit();
  await h.reset();
  assert.equal(h.calls.length, 1);
  assert.equal(h.document.querySelector("form").getAttribute("aria-busy"), "true");
  assert.equal(h.document.querySelector("textarea").disabled, true);
  assert.equal(h.resetButton().disabled, true);
  assert.match(h.document.querySelector('[role="status"]').textContent, /Waiting for the AI assistant/);
  await React.act(async () => resolve(reply({ reply: "Available designs" })));
  assert.equal(h.document.querySelector("textarea").disabled, false);
  assert.equal(h.document.querySelector('[role="alert"]'), null);
});

test("failed, malformed, empty and Accepted responses show errors without an invented assistant answer or retry", async t => {
  const h = await harness(t);
  for (const handler of [
    async () => reply({ error: "Please wait before sending another message." }, 429),
    async () => reply({ error: "Temporarily unavailable." }, 503),
    async () => reply({ reply: "" }),
    async () => reply({ reply: " Accepted " }),
    async () => reply({ unexpected: true }),
    async () => new Response("not JSON", { status: 502 }),
    async () => { throw new Error("private upstream details"); },
  ]) {
    h.setFetch(handler);
    const before = h.calls.length;
    await h.fill("What is available?");
    await h.submit();
    assert.equal(h.calls.length, before + 1);
    assert.ok(h.document.querySelector('[role="alert"]'));
    assert.doesNotMatch(h.document.querySelector('[role="log"]').textContent, /AI assistant/);
    assert.doesNotMatch(h.document.body.textContent, /private upstream details/);
  }
});

test("browser timeout aborts once and reports unavailability without retrying", async t => {
  const h = await harness(t, { fetch: ({ init }) => new Promise((resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  }) });
  await h.fill("Show me boxes");
  await h.submit();
  await React.act(async () => h.timers[0]());
  assert.equal(h.calls[0].init.signal.aborted, true);
  assert.equal(h.calls.length, 1);
  assert.match(h.document.querySelector('[role="alert"]').textContent, /unavailable/);
  assert.equal(h.document.querySelector("textarea").disabled, false);
});

test("new conversation clears transcript only after a confirmed server reset", async t => {
  const h = await harness(t);
  await h.fill("My product question");
  await h.submit();
  h.setFetch(async () => reply({ error: "Please wait." }, 409));
  await h.reset();
  assert.match(h.document.querySelector('[role="log"]').textContent, /My product question/);
  h.setFetch(async () => reply({ reset: true }));
  await h.reset();
  assert.equal(h.document.querySelector('[role="log"]').textContent, "");
  assert.equal(h.document.querySelector('[role="alert"]'), null);
  assert.equal(h.calls[2].init.method, "DELETE");
  assert.equal(h.calls[2].init.body, undefined);
  assert.equal(h.calls[2].init.credentials, "same-origin");
});

test("replies escape HTML and link only safe HTTPS URLs", () => {
  const SafeReply = load("components/enquiry-chat/SafeReply.tsx").default;
  const input = '<script>alert(1)</script> <img src=x onerror=alert(1)> [bad](javascript:alert(1)) http://unsafe.test https://user:password@example.test https://example.test/products/card?x=1&y=2. https://example.test\\@evil.test';
  const html = renderToStaticMarkup(React.createElement(SafeReply, { text: input }));
  const dom = new JSDOM(html);
  assert.equal(dom.window.document.querySelectorAll("script,img").length, 0);
  const links = [...dom.window.document.querySelectorAll("a")];
  assert.equal(links.length, 1);
  assert.equal(links[0].href, "https://example.test/products/card?x=1&y=2");
  assert.equal(links[0].target, "_blank");
  assert.equal(links[0].rel, "noopener noreferrer");
  assert.match(dom.window.document.body.textContent, /<script>alert\(1\)<\/script>/);
  dom.window.close();
});
