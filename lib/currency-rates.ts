import "server-only";

export type ExchangeRates = {
  /** Units of each currency for one Indian rupee. */
  rates: Record<string, number>;
  updatedAt: string | null;
};

const RATES_URL = "https://open.er-api.com/v6/latest/INR";
const MAX_RATE_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const CLOCK_TOLERANCE_MS = 5 * 60 * 1000;

function inrOnly(): ExchangeRates {
  return { rates: { INR: 1 }, updatedAt: null };
}

/** Rates affect presentation only; catalogue prices and payment amounts stay in INR. */
export async function getExchangeRates(): Promise<ExchangeRates> {
  try {
    // Only this public, visitor-independent upstream response is cached. No IP
    // address, country header, cookie or other visitor data is forwarded.
    const response = await fetch(RATES_URL, {
      cache: "force-cache",
      next: { revalidate: 12 * 60 * 60 },
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return inrOnly();

    const data: unknown = await response.json();
    if (!data || typeof data !== "object") return inrOnly();
    const payload = data as Record<string, unknown>;
    if (payload.result !== "success" || payload.base_code !== "INR") return inrOnly();
    if (typeof payload.time_last_update_unix !== "number" ||
        !Number.isFinite(payload.time_last_update_unix)) return inrOnly();

    const updatedAtMs = payload.time_last_update_unix * 1000;
    const age = Date.now() - updatedAtMs;
    if (age > MAX_RATE_AGE_MS || age < -CLOCK_TOLERANCE_MS) return inrOnly();
    if (!payload.rates || typeof payload.rates !== "object" || Array.isArray(payload.rates)) return inrOnly();

    const incoming = payload.rates as Record<string, unknown>;
    if (incoming.INR !== 1) return inrOnly();
    const rates: Record<string, number> = { INR: 1 };
    for (const [code, value] of Object.entries(incoming)) {
      if (/^[A-Z]{3}$/.test(code) && typeof value === "number" && Number.isFinite(value) && value > 0) {
        rates[code] = value;
      }
    }
    if (Object.keys(rates).length < 2) return inrOnly();

    return { rates, updatedAt: new Date(updatedAtMs).toISOString() };
  } catch {
    // Never relabel an INR amount with another currency when conversion fails.
    return inrOnly();
  }
}
