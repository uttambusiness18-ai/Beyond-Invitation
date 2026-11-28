import "server-only";
import { createPrivateKey, createSign, type KeyObject } from "node:crypto";
import { ChannelError } from "../core/types";
import type { MerchantTokenProvider, MerchantTransportOptions, RetryableChannelError, ServiceAccountCredentials } from "./types";

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/content";
const MAX_RESPONSE_BYTES = 5_000_000;

export function readServiceAccountCredentials(env: NodeJS.ProcessEnv = process.env): ServiceAccountCredentials {
  const clientEmail = env.GOOGLE_MERCHANT_CLIENT_EMAIL?.trim();
  const privateKey = env.GOOGLE_MERCHANT_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!clientEmail || !privateKey) {
    throw new ChannelError("MISSING_CREDENTIALS", "Merchant service account credentials are not configured.");
  }
  if (!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(clientEmail)) {
    throw new ChannelError("INVALID_CREDENTIALS", "Merchant service account credentials are invalid.");
  }
  return { clientEmail, privateKey };
}

function aborted(): ChannelError {
  return new ChannelError("RETRIEVAL_ABORTED", "Merchant retrieval was cancelled.");
}

export function abortableSleep(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(aborted()); return; }
    const onAbort = () => { clearTimeout(timer); reject(aborted()); };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Bound decoded body bytes while streaming, including when no length is supplied. */
async function readBoundedResponse(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw new ChannelError("INVALID_RESPONSE", "Merchant response exceeded the supported size.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let result = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytesRead += chunk.value.byteLength;
      if (bytesRead > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        throw new ChannelError("INVALID_RESPONSE", "Merchant response exceeded the supported size.");
      }
      result += decoder.decode(chunk.value, { stream: true });
    }
    return result + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function responseError(status: number, payload: unknown, retryAfter: string | null, now: number): RetryableChannelError {
  const details = isObject(payload) && isObject(payload.error) && Array.isArray(payload.error.details) ? payload.error.details : [];
  // Inspect structured reasons only; provider messages and metadata never leave this transport.
  const reasons = details.flatMap((detail) => {
    if (!isObject(detail)) return [];
    return [detail.reason, isObject(detail.metadata) ? detail.metadata.REASON : undefined].filter((reason): reason is string => typeof reason === "string");
  });
  const dailyQuota = reasons.includes("QUOTA_TOO_MANY_REQUESTS") || reasons.includes("QUOTA_DAILY_LIMIT_EXCEEDED");
  const setupFailure = status === 401 || status === 403;
  let error: RetryableChannelError;
  if (setupFailure && reasons.includes("SERVICE_DISABLED")) {
    error = new ChannelError("API_NOT_ENABLED", "Enable Merchant API in the service account's Google Cloud project.");
  } else if (setupFailure && reasons.includes("GCP_NOT_REGISTERED")) {
    error = new ChannelError("DEVELOPER_REGISTRATION_REQUIRED", "Complete Merchant API developer registration for the service account's Google Cloud project.");
  } else if (status === 403 || (setupFailure && reasons.some(reason => reason === "PERMISSION_DENIED_ACCOUNTS" || reason === "PERMISSION_DENIED"))) {
    error = new ChannelError("ACCESS_DENIED", "Verify the Merchant account ID and add the service account as a user of that Merchant Center account with read access.");
  } else if (status === 401) {
    error = new ChannelError("AUTHENTICATION_FAILED", "Merchant authentication failed. Check the service account credentials.");
  } else if (status === 429) {
    error = new ChannelError(dailyQuota ? "DAILY_QUOTA_EXCEEDED" : "RATE_LIMITED", dailyQuota ? "Merchant daily request quota was exceeded." : "Merchant request rate limit was exceeded.");
  } else {
    error = new ChannelError("MERCHANT_REQUEST_FAILED", "Google Merchant retrieval failed.");
  }
  error.retryable = !dailyQuota && (status === 429 || status === 408 || status === 500 || status === 502 || status === 503 || status === 504);
  if (retryAfter) {
    const seconds = /^\d+(?:\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : NaN;
    const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - now;
    if (Number.isFinite(delay) && delay >= 0) error.retryAfterMs = delay;
  }
  for (const detail of details) {
    if (!isObject(detail) || detail["@type"] !== "type.googleapis.com/google.rpc.RetryInfo" || typeof detail.retryDelay !== "string") continue;
    const duration = /^(\d+(?:\.\d+)?)s$/.exec(detail.retryDelay);
    if (duration) error.retryAfterMs = Math.max(error.retryAfterMs ?? 0, Number(duration[1]) * 1000);
  }
  return error;
}

/** Internal transport. Callers provide only fixed Google endpoints; never accepts browser URLs. */
export async function requestGoogleJson(url: string, init: RequestInit, options: MerchantTransportOptions = {}, signal?: AbortSignal): Promise<unknown> {
  const endpoint = new URL(url);
  const permittedPath = /^(?:\/accounts\/v1\/accounts\/\d{1,30}|\/datasources\/v1\/accounts\/\d{1,30}\/dataSources|\/products\/v1\/accounts\/\d{1,30}\/products)$/;
  const validResource = endpoint.origin === "https://merchantapi.googleapis.com" && permittedPath.test(endpoint.pathname) && init.method === "GET" && !init.body;
  const validToken = url === TOKEN_ENDPOINT && init.method === "POST";
  if ((!validResource && !validToken) || endpoint.username || endpoint.password || endpoint.hash) {
    throw new ChannelError("UNSAFE_REQUEST", "Merchant request is not permitted.");
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? abortableSleep;
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const timeoutMs = Math.max(1, Math.min(options.timeoutMs ?? 8000, 8000));
  const maxAttempts = Math.max(1, Math.min(Math.floor(options.maxAttempts ?? 3), 3));
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (signal?.aborted) throw aborted();
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    let failure: RetryableChannelError | null = null;
    try {
      const response = await fetchImpl(url, { ...init, cache: "no-store", redirect: "error", signal: controller.signal });
      const raw = await readBoundedResponse(response);
      if (controller.signal.aborted) throw new Error("Request aborted");
      let payload: unknown = null;
      try { payload = JSON.parse(raw); } catch { /* Non-JSON upstream errors still retain their retry semantics. */ }
      if (!response.ok) {
        if (validToken && response.status === 400) throw new ChannelError("AUTHENTICATION_FAILED", "Merchant authentication failed. Check the service account credentials.");
        throw responseError(response.status, payload, response.headers.get("retry-after"), now());
      }
      if (!isObject(payload)) throw new ChannelError("INVALID_RESPONSE", "Google returned an invalid Merchant response.");
      return payload;
    } catch (error) {
      if (signal?.aborted) throw aborted();
      failure = error instanceof ChannelError ? error : new ChannelError(timedOut ? "REQUEST_TIMEOUT" : "NETWORK_ERROR", timedOut ? "Google Merchant request timed out." : "Google Merchant could not be reached.");
      if (!(error instanceof ChannelError)) failure.retryable = true;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    if (!failure.retryable || attempt + 1 >= maxAttempts) throw failure;
    const backoff = 500 * 2 ** attempt + Math.floor(random() * 250);
    const delay = Math.max(backoff, failure.retryAfterMs ?? 0);
    // Do not retry earlier than Google's hint. Long hints end this bounded run.
    if (delay > 8000) throw failure;
    await sleep(delay, signal);
  }
  throw new ChannelError("MERCHANT_REQUEST_FAILED", "Google Merchant retrieval failed.");
}

export class ServiceAccountTokenProvider implements MerchantTokenProvider {
  private readonly signingKey: KeyObject;
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly credentials: ServiceAccountCredentials, private readonly options: MerchantTransportOptions = {}) {
    try {
      this.signingKey = createPrivateKey(credentials.privateKey.replace(/\\n/g, "\n"));
      if (this.signingKey.asymmetricKeyType !== "rsa") throw new Error("Not RSA");
    } catch {
      throw new ChannelError("INVALID_CREDENTIALS", "Merchant service account signing key is invalid.");
    }
  }

  async getAccessToken(signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) throw aborted();
    const now = this.options.now ?? Date.now;
    if (this.cachedToken && this.cachedToken.expiresAt > now() + 60_000) return this.cachedToken.value;
    const issuedAt = Math.floor(now() / 1000);
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iss: this.credentials.clientEmail, scope: SCOPE, aud: TOKEN_ENDPOINT, iat: issuedAt, exp: issuedAt + 3600 })}`;
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const assertion = `${unsigned}.${signer.sign(this.signingKey).toString("base64url")}`;
    const payload = await requestGoogleJson(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString(),
    }, this.options, signal);
    if (!isObject(payload) || typeof payload.access_token !== "string" || !/^[\x21-\x7e]{1,8192}$/.test(payload.access_token) || payload.token_type !== "Bearer" || typeof payload.expires_in !== "number" || !Number.isFinite(payload.expires_in) || payload.expires_in <= 0 || payload.expires_in > 3600) {
      throw new ChannelError("INVALID_TOKEN_RESPONSE", "Google returned an invalid authentication response.");
    }
    this.cachedToken = { value: payload.access_token, expiresAt: now() + payload.expires_in * 1000 };
    return this.cachedToken.value;
  }
}
