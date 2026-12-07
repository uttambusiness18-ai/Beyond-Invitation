import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export type EnquiryChatAllowance =
  | { allowed: true; leaseId: string }
  | { allowed: false; reason: "busy" | "rate" | "daily"; retryAfter: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CLIENT_KEY = /^[0-9a-f]{64}$/;
const unavailable = () => new Error("Enquiry chat limits are temporarily unavailable.");

/** One atomic database reservation; never fall back to process-local counters. */
export async function acquireEnquiryChatGuard(
  input: { sessionId: string; clientKey: string; dailyLimit: number },
  signal?: AbortSignal,
): Promise<EnquiryChatAllowance> {
  if (
    !UUID.test(input.sessionId) ||
    !CLIENT_KEY.test(input.clientKey) ||
    !Number.isSafeInteger(input.dailyLimit) ||
    input.dailyLimit < 0 ||
    input.dailyLimit > 1_000_000
  ) throw unavailable();

  try {
    const query = getSupabaseAdminClient().rpc("acquire_enquiry_chat_guard", {
      p_session_id: input.sessionId,
      p_client_key: input.clientKey,
      p_daily_limit: input.dailyLimit,
    });
    const { data, error } = await (signal ? query.abortSignal(signal) : query);
    if (error || !data || typeof data !== "object" || Array.isArray(data)) throw unavailable();
    if (data.allowed === true && typeof data.lease_id === "string" && UUID.test(data.lease_id)) {
      return { allowed: true, leaseId: data.lease_id };
    }
    if (
      data.allowed === false &&
      ["busy", "rate", "daily"].includes(data.reason) &&
      Number.isSafeInteger(data.retry_after) &&
      data.retry_after >= 1 && data.retry_after <= 86_400
    ) {
      return { allowed: false, reason: data.reason, retryAfter: data.retry_after };
    }
    throw unavailable();
  } catch {
    // The database may include credentials or operational details in errors.
    throw unavailable();
  }
}

/** A stale request cannot release a newer lease. Counters are never refunded. */
export async function releaseEnquiryChatGuard(
  sessionId: string,
  leaseId: string,
  signal?: AbortSignal,
): Promise<void> {
  if (!UUID.test(sessionId) || !UUID.test(leaseId)) throw unavailable();
  try {
    const query = getSupabaseAdminClient().rpc("release_enquiry_chat_guard", {
      p_session_id: sessionId,
      p_lease_id: leaseId,
    });
    const { error } = await (signal ? query.abortSignal(signal) : query);
    if (error) throw unavailable();
  } catch {
    throw unavailable();
  }
}
