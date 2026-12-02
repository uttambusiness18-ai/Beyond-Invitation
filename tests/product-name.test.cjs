const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const { catalogProductName, formatProductName } = load("lib/product-name.ts");

test("414040 has a source-backed floral title with its identifier shown once", () => {
  const title = catalogProductName({ name: "414040", designNo: "414040", itemCode: "IT0352", itemCategory: "Wedding Cards" });
  assert.equal(title, "Ivory White, Gold and Blush Pink Floral Wedding Invitation (414040)");
  assert.equal(formatProductName(title, "414040"), title);
});

test("descriptive catalogue titles take precedence over identifier fallbacks", () => {
  for (const name of ["Updated ivory lattice wedding invitation", "Royal 2026", "414040 Special Edition"]) {
    assert.equal(catalogProductName({ name, designNo: "414040", itemCategory: "Wedding Cards" }), name);
  }
});

test("other known bare codes use their actual product type without guessed visual details", () => {
  for (const [code, subject, itemCategory, expected] of [
    ["O1201", null, "Wedding Cards", "Wedding invitation card"],
    ["414043G", "Invitation", "Wedding Cards", "Wedding invitation card"],
    ["P13W", " POTLI BAGS ", "", "Potli bag"],
    ["G22201", null, "Sagun Envelopes", "Shagun envelope"],
    ["B-0112", "Wedding Box", "Wedding Cards", "Wedding invitation box"],
  ]) {
    assert.equal(catalogProductName({ name: code, designNo: code, subject, itemCategory }), `${expected} (${code})`);
  }
  assert.equal(catalogProductName({ name: "P13W", designNo: "DIFFERENT", itemCategory: "Wedding Cards" }), "P13W");
  assert.equal(catalogProductName({ name: "123456", designNo: "123456", subject: "Invitation" }), "123456");
  for (const subject of ["constructor", "__proto__", "toString"]) {
    assert.equal(catalogProductName({ name: "O1201", designNo: "O1201", subject, itemCategory: "Wedding Cards" }), "Wedding invitation card (O1201)");
  }
});

test("shared catalogue mapping changes the public title while preserving price and product identity", () => {
  const { mapCatalogRowToProduct } = load("lib/catalog.ts", {
    "next/cache": { unstable_cache: (fn) => fn },
    "@/lib/supabase/server": {},
    "@/lib/catalog-pricing": {},
    "@/lib/storefront-data": {},
    "@/lib/reseller": {},
  });
  const product = mapCatalogRowToProduct({
    id: "published-item", slug: "414040", name: "414040", design_no: "414040", item_code: "IT0352",
    print_name: "414040", item_category: "Wedding Cards", subject: "Invitation",
    price: "125.50", mrp: "150", description: "<p>Ivory, gold and blush pink floral artwork.</p>",
    images: [], videos: [], tags: [], updated_at: "2026-12-02T00:00:00Z",
  });
  assert.equal(product.name, "Ivory White, Gold and Blush Pink Floral Wedding Invitation (414040)");
  assert.equal(product.slug, "414040");
  assert.equal(product.itemCode, "414040");
  assert.equal(product.catalogId, "published-item");
  assert.equal(product.price, 125.5);
  assert.equal(product.mrp, 150);
  assert.equal(product.description, "<p>Ivory, gold and blush pink floral artwork.</p>");
});
