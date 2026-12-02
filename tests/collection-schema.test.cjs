const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const { buildCollectionStructuredData } = load("lib/collection-schema.ts");
const CollectionStructuredData = load("components/seo/CollectionStructuredData.tsx").default;
const { getSiteUrl } = load("lib/site-config.ts");
const origin = getSiteUrl();
const config = {
  name: "Shagun Envelopes",
  description: "Explore designer shagun envelopes and money envelopes.",
  breadcrumbName: "Shagun Envelopes",
  listName: "Shagun envelope designs",
};
const path = "/collections/shagun-envelopes";

function graph(data) {
  return Object.fromEntries(data["@graph"].map((entity) => [entity["@type"], entity]));
}

test("an empty collection defines no products, offers or invented availability", () => {
  const data = buildCollectionStructuredData({ ...config, products: [], canonical: path, pageNumber: 1, pageSize: 24 });
  const result = graph(data);
  assert.deepEqual(Object.keys(result), ["CollectionPage", "BreadcrumbList"]);
  assert.deepEqual(result.BreadcrumbList.itemListElement.map(({ name, item }) => ({ name, item })), [
    { name: "Home", item: `${origin}/` },
    { name: "Shagun Envelopes", item: `${origin}${path}` },
  ]);
  assert.equal(result.CollectionPage.mainEntity, undefined);
  assert.equal(result.CollectionPage.publisher["@id"], `${origin}/#organization`);
  assert.equal(result.CollectionPage.about["@id"], `${origin}/#brand`);
  assert.equal(result.CollectionPage.isPartOf["@id"], `${origin}/#website`);
  for (const unsupported of ["Product", "Offer", "Brand", "Organization", "WebSite", "LocalBusiness", "FAQPage"]) {
    assert.equal(Object.hasOwn(result, unsupported), false);
  }
  assert.doesNotMatch(JSON.stringify(data), /"price"|"availability"|"aggregateRating"/);
});

test("catalogue product images, names, order and pagination map to visible ItemList entries", () => {
  const products = [
    { slug: "gift-envelope", name: "Floral Gift Envelope", printName: "ENV-1", images: ["/private/files/hidden.png", "https://images.example.com/envelope.png"] },
    { slug: "envelope 2", name: "Envelope 2", images: [] },
  ];
  const result = graph(buildCollectionStructuredData({ ...config, products, canonical: `${path}?page=2`, pageNumber: 2, pageSize: 24 }));
  assert.equal(result.ItemList.itemListElement.length, products.length);
  assert.deepEqual(result.ItemList.itemListElement.map(({ position, url }) => ({ position, url })), [
    { position: 25, url: `${origin}/products/gift-envelope` },
    { position: 26, url: `${origin}/products/envelope%202` },
  ]);
  assert.equal(result.ItemList.itemListElement[0].name, "Floral Gift Envelope (ENV-1)");
  assert.equal(result.ItemList.itemListElement[0].image, products[0].images[1]);
  assert.equal(result.ItemList.itemListElement[1].image, undefined);
  assert.equal(result.CollectionPage.mainEntity["@id"], result.ItemList["@id"]);
});

test("shared renderer emits one graph for the current sorted or empty grid", () => {
  function render(products, canonical, pageNumber) {
    const document = new JSDOM(renderToStaticMarkup(React.createElement(CollectionStructuredData, {
      products, canonical, pageNumber, config,
    }))).window.document;
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    assert.equal(scripts.length, 1);
    return graph(JSON.parse(scripts[0].textContent));
  }
  const sortedPath = `${path}?sort=price-asc&page=2`;
  const sorted = render([{ slug: "envelope", name: "Envelope", image: "https://images.example.com/envelope.png" }], sortedPath, 2);
  assert.equal(sorted.CollectionPage.url, `${origin}${sortedPath}`);
  assert.equal(sorted.CollectionPage.name, "Shagun Envelopes – Page 2");
  assert.equal(sorted.ItemList.itemListElement[0].position, 25);
  const empty = render([], `${path}?price=under-100`, 1);
  assert.equal(empty.CollectionPage.url, `${origin}${path}?price=under-100`);
  assert.equal(empty.ItemList, undefined);
});
