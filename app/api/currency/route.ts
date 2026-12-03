import { NextResponse, type NextRequest } from "next/server";
import { getExchangeRates } from "@/lib/currency-rates";
import { currencyForCountry } from "@/lib/currency";

export const runtime = "nodejs";

function detectCountry(headers: Headers): string | null {
  // These headers are supplied by the deployment's edge, not a geolocation
  // service. Unknown Cloudflare regions and private-network codes are ignored.
  for (const name of ["x-vercel-ip-country", "cf-ipcountry", "cloudfront-viewer-country"]) {
    const country = headers.get(name)?.trim().toUpperCase();
    if (country && /^[A-Z]{2}$/.test(country) && currencyForCountry(country)) {
      return country;
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const country = detectCountry(request.headers);
  const exchange = await getExchangeRates();
  return NextResponse.json({ country, ...exchange }, {
    // Never share one visitor's detected country with another visitor. The
    // separate upstream fetch in getExchangeRates retains its own data cache.
    headers: { "Cache-Control": "private, no-store" },
  });
}
