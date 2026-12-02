const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");

const { buildWeddingCardsStructuredData } = load("lib/wedding-cards-schema.ts");
const { getSiteUrl } = load("lib/site-config.ts");
const { COLLECTION_PAGE_SIZE } = load("lib/catalog-browse-options.ts");
const origin = getSiteUrl();
const products = [
  { slug: "card-001", name: "Ivory Floral Wedding Card", printName: "", image: "https://images.example.com/ivory.png" },
  { slug: "card 002", name: "Green Palace Wedding Card", printName: "card 002", image: "/cards/green.png" },
];
const faqs = [
  { question: "Which card designs can I browse?", answer: "Browse the wedding card designs shown in this collection." },
];
const input = {
  page: { products, pageNumber: 1, total: 50, nextOffset: COLLECTION_PAGE_SIZE },
  canonical: "/wedding-cards",
  pageNumber: 1,
  name: "Indian Wedding Invitation Cards",
  description: "Explore wedding invitation designs.",
  faqs,
};

function entities(data) {
  return Object.fromEntries(data["@graph"].map((entity) => [entity["@type"], entity]));
}

test("collection graph references established business entities without defining replacements", () => {
  const data = buildWeddingCardsStructuredData(input);
  const graph = entities(data);
  assert.equal(data["@context"], "https://schema.org");
  assert.deepEqual(Object.keys(graph), ["CollectionPage", "BreadcrumbList", "ItemList", "FAQPage"]);
  assert.equal(graph.CollectionPage.url, `${origin}/wedding-cards`);
  assert.equal(graph.CollectionPage.name, input.name);
  assert.equal(graph.CollectionPage.description, input.description);
  assert.equal(graph.CollectionPage.isPartOf["@id"], `${origin}/#website`);
  assert.equal(graph.CollectionPage.publisher["@id"], `${origin}/#organization`);
  assert.equal(graph.CollectionPage.about["@id"], `${origin}/#brand`);
  assert.deepEqual(graph.BreadcrumbList.itemListElement.map(({ name, item }) => ({ name, item })), [
    { name: "Home", item: `${origin}/` },
    { name: "Wedding Cards", item: `${origin}/wedding-cards` },
  ]);
  assert.equal(graph.CollectionPage.mainEntity["@id"], graph.ItemList["@id"]);
  assert.equal(graph.CollectionPage.hasPart["@id"], graph.FAQPage["@id"]);
  assert.equal(new Set(data["@graph"].map((entity) => entity["@id"])).size, 4);
  for (const unsupported of ['"@type":"Product"', '"@type":"Offer"', '"@type":"Organization"', '"@type":"Brand"', '"@type":"LocalBusiness"', '"@type":"WebSite"', '"price"', '"aggregateRating"']) {
    assert.equal(JSON.stringify(data).includes(unsupported), false, unsupported);
  }
});

test("ItemList matches visible product order, names and encoded URLs", () => {
  const graph = entities(buildWeddingCardsStructuredData(input));
  assert.deepEqual(graph.ItemList.itemListElement.map(({ position, url }) => ({ position, url })), [
    { position: 1, url: `${origin}/products/card-001` },
    { position: 2, url: `${origin}/products/card%20002` },
  ]);
  assert.equal(graph.ItemList.itemListElement[0].name, "Ivory Floral Wedding Card");
  assert.equal(graph.ItemList.itemListElement[1].name, "Green Palace Wedding Card (card 002)");
  assert.equal(graph.ItemList.itemListElement[0].image, products[0].image);
  assert.equal(graph.ItemList.itemListElement[1].image, `${origin}/cards/green.png`);
});

test("pagination uses resolved page offsets and retains filtered canonical identity", () => {
  const canonical = "/wedding-cards?type=hindu&sort=price-asc&page=2";
  const graph = entities(buildWeddingCardsStructuredData({
    ...input,
    canonical,
    pageNumber: 999,
    page: { ...input.page, pageNumber: 2, products: [...products].reverse() },
  }));
  assert.equal(graph.CollectionPage.url, `${origin}${canonical}`);
  assert.equal(graph.BreadcrumbList.itemListElement[1].item, `${origin}${canonical}`);
  assert.equal(graph.ItemList.itemListElement[0].position, COLLECTION_PAGE_SIZE + 1);
  assert.equal(graph.ItemList.itemListElement[1].position, COLLECTION_PAGE_SIZE + 2);
  assert.equal(graph.ItemList.itemListElement[0].url, `${origin}/products/card%20002`);
});

test("FAQ schema uses exactly supplied visible questions and answers", () => {
  const graph = entities(buildWeddingCardsStructuredData(input));
  assert.deepEqual(graph.FAQPage.mainEntity, [{
    "@type": "Question",
    name: faqs[0].question,
    acceptedAnswer: { "@type": "Answer", text: faqs[0].answer },
  }]);
});

test("empty results do not imply a product list or leave dangling local references", () => {
  const graph = entities(buildWeddingCardsStructuredData({
    ...input,
    page: { ...input.page, products: [] },
    faqs: [],
  }));
  assert.deepEqual(Object.keys(graph), ["CollectionPage", "BreadcrumbList"]);
  assert.equal(graph.CollectionPage.mainEntity, undefined);
  assert.equal(graph.CollectionPage.hasPart, undefined);
});

test("rendered schema follows changed grid filters, pagination and empty loading results", () => {
  const StructuredData = load("components/wedding-cards/WeddingCardsStructuredData.tsx").default;
  function render(page, filters, pageNumber) {
    const document = new JSDOM(renderToStaticMarkup(React.createElement(StructuredData, {
      page, filters, pageNumber,
      config: { name: input.name, description: input.description, faqs: input.faqs },
    }))).window.document;
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    assert.equal(scripts.length, 1);
    return entities(JSON.parse(scripts[0].textContent));
  }
  const initial = render(input.page, { type: "all", price: "any", sort: "newest" }, 1);
  assert.equal(initial.CollectionPage.url, `${origin}/wedding-cards`);
  assert.equal(initial.ItemList.itemListElement[0].url, `${origin}/products/card-001`);

  const changed = render({ ...input.page, products: [products[1]] }, { type: "hindu", price: "under-25", sort: "price-asc" }, 2);
  assert.equal(changed.CollectionPage.url, `${origin}/wedding-cards?type=hindu&price=under-25&sort=price-asc&page=2`);
  assert.equal(changed.CollectionPage.name, `${input.name} – Page 2`);
  assert.equal(changed.ItemList.itemListElement.length, 1);
  assert.equal(changed.ItemList.itemListElement[0].url, `${origin}/products/card%20002`);
  assert.equal(changed.ItemList.itemListElement[0].position, COLLECTION_PAGE_SIZE + 1);

  const loading = render({ ...input.page, pageNumber: 2, products: [] }, { type: "all", price: "any", sort: "newest" }, 1);
  assert.equal(loading.CollectionPage.url, `${origin}/wedding-cards`);
  assert.equal(loading.ItemList, undefined);
  assert.equal(loading.CollectionPage.mainEntity, undefined);
});
