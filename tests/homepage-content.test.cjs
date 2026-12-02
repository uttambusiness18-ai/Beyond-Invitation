const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load, root } = require("./channels/helper.cjs");
const {
  ImageConfigContext,
} = require("next/dist/shared/lib/image-config-context.shared-runtime");
const { imageConfigDefault } = require("next/dist/shared/lib/image-config");
const { PHASE_PRODUCTION_SERVER } = require("next/constants");
const imageConfig = {
  ...imageConfigDefault,
  ...require("../next.config.js")(PHASE_PRODUCTION_SERVER).images,
};

function documentFor(component, props = {}) {
  const element = React.createElement(
    ImageConfigContext.Provider,
    { value: imageConfig },
    React.createElement(component, props),
  );
  return new JSDOM(renderToStaticMarkup(element)).window.document;
}

const { CelebrationGrid, FeatureStrip, OurShowroom } = load(
  "components/Sections.tsx",
  {
    "@/components/ProductGrid": { ProductSection: () => null },
  },
);

test("every homepage category links to an existing route and has an accessible name", () => {
  const document = documentFor(CelebrationGrid, { categories: [] });
  const categories = require("../data/categories.json");
  const links = [...document.querySelectorAll("a")];
  assert.ok(links.length >= 5);
  for (const link of links) {
    const href = link.getAttribute("href");
    assert.ok(link.getAttribute("aria-label")?.trim(), href);
    const staticRoute = fs.existsSync(path.join(root, "app", href, "page.tsx"));
    const dynamicCategory =
      href.startsWith("/collections/") &&
      categories.some((category) => href === `/collections/${category.slug}`);
    assert.ok(
      staticRoute || dynamicCategory,
      `Missing category destination: ${href}`,
    );
    const image = link.querySelector("img");
    assert.ok(image?.getAttribute("alt")?.trim(), href);
    assert.equal(image.getAttribute("loading"), "lazy");
    assert.ok(image.getAttribute("sizes"));
  }
});

test("homepage headings identify the page and give service headings a parent section", () => {
  const HeroVideo = load("components/HeroVideo.tsx", {
    "./HeroVideo.module.css": {},
  }).default;
  const hero = documentFor(HeroVideo);
  assert.equal(hero.querySelectorAll("h1").length, 1);
  assert.equal(
    hero.querySelector("h1").textContent,
    "Wedding Invitation Card Manufacturer in Kolkata",
  );
  const headings = [
    ...documentFor(FeatureStrip).querySelectorAll("h1,h2,h3,h4,h5,h6"),
  ];
  assert.equal(headings[0].tagName, "H2");
  assert.equal(
    headings.filter((heading) => heading.tagName === "H3").length,
    4,
  );
});

test("footer uses the official Facebook profile and top-level headings for its navigation groups", () => {
  const Footer = load("components/Footer.tsx", {
    "./CookiesConsent": {
      CookiePreferencesButton: () =>
        React.createElement("button", null, "Cookie preferences"),
    },
  }).default;
  const document = documentFor(Footer);
  assert.equal(
    document.querySelector('a[aria-label="Facebook"]').getAttribute("href"),
    "https://www.facebook.com/beyondinvitationofficial",
  );
  const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")];
  assert.equal(headings.length, 2);
  assert.ok(headings.every((heading) => heading.tagName === "H2"));
  for (const link of document.querySelectorAll("a")) {
    assert.ok(
      link.getAttribute("aria-label")?.trim() || link.textContent.trim(),
      link.getAttribute("href"),
    );
  }
});

test("showroom and decorative catalogue images provide responsive sizing without preloading below-fold media", () => {
  const showroom = documentFor(OurShowroom).querySelector("img");
  assert.ok(showroom.getAttribute("alt").includes("showroom"));
  assert.ok(showroom.getAttribute("sizes"));
  assert.equal(showroom.getAttribute("width"), "1086");
  assert.equal(showroom.getAttribute("height"), "1448");
  assert.equal(showroom.getAttribute("loading"), "lazy");
  const CatalogueAnimatedCard = load(
    "components/CatalogueAnimatedCard.tsx",
  ).default;
  const card = documentFor(CatalogueAnimatedCard, {
    title: "Affordable",
    price: "MRP below ₹50",
    image: "/collections/cat1.png",
    onClick: () => {},
  });
  assert.ok(
    card
      .querySelector("button")
      .getAttribute("aria-label")
      .includes("Affordable"),
  );
  const image = card.querySelector("img");
  assert.equal(image.getAttribute("alt"), "");
  assert.ok(image.getAttribute("sizes"));
  assert.equal(image.getAttribute("loading"), "lazy");
  assert.equal(card.querySelector('link[rel="preload"][as="image"]'), null);
});
