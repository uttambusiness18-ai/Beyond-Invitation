const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load, root } = require("./channels/helper.cjs");

const { WeddingCardsBreadcrumb, WeddingCardsIntro } = load("components/wedding-cards/WeddingCardsIntro.tsx");

test("collection introduction links to all four existing category landing pages", () => {
  const document = new JSDOM(renderToStaticMarkup(React.createElement(WeddingCardsIntro))).window.document;
  const links = [...document.querySelectorAll("a")];
  assert.equal(links.length, 4);
  for (const link of links) {
    assert.match(link.textContent, /wedding cards/);
    assert.ok(fs.existsSync(path.join(root, "app", link.getAttribute("href"), "page.tsx")));
  }
  assert.match(document.body.textContent, /traditional and contemporary/);
  assert.match(document.body.textContent, /delivery across India/);
  assert.doesNotMatch(document.body.textContent, /shagun|Kolkata/);
});

test("visible breadcrumbs provide the same Home to Wedding Cards hierarchy as schema", () => {
  const document = new JSDOM(renderToStaticMarkup(React.createElement(WeddingCardsBreadcrumb))).window.document;
  assert.equal(document.querySelector('nav[aria-label="Breadcrumb"] a').getAttribute("href"), "/");
  assert.equal(document.querySelector('[aria-current="page"]').textContent, "Wedding Cards");
});

const product = {
  slug: "p13w", itemCode: "P13W", name: "P13W", printName: "P13W",
  description: "<p>A white wedding invitation with a gold border.</p><p>Printing details follow.</p>",
  images: ["/products/p13w.jpg"], price: 20, mrp: 25, subject: "Common",
  itemCategory: "Wedding Card", itemGroup: "Invitations", hasPrice: true,
  minOrderQty: 50, updatedAt: "2026-11-01T00:00:00Z",
};

function catalogue(rpcAvailable, sourceProduct = product) {
  return load("lib/catalog-browse.ts", {
    "next/cache": { unstable_cache: (fn) => fn },
    "@/lib/catalog": {
      mapCatalogRowToProduct: (value) => value,
      fetchErpProductsBase: async () => [sourceProduct],
      compareWeddingCardProducts: () => 0,
    },
    "@/lib/catalog-item-category": { fetchWeddingCardsWithCategoriesBase: async () => [sourceProduct] },
    "@/lib/reseller": { getActiveResellerFromCookies: async () => null, applyMarginToPrice: (price) => price },
    "@/lib/storefront-data": {
      readStorefrontPage: async () => rpcAvailable ? {
        products: [sourceProduct], total: 1, nextOffset: null,
        facets: { total: 1, prices: { "under-25": 1 } },
      } : null,
    },
  });
}

test("RPC and fallback collection reads transmit concise image alternatives without full descriptions", async () => {
  for (const rpcAvailable of [true, false]) {
    const { fetchWeddingProductPage } = catalogue(rpcAvailable);
    const page = await fetchWeddingProductPage();
    assert.equal(page.products[0].imageAlt, "A white wedding invitation with a gold border. (P13W)");
    assert.equal(page.products[0].name, "P13W");
    assert.equal(page.products[0].description, undefined);
  }
});

test("code-only image fallbacks use verified card or bag classifications and do not guess unknown items", async () => {
  for (const [subject, itemCategory, expected] of [
    ["Potli Bags", "", "Potli bag (P13W)"],
    ["Hindu Wedding Card", "Wedding Cards", "Hindu wedding invitation card (P13W)"],
    ["", "Wedding Cards", "Wedding invitation card (P13W)"],
    ["Common", "", "P13W"],
  ]) {
    const { fetchWeddingProductPage } = catalogue(true, { ...product, description: "", subject, itemCategory });
    const page = await fetchWeddingProductPage();
    assert.equal(page.products[0].imageAlt, expected);
  }
});

test("collection tiles use server image descriptions while preserving product headings and URLs", async () => {
  const { fetchWeddingProductPage } = catalogue(true);
  const page = await fetchWeddingProductPage();
  const WeddingCardTile = load("components/wedding-cards/WeddingCardTile.tsx", {
    "./AddToCartButton": () => null,
  }).default;
  const document = new JSDOM(renderToStaticMarkup(React.createElement(WeddingCardTile, { product: page.products[0] }))).window.document;
  assert.equal(document.querySelector("img").getAttribute("alt"), page.products[0].imageAlt);
  assert.equal(document.querySelector("h3").textContent, "P13W");
  assert.equal(document.querySelector("a").getAttribute("href"), "/products/p13w");
  assert.equal(document.querySelector("img").getAttribute("loading"), "lazy");
  assert.ok(document.querySelector("img").getAttribute("sizes"));
});
