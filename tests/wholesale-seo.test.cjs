const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const origin = "https://www.beyondinvitation.co.in";
const canonical = `${origin}/wholesale`;
const config = {
  ...load("lib/site-config.ts"),
  getSiteUrl: () => origin,
  siteUrl: (path = "/") => /^https?:\/\//.test(path)
    ? path
    : `${origin}${path === "/" ? "" : path}`,
};
const mocks = { "@/lib/site-config": config };
const { getWholesaleMetadata, getWholesaleStructuredData } = load("lib/wholesale-seo.ts", mocks);
const { WHOLESALE_FAQS, WHOLESALE_IMAGE, WHOLESALE_ENQUIRY_URL, WHOLESALE_COLLECTIONS } =
  load("lib/wholesale-content.ts");
const { metadata: pageMetadata, default: WholesalePage } = load("app/wholesale/page.tsx", {
  ...mocks,
  "@/components/NavigationLink": ({ children, ...props }) => React.createElement("a", props, children),
  "next/image": ({ src, alt }) => React.createElement("img", { src, alt }),
});

function renderPage() {
  return new JSDOM(renderToStaticMarkup(React.createElement(WholesalePage))).window.document;
}

test("wholesale landing page is indexable with consistent canonical and sharing metadata", () => {
  const metadata = getWholesaleMetadata();
  assert.deepEqual(pageMetadata, metadata);
  assert.match(metadata.title.absolute, /wholesale wedding cards/i);
  assert.match(metadata.title.absolute, /Kolkata/i);
  assert.match(metadata.description, /wholesale wedding invitation/i);
  assert.equal(metadata.keywords, null);
  assert.equal(metadata.alternates.canonical, canonical);
  assert.equal(metadata.openGraph.url, canonical);
  assert.equal(metadata.openGraph.type, "website");
  assert.equal(metadata.openGraph.locale, "en_IN");
  assert.equal(metadata.openGraph.siteName, config.SITE_NAME);
  assert.equal(metadata.twitter.card, "summary_large_image");
  for (const sharing of [metadata.openGraph, metadata.twitter]) {
    assert.equal(sharing.title, metadata.title.absolute);
    assert.equal(sharing.description, metadata.description);
    assert.deepEqual(sharing.images, [WHOLESALE_IMAGE]);
  }
  for (const directives of [metadata.robots, metadata.robots.googleBot]) {
    assert.equal(directives.index, true);
    assert.equal(directives.follow, true);
    assert.equal(directives["max-image-preview"], "large");
    assert.equal(directives["max-snippet"], -1);
    assert.equal(directives["max-video-preview"], -1);
  }
});

test("wholesale schema connects the service to the established business without invented offers", () => {
  const data = getWholesaleStructuredData();
  assert.equal(data["@context"], "https://schema.org");
  const byType = Object.fromEntries(data["@graph"].map(entity => [entity["@type"], entity]));
  const page = byType.WebPage;
  const service = byType.Service;
  const business = byType.LocalBusiness;
  assert.equal(page.url, canonical);
  assert.equal(page.isPartOf["@id"], `${origin}/#website`);
  assert.equal(page.publisher["@id"], `${origin}/#organization`);
  assert.equal(page.about["@id"], `${origin}/#localbusiness`);
  assert.equal(page.mainEntity["@id"], service["@id"]);
  assert.equal(service.provider["@id"], business["@id"]);
  assert.equal(service.mainEntityOfPage["@id"], page["@id"]);
  assert.equal(service.audience["@type"], "BusinessAudience");
  assert.equal(business["@id"], `${origin}/#localbusiness`);
  assert.equal(business.brand["@id"], `${origin}/#brand`);
  assert.equal(business.parentOrganization["@id"], `${origin}/#organization`);
  assert.equal(business.address.addressLocality, "Kolkata");
  assert.equal(page.primaryImageOfPage.url, WHOLESALE_IMAGE.url);
  assert.equal(page.breadcrumb["@id"], byType.BreadcrumbList["@id"]);
  assert.deepEqual(byType.BreadcrumbList.itemListElement.map(item => item.item), [`${origin}/`, canonical]);

  const definitions = new Map();
  const references = [];
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (value["@id"]) {
      if (value["@type"]) {
        assert.ok(!definitions.has(value["@id"]), `Duplicate schema identity ${value["@id"]}`);
        definitions.set(value["@id"], value);
      } else references.push(value["@id"]);
    }
    for (const property of ["offers", "price", "aggregateRating", "review", "reviewCount", "foundingDate"])
      assert.equal(Object.hasOwn(value, property), false, `Unsupported ${property}`);
    assert.ok(!["Product", "Offer", "AggregateRating", "Review"].includes(value["@type"]));
    Object.values(value).forEach(visit);
  }
  visit(data);
  for (const id of references)
    assert.ok(definitions.has(id) || id === `${origin}/#website`, `Unresolved identity ${id}`);
});

test("wholesale content and native FAQs are available in server-rendered HTML", () => {
  const document = renderPage();
  const headings = document.querySelectorAll("h1");
  assert.equal(headings.length, 1);
  assert.match(headings[0].textContent, /wholesale wedding cards/i);
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  assert.equal(scripts.length, 1);
  assert.deepEqual(JSON.parse(scripts[0].textContent), getWholesaleStructuredData());
  const faqs = [...document.querySelectorAll("details")];
  assert.equal(faqs.length, WHOLESALE_FAQS.length);
  assert.deepEqual(faqs.map(detail => ({
    question: detail.querySelector("summary").textContent,
    answer: detail.querySelector("p").textContent,
  })), WHOLESALE_FAQS);
  assert.ok(faqs.every(detail => !detail.hidden && !detail.hasAttribute("aria-hidden")));
  assert.doesNotMatch(document.body.textContent, /same[\s-]*day|before\s+5\s*p\.?m/i);
  assert.match(document.body.textContent, /65\+ years/i);
  assert.ok(document.querySelector('nav[aria-label="Breadcrumb"] a[href="/"]'));
  assert.ok(document.querySelector('nav[aria-label="Breadcrumb"] [aria-current="page"]'));
});

test("wholesale enquiries use approved destinations and relevant collection links remain crawlable", () => {
  const document = renderPage();
  assert.equal(WHOLESALE_ENQUIRY_URL, "https://forms.gle/YrepqxRnTTM55Vzy7");
  const enquiryLinks = [...document.querySelectorAll(`a[href="${WHOLESALE_ENQUIRY_URL}"]`)];
  assert.ok(enquiryLinks.length >= 2, "Hero and sample-kit enquiry links must be present");
  for (const link of enquiryLinks) {
    assert.equal(link.target, "_blank");
    assert.ok(link.relList.contains("noopener"));
    assert.match(link.getAttribute("aria-label"), /new tab/i);
  }
  const whatsapp = document.querySelector('a[href^="https://wa.me/"]');
  assert.ok(whatsapp);
  const destination = new URL(whatsapp.href);
  assert.equal(destination.pathname, `/${config.CONTACT.whatsappNumber}`);
  assert.match(destination.searchParams.get("text"), /sample kit/i);
  assert.equal(whatsapp.target, "_blank");
  assert.ok(whatsapp.relList.contains("noopener"));
  for (const collection of WHOLESALE_COLLECTIONS)
    assert.ok(document.querySelector(`a[href="${collection.href}"]`), `Missing ${collection.href}`);
  assert.ok(document.querySelector('a[href="/catalog"]'));
  assert.ok(document.querySelector('a[href="/visit-us"]'));
});

test("wholesale is published exactly once in the sitemap and remains crawlable", async () => {
  const { default: sitemap } = load("app/sitemap.ts", {
    ...mocks,
    "@/lib/products": { getAllCategories: async () => [] },
    "@/lib/catalog": { fetchErpProductsBase: async () => [] },
    "@/lib/blog-server": { getPublishedBlogs: async () => [] },
  });
  const entries = (await sitemap()).filter(entry => entry.url === canonical);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].lastModified, undefined, "Do not fabricate a modification timestamp");
  const { default: robots } = load("app/robots.ts", mocks);
  const policy = robots();
  const rule = policy.rules.find(item => item.userAgent === "*");
  assert.equal(rule.allow, "/");
  assert.ok(!rule.disallow.some(path => "/wholesale".startsWith(path)));
  assert.equal(policy.sitemap, `${origin}/sitemap.xml`);
});
