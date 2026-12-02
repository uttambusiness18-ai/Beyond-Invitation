const assert = require("node:assert/strict");
const test = require("node:test");
const { load } = require("./channels/helper.cjs");

const scope = { itemCategories: ["Envelopes", "Sagun Envelopes"] };
const products = Array.from({ length: 55 }, (_, index) => {
  const code = `E${String(index + 1).padStart(3, "0")}`;
  return {
    catalogId: code, slug: code.toLowerCase(), name: code, itemCode: code,
    printName: code, subject: "", itemCategory: index < 30 ? "Envelopes" : "Sagun Envelopes",
    images: [`/products/${code}-1.jpg`, `/products/${code}-2.jpg`], videos: [],
    description: index === 0 ? "<p>A floral money envelope.</p><p>Printing details.</p>" : "",
    price: (index + 1) * 10, mrp: (index + 1) * 20, updatedAt: "2026-11-01T00:00:00Z",
  };
});

function catalogue(available = true, sourceProducts = products) {
  const reads = [];
  const catalogModule = load("lib/catalog-browse.ts", {
    "next/cache": { unstable_cache: fn => fn },
    "@/lib/storefront-availability": {
      HIDDEN_STOREFRONT_SUBJECTS: available ? [] : ["shagun envelopes"],
      SHAGUN_ENVELOPES_ENABLED: available,
    },
    "@/lib/catalog": {
      fetchErpProductsBase: async () => assert.fail("Do not fetch unrelated catalogue products for an item-category scope"),
    },
    "@/lib/catalog-item-category": {
      fetchProductsByItemCategoryBase: async category => {
        reads.push(category);
        return sourceProducts.filter(product => product.itemCategory === category);
      },
    },
    "@/lib/storefront-data": {
      readStorefrontPage: async () => assert.fail("The single-category RPC cannot represent this category union"),
    },
    "@/lib/reseller": {
      getActiveResellerFromCookies: async () => null,
      applyMarginToPrice: price => price,
    },
  });
  return { ...catalogModule, reads };
}

test("published envelope category readers include products with no Subject and paginate the combined set", async () => {
  const { fetchCatalogProductPage, reads } = catalogue();
  const first = await fetchCatalogProductPage(scope);
  assert.deepEqual(reads, scope.itemCategories);
  assert.equal(first.total, 55);
  assert.equal(first.products.length, 24);
  assert.equal(first.nextOffset, 24);
  const second = await fetchCatalogProductPage({ ...scope, offset: 24 });
  assert.equal(second.total, 55);
  assert.equal(second.products.length, 24);
  assert.equal(second.products[0].slug, "e025");
  assert.equal(second.products[6].itemCategory, "Sagun Envelopes");
  assert.equal(second.nextOffset, 48);
  const last = await fetchCatalogProductPage({ ...scope, offset: 48 });
  assert.equal(last.products.length, 7);
  assert.equal(last.nextOffset, null);
  assert.equal(new Set([...first.products, ...second.products, ...last.products].map(product => product.slug)).size, 55);
});

test("price filters and sorting apply before pagination, while compact image alternatives retain existing details", async () => {
  const { fetchCatalogProductPage } = catalogue();
  const filtered = await fetchCatalogProductPage({ ...scope, price: "100-300", sort: "price-desc" });
  assert.equal(filtered.total, 20);
  assert.equal(filtered.products.length, 20);
  assert.equal(filtered.products[0].price, 290);
  assert.equal(filtered.products.at(-1).price, 100);
  assert.equal(filtered.nextOffset, null);
  const sortedSecond = await fetchCatalogProductPage({ ...scope, sort: "price-desc", offset: 24 });
  assert.equal(sortedSecond.products[0].price, 310);
  const first = await fetchCatalogProductPage(scope);
  assert.equal(first.products[0].imageAlt, "A floral money envelope. (E001)");
  assert.equal(first.products[0].description, "");
  assert.equal(first.products[0].images.length, 1);
  assert.equal(first.products[0].imageCount, 2);
  assert.equal(first.products[1].imageAlt, "Envelope (E002)");
  assert.equal(sortedSecond.products[0].imageAlt, "Shagun envelope (E031)");
});

test("unsupported item categories fail instead of silently returning the full catalogue", async () => {
  const { fetchCatalogProductPage, reads } = catalogue();
  await assert.rejects(fetchCatalogProductPage({ itemCategories: ["Wedding Cards"] }), /valid catalogue item categories/);
  assert.deepEqual(reads, []);
  await fetchCatalogProductPage({ itemCategories: ["Envelopes", "Envelopes"] });
  assert.deepEqual(reads, ["Envelopes"]);
});

test("unpriced envelopes remain discoverable but do not match numeric bands or outrank priced designs", async () => {
  const mixed = [0, 20, 120, 500, 1200, 0].map((price, index) => ({
    ...products[index], price, hasPrice: price > 0,
  }));
  const { fetchCatalogProductPage } = catalogue(true, mixed);
  const all = await fetchCatalogProductPage(scope);
  assert.equal(all.total, 6);
  for (const [price, expected] of [
    ["under-100", [20]], ["100-300", [120]],
    ["300-1000", [500]], ["above-1000", [1200]],
  ]) {
    const result = await fetchCatalogProductPage({ ...scope, price });
    assert.deepEqual(result.products.map(product => product.price), expected);
  }
  const ascending = await fetchCatalogProductPage({ ...scope, sort: "price-asc" });
  const descending = await fetchCatalogProductPage({ ...scope, sort: "price-desc" });
  assert.deepEqual(ascending.products.map(product => product.price), [20, 120, 500, 1200, 0, 0]);
  assert.deepEqual(descending.products.map(product => product.price), [1200, 500, 120, 20, 0, 0]);
  assert.deepEqual(ascending.products.slice(-2).map(product => product.slug), ["e001", "e006"]);
});

test("the existing envelope availability flag also applies to items without a Subject", async () => {
  const { fetchCatalogProductPage, reads } = catalogue(false);
  assert.deepEqual(await fetchCatalogProductPage(scope), { products: [], total: 0, nextOffset: null });
  assert.deepEqual(reads, []);
});

test("client scope serialization and browse API preserve envelope membership for filters and later pages", async () => {
  const { catalogBrowseQuery } = load("lib/catalog-browse-options.ts");
  const query = new URLSearchParams(catalogBrowseQuery(scope, "under-100", "price-desc"));
  query.set("offset", "24");
  const calls = [];
  const { GET } = load("app/api/catalog/browse/route.ts", {
    "@/lib/catalog-browse": { fetchCatalogProductPage: async options => {
      calls.push(options);
      return { products: [], total: 0, nextOffset: null };
    } },
  });
  const result = await GET(new Request(`https://example.test/api/catalog/browse?${query}`));
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].itemCategories, scope.itemCategories);
  assert.equal(calls[0].offset, 24);
  assert.equal(calls[0].price, "under-100");
  assert.equal(calls[0].sort, "price-desc");
  for (const value of ["", "Wedding Cards", "Envelopes,Sagun Envelopes,Envelopes"]) {
    const response = await GET(new Request(`https://example.test/api/catalog/browse?itemCategories=${encodeURIComponent(value)}`));
    assert.equal(response.status, 400);
  }
  assert.equal(calls.length, 1);
});

test("server collection pagination shares the same item scope when clamping an obsolete page URL", async () => {
  const calls = [];
  const { loadCatalogPage } = load("lib/catalog-page.ts", {
    "react": { cache: fn => fn },
    "@/lib/catalog-browse": { fetchCatalogProductPage: async options => {
      calls.push(options);
      return { products: [], total: 55, nextOffset: null };
    } },
  });
  const result = await loadCatalogPage({ page: "999" }, scope);
  assert.equal(result.pageNumber, 3);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].offset, 48);
  assert.deepEqual(calls[0].itemCategories, scope.itemCategories);
  assert.deepEqual(calls[1].itemCategories, scope.itemCategories);
});
