const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");
const { productImageAlt } = load("lib/product-name.ts");

test("descriptive product titles remain unchanged in image alternatives", () => {
  const title = "Cream floral wedding invitation card (111022)";
  assert.equal(productImageAlt(title, "Different catalogue description."), title);
});

test("numeric product titles use the first clean description sentence and retain their identifier", () => {
  assert.equal(
    productImageAlt("414040", "<p>An ivory &amp; blush wedding invitation.</p><p>More details follow.</p>"),
    "An ivory & blush wedding invitation. (414040)",
  );
  assert.equal(productImageAlt("414040", "<style>.card { color: red; }</style><p>Ivory&nbsp;card</p>"), "Ivory card (414040)");
});

test("verified alphanumeric item codes use descriptions without replacing descriptive titles", () => {
  assert.equal(productImageAlt("O1201", "Ivory floral invitation. Printing details follow.", "O1201"), "Ivory floral invitation. (O1201)");
  assert.equal(productImageAlt("P13W", "White invitation with a gold border", "P13W"), "White invitation with a gold border (P13W)");
  assert.equal(productImageAlt("P13W", "White invitation", "P14W"), "P13W");
  assert.equal(productImageAlt("Royal floral wedding card (P13W)", "White invitation", "P13W"), "Royal floral wedding card (P13W)");
  assert.equal(productImageAlt("O1201", "", "O1201"), "O1201");
});

test("missing descriptions retain the identifier and long descriptions stay concise", () => {
  for (const description of [undefined, null, "", "<p> </p>"]) {
    assert.equal(productImageAlt("414040", description), "414040");
  }
  const result = productImageAlt("414040", "Floral wedding invitation with ".repeat(30));
  assert.ok(result.length <= 149);
  assert.ok(result.endsWith("... (414040)"));
});
