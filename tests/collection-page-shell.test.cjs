const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const mocks = { "./AddToCartButton": () => null };
const CollectionPageShell = load("components/CollectionPageShell.tsx", mocks).default;
const { ProductGrid } = load("components/ProductGrid.tsx", mocks);
const config = {
  name: "Shagun Envelopes", description: "Envelope collection",
  breadcrumbName: "Shagun Envelopes", listName: "Shagun envelope designs",
};

function documentFor(component, props) {
  return new JSDOM(renderToStaticMarkup(React.createElement(component, props))).window.document;
}

function product(number, images = []) {
  return {
    slug: `envelope-${number}`, name: `Envelope ${number}`, itemCode: `E${number}`,
    price: 20, mrp: 25, images, description: "", emoji: "", category: "wedding",
    subject: "Shagun Envelopes", imageAlt: `Shagun envelope (E${number})`,
  };
}

function shellProps(page) {
  return {
    title: "Shagun Envelopes", description: "Browse money envelopes for special occasions.",
    initialPage: page, scope: { subjects: ["Shagun Envelopes"] },
    paginationPath: "/collections/shagun-envelopes", initialPageNumber: 2,
    gridTitle: "Explore Our Shagun Envelope Collection", priorityFirstImage: true,
    emptyTitle: "No envelopes found", emptyDescription: "Please check back soon.",
    breadcrumb: [{ label: "Home", href: "/" }, { label: "Shagun Envelopes" }],
    structuredData: config,
  };
}

test("initial collection HTML exposes every product and native pagination without client JavaScript", () => {
  const products = Array.from({ length: 24 }, (_, index) => product(index + 25));
  const document = documentFor(CollectionPageShell, shellProps({ products, total: 77, nextOffset: 48 }));
  assert.equal(document.querySelectorAll("h1").length, 1);
  assert.equal(document.querySelector("h1").textContent, "Shagun Envelopes");
  assert.equal(document.querySelectorAll("[data-product-slug] h3").length, 24);
  assert.equal(document.querySelectorAll('a[href^="/products/"]').length, 48);
  assert.equal(document.querySelector('a[aria-label="Next page"]').getAttribute("href"), "/collections/shagun-envelopes?page=3");
  assert.equal(document.querySelector('a[aria-label="Previous page"]').getAttribute("href"), "/collections/shagun-envelopes");
  assert.equal(document.querySelector('nav[aria-label="Breadcrumb"] [aria-current="page"]').textContent, "Shagun Envelopes");
  assert.equal(document.querySelectorAll("main").length, 0, "the surrounding storefront owns the main landmark");
  const graph = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
  const list = graph.find((node) => node["@type"] === "ItemList");
  assert.equal(list.itemListElement.length, 24);
  assert.equal(list.itemListElement[0].position, 25);
  assert.ok(graph.find((node) => node["@type"] === "CollectionPage").url.endsWith("?page=2"));
});

test("empty collections retain breadcrumbs and collection schema without invented product entries", () => {
  const document = documentFor(CollectionPageShell, shellProps({ products: [], total: 0, nextOffset: null }));
  assert.equal(document.querySelectorAll("[data-product-slug]").length, 0);
  const graph = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
  assert.ok(graph.some((node) => node["@type"] === "CollectionPage"));
  assert.ok(graph.some((node) => node["@type"] === "BreadcrumbList"));
  assert.ok(!graph.some((node) => node["@type"] === "ItemList"));
});

test("grid keeps below-fold images lazy and only prioritizes the first image when explicitly requested", () => {
  const products = [product(1, ["/products/envelope-1.jpg"]), product(2, ["/products/envelope-2.jpg"])];
  const prioritized = documentFor(ProductGrid, { products, priorityFirstImage: true });
  const images = [...prioritized.querySelectorAll("img")];
  assert.equal(images[0].getAttribute("alt"), "Shagun envelope (E1)");
  assert.equal(images[0].getAttribute("loading"), "eager");
  assert.equal(images[1].getAttribute("loading"), "lazy");
  assert.ok(images.every((image) => image.getAttribute("sizes")));
  assert.equal(prioritized.querySelectorAll('link[rel="preload"][as="image"]').length, 1);
  const ordinary = documentFor(ProductGrid, { products });
  assert.ok([...ordinary.querySelectorAll("img")].every((image) => image.getAttribute("loading") === "lazy"));
  const missing = documentFor(ProductGrid, { products: [product(1)], priorityFirstImage: true });
  assert.equal(missing.querySelectorAll('link[rel="preload"][as="image"]').length, 0);
});
