import "server-only";
import { ChannelError, type MerchantReadAdapter, type MerchantSnapshot } from "@/lib/channels/core/types";
import { matchMerchantProduct, normalizeMerchantProduct } from "./mapper";

function assertLocalMock() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production" || process.env.GOOGLE_MERCHANT_MODE !== "mock") {
    throw new ChannelError("MOCK_DISABLED", "Sample Merchant data is available only in explicit non-production mock mode.", 403);
  }
}

/** Synthetic identities deliberately cannot be mistaken for real catalogue records. */
export function createMockMerchantAdapter(): MerchantReadAdapter {
  assertLocalMock();
  const retrievedAt = new Date().toISOString();
  const fixtures = [
    { offerId: "SAMPLE-001", title: "Sample wedding invitation", url: "sample-001", context: "SHOPPING_ADS", approved: ["IN"], pending: [], disapproved: [], issues: [] },
    { offerId: "SAMPLE-002", title: "Sample envelope with country-specific eligibility", url: "sample-002", context: "SHOPPING_ADS", approved: ["IN"], pending: [], disapproved: ["US"], issues: [{ code: "sample_image_warning", severity: "NOT_IMPACTED", description: "Sample warning for demonstration only", reportingContext: "SHOPPING_ADS", applicableCountries: ["IN"] }] },
    { offerId: "SAMPLE-003", title: "Sample box awaiting review", url: "sample-003", context: "FREE_LISTINGS", approved: [], pending: ["IN"], disapproved: [], issues: [] },
    { offerId: "SAMPLE-004", title: "Sample disapproved product", url: "sample-004", context: "FREE_LISTINGS", approved: [], pending: [], disapproved: ["IN"], issues: [{ code: "sample_missing_attribute", severity: "DISAPPROVED", description: "Sample missing attribute for demonstration only", reportingContext: "FREE_LISTINGS", applicableCountries: ["IN"] }] },
    { offerId: "SAMPLE-005", title: "Sample product with unknown eligibility", url: "sample-005", context: "FREE_LISTINGS", approved: [], pending: [], disapproved: [], issues: [] },
  ];
  const identities = [
    { id: "00000000-0000-4000-8000-000000000001", designNumber: "SAMPLE-001", url: "https://sample.invalid/products/sample-001" },
    { id: "00000000-0000-4000-8000-000000000002", designNumber: "SAMPLE-002", url: "https://sample.invalid/products/sample-002" },
    { id: "00000000-0000-4000-8000-000000000003", designNumber: "SAMPLE-002-DUPLICATE", url: "https://sample.invalid/products/sample-002" },
  ];
  const products = fixtures.map((fixture, index) => {
    const product = normalizeMerchantProduct({
      name: `accounts/0/products/en~IN~${fixture.offerId}`, offerId: fixture.offerId, feedLabel: "IN", contentLanguage: "en",
      dataSource: "accounts/0/dataSources/0",
      productAttributes: {
        title: fixture.title, description: "Synthetic local fixture. This is not a live Google Merchant product.",
        link: `https://sample.invalid/products/${fixture.url}`, price: { amountMicros: "25000000", currencyCode: "INR" },
        availability: "IN_STOCK", productTypes: ["Sample stationery"],
        imageLink: `https://www.beyondinvitation.co.in/hero-card-${index + 1}.png`,
        googleProductCategory: index < 2 ? "Sample invitations" : "Sample packaging",
        brand: "Sample brand", color: index < 2 ? "Ivory" : null,
        customLabel0: "Local demonstration", customLabel1: index < 2 ? "Sample wedding" : "Sample packaging",
        condition: "NEW",
      },
      productStatus: { destinationStatuses: [{ reportingContext: fixture.context, approvedCountries: fixture.approved, pendingCountries: fixture.pending, disapprovedCountries: fixture.disapproved }], itemLevelIssues: fixture.issues },
    }, "0", retrievedAt);
    product.mapping = matchMerchantProduct(product, identities);
    return product;
  });
  return {
    mode: "mock",
    async getAccount() { assertLocalMock(); return { name: "accounts/0", accountId: "0", accountName: "LOCAL SAMPLE ACCOUNT", timeZone: "Asia/Kolkata", languageCode: "en" }; },
    async listDataSources(pageToken) {
      assertLocalMock();
      if (pageToken) throw new ChannelError("INVALID_PAGE_TOKEN", "Invalid sample page token.", 400);
      return { values: [{ name: "accounts/0/dataSources/0", dataSourceId: "0", displayName: "Synthetic local fixtures", input: "API", feedLabel: "IN", contentLanguage: "en", countries: ["IN"] }] };
    },
    async listProducts(pageToken) {
      assertLocalMock();
      if (pageToken !== undefined && pageToken !== "sample-page-2") throw new ChannelError("INVALID_PAGE_TOKEN", "Invalid sample page token.", 400);
      return pageToken ? { values: products.slice(2) } : { values: products.slice(0, 2), nextPageToken: "sample-page-2" };
    },
  };
}

export async function getMockMerchantSnapshot(): Promise<MerchantSnapshot> {
  const adapter = createMockMerchantAdapter();
  const account = await adapter.getAccount();
  const sources = await adapter.listDataSources();
  const first = await adapter.listProducts();
  const second = await adapter.listProducts(first.nextPageToken);
  return {
    account, dataSources: sources.values, products: [...first.values, ...second.values],
    lastSuccessAt: null, lastError: null, lastRun: null,
  };
}
