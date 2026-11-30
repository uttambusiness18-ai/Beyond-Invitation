/** Channel-owned snapshots. The existing item master remains authoritative. */
export type ChannelMode = "disabled" | "mock" | "live";
export type MatchStatus = "matched" | "unmatched" | "ambiguous";
export type Eligibility = "approved" | "disapproved" | "pending" | "unknown";

export interface ProductMapping {
  status: MatchStatus;
  internalProductId: string | null;
  designNumber: string | null;
  evidence: string[];
  candidateIds: string[];
}

export interface MerchantProductSnapshot {
  name: string;
  offerId: string;
  contentLanguage: string;
  feedLabel: string;
  legacyLocal: boolean;
  title: string | null;
  description: string | null;
  price: { amountMicros: string; currencyCode: string } | null;
  availability: string | null;
  productTypes: string[];
  googleProductCategory: string | null;
  /** Retrieved channel attributes, never inferred from website content or imagery. */
  attributes?: {
    brand: string | null;
    mpn: string | null;
    gtins: string[];
    color: string | null;
    material: string | null;
    customLabels: (string | null)[];
    sizes: string[];
    pattern: string | null;
    ageGroup: string | null;
    gender: string | null;
    condition: string | null;
  };
  link: string | null;
  imageLink: string | null;
  dataSource: string | null;
  destinations: {
    reportingContext: string;
    approvedCountries: string[];
    pendingCountries: string[];
    disapprovedCountries: string[];
  }[];
  issues: {
    code: string;
    severity: string;
    reportingContext: string;
    description: string;
    detail: string;
    documentation: string | null;
    applicableCountries: string[];
    attribute: string | null;
  }[];
  retrievedAt: string;
  mapping: ProductMapping;
}

export interface MerchantAccount {
  name: string;
  accountId: string;
  accountName: string | null;
  timeZone: string | null;
  languageCode: string | null;
}

export interface MerchantDataSource {
  name: string;
  dataSourceId: string | null;
  displayName: string | null;
  input: string | null;
  feedLabel: string | null;
  contentLanguage: string | null;
  countries: string[];
}

export interface MerchantSnapshot {
  account: MerchantAccount | null;
  dataSources: MerchantDataSource[] | null;
  /** Null is unavailable; [] is a verified complete empty result. */
  products: MerchantProductSnapshot[] | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastRun: { status: string; startedAt: string; completedAt: string | null } | null;
}

export interface InternalProductIdentity {
  id: string;
  designNumber: string;
  url: string;
}

export interface MerchantPage<T> { values: T[]; nextPageToken?: string }

/** Retrieval only. No remote mutation contract exists in Phase 1. */
export interface MerchantReadAdapter {
  readonly mode: "mock" | "live";
  getAccount(signal?: AbortSignal): Promise<MerchantAccount>;
  listDataSources(pageToken?: string, signal?: AbortSignal): Promise<MerchantPage<MerchantDataSource>>;
  listProducts(pageToken?: string, signal?: AbortSignal): Promise<MerchantPage<MerchantProductSnapshot>>;
}

export class ChannelError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 503) {
    super(message);
    this.name = "ChannelError";
  }
}
