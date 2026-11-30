const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");

const { buildGoogleCustomerReviewsOptIn } = load("lib/google-customer-reviews.ts");
const ORDER_ID = "11111111-2222-4333-8444-555555555555";
const OWNER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const RECEIPT_TOKEN = "r".repeat(43);
const order = (patch = {}) => ({
  id: ORDER_ID,
  email: "customer@example.com",
  country: "India",
  paidAt: "2026-11-30T04:30:00.000Z",
  paymentStatus: "paid",
  paymentMode: "live",
  ...patch,
});

test("a live paid order produces only the required Google fields with the selected 21-day lead time", () => {
  assert.deepEqual(buildGoogleCustomerReviewsOptIn(order({ email: " customer@example.com ", country: " IN " })), {
    merchant_id: 5898273309,
    order_id: ORDER_ID,
    email: "customer@example.com",
    delivery_country: "IN",
    estimated_delivery_date: "2026-12-21",
  });
});

test("delivery estimates use India's payment calendar across midnight, year and leap-day boundaries", () => {
  for (const [paidAt, expected] of [
    ["2026-11-30T18:29:59.000Z", "2026-12-21"],
    ["2026-11-30T18:30:00.000Z", "2026-12-22"],
    ["2026-12-31T18:30:00.000Z", "2027-01-22"],
    ["2028-02-08T12:00:00.000Z", "2028-02-29"],
    ["2028-02-09T12:00:00.000Z", "2028-03-01"],
    ["2026-12-01T00:00:00+05:30", "2026-12-22"],
  ]) {
    assert.equal(buildGoogleCustomerReviewsOptIn(order({ paidAt })).estimated_delivery_date, expected, paidAt);
  }
});

test("reopening an old order keeps its original payment-based estimate", () => {
  const oldOrder = order({ paidAt: "2024-01-01T00:00:00.000Z" });
  const first = buildGoogleCustomerReviewsOptIn(oldOrder);
  assert.equal(first.estimated_delivery_date, "2024-01-22");
  assert.deepEqual(buildGoogleCustomerReviewsOptIn(oldOrder), first);
});

test("unpaid, test, unknown-mode or incomplete orders cannot produce an opt-in payload", () => {
  for (const patch of [
    { paymentStatus: "pending" },
    { paymentStatus: "failed" },
    { paymentMode: "test" },
    { paymentMode: undefined },
    { paymentMode: null },
    { paymentMode: "unknown" },
    { paidAt: null },
    { paidAt: "" },
    { paidAt: "not-a-date" },
    { id: "" },
    { email: "" },
    { email: "invalid" },
    { email: "customer @example.com" },
    { country: "" },
    { country: "US" },
    { country: "ZZ" },
  ]) {
    assert.equal(buildGoogleCustomerReviewsOptIn(order(patch)), null, JSON.stringify(patch));
  }
});

function storedOrder(patch = {}) {
  return {
    id: ORDER_ID,
    user_id: OWNER_ID,
    created_at: "2026-11-29T04:30:00.000Z",
    paid_at: "2026-11-30T18:30:00.000Z",
    payment_status: "paid",
    razorpay_payment_id: "pay_fixture",
    razorpay_order_id: "order_fixture",
    amount_paise: 12000,
    currency: "INR",
    customer_name: "Fixture Customer",
    customer_email: "customer@example.com",
    customer_phone: "9000000000",
    shipping_address: {
      addressLine1: "Fixture address",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700001",
      country: "India",
      paymentMode: "live",
      receiptTokenHash: "fixture-hash",
      shippingQuote: { subtotalPaise: 10000, amountPaise: 2000, estimatedDeliveryDays: 2 },
    },
    notes: "Private fixture notes",
    items: [{ itemCode: "CARD-1", name: "Fixture card", price: 10, quantity: 10 }],
    ...patch,
  };
}

function receiptHarness({ row = storedOrder(), userId = null, validToken = false } = {}) {
  const calls = [];
  const client = (source) => ({
    from(table) {
      calls.push([source, "from", table]);
      return {
        select(columns) { calls.push([source, "select", columns]); return this; },
        eq(column, value) { calls.push([source, "eq", column, value]); return this; },
        async maybeSingle() { calls.push([source, "read"]); return { data: row, error: null }; },
      };
    },
  });
  const admin = client("admin");
  const auth = {
    ...client("auth"),
    auth: {
      async getUser() {
        calls.push(["auth", "user"]);
        return { data: { user: userId ? { id: userId } : null }, error: null };
      },
    },
  };
  const { getPaymentReceipt } = load("lib/payment-receipt.ts", {
    "@/lib/supabase/admin": { getSupabaseAdminClient: () => admin },
    "@/lib/supabase/auth-server": { getSupabaseAuthServerClient: async () => auth },
    "@/lib/order-tracking-token": {
      verifyOrderTrackingToken(token, hash) {
        calls.push(["verify", token, hash]);
        return validToken && token === RECEIPT_TOKEN && hash === "fixture-hash";
      },
    },
  });
  return { getPaymentReceipt, calls };
}

test("a verified private receipt token exposes the stored live order's minimal survey payload", async () => {
  const { getPaymentReceipt, calls } = receiptHarness({ row: storedOrder({ user_id: null }), validToken: true });
  const receipt = await getPaymentReceipt(ORDER_ID, RECEIPT_TOKEN);
  assert.deepEqual(receipt.googleCustomerReviews, {
    merchant_id: 5898273309,
    order_id: ORDER_ID,
    email: "customer@example.com",
    delivery_country: "IN",
    estimated_delivery_date: "2026-12-22",
  });
  assert.ok(calls.some((call) => call[0] === "verify" && call[2] === "fixture-hash"));
  assert.equal(calls.some((call) => call[0] === "auth"), false);
});

test("a signed-in owner gets the opt-in only after explicit order and ownership checks", async () => {
  const { getPaymentReceipt, calls } = receiptHarness({ userId: OWNER_ID });
  const receipt = await getPaymentReceipt(ORDER_ID);
  assert.equal(receipt.googleCustomerReviews.order_id, ORDER_ID);
  assert.ok(calls.some((call) => call[0] === "auth" && call[1] === "eq" && call[2] === "id" && call[3] === ORDER_ID));
  assert.ok(calls.some((call) => call[0] === "auth" && call[1] === "eq" && call[2] === "user_id" && call[3] === OWNER_ID));
  assert.equal(calls.some((call) => call[0] === "admin"), false);
});

test("an invalid private token or another customer's account cannot retrieve survey data", async () => {
  const guest = receiptHarness();
  await assert.rejects(guest.getPaymentReceipt(ORDER_ID, RECEIPT_TOKEN), { code: "ORDER_NOT_FOUND", status: 404 });
  assert.ok(guest.calls.some((call) => call[0] === "verify"));

  // Deliberately return the other owner's row to verify the explicit ownership check in addition to RLS.
  const other = receiptHarness({ userId: "ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee" });
  await assert.rejects(other.getPaymentReceipt(ORDER_ID), { code: "ORDER_NOT_FOUND", status: 404 });
});

test("receipt authentication does not enable surveys for pending, test or legacy unknown-mode orders", async () => {
  const base = storedOrder();
  const { paymentMode: _paymentMode, ...legacyAddress } = base.shipping_address;
  for (const row of [
    storedOrder({ payment_status: "pending", paid_at: null }),
    storedOrder({ shipping_address: { ...base.shipping_address, paymentMode: "test" } }),
    storedOrder({ shipping_address: legacyAddress }),
  ]) {
    const { getPaymentReceipt } = receiptHarness({ row, validToken: true });
    const receipt = await getPaymentReceipt(ORDER_ID, RECEIPT_TOKEN);
    assert.equal(receipt.googleCustomerReviews, null);
    assert.equal(receipt.id, ORDER_ID);
  }
});
