// Run against a production build: node scripts/check-homepage-seo.cjs http://127.0.0.1:3200
// Read-only requests; scripts in the returned HTML are never executed.
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

const origin = process.argv[2] || "http://127.0.0.1:3200";
const canonical = "https://www.beyondinvitation.co.in/";
const title = "Wedding Card Manufacturer in Kolkata | Beyond Invitation";
const description =
  "Beyond Invitation (Bharat Agency Wedding Cards Pvt Ltd.). Wedding invitation card manufacturer in Kolkata. Delivery across India.";

async function read(path) {
  const response = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, 200, `${path} should return HTTP 200`);
  return { response, body: await response.text() };
}

(async () => {
  const [home, robots, sitemap, favicon] = await Promise.all([
    read("/"),
    read("/robots.txt"),
    read("/sitemap.xml"),
    read("/logo.ico"),
  ]);
  assert.doesNotMatch(
    home.response.headers.get("x-robots-tag") || "",
    /noindex|none/i,
  );
  const document = new JSDOM(home.body).window.document;
  const single = (selector) => {
    const matches = document.querySelectorAll(selector);
    assert.equal(matches.length, 1, `Expected one ${selector}`);
    assert.ok(
      document.head.contains(matches[0]),
      `${selector} must be in initial head HTML`,
    );
    return matches[0];
  };
  const meta = (name) =>
    single(`meta[name="${name}"],meta[property="${name}"]`).getAttribute(
      "content",
    );
  assert.equal(single("title").textContent, title);
  assert.equal(meta("description"), description);
  assert.equal(document.querySelectorAll('meta[name="keywords"]').length, 0);
  assert.equal(single('link[rel="canonical"]').href, canonical);
  assert.equal(meta("og:url"), canonical);
  for (const prefix of ["og", "twitter"]) {
    assert.equal(meta(`${prefix}:title`), title);
    assert.equal(meta(`${prefix}:description`), description);
  }
  assert.equal(meta("og:type"), "website");
  assert.equal(meta("og:locale"), "en_IN");
  assert.equal(meta("og:site_name"), "Beyond Invitation");
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.equal(meta("twitter:image"), meta("og:image"));
  assert.equal(meta("twitter:image:alt"), meta("og:image:alt"));
  assert.match(meta("og:image"), /^https:\/\//);
  assert.ok(meta("og:image:alt").includes("AC-623"));
  for (const name of ["robots", "googlebot"]) {
    const directives = meta(name).split(/,\s*/);
    for (const expected of [
      "index",
      "follow",
      "max-video-preview:-1",
      "max-image-preview:large",
      "max-snippet:-1",
    ]) {
      assert.ok(directives.includes(expected), `${name} missing ${expected}`);
    }
  }
  assert.equal(document.documentElement.lang, "en");
  assert.equal(single("meta[charset]").getAttribute("charset"), "utf-8");
  assert.match(meta("viewport"), /width=device-width/);
  assert.equal(meta("application-name"), "Beyond Invitation");
  assert.equal(
    meta("author"),
    "Beyond Invitation (Bharat Agency Wedding Cards Pvt Ltd.)",
  );
  assert.equal(meta("publisher"), "Beyond Invitation");
  assert.match(favicon.response.headers.get("content-type"), /image\//);
  assert.equal(document.querySelectorAll("h1").length, 1);
  assert.equal(
    document.querySelector("h1").textContent,
    "Wedding Invitation Card Manufacturer in Kolkata",
  );
  const sectionCopy = [...document.querySelectorAll("p,h2,h3")].map((node) =>
    node.textContent.trim(),
  );
  for (const [selector, text] of [
    ["h2", "Sale Collection"],
    ["p", "Fresh from our catalogue"],
    ["h2", "Trendy Collection"],
    ["p", "Exclusive & elegant"],
    ["h2", "Premium Invitations"],
    ["h2", "Your Invitation In Just Five Steps"],
    ["h3#invitation-step-title", "Choose Invitation"],
  ]) {
    assert.equal(
      [...document.querySelectorAll(selector)].filter(
        (node) => node.textContent.trim() === text,
      ).length,
      1,
      `Streamed HTML must contain ${text} once`,
    );
  }
  const featuredDesign = document.querySelector(
    '[data-product-slug="414040"] h3',
  );
  if (featuredDesign)
    assert.equal(
      featuredDesign.textContent,
      "Ivory White, Gold and Blush Pink Floral Wedding Invitation (414040)",
    );
  for (const image of document.images)
    assert.ok(image.hasAttribute("alt"), `Missing alt: ${image.src}`);
  assert.equal(
    document.querySelectorAll('a[href="/collections/shagun-boxes"]').length,
    0,
  );
  assert.equal(
    document.querySelectorAll('a[href*="weddingcardsmanufacturer2022"]').length,
    0,
  );
  assert.ok(
    document.querySelector(
      'a[href="https://www.facebook.com/beyondinvitationofficial"]',
    ),
  );
  const graphs = [
    ...document.querySelectorAll('script[type="application/ld+json"]'),
  ].map((el) => JSON.parse(el.textContent));
  const entities = graphs.flatMap((graph) => graph["@graph"] || []);
  assert.deepEqual(entities.map((entity) => entity["@type"]).sort(), [
    "Brand",
    "LocalBusiness",
    "Organization",
    "WebSite",
  ]);
  assert.equal(new Set(entities.map((entity) => entity["@id"])).size, 4);
  const byType = Object.fromEntries(
    entities.map((entity) => [entity["@type"], entity]),
  );
  assert.equal(
    byType.Organization.legalName,
    "Bharat Agency Wedding Cards Pvt. Ltd.",
  );
  assert.equal(byType.Brand.name, "Beyond Invitation");
  assert.match(
    byType.Organization.description,
    /wedding invitation card manufacturer based in Kolkata/,
  );
  assert.equal(byType.Brand.description, byType.Organization.description);
  assert.ok(
    sectionCopy.includes(byType.Organization.description),
    "Manufacturer identity must be visible in page text",
  );
  assert.equal(byType.Organization.brand["@id"], byType.Brand["@id"]);
  assert.equal(
    byType.LocalBusiness.parentOrganization["@id"],
    byType.Organization["@id"],
  );
  assert.equal(byType.WebSite.publisher["@id"], byType.Organization["@id"]);
  assert.match(robots.body, /^Allow: \/\s*$/m);
  assert.doesNotMatch(robots.body, /^Disallow: \/\s*$/m);
  assert.ok(robots.body.includes(`Sitemap: ${canonical}sitemap.xml`));
  const xml = new JSDOM(sitemap.body, { contentType: "application/xml" }).window
    .document;
  assert.equal(
    [...xml.querySelectorAll("url > loc")].filter(
      (el) => el.textContent === canonical,
    ).length,
    1,
  );
  console.log(
    `PASS: initial HTML metadata, entity graph, H1, ${document.images.length} image alt attributes, social/box links, robots, sitemap and favicon.`,
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
