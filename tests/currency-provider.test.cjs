const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");
const currency = load("lib/currency.ts");

const response = (country = "US", overrides = {}) => ({
  country,
  rates: { INR: 1, USD: 0.01, GBP: 0.008, EUR: 0.009, JPY: 2, KWD: 0.003 },
  updatedAt: new Date().toISOString(),
  ...overrides,
});

async function mount(
  t,
  {
    saved,
    data = response(),
    pending = false,
    blockedStorage = false,
    hydrate = false,
  } = {},
) {
  const dom = new JSDOM("<div id='root'></div>", {
    url: "https://example.test",
  });
  if (saved)
    dom.window.localStorage.setItem(currency.CURRENCY_STORAGE_KEY, saved);
  let finish;
  const fetchResult = pending
    ? new Promise((resolve) => {
        finish = resolve;
      })
    : Promise.resolve(data);
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    localStorage: blockedStorage
      ? {
          getItem() {
            throw Error("blocked");
          },
          setItem() {
            throw Error("blocked");
          },
          removeItem() {
            throw Error("blocked");
          },
        }
      : dom.window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, options) => {
      assert.equal(url, "/api/currency");
      assert.equal(options.cache, "no-store");
      const body = await fetchResult;
      if (body instanceof Error) throw body;
      return Response.json(body);
    },
  };
  const previous = new Map(
    Object.keys(globals).map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  for (const [key, value] of Object.entries(globals))
    Object.defineProperty(globalThis, key, {
      value,
      writable: true,
      configurable: true,
    });
  const provider = load("components/CurrencyProvider.tsx");
  const Selector = load("components/CurrencySelector.tsx", {
    "./CurrencyProvider": provider,
  }).default;
  let api;
  function Probe() {
    api = provider.useCurrency();
    return React.createElement("output", null, api.formatPrice(100));
  }
  const tree = React.createElement(
    React.StrictMode,
    null,
    React.createElement(
      provider.CurrencyProvider,
      null,
      React.createElement(Probe),
      React.createElement(Selector),
    ),
  );
  const element = dom.window.document.getElementById("root");
  const errors = [];
  let root;
  if (hydrate)
    element.innerHTML = require("react-dom/server").renderToString(tree);
  const serverText = element.textContent;
  await React.act(async () => {
    root = hydrate
      ? require("react-dom/client").hydrateRoot(element, tree, {
          onRecoverableError: (error) => errors.push(error),
        })
      : require("react-dom/client").createRoot(element);
    if (!hydrate) root.render(tree);
  });
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const trigger = () => dom.window.document.querySelector('button[role="combobox"]');
  const openMenu = async () => {
    if (trigger().getAttribute("aria-expanded") === "true") return;
    await React.act(async () => {
      trigger().focus();
      trigger().click();
    });
  };
  return {
    dom,
    errors,
    serverText,
    get api() {
      return api;
    },
    async resolve(value = data) {
      await React.act(async () => finish(value));
    },
    async choose(value) {
      await React.act(async () => api.setCurrency(value));
    },
    openMenu,
    get trigger() { return trigger(); },
    get activeOption() {
      return dom.window.document.getElementById(trigger().getAttribute("aria-activedescendant"));
    },
    async pressKey(key) {
      const event = new dom.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      await React.act(async () => {
        trigger().focus();
        trigger().dispatchEvent(event);
      });
      return event;
    },
    async changeSelect(value) {
      await openMenu();
      await React.act(async () => {
        const option = dom.window.document.querySelector(`[role="option"][data-currency="${value}"]`);
        assert.ok(option, `Currency option ${value} is available`);
        option.click();
      });
    },
  };
}

test("country mapping and browser fallback do not infer country from language alone", () => {
  for (const [country, code] of [
    ["IN", "INR"],
    ["us", "USD"],
    ["GB", "GBP"],
    ["DE", "EUR"],
    ["AE", "AED"],
    ["JP", "JPY"],
    ["CA", "CAD"],
  ]) {
    assert.equal(currency.currencyForCountry(country), code);
  }
  assert.equal(currency.currencyForCountry("XX"), null);
  assert.equal(currency.detectBrowserCountry("Asia/Kolkata", ["en-US"]), "IN");
  assert.equal(currency.detectBrowserCountry("Europe/London", ["en-US"]), "GB");
  assert.equal(currency.detectBrowserCountry("UTC", ["en-CA"]), "CA");
  assert.equal(
    currency.detectBrowserCountry("UTC", ["invalid_locale", "en"]),
    null,
  );
});

test("automatic currency uses country, converts amounts and hydrates without mismatch", async (t) => {
  const h = await mount(t, { hydrate: true });
  assert.match(h.serverText, /₹100\.00/);
  assert.equal(h.api.currency, "USD");
  assert.equal(h.api.convertPrice(250), 2.5);
  assert.equal(h.api.formatPrice(250), "$2.50");
  assert.deepEqual(h.errors, []);
  assert.equal(
    h.dom.window.localStorage.getItem(currency.CURRENCY_STORAGE_KEY),
    null,
  );
});

test("selector persists manual preference, supports automatic reset and syncs tabs", async (t) => {
  const h = await mount(t, { saved: "GBP" });
  assert.equal(h.api.currency, "GBP");
  await h.openMenu();
  assert.equal(h.dom.window.document.querySelector('[role="option"][data-currency="auto"]').textContent, "Automatic (USD)");
  await h.changeSelect("EUR");
  assert.equal(h.api.currency, "EUR");
  assert.equal(
    h.dom.window.localStorage.getItem(currency.CURRENCY_STORAGE_KEY),
    "EUR",
  );
  await h.changeSelect("auto");
  assert.equal(h.api.currency, "USD");
  assert.equal(
    h.dom.window.localStorage.getItem(currency.CURRENCY_STORAGE_KEY),
    null,
  );
  await React.act(async () =>
    h.dom.window.dispatchEvent(
      new h.dom.window.StorageEvent("storage", {
        key: currency.CURRENCY_STORAGE_KEY,
        newValue: "JPY",
      }),
    ),
  );
  assert.equal(h.api.currency, "JPY");
  assert.equal(h.api.formatPrice(25), "¥50");
  await h.choose("KWD");
  assert.match(h.api.formatPrice(100), /0\.300/);
});

test("manual choice during country lookup is not overwritten by its late response", async (t) => {
  const h = await mount(t, { pending: true });
  await h.choose("INR");
  await h.resolve(response("US"));
  assert.equal(h.api.currency, "INR");
  assert.equal(h.api.country, "US");
  await h.choose(null);
  assert.equal(h.api.currency, "USD");
});

test("missing, malformed, stale and unavailable rates never relabel INR amounts", async (t) => {
  for (const data of [
    new Error("offline"),
    response("US", { rates: { INR: 1, USD: -1 } }),
    response("US", { updatedAt: "2000-01-01T00:00:00Z" }),
    { country: "US", rates: { INR: 1 }, updatedAt: null },
  ]) {
    await t.test(
      String(data.updatedAt ?? data.message ?? "unavailable"),
      async (child) => {
        const h = await mount(child, { data, saved: "USD" });
        assert.equal(h.api.currency, "INR");
        assert.equal(h.api.ratesAvailable, false);
        assert.equal(h.api.convertPrice(100), 100);
        assert.match(h.api.formatPrice(100), /100\.00/);
        assert.match(h.dom.window.document.body.textContent, /Showing INR/);
        await h.choose("USD");
        assert.equal(h.api.currency, "INR");
      },
    );
  }
});

test("currency selection works with blocked storage and ignores corrupt preferences", async (t) => {
  const h = await mount(t, { blockedStorage: true, saved: "not-a-currency" });
  assert.equal(h.api.currency, "USD");
  await h.choose("EUR");
  assert.equal(h.api.currency, "EUR");
  await h.choose("BOGUS");
  assert.equal(h.api.currency, "EUR");
});

test("dropdown shows local flags, full currency labels and featured currencies first", async (t) => {
  const data = response();
  Object.assign(data.rates, { CAD: 0.014, AED: 0.036, ALL: 1 });
  const h = await mount(t, { data });
  assert.equal(h.trigger.textContent, "USD");
  assert.equal(h.trigger.getAttribute("aria-label"), "Currency: USD");
  assert.equal(h.dom.window.document.querySelector('[role="listbox"]'), null);
  await h.openMenu();
  const options = [...h.dom.window.document.querySelectorAll('[role="option"]')];
  assert.deepEqual(options.slice(0, 6).map(option => option.textContent), [
    "US Dollar (USD)", "Euro (EUR)", "British Pound (GBP)",
    "Canadian Dollar (CAD)", "United Arab Emirates Dirham (AED)", "Albanian Lek (ALL)",
  ]);
  assert.deepEqual(options.slice(0, 6).map(option => option.querySelector("img").getAttribute("src")), [
    "/flags/us.svg", "/flags/eu.svg", "/flags/gb.svg", "/flags/ca.svg", "/flags/ae.svg", "/flags/al.svg",
  ]);
  assert.ok(options.slice(0, -1).every(option => option.querySelector("img").getAttribute("alt") === ""));
  assert.equal(options.at(-1).textContent, "Automatic (USD)");
  assert.equal(options.at(-1).getAttribute("aria-selected"), "true");
  await h.changeSelect("CAD");
  assert.equal(h.api.currency, "CAD");
  assert.equal(h.trigger.textContent, "CAD");
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  assert.equal(h.dom.window.document.activeElement, h.trigger);
});

test("keyboard navigation, typeahead and Escape preserve accessible selection behavior", async (t) => {
  const h = await mount(t, { saved: "GBP" });
  await h.pressKey("ArrowDown");
  assert.equal(h.trigger.getAttribute("aria-expanded"), "true");
  assert.equal(h.activeOption.dataset.currency, "GBP");
  assert.equal(h.dom.window.document.activeElement, h.trigger);
  await h.pressKey("Home");
  assert.equal(h.activeOption.dataset.currency, "USD");
  await h.pressKey("ArrowDown");
  assert.equal(h.activeOption.dataset.currency, "EUR");
  await h.pressKey("Enter");
  assert.equal(h.api.currency, "EUR");
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  await h.pressKey("ArrowUp");
  await h.pressKey("Home");
  let escapedToParent = false;
  const observeEscape = event => { if (event.key === "Escape") escapedToParent = true; };
  h.dom.window.document.addEventListener("keydown", observeEscape);
  const escape = await h.pressKey("Escape");
  h.dom.window.document.removeEventListener("keydown", observeEscape);
  assert.equal(escape.defaultPrevented, true);
  assert.equal(escapedToParent, false, "Escape closes the dropdown without closing its parent modal");
  assert.equal(h.api.currency, "EUR", "Navigating without confirming does not change currency");
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  for (const key of ["g", "b", "p"]) await h.pressKey(key);
  assert.equal(h.activeOption.dataset.currency, "GBP");
  await h.pressKey(" ");
  assert.equal(h.api.currency, "GBP");
  await h.openMenu();
  await h.pressKey("End");
  assert.equal(h.activeOption.dataset.currency, "auto");
  await h.pressKey("Enter");
  assert.equal(h.api.currency, "USD");
  assert.equal(h.api.preference, null);
});

test("outside pointer/focus and Tab dismiss the dropdown without changing currency", async (t) => {
  const h = await mount(t, { saved: "GBP" });
  await h.openMenu();
  await React.act(async () => h.dom.window.document.body.dispatchEvent(
    new h.dom.window.MouseEvent("pointerdown", { bubbles: true }),
  ));
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  await h.openMenu();
  const outside = h.dom.window.document.createElement("button");
  outside.textContent = "Next control";
  h.dom.window.document.body.append(outside);
  await React.act(async () => outside.focus());
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  assert.equal(h.dom.window.document.activeElement, outside);
  await h.openMenu();
  const tab = await h.pressKey("Tab");
  assert.equal(tab.defaultPrevented, false, "Tab can continue into the surrounding page or dialog");
  assert.equal(h.trigger.getAttribute("aria-expanded"), "false");
  assert.equal(h.api.currency, "GBP");
});
