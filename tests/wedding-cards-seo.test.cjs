const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const { getWeddingCardsMetadata, weddingCardsPageDetails } = load("lib/wedding-cards-seo.ts", {
  "@/lib/site-config": {
    SITE_NAME: "Beyond Invitation",
    getSiteUrl: () => "https://www.beyondinvitation.co.in",
    siteUrl: path => `https://www.beyondinvitation.co.in${path}`,
  },
});

test("wedding collection targets online invitations with exact copy and no inherited keywords", () => {
  const meta = getWeddingCardsMetadata({});
  assert.deepEqual(meta.title, { absolute: "Wedding Invitation Cards Online | Beyond Invitation" });
  assert.equal(meta.description, "Explore Bengali, Hindu, Muslim, Christian and designer wedding invitation cards at Beyond Invitation. Browse designs with delivery across India.");
  assert.equal(meta.keywords, null);
  assert.equal(meta.alternates.canonical, "https://www.beyondinvitation.co.in/wedding-cards");
  assert.equal(meta.openGraph.url, meta.alternates.canonical);
  for (const directive of [meta.robots, meta.robots.googleBot]) {
    assert.equal(directive.index, true);
    assert.equal(directive.follow, true);
    assert.equal(directive["max-image-preview"], "large");
    assert.equal(directive["max-video-preview"], -1);
    assert.equal(directive["max-snippet"], -1);
  }
});

test("pagination is indexable with its own resolved canonical and page-specific title", () => {
  const meta = getWeddingCardsMetadata({ page: "2" });
  assert.equal(meta.alternates.canonical, "https://www.beyondinvitation.co.in/wedding-cards?page=2");
  assert.equal(meta.title.absolute, "Wedding Invitation Cards Online – Page 2 | Beyond Invitation");
  assert.equal(meta.robots.index, true);
  const clamped = getWeddingCardsMetadata({ page: "999" }, 35);
  assert.equal(clamped.alternates.canonical, "https://www.beyondinvitation.co.in/wedding-cards?page=35");
  assert.match(clamped.title.absolute, /Page 35/);
});

test("filter and sort combinations preserve follow/noindex without blocking base pagination", () => {
  for (const params of [{ price: "under-25" }, { sort: "price-asc" }, { type: "bengali" }, { type: "muslim", price: "above-100", sort: "price-desc", page: "2" }]) {
    const meta = getWeddingCardsMetadata(params);
    assert.equal(meta.robots.index, false);
    assert.equal(meta.robots.follow, true);
    assert.equal(meta.robots.googleBot.index, false);
    assert.equal(meta.openGraph.url, meta.alternates.canonical);
  }
  assert.equal(weddingCardsPageDetails({type:"muslim",price:"above-100",sort:"price-desc",page:"2"}).canonical, "/wedding-cards?type=muslim&price=above-100&sort=price-desc&page=2");
});

test("defaults, invalid inputs and tracking parameters do not produce duplicate canonical URLs", () => {
  for (const params of [{page:"1"},{page:"0"},{page:"01"},{page:"abc"},{page:"999999999999999999999"},{type:"invalid",price:"invalid",sort:"recommended"},{type:"all",price:"any",sort:"newest",utm_source:"test"}]) {
    assert.equal(weddingCardsPageDetails(params).canonical, "/wedding-cards");
    assert.equal(getWeddingCardsMetadata(params).robots.index, true);
  }
  assert.equal(weddingCardsPageDetails({page:["2","3"]}).pageNumber,2);
  assert.equal(getWeddingCardsMetadata({}, 1, true).robots.index,false);
});

test("sharing image is stable across pages, filters and sorting with a descriptive shared alt", () => {
  const base = getWeddingCardsMetadata({});
  for (const params of [{page:"2"},{sort:"price-desc"},{type:"bengali",price:"25-50"}]) {
    const meta = getWeddingCardsMetadata(params);
    assert.deepEqual(meta.openGraph.images, base.openGraph.images);
    assert.deepEqual(meta.twitter.images, base.openGraph.images);
    assert.equal(meta.openGraph.title, meta.title.absolute);
    assert.equal(meta.twitter.description, meta.description);
    assert.equal(meta.openGraph.locale,"en_IN");
    assert.equal(meta.openGraph.type,"website");
    assert.equal(meta.twitter.card,"summary_large_image");
  }
  assert.match(base.openGraph.images[0].url, /\/535121\/.+535121-1\.png$/);
  assert.match(base.openGraph.images[0].alt, /Ivory and green wedding invitation card/);
  assert.equal(base.openGraph.images[0].width,1080);
  assert.equal(base.openGraph.images[0].height,1080);
});
