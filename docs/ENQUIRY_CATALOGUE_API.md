# Enquiry catalogue API

`GET /api/enquiry/catalogue` provides read-only public product data for an enquiry
assistant. It calls the existing `searchProducts` function, which reads the shared
Supabase catalogue and applies storefront pricing. It does not scrape pages,
maintain a separate database, invoke AI, or write enquiries/orders.

The existing `/api/search`, navbar search, and `/search` results page retain their
existing response fields and ranking. Only the enquiry response promotes exact
product-code matches before applying its result limit.

## Make request (after deployment)

- Method: `GET`
- URL: `https://www.beyondinvitation.co.in/api/enquiry/catalogue`
- Query parameter `q`: the customer's search text or product code, for example
  `AC-552` or `pastel blue`. Let the HTTP module encode this parameter.
- Query parameter `limit`: `5` (optional).
- Response: parse JSON and read the top-level `results` array.
- No authentication header, database credentials, body, or AI key is required.

Complete example URLs:

```text
https://www.beyondinvitation.co.in/api/enquiry/catalogue?q=AC-552&limit=5
https://www.beyondinvitation.co.in/api/enquiry/catalogue?q=pastel%20blue&limit=5
```

This change does not connect or configure Make.

## Input and response contract

`q` is required, trimmed, and must contain 2–100 Unicode characters. Embedded
control characters and duplicate `q` parameters are rejected. All search terms
must match the existing search index; there are no generated or fuzzy fallback
matches. Exact product codes are prioritized case-insensitively. Partial codes
remain supported by the existing matcher.

`limit` defaults to 5 and must be an integer from 1 to 10. Empty, fractional,
negative, out-of-range, and duplicate values are rejected.

Each result is explicitly constructed with only these fields:

| Field | Source / meaning |
| --- | --- |
| `productCode` | Public catalogue design number (`itemCode`), including any existing suffix |
| `name` | Existing public product name |
| `slug` | Existing product-page slug |
| `description` | Existing description converted to plain text, at most 240 characters |
| `url` | Product-page URL on the configured canonical storefront origin |
| `imageUrl` | First valid public gallery photo, or null; logos, videos, private and signed links are excluded |
| `price` | Current finite positive storefront selling price per unit, or null |
| `currency` | Catalogue base currency, INR; no visitor display-currency conversion |
| `hasPrice` | True exactly when `price` is available |
| `minOrderQty` | Positive integer from the mapped catalogue quantity field, or null |
| `orderMultiple` | Positive integer from the mapped catalogue quantity field, or null |

Quantity fields report recorded catalogue values, including existing catalogue
mapping rules. Missing values are not filled with checkout defaults. The
storefront's checkout rules continue to determine valid order quantities.

Both catalogue read paths enforce active, website-visible products and existing
subject visibility rules. Pricing uses the same eligible Selling `website_price`
resolution as the storefront, including its current Active/Draft rules. MRP,
supplier prices and costs are never price fallbacks. Unpriced products return
`price: null` and `hasPrice: false` ("Price on request", never "free"). Existing
referral-cookie pricing is preserved if the request carries that cookie; a
normal Make request without cookies receives the standard public selling price.

The response never spreads a database/product record. Search text is matched in
memory against the shared catalogue, not interpolated into SQL; existing
Supabase readers retain their structured query parameters. Secrets and database
errors are not returned.

| HTTP status | Meaning |
| --- | --- |
| 200 | `{ "results": [...] }`; an empty array means a successful search with no matches |
| 400 | `{ "error": "..." }`; correct the query or limit |
| 429 | `{ "error": "..." }` with `Retry-After: 60`; back off before retrying |
| 503 | `{ "error": "..." }`; catalogue unavailable, retry later or route to human help |

Do not translate 429/503 into "no matching products". Daily quotas can remain
exhausted after a 60-second retry delay. Only GET is implemented; Next.js rejects
unsupported mutation methods.

## Configuration, caching and limits

Reuse the existing catalogue configuration:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for public views.
- Server-only `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) for the
  existing fallback pricing/title reader. Never put these secret keys in a
  `NEXT_PUBLIC_*` variable or in Make.
- `NEXT_PUBLIC_SITE_URL` should be the canonical production origin:
  `https://www.beyondinvitation.co.in`.
- Optional server-only `ENQUIRY_CATALOGUE_DAILY_LIMIT`: nonnegative integer,
  default 10000 requests per process per UTC day; 0 disables the allowance.

No new credentials, paid services, or database migrations are needed. The shared
base catalogue keeps its existing 60-second cache and `catalogue` invalidation
tag. Response caching is `private, no-store` with `Vary: Cookie`, because final
prices may depend on the request's referral cookie. The existing Next.js cache
may serve its last snapshot during background revalidation; uncached read errors
produce 503 rather than an empty search result.

Rate limiting reuses the existing chat limiter implementation with independent
counters: 60 requests per minute per IP, 10000 per day per IP, and the configured
daily global cap. Counters are bounded, in memory, and reset on process restart;
they are not a distributed quota. The trusted hosting proxy must overwrite
forwarded IP headers. Requests without an IP share one local bucket.

## Local checks and deployment

```text
node --test tests/enquiry-catalogue.test.cjs tests/enquiry-catalogue-rate-limit.test.cjs
npm test
npx tsc --noEmit
npm run lint
npm run build
```

1. Review and commit the application changes, then deploy through the existing
   hosting workflow when ready. No deployment is performed by this task.
2. Confirm the existing environment variables and canonical URL on that host.
3. After deployment, request the example URLs and compare code/price/page URL
   with `/api/search?q=AC-552` and its product page. Check a no-match query and
   invalid input; confirm the navbar and search results page still work.
4. Enter the GET URL and query parameters above into Make. Handle 400, 429 and
   503 separately from an empty successful result.
