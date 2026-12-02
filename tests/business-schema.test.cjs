const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");

const schema = load("lib/business-schema.ts");
const config = load("lib/site-config.ts");

test("homepage connects distinct company, brand, showroom and website identities", () => {
  const data = schema.getHomepageStructuredData("Homepage description");
  assert.equal(data["@context"], "https://schema.org");
  const graph = data["@graph"];
  assert.equal(graph.length, 4);
  const byType = Object.fromEntries(
    graph.map((entity) => [entity["@type"], entity]),
  );
  const {
    Organization: company,
    Brand: brand,
    LocalBusiness: showroom,
    WebSite: website,
  } = byType;
  assert.equal(company.name, "Bharat Agency Wedding Cards Pvt. Ltd.");
  assert.equal(company.legalName, company.name);
  assert.equal(brand.name, "Beyond Invitation");
  assert.equal(
    showroom.name,
    "Beyond Invitation (A brand of Bharat Agency Wedding Cards Pvt Ltd)",
  );
  assert.equal(company.description, config.BUSINESS_DESCRIPTION);
  assert.equal(brand.description, config.BUSINESS_DESCRIPTION);
  assert.match(
    company.description,
    /wedding invitation card manufacturer based in Kolkata/,
  );
  assert.equal(company.brand["@id"], brand["@id"]);
  assert.equal(showroom.brand["@id"], brand["@id"]);
  assert.equal(showroom.parentOrganization["@id"], company["@id"]);
  assert.equal(website.publisher["@id"], company["@id"]);
  assert.equal(website.about["@id"], brand["@id"]);
  assert.equal(website.url, `${config.getSiteUrl()}/`);
  assert.equal(website.inLanguage, "en");
  assert.equal(showroom.description, "Homepage description");
  assert.equal(showroom["@id"], schema.getBusinessIdentity()["@id"]);

  const definitions = new Map();
  const references = [];
  function visit(value) {
    if (!value || typeof value !== "object") return;
    if (value["@id"]) {
      if (value["@type"]) {
        assert.equal(
          definitions.has(value["@id"]),
          false,
          `Duplicate entity: ${value["@id"]}`,
        );
        definitions.set(value["@id"], value);
      } else {
        references.push(value["@id"]);
      }
    }
    Object.values(value).forEach(visit);
  }
  visit(data);
  for (const id of references)
    assert.ok(definitions.has(id), `Undefined entity reference: ${id}`);
});

test("business identity retains verified showroom details and official brand profiles", () => {
  const showroom = schema.getBusinessIdentity();
  assert.equal(showroom.description, config.BUSINESS_DESCRIPTION);
  assert.equal(
    showroom.address.streetAddress,
    "8, Jackson Lane, Canning Street",
  );
  assert.equal(showroom.address.addressLocality, "Kolkata");
  assert.equal(showroom.address.postalCode, "700001");
  assert.equal(showroom.telephone, "+917044815488");
  assert.equal(showroom.hasMap, config.CONTACT.googleMaps);
  assert.deepEqual(showroom.brand.sameAs, [
    "https://www.instagram.com/beyond_invitationofficial/",
    "https://www.facebook.com/beyondinvitationofficial",
    "https://www.youtube.com/@BeyondInvitation",
    "https://www.threads.com/@beyond_invitationofficial",
  ]);
  assert.equal(showroom.logo.url, `${config.getSiteUrl()}/logo.png`);
  assert.equal(showroom.logo.width, 2400);
  assert.equal(showroom.logo.height, 2400);
  const serialized = JSON.stringify(
    schema.getHomepageStructuredData("Description"),
  );
  for (const unsupported of [
    "aggregateRating",
    "reviewCount",
    "foundingDate",
    "weddingcardsmanufacturer2022",
  ]) {
    assert.equal(serialized.includes(unsupported), false);
  }
});

test("production aliases use one HTTPS WWW canonical origin and custom origins remain usable", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    for (const value of [
      "http://beyondinvitation.co.in",
      "https://beyondinvitation.co.in/",
      "http://www.beyondinvitation.co.in/",
      "https://www.beyondinvitation.co.in",
      ' "https://BEYONDINVITATION.CO.IN/" ',
      "beyondinvitation.co.in",
      "",
      "file:///tmp/site",
      "https://user:password@example.com",
    ]) {
      process.env.NEXT_PUBLIC_SITE_URL = value;
      assert.equal(
        config.getSiteUrl(),
        "https://www.beyondinvitation.co.in",
        value,
      );
    }
    for (const value of [
      "http://localhost:3000",
      "https://preview.example.com",
    ]) {
      process.env.NEXT_PUBLIC_SITE_URL = value;
      assert.equal(config.getSiteUrl(), value);
    }
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(config.getSiteUrl(), "https://www.beyondinvitation.co.in");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});
