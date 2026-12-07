const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

async function harness(t, initialPath = "/") {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/",
  });
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document,
    HTMLElement: dom.window.HTMLElement, Node: dom.window.Node,
    navigator: dom.window.navigator, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: () => { throw new Error("Shell integration tests must not use the network."); },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  let pathname = initialPath;
  const Empty = () => null;
  const Provider = ({ children }) => children;
  const closeCart = () => {};
  const closeCheckout = () => {};
  const Shell = load("components/StorefrontShell.tsx", {
    "next/dynamic": () => Empty,
    "next/navigation": { usePathname: () => pathname },
    "./Navbar": Empty,
    "./Footer": Empty,
    "./GoogleTracking": Empty,
    "./ShoppingActivityTracker": Empty,
    "./enquiry-chat/EnquiryChatLoader": Empty,
    "./CookiesConsent": () => React.createElement("div", { "data-testid": "cookies" }, "Cookie preferences"),
    "./CurrencyProvider": { CurrencyProvider: Provider },
    "./AuthProvider": { AuthProvider: Provider },
    "./WishlistProvider": { WishlistProvider: Provider },
    "./CartProvider": {
      CartProvider: Provider,
      useCart: () => ({ isCartOpen: false, isCheckoutOpen: false, closeCart, closeCheckout }),
    },
    // The real dialog's accessibility and submission behavior are covered separately.
    "./contact/WelcomeEnquiry": ({ isOpen, onOpenChange }) => isOpen
      ? React.createElement("div", { role: "dialog", "aria-label": "Welcome enquiry" },
        React.createElement("button", { onClick: () => onOpenChange(false) }, "Continue browsing"))
      : null,
  }).default;
  const { document } = dom.window;
  const { createRoot } = require("react-dom/client");
  let root = createRoot(document.getElementById("root"));
  const render = () => root.render(React.createElement(Shell, null,
    React.createElement("p", { "data-testid": "page" }, "Page content")));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  await React.act(async () => render());
  return {
    document,
    dialog: () => document.querySelector('[role="dialog"]'),
    cookies: () => document.querySelector('[data-testid="cookies"]'),
    dismiss: () => React.act(async () => document.querySelector('[role="dialog"] button').click()),
    navigate: nextPath => React.act(async () => { pathname = nextPath; render(); }),
    reload: async () => {
      await React.act(async () => root.unmount());
      root = createRoot(document.getElementById("root"));
      await React.act(async () => render());
    },
  };
}

test("storefront opens enquiry immediately, defers cookies, and keeps it dismissed across navigation", async t => {
  const h = await harness(t);
  assert.ok(h.dialog(), "A fresh storefront load must show the enquiry");
  assert.equal(h.cookies(), null, "Cookie consent must not obscure the enquiry");
  await h.dismiss();
  assert.equal(h.dialog(), null);
  assert.ok(h.cookies(), "Cookie consent becomes available after dismissal");
  await h.navigate("/wedding-cards");
  assert.equal(h.dialog(), null, "Client navigation must preserve dismissal");
  assert.ok(h.cookies());
  await h.reload();
  assert.ok(h.dialog(), "A new page load must show the enquiry again");
  assert.equal(h.cookies(), null);
});

test("admin routes render their content without the storefront enquiry", async t => {
  const h = await harness(t, "/admin");
  assert.ok(h.document.querySelector('[data-testid="page"]'));
  assert.equal(h.dialog(), null);
  assert.equal(h.cookies(), null);
  await h.navigate("/admin/contact-enquiries");
  assert.ok(h.document.querySelector('[data-testid="page"]'));
  assert.equal(h.dialog(), null);
  assert.equal(h.cookies(), null);
});
