import "server-only";
import { randomBytes } from "node:crypto";
import { RequestRateLimiter, requestRateLimitKey } from "@/lib/request-rate-limit";

// Separate counters and salt ensure catalogue reads never consume chat quota.
const limiter = new RequestRateLimiter(60, 10_000);
const salt = randomBytes(32);

export function takeEnquiryCatalogueAllowance(headers: Headers): boolean {
  const key = requestRateLimitKey(headers, salt);
  const configured = Number(process.env.ENQUIRY_CATALOGUE_DAILY_LIMIT ?? "10000");
  const cap = Number.isSafeInteger(configured) && configured >= 0 ? configured : 10_000;
  return limiter.take(key, cap);
}
