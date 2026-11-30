import "server-only";
import { ChannelError, type ChannelMode } from "../core/types";

export interface MerchantConfig {
  mode: ChannelMode;
  accountId: string | null;
  retrievalEnabled: boolean;
}

export function getMerchantConfig(env: NodeJS.ProcessEnv = process.env): MerchantConfig {
  const mode = env.GOOGLE_MERCHANT_MODE?.trim() || "disabled";
  if (mode !== "disabled" && mode !== "mock" && mode !== "live") {
    throw new ChannelError("INVALID_CONFIGURATION", "Merchant integration mode is invalid.");
  }
  if (mode === "mock" && (env.NODE_ENV === "production" || env.VERCEL_ENV === "production")) {
    throw new ChannelError("MOCK_FORBIDDEN", "Mock Merchant data is unavailable in production.");
  }
  const accountId = env.GOOGLE_MERCHANT_ACCOUNT_ID?.trim() || null;
  if (accountId !== null && !/^\d{1,30}$/.test(accountId)) {
    throw new ChannelError("INVALID_CONFIGURATION", "Merchant account ID must contain digits only.");
  }
  return { mode, accountId, retrievalEnabled: env.GOOGLE_MERCHANT_ENABLE_RETRIEVAL === "true" };
}
