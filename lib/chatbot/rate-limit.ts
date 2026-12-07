import "server-only";
import { randomBytes } from "node:crypto";
import { RequestRateLimiter, requestRateLimitKey } from "@/lib/request-rate-limit";

/** Per-process limits; counters are intentionally ephemeral, with no chat logs. */
export class ChatRateLimiter extends RequestRateLimiter {
  constructor() {
    super(8, 40);
  }
}

const limiter = new ChatRateLimiter();
const salt = randomBytes(32);

export function takeChatAllowance(headers: Headers): boolean {
  const key = requestRateLimitKey(headers, salt);
  const configured = Number(process.env.CHATBOT_DAILY_LIMIT ?? "800");
  const cap = Number.isSafeInteger(configured) && configured >= 0 ? configured : 800;
  return limiter.take(key, cap);
}
