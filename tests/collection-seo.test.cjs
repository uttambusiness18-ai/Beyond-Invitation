const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const { getCollectionMetadata } = load("lib/collection-seo.ts");
const { getShagunEnvelopesMetadata } = load("lib/shagun-envelopes-seo.ts");

test("Shagun overrides inherited titles, keywords and homepage sharing metadata", () => {
  const metadata = getShagunEnvelopesMetadata();
  const title = "Shagun Envelopes Online | Beyond Invitation";
  const description = "Explore designer shagun envelopes and money envelopes for weddings, festivals and special occasions at Beyond Invitation. Delivery across India.";
  assert.deepEqual(metadata.title, { absolute: title });
  assert.equal(metadata.description, description);
  assert.equal(metadata.keywords, null);
  assert.equal(metadata.alternates.canonical, "https://www.beyondinvitation.co.in/collections/shagun-envelopes");
  for (const tags of [metadata.openGraph, metadata.twitter]) {
    assert.equal(tags.title, title);
    assert.equal(tags.description, description);
  }
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.equal(metadata.openGraph.type, "website");
  assert.equal(metadata.openGraph.siteName, "Beyond Invitation");
  assert.equal(metadata.openGraph.locale, "en_IN");
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, metadata.openGraph.images);
  assert.deepEqual(metadata.openGraph.images[0], {
    url: "https://www.beyondinvitation.co.in/category/shagun-envelopes.png",
    width: 1254, height: 1254,
    alt: "Decorative ivory, red, pink and mint shagun envelopes with gold floral designs",
  });
  for (const robots of [metadata.robots, metadata.robots.googleBot]) {
    assert.equal(robots.index, true);
    assert.equal(robots.follow, true);
    assert.equal(robots["max-image-preview"], "large");
    assert.equal(robots["max-snippet"], -1);
    assert.equal(robots["max-video-preview"], -1);
  }
});

test("collection page two has a self canonical and one brand, with stable sharing image", () => {
  const first = getShagunEnvelopesMetadata();
  const next = getShagunEnvelopesMetadata(2);
  assert.equal(next.title.absolute, "Shagun Envelopes Online – Page 2 | Beyond Invitation");
  assert.equal(next.alternates.canonical, `${first.alternates.canonical}?page=2`);
  assert.equal(next.openGraph.url, next.alternates.canonical);
  assert.deepEqual(next.openGraph.images, first.openGraph.images);
});

test("shared dynamic collections use an absolute branded title and valid image fallback", () => {
  const metadata = getCollectionMetadata({ title: "Housewarming Invitation Cards", description: "Housewarming invitations.", path: "/collections/housewarming", images: [] });
  assert.deepEqual(metadata.title, { absolute: "Housewarming Invitation Cards | Beyond Invitation" });
  assert.equal(metadata.openGraph.title, metadata.title.absolute);
  assert.equal(metadata.openGraph.images.length, 1);
  const { DEFAULT_OG_IMAGE, siteUrl } = load("lib/site-config.ts");
  assert.equal(metadata.openGraph.images[0].url, siteUrl(DEFAULT_OG_IMAGE));
  assert.equal(new URL(metadata.openGraph.images[0].url).protocol, "https:");
  assert.equal(metadata.openGraph.images[0].alt, "Beyond Invitation");
  assert.deepEqual(metadata.twitter.images, metadata.openGraph.images);
  assert.equal(metadata.keywords, null);
});

test("shared dynamic route does not supply the brand twice", async () => {
  const { generateMetadata } = load("app/collections/[category]/page.tsx", {
    "@/lib/products": { getCategoryBySlug: async () => ({ slug: "housewarming", name: "Housewarming", description: "Housewarming cards" }) },
    "@/lib/catalog-page": { loadCatalogPage: async () => ({ page: { products: [] }, pageNumber: 2 }) },
    "@/components/CategoryCollectionPage": { default: () => null },
  });
  const metadata = await generateMetadata({ params: Promise.resolve({ category: "housewarming" }), searchParams: Promise.resolve({ page: "2" }) });
  assert.equal(metadata.title.absolute, "Housewarming Invitation Cards – Page 2 | Beyond Invitation");
  assert.equal(metadata.alternates.canonical, "https://www.beyondinvitation.co.in/collections/housewarming?page=2");
});

test("religious collection titles follow resolved pagination without repeating the layout brand", async (t) => {
  const { resolveTitle } = require("next/dist/lib/metadata/resolvers/resolve-title");
  const { COLLECTION_PAGE_SIZE } = load("lib/catalog-browse-options.ts");
  for (const collectionType of ["hindu", "muslim", "christian"]) {
    await t.test(collectionType, async () => {
      const requests = [];
      const { generateMetadata } = load(`app/collections/wedding-card-${collectionType}/page.tsx`, {
        "@/lib/catalog-browse": {
          fetchWeddingProductPage: async (request) => {
            requests.push(request);
            return { products: [], pageNumber: request.offset ? 2 : 1 };
          },
        },
        "@/components/wedding-cards/WeddingCardsCollection": { default: () => null },
      });
      const first = await generateMetadata({ searchParams: Promise.resolve({}) });
      const second = await generateMetadata({ searchParams: Promise.resolve({ page: "2" }) });
      const clamped = await generateMetadata({ searchParams: Promise.resolve({ page: "999", utm_source: "test" }) });

      for (const metadata of [first, second, clamped]) {
        const resolvedTitle = resolveTitle(metadata.title, "%s | Beyond Invitation").absolute;
        assert.equal((resolvedTitle.match(/Beyond Invitation/g) ?? []).length, 1);
        assert.equal(metadata.openGraph.title, resolvedTitle);
        assert.equal(metadata.twitter.title, resolvedTitle);
        assert.equal(new URL(metadata.openGraph.url).pathname, `/collections/wedding-card-${collectionType}`);
        assert.equal(metadata.robots.index, true);
      }
      assert.doesNotMatch(first.title.absolute, /Page \d/);
      assert.match(second.title.absolute, /Page 2/);
      assert.equal(clamped.title.absolute, second.title.absolute);
      assert.equal(clamped.alternates.canonical, second.alternates.canonical);
      assert.equal(clamped.openGraph.url, second.openGraph.url);
      assert.equal(new URL(second.openGraph.url).search, "?page=2");
      assert.equal(requests[2].offset, 998 * COLLECTION_PAGE_SIZE);

      const filtered = await generateMetadata({ searchParams: Promise.resolve({ price: "under-25", page: "999" }) });
      assert.equal(filtered.robots.index, false);
      assert.equal(filtered.robots.googleBot.index, false);
      assert.match(filtered.title.absolute, /Page 2/);
      assert.equal(new URL(filtered.openGraph.url).search, "?price=under-25&page=2");
    });
  }
});
