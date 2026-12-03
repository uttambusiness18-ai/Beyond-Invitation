"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  BASE_CURRENCY,
  CURRENCY_CODES,
  CURRENCY_STORAGE_KEY,
  currencyForCountry,
  detectBrowserCountry,
  formatCurrency,
  isCurrencyCode,
  validDisplayRates,
} from "@/lib/currency";

type CurrencyContextValue = {
  currency: string;
  country: string | null;
  locale: string;
  rate: number;
  preference: string | null;
  availableCurrencies: string[];
  isLoading: boolean;
  ratesAvailable: boolean;
  updatedAt: string | null;
  setCurrency: (currency: string | null) => void;
  convertPrice: (amountInInr: number) => number;
  formatPrice: (
    amountInInr: number,
    options?: Intl.NumberFormatOptions,
  ) => string;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: BASE_CURRENCY,
  country: null,
  locale: "en-IN",
  rate: 1,
  preference: null,
  availableCurrencies: [BASE_CURRENCY],
  isLoading: false,
  ratesAvailable: false,
  updatedAt: null,
  setCurrency: () => {},
  convertPrice: (amount) => amount,
  formatPrice: (amount, options) =>
    formatCurrency(amount, BASE_CURRENCY, "en-IN", options),
});

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [country, setCountry] = useState<string | null>(null);
  const [locale, setLocale] = useState("en-IN");
  const [preference, setPreference] = useState<string | null>(null);
  const [rates, setRates] = useState<Record<string, number>>({ INR: 1 });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const browserCountry = detectBrowserCountry(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.languages?.length ? navigator.languages : [navigator.language],
    );
    setCountry(browserCountry);
    try {
      setLocale(new Intl.Locale(navigator.language).toString());
    } catch {
      /* Keep en-IN. */
    }
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (isCurrencyCode(saved)) setPreference(saved);
    } catch {
      /* Currency selection still works when browser storage is unavailable. */
    }

    async function refresh() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => request.abort(), 10_000);
      try {
        const response = await fetch("/api/currency", {
          cache: "no-store",
          signal: request.signal,
        });
        if (!response.ok) throw new Error("Currency lookup unavailable");
        const data = await response.json();
        if (!active || request.signal.aborted) return;
        if (
          typeof data.country === "string" &&
          currencyForCountry(data.country)
        )
          setCountry(data.country.toUpperCase());
        if (validDisplayRates(data.rates, data.updatedAt)) {
          setRates(data.rates);
          setUpdatedAt(data.updatedAt);
        } else {
          setRates({ INR: 1 });
          setUpdatedAt(null);
        }
      } catch {
        if (active && controller === request) {
          setRates({ INR: 1 });
          setUpdatedAt(null);
        }
      } finally {
        window.clearTimeout(timeout);
        if (active && controller === request) setIsLoading(false);
      }
    }
    void refresh();
    const interval = window.setInterval(
      () => {
        void refresh();
      },
      60 * 60 * 1000,
    );
    const syncPreference = (event: StorageEvent) => {
      if (event.key === CURRENCY_STORAGE_KEY || event.key === null) {
        setPreference(isCurrencyCode(event.newValue) ? event.newValue : null);
      }
    };
    window.addEventListener("storage", syncPreference);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("storage", syncPreference);
    };
  }, []);

  const setCurrency = useCallback(
    (next: string | null) => {
      if (next !== null && (!isCurrencyCode(next) || !rates[next])) return;
      setPreference(next);
      try {
        if (next === null) localStorage.removeItem(CURRENCY_STORAGE_KEY);
        else localStorage.setItem(CURRENCY_STORAGE_KEY, next);
      } catch {
        /* Preserve the selection for this visit. */
      }
    },
    [rates],
  );

  const requestedCurrency =
    preference ?? currencyForCountry(country) ?? BASE_CURRENCY;
  const currency = rates[requestedCurrency] ? requestedCurrency : BASE_CURRENCY;
  const rate = rates[currency];
  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      country,
      locale,
      rate,
      preference,
      updatedAt,
      isLoading,
      ratesAvailable: updatedAt !== null,
      availableCurrencies: CURRENCY_CODES.filter((code) =>
        Boolean(rates[code]),
      ),
      setCurrency,
      convertPrice: (amount) => amount * rate,
      formatPrice: (amount, options) =>
        formatCurrency(amount * rate, currency, locale, options),
    }),
    [
      currency,
      country,
      locale,
      rate,
      preference,
      updatedAt,
      isLoading,
      rates,
      setCurrency,
    ],
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
