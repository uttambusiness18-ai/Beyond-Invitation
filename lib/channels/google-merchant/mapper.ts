import {
  ChannelError,
  type Eligibility,
  type InternalProductIdentity,
  type MerchantProductSnapshot,
  type ProductMapping,
} from "@/lib/channels/core/types";

function malformed(): never {
  throw new ChannelError("INVALID_RESPONSE", "Google returned an invalid product response.");
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return malformed();
  return value as Record<string, unknown>;
}
function optionalText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return malformed();
  return value || null;
}
function requiredText(value: unknown): string {
  return optionalText(value) || malformed();
}
function array(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : malformed();
}
function strings(value: unknown): string[] {
  return array(value).map(requiredText);
}
function countries(value: unknown): string[] {
  const result = strings(value);
  if (result.some((country) => !/^[A-Z]{2}$/.test(country))) malformed();
  return result;
}
function productText(plain: unknown, structured: unknown): string | null {
  const value = optionalText(plain);
  return value ?? (structured == null ? null : optionalText(object(structured).content));
}

/** No fetches, arbitrary protocol links or credential-bearing URLs. */
export function safeMerchantUrl(value: unknown): string | null {
  const text = optionalText(value);
  if (!text) return null;
  try {
    const url = new URL(text);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function normalizeMerchantProduct(
  raw: unknown,
  accountId: string,
  retrievedAt = new Date().toISOString(),
): MerchantProductSnapshot {
  const product = object(raw);
  const name = requiredText(product.name);
  if (!/^\d+$/.test(accountId) || !name.startsWith(`accounts/${accountId}/products/`) ||
      !name.slice(`accounts/${accountId}/products/`.length) || !Number.isFinite(Date.parse(retrievedAt))) malformed();
  const attributes = product.productAttributes == null ? {} : object(product.productAttributes);
  const status = product.productStatus == null ? {} : object(product.productStatus);
  const price = attributes.price == null ? null : object(attributes.price);
  let normalizedPrice: MerchantProductSnapshot["price"] = null;
  if (price) {
    const amountMicros = requiredText(price.amountMicros);
    const currencyCode = requiredText(price.currencyCode);
    if (!/^\d{1,19}$/.test(amountMicros) || BigInt(amountMicros) > BigInt("9223372036854775807") || !/^[A-Z]{3}$/.test(currencyCode)) malformed();
    normalizedPrice = { amountMicros, currencyCode };
  }
  if (product.legacyLocal != null && typeof product.legacyLocal !== "boolean") malformed();
  const dataSource = optionalText(product.dataSource);
  if (dataSource && !new RegExp(`^accounts/${accountId}/dataSources/\\d+$`).test(dataSource)) malformed();
  return {
    name,
    offerId: requiredText(product.offerId),
    contentLanguage: requiredText(product.contentLanguage),
    feedLabel: requiredText(product.feedLabel),
    legacyLocal: product.legacyLocal === true,
    title: productText(attributes.title, attributes.structuredTitle),
    description: productText(attributes.description, attributes.structuredDescription),
    price: normalizedPrice,
    availability: optionalText(attributes.availability),
    productTypes: strings(attributes.productTypes),
    googleProductCategory: optionalText(attributes.googleProductCategory),
    attributes: {
      brand: optionalText(attributes.brand), mpn: optionalText(attributes.mpn), gtins: strings(attributes.gtins),
      color: optionalText(attributes.color), material: optionalText(attributes.material),
      customLabels: [0, 1, 2, 3, 4].map((index) => optionalText(attributes[`customLabel${index}`])),
      sizes: strings(attributes.sizes), pattern: optionalText(attributes.pattern),
      ageGroup: optionalText(attributes.ageGroup), gender: optionalText(attributes.gender), condition: optionalText(attributes.condition),
    },
    link: safeMerchantUrl(attributes.link),
    imageLink: safeMerchantUrl(attributes.imageLink),
    dataSource,
    destinations: array(status.destinationStatuses).map((value) => {
      const entry = object(value);
      return {
        reportingContext: requiredText(entry.reportingContext),
        approvedCountries: countries(entry.approvedCountries),
        pendingCountries: countries(entry.pendingCountries),
        disapprovedCountries: countries(entry.disapprovedCountries),
      };
    }),
    issues: array(status.itemLevelIssues).map((value) => {
      const entry = object(value);
      return {
        code: requiredText(entry.code),
        severity: optionalText(entry.severity) ?? "UNKNOWN",
        reportingContext: optionalText(entry.reportingContext) ?? "Unknown destination",
        description: optionalText(entry.description) ?? "",
        detail: optionalText(entry.detail) ?? "",
        documentation: safeMerchantUrl(entry.documentation),
        applicableCountries: countries(entry.applicableCountries),
        attribute: optionalText(entry.attribute),
      };
    }),
    retrievedAt,
    mapping: { status: "unmatched", internalProductId: null, designNumber: null, evidence: [], candidateIds: [] },
  };
}

/** Only tracking parameters are ignored. Variant/identity query values are preserved. */
function canonicalIdentityUrl(value: string): string | null {
  const safe = safeMerchantUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  if (!/^\/products\/[^/]+\/?$/.test(url.pathname)) return null;
  url.hash = "";
  url.pathname = url.pathname.replace(/\/$/, "");
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || ["gclid", "fbclid", "srsltid"].includes(key.toLowerCase())) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

export interface MerchantIdentityIndex {
  byId: Map<string, InternalProductIdentity>;
  byUrl: Map<string, InternalProductIdentity[]>;
  byDesign: Map<string, InternalProductIdentity[]>;
}

/** Build once per retrieval; avoid scanning thousands of catalogue rows for each offer. */
export function indexMerchantIdentities(identities: InternalProductIdentity[]): MerchantIdentityIndex {
  const index: MerchantIdentityIndex = { byId: new Map(), byUrl: new Map(), byDesign: new Map() };
  for (const identity of identities) {
    if (index.byId.has(identity.id)) throw new ChannelError("CATALOGUE_IDENTITY_INVALID", "Catalogue identities contain duplicate internal IDs.");
    index.byId.set(identity.id, identity);
    const url = canonicalIdentityUrl(identity.url);
    if (url) index.byUrl.set(url, [...(index.byUrl.get(url) ?? []), identity]);
    index.byDesign.set(identity.designNumber, [...(index.byDesign.get(identity.designNumber) ?? []), identity]);
  }
  return index;
}

/** Offer conventions require explicit verification; production currently uses URL evidence only. */
export function matchMerchantProduct(
  product: MerchantProductSnapshot,
  identities: InternalProductIdentity[] | MerchantIdentityIndex,
  persisted?: ProductMapping,
  options: { offerIdStrategy?: "none" | "internal_id" | "design_number" } = {},
): ProductMapping {
  const candidates = new Map<string, InternalProductIdentity>();
  const evidence: string[] = [];
  const url = product.link ? canonicalIdentityUrl(product.link) : null;
  const index = Array.isArray(identities) ? indexMerchantIdentities(identities) : identities;
  const add = (values: InternalProductIdentity[], reason: string) => {
    if (values.length) evidence.push(reason);
    for (const value of values) candidates.set(value.id, value);
  };
  if (url) add(index.byUrl.get(url) ?? [], "exact_product_url");
  if (options.offerIdStrategy === "internal_id") {
    const match = index.byId.get(product.offerId);
    add(match ? [match] : [], "verified_offer_id_uuid");
  }
  if (options.offerIdStrategy === "design_number") add(index.byDesign.get(product.offerId) ?? [], "verified_offer_id_design_number");
  if (persisted?.status === "matched" && persisted.internalProductId) {
    const local = index.byId.get(persisted.internalProductId);
    if (!local) return {
      status: "ambiguous", internalProductId: null, designNumber: null,
      evidence: [...evidence, "previous_mapping_missing_from_catalogue"],
      candidateIds: [...new Set([persisted.internalProductId, ...candidates.keys()])].sort(),
    };
    candidates.set(local.id, local);
    evidence.push("previous_exact_identity_mapping");
  }
  const values = [...candidates.values()];
  return {
    status: values.length === 1 ? "matched" : values.length ? "ambiguous" : "unmatched",
    internalProductId: values.length === 1 ? values[0].id : null,
    designNumber: values.length === 1 ? values[0].designNumber : null,
    evidence,
    candidateIds: [...candidates.keys()].sort(),
  };
}

/** A product may simultaneously be approved and disapproved in different contexts. */
export function productEligibility(product: MerchantProductSnapshot): Eligibility[] {
  const result = new Set<Eligibility>();
  for (const destination of product.destinations) {
    if (destination.approvedCountries.length) result.add("approved");
    if (destination.disapprovedCountries.length) result.add("disapproved");
    if (destination.pendingCountries.length) result.add("pending");
  }
  return result.size ? [...result] : ["unknown"];
}

export function summarizeProducts(products: MerchantProductSnapshot[]) {
  return products.reduce((counts, product) => {
    counts.total++;
    for (const eligibility of productEligibility(product)) counts[eligibility]++;
    if (product.issues.some((issue) => ["NOT_IMPACTED", "DEMOTED"].includes(issue.severity))) counts.warnings++;
    if (product.mapping.status === "unmatched") counts.unmatched++;
    if (product.mapping.status === "ambiguous") counts.ambiguous++;
    return counts;
  }, { total: 0, approved: 0, disapproved: 0, pending: 0, unknown: 0, warnings: 0, unmatched: 0, ambiguous: 0 });
}
