// Read-only integration check against `next start`; HTML scripts are not executed.
// Usage: node scripts/check-wedding-cards-seo.cjs http://127.0.0.1:3200
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const origin = process.argv[2] || "http://127.0.0.1:3200";
const site = "https://www.beyondinvitation.co.in";
const title = "Wedding Invitation Cards Online | Beyond Invitation";
const description =
  "Explore Bengali, Hindu, Muslim, Christian and designer wedding invitation cards at Beyond Invitation. Browse designs with delivery across India.";
const cases = [
  { path: "/wedding-cards", canonical: "/wedding-cards", index: true, page: 1 },
  {
    path: "/wedding-cards?page=2",
    canonical: "/wedding-cards?page=2",
    index: true,
    page: 2,
  },
  {
    path: "/wedding-cards?sort=price-asc",
    canonical: "/wedding-cards?sort=price-asc",
    index: false,
    page: 1,
  },
  {
    path: "/wedding-cards?price=under-25",
    canonical: "/wedding-cards?price=under-25",
    index: false,
    page: 1,
  },
  {
    path: "/wedding-cards?type=bengali",
    canonical: "/wedding-cards?type=bengali",
    index: false,
    page: 1,
  },
  {
    path: "/wedding-cards?page=1&sort=newest&utm_source=test",
    canonical: "/wedding-cards",
    index: true,
    page: 1,
  },
];

async function read(path) {
  const response = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, 200, `${path}: HTTP 200`);
  assert.doesNotMatch(
    response.headers.get("x-robots-tag") || "",
    /noindex|none/i,
  );
  return new JSDOM(await response.text()).window.document;
}

(async () => {
  let sharingImage;
  for (const item of cases) {
    const d = await read(item.path);
    const one = (selector) => {
      const nodes = d.querySelectorAll(selector);
      assert.equal(nodes.length, 1, `${item.path}: exactly one ${selector}`);
      assert.ok(
        d.head.contains(nodes[0]),
        `${selector} must be in initial head HTML`,
      );
      return nodes[0];
    };
    const meta = (name) =>
      one(`meta[name="${name}"],meta[property="${name}"]`).getAttribute(
        "content",
      );
    const pageTitle =
      item.page > 1
        ? `Wedding Invitation Cards Online – Page ${item.page} | Beyond Invitation`
        : title;
    assert.equal(one("title").textContent, pageTitle);
    assert.equal(meta("description"), description);
    assert.equal(d.querySelectorAll('meta[name="keywords"]').length, 0);
    assert.equal(one('link[rel="canonical"]').href, site + item.canonical);
    assert.equal(meta("og:url"), site + item.canonical);
    assert.equal(meta("og:locale"), "en_IN");
    assert.equal(meta("og:type"), "website");
    assert.equal(meta("og:site_name"), "Beyond Invitation");
    for (const prefix of ["og", "twitter"]) {
      assert.equal(meta(`${prefix}:title`), pageTitle);
      assert.equal(meta(`${prefix}:description`), description);
    }
    assert.equal(meta("twitter:card"), "summary_large_image");
    sharingImage ??= meta("og:image");
    assert.equal(meta("og:image"), sharingImage);
    assert.equal(meta("twitter:image"), sharingImage);
    assert.match(
      meta("og:image:alt"),
      /Ivory and green wedding invitation card/,
    );
    assert.equal(meta("twitter:image:alt"), meta("og:image:alt"));
    for (const name of ["robots", "googlebot"]) {
      const directives = meta(name).split(/,\s*/);
      for (const expected of [
        item.index ? "index" : "noindex",
        "follow",
        "max-video-preview:-1",
        "max-image-preview:large",
        "max-snippet:-1",
      ]) {
        assert.ok(
          directives.includes(expected),
          `${item.path}: ${name} missing ${expected}`,
        );
      }
    }
    assert.equal(d.querySelectorAll("h1").length, 1);
    assert.equal(
      d.querySelector("h1").textContent,
      "Indian Wedding Invitation Cards",
    );
    const scripts = [
      ...d.querySelectorAll('script[type="application/ld+json"]'),
    ];
    assert.equal(scripts.length, 1, `${item.path}: one collection graph`);
    const entities = JSON.parse(scripts[0].textContent)["@graph"];
    assert.equal(new Set(entities.map((e) => e["@id"])).size, entities.length);
    const byType = Object.fromEntries(entities.map((e) => [e["@type"], e]));
    assert.equal(byType.CollectionPage.url, site + item.canonical);
    assert.equal(
      byType.CollectionPage.publisher["@id"],
      site + "/#organization",
    );
    assert.equal(byType.CollectionPage.about["@id"], site + "/#brand");
    assert.equal(byType.CollectionPage.isPartOf["@id"], site + "/#website");
    assert.ok(!byType.Product && !byType.Organization && !byType.LocalBusiness);
    assert.deepEqual(
      byType.BreadcrumbList.itemListElement.map((e) => e.name),
      ["Home", "Wedding Cards"],
    );
    const cards = [...d.querySelectorAll("[data-card]")];
    assert.ok(cards.length > 0, `${item.path}: server-rendered product links`);
    assert.deepEqual(
      byType.ItemList.itemListElement.map((e) => e.url),
      cards.map(
        (e) => site + `/products/${encodeURIComponent(e.dataset.card)}`,
      ),
    );
    assert.deepEqual(
      byType.ItemList.itemListElement.map((e) => e.name),
      cards.map((e) => e.querySelector("h3").textContent.trim()),
    );
    assert.equal(
      byType.ItemList.itemListElement[0].position,
      (item.page - 1) * 24 + 1,
    );
    for (const question of byType.FAQPage.mainEntity) {
      assert.ok(d.body.textContent.includes(question.name));
      assert.ok(d.body.textContent.includes(question.acceptedAnswer.text));
    }
    for (const image of d.images) assert.ok(image.hasAttribute("alt"));
    for (const category of ["bengali", "hindu", "muslim", "christian"]) {
      assert.ok(
        d.querySelector(`main a[href="/collections/wedding-card-${category}"]`),
      );
    }
    assert.ok(
      d.querySelector(
        'a[href="https://www.facebook.com/beyondinvitationofficial"]',
      ),
    );
    assert.equal(
      d.querySelectorAll('a[href*="weddingcardsmanufacturer2022"]').length,
      0,
    );
    if (item.index && item.page === 1)
      assert.ok(d.querySelector('a[href="/wedding-cards?page=2"]'));
    console.log(
      `PASS ${item.path}: initial metadata, graph, ${cards.length} visible items, headings, image alts and crawlable links`,
    );
  }
  const response = await fetch(new URL("/sitemap.xml", origin), {
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, 200);
  const sitemap = new JSDOM(await response.text(), {
    contentType: "application/xml",
  }).window.document;
  assert.equal(
    [...sitemap.querySelectorAll("url > loc")].filter(
      (n) => n.textContent === site + "/wedding-cards",
    ).length,
    1,
  );
  const homepage = await read("/");
  assert.equal(
    homepage.title,
    "Wedding Card Manufacturer in Kolkata | Beyond Invitation",
  );
  console.log("PASS sitemap inclusion and preserved homepage title");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
