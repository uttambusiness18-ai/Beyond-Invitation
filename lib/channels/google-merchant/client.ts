import "server-only";
import { ChannelError, type MerchantAccount, type MerchantDataSource, type MerchantPage, type MerchantProductSnapshot, type MerchantReadAdapter } from "../core/types";
import { getMerchantConfig } from "./config";
import { isObject, readServiceAccountCredentials, requestGoogleJson, ServiceAccountTokenProvider } from "./auth";
import { normalizeMerchantProduct } from "./mapper";
import type { MerchantClientOptions, MerchantTokenProvider } from "./types";

function invalid(): never { throw new ChannelError("INVALID_RESPONSE", "Google returned an invalid Merchant response."); }

function optionalString(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.length > 20_000) return invalid();
  return value;
}

function validatePageToken(value: unknown): string | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string" || !/^[\x21-\x7e]{1,8192}$/.test(value)) return invalid();
  return value;
}

export class GoogleMerchantClient implements MerchantReadAdapter {
  readonly mode = "live" as const;
  private readonly tokenProvider: MerchantTokenProvider;
  private readonly pageSize: number;

  constructor(private readonly accountId: string, private readonly options: MerchantClientOptions = {}) {
    if (!/^\d{1,30}$/.test(accountId)) throw new ChannelError("INVALID_CONFIGURATION", "Merchant account ID must contain digits only.");
    this.tokenProvider = options.tokenProvider ?? new ServiceAccountTokenProvider(readServiceAccountCredentials(), options);
    this.pageSize = options.pageSize ?? 100;
    if (!Number.isInteger(this.pageSize) || this.pageSize < 1 || this.pageSize > 1000) throw new ChannelError("INVALID_CONFIGURATION", "Merchant page size must be between 1 and 1000.");
  }

  private async get(subApi: "accounts" | "datasources" | "products", suffix: "" | "/dataSources" | "/products", pageToken?: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const url = new URL(`https://merchantapi.googleapis.com/${subApi}/v1/accounts/${this.accountId}${suffix}`);
    if (suffix) {
      url.searchParams.set("pageSize", String(this.pageSize));
      const token = validatePageToken(pageToken);
      if (token) url.searchParams.set("pageToken", token);
    }
    const token = await this.tokenProvider.getAccessToken(signal);
    if (!/^[\x21-\x7e]{1,8192}$/.test(token)) throw new ChannelError("INVALID_TOKEN_RESPONSE", "Merchant authentication token is invalid.");
    const payload = await requestGoogleJson(url.toString(), { method: "GET", headers: { Authorization: `Bearer ${token}` } }, this.options, signal);
    return isObject(payload) ? payload : invalid();
  }

  async getAccount(signal?: AbortSignal): Promise<MerchantAccount> {
    const raw = await this.get("accounts", "", undefined, signal);
    if (raw.name !== `accounts/${this.accountId}` || raw.accountId !== this.accountId) return invalid();
    if (raw.timeZone !== undefined && !isObject(raw.timeZone)) return invalid();
    return { name: raw.name, accountId: this.accountId, accountName: optionalString(raw.accountName), languageCode: optionalString(raw.languageCode), timeZone: isObject(raw.timeZone) ? optionalString(raw.timeZone.id) : null };
  }

  async listDataSources(pageToken?: string, signal?: AbortSignal): Promise<MerchantPage<MerchantDataSource>> {
    const payload = await this.get("datasources", "/dataSources", pageToken, signal);
    const values = payload.dataSources === undefined ? [] : payload.dataSources;
    if (!Array.isArray(values) || values.length > this.pageSize) return invalid();
    return {
      values: values.map((raw): MerchantDataSource => {
        if (!isObject(raw) || typeof raw.name !== "string" || !new RegExp(`^accounts/${this.accountId}/dataSources/\\d+$`).test(raw.name)) return invalid();
        if (raw.dataSourceId !== undefined && raw.dataSourceId !== raw.name.split("/").pop()) return invalid();
        const primary = raw.primaryProductDataSource;
        if (primary !== undefined && !isObject(primary)) return invalid();
        const countries = isObject(primary) && primary.countries !== undefined ? primary.countries : [];
        if (!Array.isArray(countries) || countries.some(country => typeof country !== "string" || !/^[A-Z]{2}$/.test(country))) return invalid();
        return { name: raw.name, dataSourceId: optionalString(raw.dataSourceId), displayName: optionalString(raw.displayName), input: optionalString(raw.input), feedLabel: isObject(primary) ? optionalString(primary.feedLabel) : null, contentLanguage: isObject(primary) ? optionalString(primary.contentLanguage) : null, countries };
      }),
      nextPageToken: validatePageToken(payload.nextPageToken),
    };
  }

  async listProducts(pageToken?: string, signal?: AbortSignal): Promise<MerchantPage<MerchantProductSnapshot>> {
    const payload = await this.get("products", "/products", pageToken, signal);
    const values = payload.products === undefined ? [] : payload.products;
    if (!Array.isArray(values) || values.length > this.pageSize) return invalid();
    const retrievedAt = new Date((this.options.now ?? Date.now)()).toISOString();
    return { values: values.map(raw => normalizeMerchantProduct(raw, this.accountId, retrievedAt)), nextPageToken: validatePageToken(payload.nextPageToken) };
  }
}

/** Runtime entry point: credentials alone never enable retrieval. */
export function createGoogleMerchantClient(): GoogleMerchantClient {
  const config = getMerchantConfig();
  if (config.mode !== "live" || !config.retrievalEnabled) throw new ChannelError("RETRIEVAL_DISABLED", "Live Merchant retrieval is not enabled.");
  if (!config.accountId) throw new ChannelError("MISSING_ACCOUNT", "Merchant account ID is not configured.");
  return new GoogleMerchantClient(config.accountId);
}
