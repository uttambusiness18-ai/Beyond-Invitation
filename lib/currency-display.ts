import { representativeCountryForCurrency } from "@/lib/currency";

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });
const alphabetical = new Intl.Collator("en", { sensitivity: "base" });
const featuredCurrencies = ["USD", "EUR", "GBP", "CAD", "AED"];
const displayNames: Record<string, string> = {
  USD: "US Dollar",
  EUR: "Euro",
  GBP: "British Pound",
  CAD: "Canadian Dollar",
  AED: "United Arab Emirates Dirham",
  XCG: "Caribbean Guilder",
  ZWG: "Zimbabwe Gold",
};

export function currencyDisplayName(code: string): string {
  if (displayNames[code]) return displayNames[code];
  if (!/^[A-Z]{3}$/.test(code)) return code;
  return (currencyNames.of(code) ?? code).replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

/** Local vectors avoid Windows' inconsistent rendering of flag emoji. */
export function currencyFlagPath(code: string): string | null {
  const region = code === "EUR" ? "EU"
    : code === "XOF" ? "SN"
    : representativeCountryForCurrency(code);
  return region ? `/flags/${region.toLowerCase()}.svg` : null;
}

export function sortDisplayCurrencies(codes: readonly string[]): string[] {
  return [...new Set(codes)].sort((left, right) => {
    const leftIndex = featuredCurrencies.indexOf(left);
    const rightIndex = featuredCurrencies.indexOf(right);
    if (leftIndex >= 0 || rightIndex >= 0) {
      return (leftIndex < 0 ? featuredCurrencies.length : leftIndex)
        - (rightIndex < 0 ? featuredCurrencies.length : rightIndex);
    }
    return alphabetical.compare(currencyDisplayName(left), currencyDisplayName(right));
  });
}
