const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

function currency(code, rate, locale = "en-US") {
  return {
    currency: code, rate,
    convertPrice: amount => amount * rate,
    formatPrice: (amount, options = {}) => new Intl.NumberFormat(locale, {
      ...options, style: "currency", currency: code,
    }).format(amount * rate),
  };
}

test("product selling and old prices both convert, preserving unavailable prices", () => {
  for (const variant of ["default", "card", "listing"]) {
    const ProductPrice = load("components/ProductPrice.tsx", {
      "@/components/CurrencyProvider": { useCurrency: () => currency("USD", 0.0125) },
    }).default;
    const dom = new JSDOM(renderToStaticMarkup(React.createElement(ProductPrice, { price: 100, mrp: 200, variant })));
    assert.match(dom.window.document.body.textContent, /Current price: \$1\.25/);
    assert.equal(dom.window.document.querySelector("del").textContent, "Old price: $2.50");
    dom.window.close();
    const unavailable = renderToStaticMarkup(React.createElement(ProductPrice, { price: 0, mrp: 200, variant }));
    assert.match(unavailable, /Price on request/);
    assert.doesNotMatch(unavailable, /\$|<del/);
  }
});

test("catalogue and wedding filter labels convert without changing INR membership", () => {
  const { CATALOGUE_RANGES, formatCatalogueRange, isInCatalogueRange } = load("lib/catalogue-ranges.ts");
  const { formatWeddingPriceBucket } = load("lib/wedding-cards.ts");
  const usd = currency("USD", 0.01);
  const titles = CATALOGUE_RANGES.map(range => formatCatalogueRange(range, usd.formatPrice).title);
  assert.deepEqual(titles, ["Under $0.25", "$0.25 – $0.5", "$0.5 – $1", "$1 – $2", "From $2"]);
  assert.equal(formatWeddingPriceBucket("under-25", usd.formatPrice), "Under $0.25");
  assert.equal(formatWeddingPriceBucket("25-50", usd.formatPrice), "$0.25 – $0.5");
  assert.equal(formatWeddingPriceBucket("on-request", usd.formatPrice), "Price on request");
  assert.equal(isInCatalogueRange(25, CATALOGUE_RANGES[0]), false);
  assert.equal(isInCatalogueRange(25, CATALOGUE_RANGES[1]), true);
  assert.equal(isInCatalogueRange(200, CATALOGUE_RANGES[4]), true);
});

test("Shop by Price renders translated labels while retaining the same range identifiers", () => {
  const ShopByPrice = load("components/home/ShopByPrice.tsx", {
    "@/components/CurrencyProvider": { useCurrency: () => currency("GBP", 0.01, "en-GB") },
    "./CatalogueModal": () => null,
  }).default;
  const dom = new JSDOM(renderToStaticMarkup(React.createElement(ShopByPrice, { previews: [] })));
  const document = dom.window.document;
  assert.equal(document.querySelector('[data-price-range="under-25"]').getAttribute("aria-label"), "Shop wedding cards: Under £0.25");
  assert.equal(document.querySelector('[data-price-range="from-200"]').getAttribute("aria-label"), "Shop wedding cards: £2 and above");
  assert.equal(document.querySelectorAll("button[data-price-range]").length, 5);
  dom.window.close();
});

test("contact budgets preserve their entered value across currency switches and submit consistent INR totals", async t => {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/contact", pretendToBeVisual: true,
  });
  const document = dom.window.document;
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const calls = [];
  const contactSignals = [];
  dom.window.addEventListener("shopping-contact-saved", event => contactSignals.push(event.detail));
  let savedResult = { success: true };
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document, navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement, HTMLInputElement: dom.window.HTMLInputElement,
    HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
    FormData: dom.window.FormData, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (url, init) => {
      calls.push({ url, payload: JSON.parse(init.body) });
      return { ok: true, json: async () => savedResult };
    },
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  // Plain HTML controls keep this test focused on currency and the real submit
  // handler, while the design system's controls have their own interaction tests.
  const native = tag => ({ children, ...props }) => React.createElement(tag, props, children);
  const button = ({ children, onPress, isDisabled, variant, ...props }) => React.createElement("button", {
    ...props, onClick: onPress, disabled: isDisabled,
  }, children);
  let selected = currency("USD", 0.01187);
  const motion = {
    expand: element => { element.hidden = false; },
    collapse: element => { element.hidden = true; },
    countTo: (element, value, formatter) => { element.textContent = formatter(value); },
  };
  const Form = load("components/contact/EnquiryForm.tsx", {
    "@/components/CurrencyProvider": { useCurrency: () => selected },
    "@/components/contact/ContactMotion": { useContactMotion: () => motion },
    "@/components/ui/button": { Button: button },
    "@/components/ui/input": { Input: native("input") },
    "@/components/ui/label": { Label: native("label") },
    "@/components/ui/card": { CardHeader: native("div"), CardContent: native("div") },
    "@/components/ui/textarea": { Textarea: native("textarea") },
    "@/components/ui/native-select": { NativeSelect: native("select"), NativeSelectOption: native("option") },
    "@/components/ui/radio-group": { RadioGroup: () => null, RadioGroupItem: () => null },
    "@/components/contact/ProductEnquiryBanner": () => null,
    "@/components/contact/EnquirySuccess": () => React.createElement("p", null, "Enquiry saved"),
    "@/lib/google-tracking": { trackLeadConversion: () => false },
  }).default;
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  const render = () => root.render(React.createElement(Form, { enquiryProduct: {
    slug: "test-card", designNo: "TEST01", name: "Test card", subject: "Hindu Wedding Card", image: null, minOrderQty: 1,
  } }));
  await React.act(async () => render());
  await React.act(async () => document.querySelector('[aria-controls="enquiry-budget"]').click());
  await React.act(async () => {
    for (const [name, value] of Object.entries({ name: "Fixture Customer", mobile: "9000000000", quantity: "100", budgetPerUnit: "1.23" })) {
      const input = document.querySelector(`[name="${name}"]`);
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    }
  });
  assert.match(document.querySelector('label[for="enquiry-budgetPerUnit"]').textContent, /USD/);
  for (const code of ["EUR", "GBP", "JPY", "USD"]) {
    selected = currency(code, code === "USD" ? 0.01187 : code === "JPY" ? 1.42 : 0.01011);
    await React.act(async () => render());
  }
  assert.equal(document.querySelector('[name="budgetPerUnit"]').value, "1.23");
  await React.act(async () => document.querySelector("form").dispatchEvent(new dom.window.Event("submit", {
    bubbles: true, cancelable: true,
  })));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/contact-lead");
  assert.equal(calls[0].payload.budgetPerUnit, "103.62");
  assert.equal(calls[0].payload.totalBudget, "10362");
  assert.equal(contactSignals.length, 0, "Success without a saved receipt does not link the form to shopping activity");
  assert.ok(document.querySelector("form"));
  savedResult = { success: true, id: "11111111-2222-4333-8444-555555555555" };
  await React.act(async () => document.querySelector("form").dispatchEvent(new dom.window.Event("submit", {
    bubbles: true, cancelable: true,
  })));
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].payload, calls[0].payload, "A retry keeps its request receipt and entered budget");
  assert.deepEqual(contactSignals, [undefined]);
  assert.match(document.body.textContent, /Enquiry saved/);
});
