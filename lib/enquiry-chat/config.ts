import "server-only";

export const ENQUIRY_UNAVAILABLE =
  "Our AI product assistant is temporarily unavailable. Please try again later or contact our team for help.";

export function isEnquiryChatEnabled(): boolean {
  return process.env.ENQUIRY_CHAT_ENABLED === "true";
}

function integerSetting(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw)) throw new Error("Invalid enquiry configuration");
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error("Invalid enquiry configuration");
  }
  return value;
}

export function getEnquirySessionSecret(): string {
  const secret = process.env.ENQUIRY_SESSION_SECRET?.trim();
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error("Invalid enquiry configuration");
  return secret;
}

export function getEnquiryChatConfig() {
  const webhookUrl = process.env.MAKE_ENQUIRY_WEBHOOK_URL?.trim();
  const apiKey = process.env.MAKE_ENQUIRY_WEBHOOK_API_KEY?.trim();
  const secret = getEnquirySessionSecret();
  if (!webhookUrl || !apiKey || /[\r\n]/.test(apiKey))
    throw new Error("Invalid enquiry configuration");
  const url = new URL(webhookUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.hash) {
    throw new Error("Invalid enquiry configuration");
  }
  return {
    webhookUrl,
    apiKey,
    secret,
    dailyLimit: integerSetting("ENQUIRY_CHAT_DAILY_LIMIT", 200, 0, 1_000_000),
    // Netlify synchronous functions allow 60s. Leave headroom for body/DB work.
    timeoutMs: integerSetting("ENQUIRY_CHAT_TIMEOUT_MS", 25_000, 1_000, 25_000),
  };
}
