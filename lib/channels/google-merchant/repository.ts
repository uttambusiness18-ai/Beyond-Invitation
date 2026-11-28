import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site-config";
import { ChannelError, type InternalProductIdentity, type MerchantAccount, type MerchantDataSource, type MerchantProductSnapshot, type MerchantSnapshot, type ProductMapping } from "@/lib/channels/core/types";

export const MAX_SNAPSHOT_PRODUCTS = 1000;
const MAX_IDENTITIES = 10000;

export interface SyncRepository {
  begin(account: MerchantAccount, actorId: string, signal?: AbortSignal): Promise<string>;
  identities(signal?: AbortSignal): Promise<InternalProductIdentity[]>;
  mappings(accountId: string, signal?: AbortSignal): Promise<Record<string, ProductMapping>>;
  publish(runId: string, account: MerchantAccount, dataSources: MerchantDataSource[], products: MerchantProductSnapshot[], deadline: string, signal?: AbortSignal): Promise<MerchantSnapshot>;
  fail(runId: string, code: string): Promise<void>;
}

function databaseError(): ChannelError {
  return new ChannelError("CHANNEL_DATABASE_UNAVAILABLE", "Channel storage is unavailable. Check the channel migration and server configuration.");
}

function snapshotResult(data: unknown): MerchantSnapshot {
  if (!data || typeof data !== "object" || !("products" in data)) throw databaseError();
  const snapshot = data as MerchantSnapshot;
  if (snapshot.products !== null && (!Array.isArray(snapshot.products) || snapshot.products.length > MAX_SNAPSHOT_PRODUCTS)) throw databaseError();
  if (snapshot.dataSources !== null && (!Array.isArray(snapshot.dataSources) || snapshot.dataSources.length > 100)) throw databaseError();
  return snapshot;
}

/** One SQL statement sees one committed publication, never mixed generations. */
export async function readMerchantSnapshot(accountId: string): Promise<MerchantSnapshot> {
  if (!/^\d+$/.test(accountId)) throw new ChannelError("INVALID_ACCOUNT", "Configure a valid Merchant account ID.", 400);
  try {
    const { data, error } = await getSupabaseAdminClient().rpc("read_merchant_snapshot", { p_external_account_id: accountId }).abortSignal(AbortSignal.timeout(10000));
    if (error) throw databaseError();
    return snapshotResult(data);
  } catch { throw databaseError(); }
}

/** One statement snapshot preserves duplicate candidates during concurrent master edits. */
export async function loadInternalIdentities(signal?: AbortSignal): Promise<InternalProductIdentity[]> {
  signal ??= AbortSignal.timeout(10000);
  const identities: InternalProductIdentity[] = [];
  const seen = new Set<string>();
  const { data, error } = await getSupabaseAdminClient().rpc("read_merchant_identities").abortSignal(signal);
  if (error?.message.includes("CHANNEL_IDENTITY_LIMIT")) throw new ChannelError("CATALOGUE_LIMIT", "The catalogue exceeds this phase's identity retrieval limit.");
  if (error || !Array.isArray(data)) throw databaseError();
  if (data.length > MAX_IDENTITIES) throw new ChannelError("CATALOGUE_LIMIT", "The catalogue exceeds this phase's identity retrieval limit.");
  for (const row of data) {
      if (!row || typeof row !== "object") throw new ChannelError("CATALOGUE_IDENTITY_INVALID", "Catalogue identities require review before retrieval can complete.");
      if (typeof row.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.id) || typeof row.design_no !== "string" || !row.design_no.trim() || typeof row.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) || seen.has(row.id)) throw new ChannelError("CATALOGUE_IDENTITY_INVALID", "Catalogue identities require review before retrieval can complete.");
      seen.add(row.id);
      identities.push({ id: row.id, designNumber: row.design_no, url: `${getSiteUrl()}/products/${encodeURIComponent(row.slug)}` });
  }
  return identities;
}

export const merchantRepository: SyncRepository = {
  async begin(account, actorId, signal) {
    let query = getSupabaseAdminClient().rpc("begin_merchant_sync", { p_account: account, p_actor_id: actorId });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) {
      if (error.message.includes("CHANNEL_SYNC_BUSY")) throw new ChannelError("CHANNEL_SYNC_BUSY", "A retrieval is already running for this account.", 409);
      throw databaseError();
    }
    if (typeof data !== "string") throw databaseError();
    return data;
  },
  identities: loadInternalIdentities,
  async mappings(accountId, signal) {
    let query = getSupabaseAdminClient().rpc("read_merchant_mappings", { p_external_account_id: accountId });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error || !data || typeof data !== "object" || Array.isArray(data)) throw databaseError();
    return data as Record<string, ProductMapping>;
  },
  async publish(runId, account, dataSources, products, deadline, signal) {
    let query = getSupabaseAdminClient().rpc("publish_merchant_sync", {
      p_run_id: runId, p_account: account, p_data_sources: dataSources, p_products: products, p_deadline: deadline,
    });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw databaseError();
    return snapshotResult(data);
  },
  async fail(runId, code) {
    // A bounded best effort; stale leases become incomplete on the next attempt.
    const { error } = await getSupabaseAdminClient().rpc("fail_merchant_sync", { p_run_id: runId, p_error_code: code }).abortSignal(AbortSignal.timeout(3000));
    if (error) throw databaseError();
  },
};
