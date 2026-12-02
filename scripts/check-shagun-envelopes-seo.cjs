// Read-only integration check against `next start`; no HTML scripts are executed.
// Usage: node scripts/check-shagun-envelopes-seo.cjs http://127.0.0.1:3200
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const origin = process.argv[2] || "http://127.0.0.1:3200";
const site = "https://www.beyondinvitation.co.in";
const path = "/collections/shagun-envelopes";
const description =
  "Explore designer shagun envelopes and money envelopes for weddings, festivals and special occasions at Beyond Invitation. Delivery across India.";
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
  const api = await fetch(
    new URL(
      "/api/catalog/browse?mode=catalog&itemCategories=Envelopes,Sagun%20Envelopes",
      origin,
    ),
  );
  assert.equal(api.status, 200);
  const { total } = await api.json();
  assert.ok(total > 0, "verified envelope categories have published products");
  const lastPage = Math.max(1, Math.ceil(total / 24));
  const cases = [
    [path, 1],
    [`${path}?page=2`, Math.min(2, lastPage)],
    [`${path}?page=${lastPage}`, lastPage],
    [`${path}?page=9999`, lastPage],
    [`${path}?page=invalid&utm_source=check`, 1],
  ];
  for (const [requestPath, page] of cases) {
    const d = await read(requestPath);
    const one = (selector) => {
      const nodes = d.querySelectorAll(selector);
      assert.equal(nodes.length, 1, `${requestPath}: one ${selector}`);
      assert.ok(d.head.contains(nodes[0]), `${selector}: initial HTML head`);
      return nodes[0];
    };
    const meta = (name) =>
      one(`meta[name="${name}"],meta[property="${name}"]`).getAttribute(
        "content",
      );
    const title = `Shagun Envelopes Online${page > 1 ? ` – Page ${page}` : ""} | Beyond Invitation`;
    const canonical = site + path + (page > 1 ? `?page=${page}` : "");
    assert.equal(one("title").textContent, title);
    assert.equal(meta("description"), description);
    assert.equal(d.querySelectorAll('meta[name="keywords"]').length, 0);
    assert.equal(one('link[rel="canonical"]').href, canonical);
    assert.equal(meta("og:url"), canonical);
    assert.equal(meta("og:type"), "website");
    assert.equal(meta("og:locale"), "en_IN");
    assert.equal(meta("og:site_name"), "Beyond Invitation");
    for (const prefix of ["og", "twitter"]) {
      assert.equal(meta(`${prefix}:title`), title);
      assert.equal(meta(`${prefix}:description`), description);
      assert.equal(
        meta(`${prefix}:image`),
        site + "/category/shagun-envelopes.png",
      );
      assert.equal(
        meta(`${prefix}:image:alt`),
        "Decorative ivory, red, pink and mint shagun envelopes with gold floral designs",
      );
    }
    assert.equal(meta("twitter:card"), "summary_large_image");
    assert.equal(meta("og:image:width"), "1254");
    assert.equal(meta("og:image:height"), "1254");
    for (const name of ["robots", "googlebot"]) {
      const directives = meta(name).split(/,\s*/);
      for (const value of [
        "index",
        "follow",
        "max-video-preview:-1",
        "max-image-preview:large",
        "max-snippet:-1",
      ])
        assert.ok(directives.includes(value));
    }
    assert.equal(d.querySelectorAll("h1").length, 1);
    assert.equal(d.querySelector("h1").textContent, "Shagun Envelopes");
    assert.equal(d.querySelectorAll("h4").length, 0);
    const cards = [...d.querySelectorAll("[data-product-slug]")];
    const expected = Math.min(24, total - (page - 1) * 24);
    assert.equal(cards.length, expected);
    const scripts = [
      ...d.querySelectorAll('script[type="application/ld+json"]'),
    ];
    assert.equal(scripts.length, 1);
    const graph = JSON.parse(scripts[0].textContent)["@graph"];
    const types = Object.fromEntries(graph.map((e) => [e["@type"], e]));
    assert.equal(types.CollectionPage.url, canonical);
    assert.equal(
      types.CollectionPage.publisher["@id"],
      site + "/#organization",
    );
    assert.equal(types.CollectionPage.about["@id"], site + "/#brand");
    assert.equal(types.CollectionPage.isPartOf["@id"], site + "/#website");
    assert.ok(!types.Product && !types.Organization && !types.LocalBusiness);
    assert.deepEqual(
      types.BreadcrumbList.itemListElement.map((e) => e.name),
      ["Home", "Shagun Envelopes"],
    );
    assert.deepEqual(
      types.ItemList.itemListElement.map((e) => e.url),
      cards.map(
        (e) => site + `/products/${encodeURIComponent(e.dataset.productSlug)}`,
      ),
    );
    assert.deepEqual(
      types.ItemList.itemListElement.map((e) => e.name),
      cards.map((e) => e.querySelector("h3").textContent.trim()),
    );
    assert.equal(
      types.ItemList.itemListElement[0].position,
      (page - 1) * 24 + 1,
    );
    for (const card of cards)
      assert.ok(card.querySelector('a[href^="/products/"]'));
    for (const img of d.images) assert.ok(img.hasAttribute("alt"));
    if (page < lastPage)
      assert.ok(d.querySelector(`a[href="${path}?page=${page + 1}"]`));
    assert.ok(
      d.querySelector(
        'a[href="https://www.facebook.com/beyondinvitationofficial"]',
      ),
    );
    assert.equal(
      d.querySelectorAll('a[href*="weddingcardsmanufacturer2022"]').length,
      0,
    );
    console.log(
      `PASS ${requestPath}: ${cards.length}/${total} products in initial HTML, ${d.images.length} images, ${d.querySelectorAll("a[href]").length} anchors; metadata/schema/navigation`,
    );
  }
  const sitemap = await fetch(new URL("/sitemap.xml", origin));
  assert.equal(sitemap.status, 200);
  const sitemapDoc = new JSDOM(await sitemap.text(), {
    contentType: "application/xml",
  }).window.document;
  assert.equal(
    [...sitemapDoc.querySelectorAll("loc")].filter(
      (e) => e.textContent === site + path,
    ).length,
    1,
  );
  const robots = await fetch(new URL("/robots.txt", origin));
  assert.equal(robots.status, 200);
  assert.doesNotMatch(
    await robots.text(),
    /Disallow:\s*\/(?:collections(?:\/shagun-envelopes)?\/?|)\s*$/im,
  );
  const dynamicCollection = await read("/collections/housewarming");
  assert.equal(
    (dynamicCollection.title.match(/Beyond Invitation/g) || []).length,
    1,
  );
  assert.equal(
    dynamicCollection.querySelector('meta[property="og:title"]').content,
    dynamicCollection.title,
  );
  assert.equal(
    dynamicCollection.querySelector('meta[property="og:url"]').content,
    site + "/collections/housewarming",
  );
  assert.equal(
    (await read("/")).title,
    "Wedding Card Manufacturer in Kolkata | Beyond Invitation",
  );
  assert.equal(
    (await read("/wedding-cards")).title,
    "Wedding Invitation Cards Online | Beyond Invitation",
  );
  console.log(
    "PASS sitemap, robots, shared collection title and preserved homepage/Wedding Cards titles",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
