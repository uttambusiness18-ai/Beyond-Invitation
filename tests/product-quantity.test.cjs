const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");

const { getProductQuantityRules, normalizeProductQuantity, isValidProductQuantity } =
  load("lib/product-quantity.ts");
const potli = { subject: "Potli Bags", name: "Floral Potli", slug: "potli-test" };

test("Potli Bags start at ten and remain valid when adding ten-piece batches", () => {
  assert.deepEqual(getProductQuantityRules(potli), { minimum: 10, step: 10 });
  const batch = normalizeProductQuantity(1, potli);
  assert.equal(batch, 10);
  for (const quantity of [batch, batch * 2, batch * 3, 100]) {
    assert.equal(isValidProductQuantity(quantity, potli), true);
  }
  for (const quantity of [0, 9, 11, 25, 10.5, NaN, Infinity]) {
    assert.equal(isValidProductQuantity(quantity, potli), false);
  }
  assert.equal(normalizeProductQuantity(75, potli), 70);
  assert.equal(normalizeProductQuantity(NaN, potli), 10);
});

test("Potli subject matching tolerates case and outer whitespace without changing other products", () => {
  assert.equal(getProductQuantityRules({ subject: "  POTLI BAGS  " }).minimum, 10);
  for (const product of [
    { subject: "Hindu Wedding Card" },
    { subject: "Potli Bags Accessories" },
    { name: "Potli Bags", subject: "Wedding Card" },
    {},
  ]) {
    assert.deepEqual(getProductQuantityRules(product), { minimum: 50, step: 25 });
  }
  assert.deepEqual(getProductQuantityRules({ subject: "Wedding Box" }), { minimum: 25, step: 25 });
  assert.deepEqual(getProductQuantityRules({ subject: "Shagun Envelopes" }), { minimum: 50, step: 50 });
});

test("checkout accepts ten Potli Bags and rejects quantities below or between batches", async () => {
  const { resolveCartProducts, CheckoutValidationError } = load("lib/checkout.ts", {
    "@/lib/catalog": {
      buildErpProductList: async () => [{ ...potli, itemCode: "POTLI-TEST", price: 40, hasPrice: true }],
    },
    "@/lib/reseller": { applyMarginToPrice: (price) => price },
  });
  const cart = await resolveCartProducts([{ slug: potli.slug, quantity: 10 }]);
  assert.equal(cart.lines[0].quantity, 10);
  assert.equal(cart.amountPaise, 40000);
  for (const quantity of [9, 11, 25]) {
    await assert.rejects(
      resolveCartProducts([{ slug: potli.slug, quantity }]),
      (error) => error instanceof CheckoutValidationError && /at least 10, increasing by 10/.test(error.message),
    );
  }
});
