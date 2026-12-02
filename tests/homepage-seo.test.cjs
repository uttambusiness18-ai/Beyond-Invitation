const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const {
  resolveOpenGraph,
} = require("next/dist/lib/metadata/resolvers/resolve-opengraph");

const { getHomepageMetadata } = load("lib/homepage-seo.ts", {
  "@/lib/site-config": {
    ...load("lib/site-config.ts"),
    getSiteUrl: () => "https://www.beyondinvitation.co.in",
    SITE_NAME: "Beyond Invitation",
  },
});

test("homepage overrides inherited title and keywords while keeping exact approved copy", () => {
  const metadata = getHomepageMetadata();
  assert.deepEqual(metadata.title, {
    absolute: "Wedding Card Manufacturer in Kolkata | Beyond Invitation",
  });
  assert.equal(
    metadata.description,
    "Beyond Invitation (A brand of Bharat Agency Wedding Cards Pvt Ltd). Wedding invitation card manufacturer in Kolkata. Delivery across India.",
  );
  assert.equal(metadata.keywords, null);
  assert.equal(
    metadata.alternates.canonical,
    "https://www.beyondinvitation.co.in/",
  );
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.equal(metadata.openGraph.locale, "en_IN");
  assert.equal(metadata.openGraph.siteName, "Beyond Invitation");
  assert.equal(metadata.openGraph.type, "website");
});

test("homepage sharing tags agree and retain a real public photo with accurate alt text", () => {
  const metadata = getHomepageMetadata();
  for (const tags of [metadata.openGraph, metadata.twitter]) {
    assert.equal(tags.title, metadata.title.absolute);
    assert.equal(tags.description, metadata.description);
  }
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.twitter.images, metadata.openGraph.images);
  const [image] = metadata.openGraph.images;
  assert.match(image.url, /^https:\/\/[^/]+\/storage\/v1\/object\/public\//);
  assert.match(image.alt, /Wedding Invitation Card.*\(AC-623\)$/);
  assert.equal(image.width, 3468);
  assert.equal(image.height, 4624);
});

test("Next renders the exact canonical homepage URL in Open Graph without losing its slash", async () => {
  const metadata = getHomepageMetadata();
  const resolved = await resolveOpenGraph(
    metadata.openGraph,
    metadata.metadataBase,
    Promise.resolve("/"),
    {
      trailingSlash: false,
      isStaticMetadataRouteFile: false,
    },
  );
  assert.equal(resolved.url, metadata.alternates.canonical);
});

test("homepage permits indexing and unrestricted search previews for all robots and Googlebot", () => {
  const { robots } = getHomepageMetadata();
  for (const directives of [robots, robots.googleBot]) {
    assert.equal(directives.index, true);
    assert.equal(directives.follow, true);
    assert.equal(directives["max-video-preview"], -1);
    assert.equal(directives["max-image-preview"], "large");
    assert.equal(directives["max-snippet"], -1);
  }
});

test("sitemap publishes the same homepage URL and robots allow its discovery", async () => {
  const siteConfig = { getSiteUrl: () => "https://www.beyondinvitation.co.in" };
  const { default: sitemap } = load("app/sitemap.ts", {
    "@/lib/site-config": siteConfig,
    "@/lib/products": { getAllCategories: async () => [] },
    "@/lib/catalog": { fetchErpProductsBase: async () => [] },
    "@/lib/blog-server": { getPublishedBlogs: async () => [] },
  });
  const entries = await sitemap();
  assert.equal(
    entries.filter(
      (entry) => entry.url === getHomepageMetadata().alternates.canonical,
    ).length,
    1,
  );
  const { default: robots } = load("app/robots.ts", {
    "@/lib/site-config": siteConfig,
  });
  assert.equal(robots().rules[0].allow, "/");
  assert.ok(!robots().rules[0].disallow.includes("/"));
  assert.equal(
    robots().sitemap,
    "https://www.beyondinvitation.co.in/sitemap.xml",
  );
});
