const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const { default: SaleCollection, selectSaleProducts } = load("components/home/SaleCollection.tsx", {
  "@/components/NavigationLink": ({ children, ...props }) => React.createElement("a", props, children),
  "@/components/ProductImage": ({ src, alt, loading, sizes, className }) =>
    React.createElement("img", { src, alt, loading, sizes, className }),
});

const fixture = (slug, overrides = {}) => ({
  slug,
  name: `Wedding invitation ${slug}`,
  price: 14.5,
  mrp: 29,
  images: [`/products/${slug}.webp`],
  imageAlt: `Floral wedding invitation ${slug}`,
  emoji: "",
  category: "wedding",
  description: "A floral wedding invitation.",
  ...overrides,
});

function render(products) {
  return new JSDOM(renderToStaticMarkup(React.createElement(SaleCollection, { products })));
}

test("sale selection excludes invalid and full-price products, keeps catalogue order, and shows at most four", () => {
  const products = [
    fixture("full-price", { price: 29 }),
    fixture("zero", { price: 0 }),
    fixture("negative", { price: -1 }),
    fixture("invalid-price", { price: NaN }),
    fixture("infinite-price", { price: Infinity }),
    fixture("invalid-mrp", { mrp: NaN }),
    fixture("infinite-mrp", { mrp: Infinity }),
    fixture("above-mrp", { price: 30 }),
    ...["a", "b", "c", "d", "e"].map(slug => fixture(slug)),
  ];
  products.forEach(Object.freeze);
  Object.freeze(products);
  const selected = selectSaleProducts(products);
  assert.deepEqual(selected.map(product => product.slug), ["a", "b", "c", "d"]);
  assert.equal(selected[0], products[8]);
  assert.equal(selected[0].price, 14.5);
  assert.equal(selected[0].mrp, 29);
});

test("sale cards use actual catalogue discounts and original/current prices with working destinations", () => {
  const products = [
    fixture("half-price", { printName: "Rose" }),
    fixture("five-percent", { price: 242.25, mrp: 255 }),
  ];
  const dom = render(products);
  try {
    const document = dom.window.document;
    assert.equal(document.querySelector("h2").textContent, "Sale Collection");
    const cards = [...document.querySelectorAll("article")];
    assert.equal(cards.length, 2);
    const expectations = [
      { slug: "half-price", title: "Wedding invitation half-price (Rose)", old: "Rs. 29.00", current: "Rs. 14.50", discount: "−50%" },
      { slug: "five-percent", title: "Wedding invitation five-percent", old: "Rs. 255.00", current: "Rs. 242.25", discount: "−5%" },
    ];
    cards.forEach((card, index) => {
      const expected = expectations[index];
      assert.equal(card.querySelector("h3").textContent, expected.title);
      assert.equal(card.querySelector("h3 a").getAttribute("href"), `/products/${expected.slug}`);
      assert.equal(card.querySelector("a[aria-label]").getAttribute("href"), `/products/${expected.slug}`);
      assert.equal(card.querySelector("del").textContent, `Old price: ${expected.old}`);
      assert.ok(card.textContent.includes(`Current price: ${expected.current}`));
      assert.ok(card.textContent.includes(expected.discount));
      assert.equal(card.textContent.match(/−\d+%/g).length, 1, "each card should have a single discount badge");
      assert.ok([...card.querySelectorAll("span")].some(span => span.textContent === "Sale"));
      assert.equal(card.querySelector("img").getAttribute("loading"), "lazy");
      assert.ok(card.querySelector("img").getAttribute("alt"));
    });
    const collectionLink = document.querySelector('a[href="/collections/wedding"]');
    assert.equal(collectionLink.textContent, "View All");
    assert.equal(collectionLink.getAttribute("aria-label"), "View all wedding cards");
  } finally {
    dom.window.close();
  }
});

test("a sale item with no usable photo keeps its fallback, true prices, and product link", () => {
  const dom = render([fixture("missing-photo", { images: ["/private/files/internal.webp", "https://example.test/clip.mp4"] })]);
  try {
    const card = dom.window.document.querySelector("article");
    assert.equal(card.querySelector("img"), null);
    assert.ok(card.textContent.includes("Image coming soon"));
    assert.equal(card.querySelector("a").getAttribute("href"), "/products/missing-photo");
    assert.ok(card.textContent.includes("Current price: Rs. 14.50"));
    assert.ok(card.textContent.includes("−50%"));
  } finally {
    dom.window.close();
  }
});

test("an empty sale selection does not label full-price products as discounted", () => {
  const dom = render([fixture("full-price", { price: 29 })]);
  try {
    const document = dom.window.document;
    assert.equal(document.querySelectorAll("article").length, 0);
    assert.match(document.body.textContent, /New sale offers are on their way/);
    assert.doesNotMatch(document.body.textContent, /−\d+%|Old price:/);
    assert.ok(document.querySelector('a[href="/collections/wedding"]'));
  } finally {
    dom.window.close();
  }
});
