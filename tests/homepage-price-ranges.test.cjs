const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const { CATALOGUE_RANGES, getCatalogueRange, isInCatalogueRange } = load("lib/catalogue-ranges.ts");
const { COLLECTION_PAGE_SIZE } = load("lib/catalog-browse-options.ts");

function fixture(slug, price, overrides = {}) {
  return {
    catalogId: slug,
    slug,
    name: `Wedding invitation ${slug}`,
    itemCode: slug,
    itemCategory: "Wedding Card",
    subject: "Hindu Wedding Card",
    price,
    mrp: 999,
    images: [`/products/${slug}.webp`],
    videos: [],
    description: "A wedding invitation.",
    dimensions: {},
    ...overrides,
  };
}

function catalogue(products, reprice = cards => cards) {
  const reads = [];
  const pricingInputs = [];
  const api = load("lib/catalogue-range-products.ts", {
    "@/lib/catalog": {
      fetchWeddingCardProductsBase: async () => {
        reads.push("cards");
        return products;
      },
    },
    "@/lib/reseller": {
      applyResellerPricingToProducts: async cards => {
        pricingInputs.push(cards);
        return reprice(cards);
      },
    },
  });
  return { ...api, reads, pricingInputs };
}

test("the five selling-price bands cover positive prices once, including exact boundaries and prices above 200", () => {
  assert.deepEqual(CATALOGUE_RANGES.map(range => range.id), ["under-25", "25-50", "50-100", "100-200", "from-200"]);
  for (const [price, id] of [
    [0.01, "under-25"], [24.99, "under-25"],
    [25, "25-50"], [49.99, "25-50"],
    [50, "50-100"], [99.99, "50-100"],
    [100, "100-200"], [199.99, "100-200"],
    [200, "from-200"], [250, "from-200"], [1000000, "from-200"],
  ]) {
    assert.deepEqual(CATALOGUE_RANGES.filter(range => isInCatalogueRange(price, range)).map(range => range.id), [id], String(price));
  }
  for (const invalid of [0, -1, NaN, Infinity, -Infinity]) {
    assert.equal(CATALOGUE_RANGES.some(range => isInCatalogueRange(invalid, range)), false);
  }
  assert.equal(getCatalogueRange("from-200").max, null);
  assert.equal(getCatalogueRange("affordable"), undefined);
  assert.equal(getCatalogueRange(null), undefined);
});

test("range pages use the selling price instead of MRP and retain products priced 200 or above", async () => {
  const products = [
    fixture("low", 20, { mrp: 300 }),
    fixture("middle", 75, { mrp: 25 }),
    fixture("boundary", 200, { mrp: 50 }),
    fixture("high", 750, { mrp: 1000 }),
    fixture("unpriced", 0, { mrp: 20 }),
  ];
  const api = catalogue(products);
  const low = await api.fetchCatalogueRangePage("under-25");
  assert.deepEqual(low.products.map(product => product.slug), ["low"]);
  assert.equal(low.products[0].price, 20);
  assert.equal(low.products[0].mrp, 300);
  assert.deepEqual((await api.fetchCatalogueRangePage("50-100")).products.map(product => product.slug), ["middle"]);
  assert.deepEqual((await api.fetchCatalogueRangePage("from-200")).products.map(product => product.slug), ["boundary", "high"]);
});

test("price bands include recognized wedding cards and legacy subjects while excluding bags, boxes and other goods", async () => {
  const products = [
    fixture("category", 20, { itemCategory: "  WEDDING CARDS  ", subject: "" }),
    fixture("hindu", 20, { itemCategory: "Hindu Wedding Card" }),
    fixture("legacy", 20, { itemCategory: undefined, subject: "  COMMON  " }),
    fixture("invitation", 20, { itemCategory: "", subject: "Invitation" }),
    fixture("bengali", 20, { itemCategory: undefined, subject: "Bengali" }),
    fixture("bag", 20, { itemCategory: "Potli Bags", subject: "Potli Bags" }),
    fixture("legacy-bag", 20, { itemCategory: undefined, subject: "Potli Bags" }),
    fixture("box", 20, { itemCategory: "Wedding Box", subject: "Common" }),
    fixture("envelope", 20, { itemCategory: "Envelopes", subject: "Invitation" }),
    fixture("rakhi", 20, { itemCategory: undefined, subject: "Rakhi" }),
  ];
  const api = catalogue(products);
  const page = await api.fetchCatalogueRangePage("under-25");
  assert.deepEqual(page.products.map(product => product.slug), ["category", "hindu", "legacy", "invitation", "bengali"]);
  assert.deepEqual(api.pricingInputs[0].map(product => product.slug), ["category", "hindu", "legacy", "invitation", "bengali"]);
});

test("visitor repricing happens before both range membership and preview selection", async () => {
  const products = [
    fixture("313075", 20),
    fixture("fallback-low", 10),
    fixture("higher", 110),
  ];
  const reprice = cards => cards.map(product => ({ ...product, price: product.price * 2, mrp: product.mrp * 2 }));
  const api = catalogue(products, reprice);
  const low = await api.fetchCatalogueRangePage("under-25");
  assert.deepEqual(low.products.map(product => [product.slug, product.price]), [["fallback-low", 20]]);
  assert.deepEqual((await api.fetchCatalogueRangePage("25-50")).products.map(product => [product.slug, product.price]), [["313075", 40]]);
  const previews = await api.fetchCatalogueRangePreviews();
  assert.equal(previews.find(preview => preview.rangeId === "under-25").image.slug, "fallback-low");
  assert.equal(previews.find(preview => preview.rangeId === "25-50").image.slug, "313075");
  assert.equal(previews.find(preview => preview.rangeId === "from-200").image.slug, "higher");
  assert.equal(products[0].price, 20, "visitor pricing must not mutate the base catalogue");
});

test("range filtering happens before pagination so later pages contain distinct matching cards", async () => {
  const matching = Array.from({ length: COLLECTION_PAGE_SIZE * 2 + 3 }, (_, index) => fixture(`card-${index}`, 75));
  const api = catalogue([fixture("other-band", 10), fixture("bag", 75, { itemCategory: "Potli Bags" }), ...matching]);
  const pages = [];
  let offset = 0;
  do {
    const page = await api.fetchCatalogueRangePage("50-100", offset);
    pages.push(page);
    assert.equal(page.total, matching.length);
    offset = page.nextOffset;
  } while (offset !== null);
  assert.deepEqual(pages.map(page => page.products.length), [COLLECTION_PAGE_SIZE, COLLECTION_PAGE_SIZE, 3]);
  assert.deepEqual(pages.map(page => page.nextOffset), [COLLECTION_PAGE_SIZE, COLLECTION_PAGE_SIZE * 2, null]);
  assert.deepEqual(pages.flatMap(page => page.products.map(product => product.slug)), matching.map(product => product.slug));
  const beyond = await api.fetchCatalogueRangePage("50-100", 1000);
  assert.equal(beyond.products.length, 0);
  assert.equal(beyond.total, matching.length);
  assert.equal(beyond.nextOffset, null);
});

test("range previews use a public card photo in the matching band and leave missing-photo bands empty", async () => {
  const products = [
    fixture("no-photo", 15, { images: [] }),
    fixture("private-photo", 18, { images: ["/private/files/secret.webp"] }),
    fixture("video", 19, { images: ["https://example.test/preview.mp4"] }),
    fixture("public-low", 22, { images: ["/private/files/secret.webp", "public-low.webp"], printName: "Floral" }),
    fixture("public-middle", 50, { images: ["https://example.test/card.webp"] }),
    fixture("box", 125, { itemCategory: "Wedding Box", subject: "Wedding Box" }),
  ];
  const api = catalogue(products);
  const previews = await api.fetchCatalogueRangePreviews();
  assert.deepEqual(previews.map(preview => preview.rangeId), CATALOGUE_RANGES.map(range => range.id));
  assert.deepEqual(previews[0].image, {
    src: "/products/public-low.webp",
    slug: "public-low",
    alt: "Wedding invitation public-low (Floral)",
  });
  assert.equal(previews[1].image, null);
  assert.equal(previews[2].image.src, "https://example.test/card.webp");
  assert.equal(previews[3].image, null);
  assert.equal(previews[4].image, null);
  for (const preview of previews.filter(preview => preview.image)) {
    const product = products.find(product => product.slug === preview.image.slug);
    assert.ok(isInCatalogueRange(product.price, getCatalogueRange(preview.rangeId)));
  }
});

test("invalid range identifiers and offsets fail before reading the catalogue", async () => {
  const api = catalogue([]);
  await assert.rejects(api.fetchCatalogueRangePage("affordable"), /valid catalogue range and offset/);
  for (const offset of [-1, 0.5, NaN, Infinity, 2147483647]) {
    await assert.rejects(api.fetchCatalogueRangePage("under-25", offset), /valid catalogue range and offset/);
  }
  assert.equal(api.reads.length, 0);
});

test("each Shop by Price tile opens its matching range and remains reusable after closing", async t => {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "https://example.test/" });
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const ShopByPrice = load("components/home/ShopByPrice.tsx", {
    "@/components/ProductImage": ({ src, alt, loading, onError }) => React.createElement("img", { src, alt, loading, onError }),
    "./CatalogueModal": ({ range, onClose }) => React.createElement("div", { role: "dialog", "aria-label": range.price, "data-range": range.id },
      React.createElement("button", { type: "button", onClick: onClose }, "Close range")),
  }).default;
  const previews = CATALOGUE_RANGES.map((range, index) => ({
    rangeId: range.id,
    image: index === 4 ? null : {
      src: `https://example.test/products/live-card-${index}.webp`,
      alt: `Catalogue wedding card ${index}`,
      slug: `live-card-${index}`,
    },
  }));
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  await React.act(async () => root.render(React.createElement(ShopByPrice, { previews })));
  const document = dom.window.document;
  assert.equal(document.querySelector("h2").textContent, "Shop by Price");
  assert.equal(document.querySelectorAll('button[aria-haspopup="dialog"]').length, 5);
  assert.deepEqual([...document.querySelectorAll("img")].map(image => image.src), previews.filter(preview => preview.image).map(preview => preview.image.src));
  assert.equal(document.querySelector('[data-price-range="from-200"] img'), null, "missing previews must not be replaced with unrelated static photos");
  for (const range of CATALOGUE_RANGES) {
    const tile = document.querySelector(`[data-price-range="${range.id}"]`);
    assert.ok(tile.getAttribute("aria-label").includes(range.price));
    await React.act(async () => tile.click());
    const dialog = document.querySelector('[role="dialog"]');
    assert.equal(dialog.dataset.range, range.id);
    assert.equal(dialog.getAttribute("aria-label"), range.price);
    await React.act(async () => dialog.querySelector("button").click());
    assert.equal(document.querySelector('[role="dialog"]'), null);
    assert.equal(document.querySelectorAll('button[aria-haspopup="dialog"]').length, 5);
  }
  await React.act(async () => document.querySelector('[data-price-range="under-25"]').click());
  assert.equal(document.querySelector('[role="dialog"]').dataset.range, "under-25");
});
