"use client";

import { useId } from "react";
import { useCurrency } from "./CurrencyProvider";
import { currencyForCountry } from "@/lib/currency";

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

export default function CurrencySelector({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  const {
    currency,
    country,
    preference,
    availableCurrencies,
    isLoading,
    ratesAvailable,
    setCurrency,
  } = useCurrency();
  const detectedCurrency = currencyForCountry(country) ?? "INR";
  const automaticCurrency = availableCurrencies.includes(detectedCurrency)
    ? detectedCurrency
    : "INR";
  return (
    <div className={`min-w-0 ${className}`}>
      <label
        htmlFor={id}
        className={compact ? "sr-only" : "mb-1.5 block text-sm font-semibold"}
      >
        Currency
      </label>
      <div className="relative">
        <select
          id={id}
          value={
            preference && availableCurrencies.includes(preference)
              ? preference
              : "auto"
          }
          onChange={(event) =>
            setCurrency(
              event.target.value === "auto" ? null : event.target.value,
            )
          }
          aria-label={`Currency: ${currency}`}
          aria-busy={isLoading}
          title={
            !isLoading && !ratesAvailable
              ? "Exchange rates are unavailable. Prices are shown in INR."
              : "Choose your display currency"
          }
          className={`h-11 max-w-full appearance-none rounded-full border border-carbon/15 bg-white py-2 pl-3 pr-8 text-sm font-semibold text-carbon shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-carbon/30 ${compact ? "w-[7.5rem]" : "w-full"}`}
        >
          <option value="auto">
            {compact ? `${automaticCurrency} · Auto` : `Automatic · ${automaticCurrency}`}
          </option>
          {availableCurrencies.map((code) => (
            <option key={code} value={code}>
              {compact ? code : `${code} · ${currencyNames.of(code) ?? code}`}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-carbon"
        >
          <path
            d="m6 8 4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && !isLoading && !ratesAvailable && (
        <p role="status" className="mt-2 text-sm text-ink-mid">
          Exchange rates are unavailable. Showing INR.
        </p>
      )}
    </div>
  );
}
