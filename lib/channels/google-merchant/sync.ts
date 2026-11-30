import "server-only";

import { ChannelError, type MerchantAccount, type MerchantPage, type MerchantReadAdapter, type MerchantSnapshot } from "@/lib/channels/core/types";
import { indexMerchantIdentities, matchMerchantProduct } from "@/lib/channels/google-merchant/mapper";
import { merchantRepository, MAX_SNAPSHOT_PRODUCTS, type SyncRepository } from "@/lib/channels/google-merchant/repository";

export const MERCHANT_SYNC_LIMITS = { products: MAX_SNAPSHOT_PRODUCTS, dataSources: 100, pages: 20, timeoutMs: 45000 } as const;

export interface MerchantSyncOptions {
  /** Required by the live service so even authentication failures are recorded. */
  accountId?: string;
  repository?: SyncRepository;
  maxProducts?: number;
  maxPages?: number;
  maxDataSources?: number;
  timeoutMs?: number;
}

function validAccount(account: MerchantAccount, expected?: string) {
  if (!account || !/^\d+$/.test(account.accountId) || account.name !== `accounts/${account.accountId}` || (expected && account.accountId !== expected)) {
    throw new ChannelError("ACCOUNT_MISMATCH", "The retrieved Merchant account does not match the configured account.");
  }
}

async function collectPages<T extends { name: string }>(
  fetchPage: (token?: string, signal?: AbortSignal) => Promise<MerchantPage<T>>,
  prefix: string, cap: number, maxPages: number, signal: AbortSignal,
): Promise<T[]> {
  const values: T[] = [];
  const names = new Set<string>();
  const tokens = new Set<string>();
  let token: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    signal.throwIfAborted();
    const result = await fetchPage(token, signal);
    if (!result || !Array.isArray(result.values)) throw new ChannelError("INVALID_PAGE", "Merchant returned an invalid retrieval page.");
    for (const value of result.values) {
      if (!value || typeof value.name !== "string" || !value.name.startsWith(prefix) || value.name.length <= prefix.length) throw new ChannelError("ACCOUNT_MISMATCH", "Merchant returned an unexpected resource identity.");
      if (names.has(value.name)) throw new ChannelError("DUPLICATE_PRODUCT", "Merchant returned duplicate resource identities; the previous snapshot was preserved.");
      names.add(value.name);
      values.push(value);
      if (values.length > cap) throw new ChannelError("RETRIEVAL_LIMIT", "Retrieval exceeded this phase's bounded limit; the previous snapshot was preserved.");
    }
    const next = result.nextPageToken;
    if (next === undefined || next === "") return values;
    if (typeof next !== "string" || next.length > 16384 || tokens.has(next)) throw new ChannelError("PAGINATION_INVALID", "Merchant pagination did not advance; the previous snapshot was preserved.");
    tokens.add(next);
    token = next;
  }
  throw new ChannelError("RETRIEVAL_INCOMPLETE", "Retrieval did not reach its final page; the previous snapshot was preserved.");
}

/** Stage everything in memory; one atomic RPC publishes only a complete run. */
export async function runMerchantSync(adapter: MerchantReadAdapter, actorId: string, options: MerchantSyncOptions = {}): Promise<MerchantSnapshot> {
  if (adapter.mode !== "live") throw new ChannelError("MOCK_PERSISTENCE_FORBIDDEN", "Mock Merchant data cannot be persisted.", 400);
  const repository = options.repository ?? merchantRepository;
  const timeoutMs = options.timeoutMs ?? MERCHANT_SYNC_LIMITS.timeoutMs;
  const maxProducts = options.maxProducts ?? MERCHANT_SYNC_LIMITS.products;
  const maxPages = options.maxPages ?? MERCHANT_SYNC_LIMITS.pages;
  const maxDataSources = options.maxDataSources ?? MERCHANT_SYNC_LIMITS.dataSources;
  if (![timeoutMs, maxProducts, maxPages, maxDataSources].every(value => Number.isSafeInteger(value) && value > 0) || timeoutMs > MERCHANT_SYNC_LIMITS.timeoutMs || maxProducts > MAX_SNAPSHOT_PRODUCTS || maxPages > MERCHANT_SYNC_LIMITS.pages || maxDataSources > MERCHANT_SYNC_LIMITS.dataSources) {
    throw new ChannelError("INVALID_SYNC_LIMIT", "Use retrieval limits within the supported bounds.", 400);
  }
  const controller = new AbortController();
  const deadline = new Date(Date.now() + timeoutMs).toISOString();
  let runId: string | undefined;
  let publicationStarted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ChannelError("RETRIEVAL_TIMEOUT", "Retrieval response deadline expired; refresh the snapshot to check the saved result."));
    }, timeoutMs);
  });
  const work = async (): Promise<MerchantSnapshot> => {
    const signal = controller.signal;
    if (options.accountId) {
      const placeholder = { name: `accounts/${options.accountId}`, accountId: options.accountId, accountName: null, timeZone: null, languageCode: null };
      validAccount(placeholder);
      runId = await repository.begin(placeholder, actorId, signal);
    }
    const account = await adapter.getAccount(signal);
    signal.throwIfAborted();
    validAccount(account, options.accountId);
    if (!runId) runId = await repository.begin(account, actorId, signal);
    const identities = await repository.identities(signal);
    const mappings = await repository.mappings(account.accountId, signal);
    const dataSources = await collectPages(adapter.listDataSources.bind(adapter), `${account.name}/dataSources/`, maxDataSources, maxPages, signal);
    const products = await collectPages(adapter.listProducts.bind(adapter), `${account.name}/products/`, maxProducts, maxPages, signal);
    const identityIndex = indexMerchantIdentities(identities);
    const mapped = products.map(product => ({ ...product, mapping: matchMerchantProduct(product, identityIndex, mappings[product.name]) }));
    signal.throwIfAborted();
    publicationStarted = true;
    return repository.publish(runId, account, dataSources, mapped, deadline, signal);
  };
  try {
    return await Promise.race([work(), timeout]);
  } catch (error) {
    controller.abort();
    const failure = error instanceof ChannelError ? error : new ChannelError("RETRIEVAL_FAILED", publicationStarted
      ? "Merchant publication could not be confirmed. Refresh the snapshot to check the saved result."
      : "Merchant retrieval failed; the previous snapshot was preserved.");
    if (runId) {
      try { await repository.fail(runId, failure.code); } catch { /* Lease recovery records interrupted runs on the next attempt. */ }
    }
    throw failure;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
