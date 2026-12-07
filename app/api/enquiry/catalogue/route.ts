import { searchEnquiryCatalogue } from "@/lib/enquiry-catalogue";
import { takeEnquiryCatalogueAllowance } from "@/lib/enquiry-catalogue-rate-limit";

export const runtime = "nodejs";

// Base catalogue data uses the shared 60-second cache; final prices can depend
// on the visitor's referral cookie and must never enter a shared response cache.
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim();
  const queryLength = Array.from(query).length;
  if (
    params.getAll("q").length !== 1 ||
    queryLength < 2 ||
    queryLength > 100 ||
    /[\u0000-\u001f\u007f]/.test(query)
  ) {
    return Response.json(
      {
        error:
          "Provide q as 2–100 characters of search text or a product code.",
      },
      { status: 400, headers },
    );
  }

  const rawLimit = params.get("limit");
  const limit = rawLimit === null ? 5 : Number(rawLimit);
  if (
    params.getAll("limit").length > 1 ||
    (rawLimit !== null && !/^\d+$/.test(rawLimit)) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 10
  ) {
    return Response.json(
      { error: "limit must be an integer from 1 to 10." },
      { status: 400, headers },
    );
  }

  if (!takeEnquiryCatalogueAllowance(request.headers)) {
    return Response.json(
      { error: "Too many catalogue requests. Please try again later." },
      { status: 429, headers: { ...headers, "Retry-After": "60" } },
    );
  }

  try {
    const results = await searchEnquiryCatalogue(query, limit);
    return Response.json({ results }, { headers });
  } catch {
    // Do not expose database messages, query text, credentials or catalogue rows.
    console.error("[enquiry-catalogue] Catalogue lookup unavailable.");
    return Response.json(
      {
        error:
          "The product catalogue is temporarily unavailable. Please try again shortly.",
      },
      { status: 503, headers },
    );
  }
}
