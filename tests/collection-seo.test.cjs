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
  assert.match(metadata.openGraph.images[0].url, /^https:\/\/www.beyondinvitation.co.in\//);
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
