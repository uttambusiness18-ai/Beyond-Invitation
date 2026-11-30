import type { ChannelError } from "../core/types";

/** Injectable transport dependencies keep tests completely offline. */
export interface MerchantTransportOptions {
  fetchImpl?: typeof fetch;
  sleep?: (milliseconds: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
  random?: () => number;
  timeoutMs?: number;
  maxAttempts?: number;
}

export interface MerchantTokenProvider {
  getAccessToken(signal?: AbortSignal): Promise<string>;
}

export interface MerchantClientOptions extends MerchantTransportOptions {
  tokenProvider?: MerchantTokenProvider;
  pageSize?: number;
}

export interface ServiceAccountCredentials {
  clientEmail: string;
  privateKey: string;
}

export type RetryableChannelError = ChannelError & { retryable?: boolean; retryAfterMs?: number };
