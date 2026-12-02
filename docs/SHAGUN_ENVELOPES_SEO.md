# Shagun Envelopes SEO implementation report

Verified on 1 December 2026. Target: https://www.beyondinvitation.co.in/collections/shagun-envelopes.

Implemented in the local repository and verified against a production build. **Not deployed.** The live website was used for the before baseline; after results below are from `next start` at `http://127.0.0.1:3200`, backed by read-only catalogue access. Earlier homepage and Wedding Cards changes remain intact.

## Findings and changes

| Issue | Root Cause | Changes Made | Verification Result |
|---|---|---|---|
| Empty collection despite published products | The page filtered `subject = Shagun Envelopes`. All 77 active, published envelopes have no Subject: 71 use item category `Envelopes`, six use `Sagun Envelopes`. The subject exists but has no assigned products. | Added a validated item-category scope and combined the existing published-category readers. Deduplicate, filter and sort the scoped results before pagination. Preserve publication, availability and reseller pricing rules. | 77 distinct products across pages of 24 / 24 / 24 / 5, exactly matching the published source set. No database or inventory writes. |
| Possible JavaScript-only discovery | The existing server-rendered grid received an empty result. Subject API requests returned HTTP 200 with zero products; there was no hydration or skeleton failure. | Reused the server catalogue loader and existing grid. No second client-only initial fetch or new rendering architecture. | First page contains 24 product cards and 48 product anchors in raw HTML, hydrated desktop/mobile DOM and JavaScript-disabled desktop/mobile browsers. |
| Duplicate brand in title | A fully branded string passed through the root `%s \| Beyond Invitation` template. The shared dynamic route has the same defect. | Shared collection metadata helper accepts an unbranded title and supplies an absolute branded title. Shagun and dynamic categories use it. | Exact requested Shagun title; one brand occurrence. Live Housewarming title had two brands; the local result has one. |
| Inherited generic social metadata and obsolete keywords | Shagun supplied only title, description and canonical, inheriting homepage sharing fields and keywords. | Exact requested description, `keywords: null`, full collection-specific OG/Twitter metadata, robots preview directives and absolute canonical. | One effective title, description and canonical in the initial head; no keywords; OG URL equals canonical; matching OG/Twitter copy. |
| Unstable or irrelevant sharing image | Previous OG/Twitter image was the logo. | Selected the existing `/category/shagun-envelopes.png`, independent of sorting and pagination. Declared its actual 1254 × 1254 size and accurate alt. | Public HTTP 200, PNG, 2,846,671 bytes. Stable across tested pages. |
| Missing collection structured data | Shagun had no collection graph. | Reused the Wedding Cards graph logic through a generic builder and a thin backwards-compatible Wedding Cards adapter. Emit CollectionPage, BreadcrumbList and current visible ItemList. | Exactly one graph; list URLs/names/positions match actual products on all four pages. Empty states omit ItemList. Existing business IDs are referenced without new Organization entities. |
| No crawlable collection pagination | Shagun did not pass the existing native pagination path or resolved page number into its shell. | Reused `loadCatalogPage`, pagination props and existing links. Clamp out-of-range requests to the last available page, with matching metadata. | Page 2 and last-page navigation work. All 77 product URLs return 200. Invalid page normalizes to page 1; page 9999 resolves to page 4 and its canonical. |
| Heading and breadcrumb semantics | Collection shell nested a main landmark inside the storefront main; footer headings were H4 in the live baseline. | Shell uses a div, breadcrumb nav and current-page semantics; meaningful existing collection H2 updated. Reused earlier footer H2 corrections. | H1: 1, H2: 4, H3: 24, H4: 0 on page one. Product names remain H3. Existing classes and grid design retained. |
| Thin introduction | Existing copy was one generic sentence. Product descriptions and photographs cannot substantiate individual design claims. | Added a concise visible introduction about weddings, festivals, cash gifting, contact for images/details/pricing and India delivery. | Copy is unique to this collection; no invented colours, materials or product attributes. |
| Lost image descriptions in generic catalogue summaries | Generic summaries removed the description before cards could derive alt text. | Preserve a concise `imageAlt` derived from existing descriptions, descriptive names or verified classification; reuse the existing alt helper and ProductCard. | Regression tests verify descriptive alternatives without sending full descriptions. All 77 current envelope products have no photos, so no product image alt is fabricated. |
| Unpriced products matching “Under ₹100” | The generic numeric predicate treated missing-price zero as a price below 100. | For the new item-category scope only, numeric bands require a valid positive price; both price sorts place unpriced items last. All Prices still includes them. | Mixed-price regression passes. Current envelopes remain visible in All Prices and correctly produce zero matches under numeric price bands. |
| Reported excessive or blank preloads | The live responsive logo preload intentionally uses `imagesrcset` without `href`. | Inspected actual HTML and HTTP Link resources. No speculative preload removal. Optional first-product image priority is available, with existing lazy loading for other cards. | Baseline seven entries covered eight valid targets; local build six targets all return 200. No duplicates or missing references. No product image is preloaded because this collection has no photos. |
| Stale social link | The live build still has the old Facebook account, but the previous homepage task already fixed the shared configuration locally. | Reused the global correction; no separate Shagun social configuration. | Local page uses `https://www.facebook.com/beyondinvitationofficial`; old Facebook URL absent. |

## Metadata before and after

| Field | Live before | Local production build after |
|---|---|---|
| Title | Shagun Envelopes – Beyond Invitation \| Beyond Invitation | **Shagun Envelopes Online \| Beyond Invitation** |
| Description | Explore premium Shagun Envelopes from Beyond Invitation. | **Explore designer shagun envelopes and money envelopes for weddings, festivals and special occasions at Beyond Invitation. Delivery across India.** |
| Keywords | wedding invitation cards,wedding cards Kolkata,shagun envelopes | Removed |
| Canonical | https://www.beyondinvitation.co.in/collections/shagun-envelopes | Same; subsequent pages use their own `?page=N` canonical |
| OG title / Twitter title | Beyond Invitation | Same as final page title |
| OG / Twitter description | Discover premium wedding invitation cards, shagun envelopes, boxes, and celebration stationery by Beyond Invitation. | Same as final description |
| OG URL | https://www.beyondinvitation.co.in | https://www.beyondinvitation.co.in/collections/shagun-envelopes |
| OG image / Twitter image | https://www.beyondinvitation.co.in/logo.png | https://www.beyondinvitation.co.in/category/shagun-envelopes.png |
| OG dimensions | 2400 × 2400 logo | 1254 × 1254 existing collection graphic |
| OG / Twitter image alt | OG: Beyond Invitation logo; Twitter alt absent | Decorative ivory, red, pink and mint shagun envelopes with gold floral designs |
| OG type / locale / site name | website / locale absent / Beyond Invitation | website / en_IN / Beyond Invitation |
| Twitter card | summary_large_image | summary_large_image |
| Robots | index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1 | Preserved, also explicitly supplied for Googlebot |

The requested “designer” description is consistent with the existing envelope collection graphic, but the individual catalogue records do not contain enough detail to verify specific designs. The visible introduction explicitly directs shoppers to request details, photos and pricing.

## Product discovery and counts

| Measurement | Live before | Local production build after |
|---|---:|---:|
| Active, published source products | 77 | 77; unchanged |
| Products returned by collection scope | 0 | 77 |
| Products in initial HTML, page 1 | 0 | 24 |
| Products after browser rendering, page 1 | 0 | 24 on desktop and mobile |
| Products with JavaScript disabled, page 1 | 0 | 24 on desktop and mobile |
| Product cards by page | None | 24 / 24 / 24 / 5 |
| Product photographs, page 1 | 0 | 0 |
| Total HTML images, page 1 | 1 logo | 1 logo |
| Product anchor elements, page 1 | 0 | 48, linking to 24 unique products |
| All anchor elements, page 1 | 31 | 107 |
| H1 / H2 / H3 / H4, page 1 | 1 / 2 / 0 / 2 | 1 / 4 / 24 / 0 |

The 107 anchors include product image/title links, existing enquiry links, navigation and pagination. Counted anchors have accessible names. Page 2 has 108 anchors and page 4 has 50. Hidden mobile-menu markup is included in heading/link counts, as it is in raw HTML audits.

All **174 distinct internal destinations** discovered across the four pages returned HTTP 200 without redirects, including all **77 product URLs**. The homepage retains three named Shagun links: two navigation instances and the existing collection card. The collection appears once in the sitemap, and all 77 product URLs are present. `robots.txt` permits the collection; no conflicting `X-Robots-Tag` header was returned.

## Rendering, cache and interaction behavior

The route remains dynamic. Metadata and initial HTML share the existing request-cached catalogue loader and resolved page number. The scoped readers and page cache use existing 60-second catalogue revalidation/tag invalidation; the changed browse cache key avoids carrying earlier cached summary shapes into this implementation. Published item-category readers fetch only the requested scope, not the unrelated entire catalogue. Failures continue to propagate through existing route/API error behavior instead of returning invented empty products.

Unfiltered pages are server-addressable native links. Existing price/sort controls remain transient client state; they do not introduce a new filter URL policy. Structured data follows the displayed results and page positions while retaining the document canonical. Clearing filters returns to the base server page. No schema advertises an invented selling price, rating, review, availability or photograph.

Desktop 1440 × 1000 and mobile 390 × 844 screenshots were inspected. Existing responsive grid, colours, spacing and card placeholders remain. No horizontal overflow, JavaScript exceptions, hydration errors or failed non-analytics requests were observed with JavaScript enabled. JavaScript-disabled runs appropriately block the preloaded webpack script and still show the products and native links. No Core Web Vitals improvement is claimed; field LCP/INP/CLS were not measured.

## Validation results

| Check | Result |
|---|---|
| `npm test` | **194 passed, 0 failed**; includes 17 new focused regressions for this task |
| `npx tsc --noEmit` | Passed after final production build |
| `npm run lint` and targeted lint after scoped pricing correction | Passed; existing `no-img-element` warnings in InstagramReels and WeddingBoxesEditorial, plus existing `next lint` deprecation notice |
| `npm run build` | Passed after final source changes |
| `git diff --check` | Passed; Git emits existing Windows line-ending notices |
| `node scripts/check-shagun-envelopes-seo.cjs http://127.0.0.1:3200` | Passed base, page 2, last page, out-of-range page, invalid/tracking parameters, shared dynamic metadata, sitemap/robots and prior page titles |
| `node scripts/check-homepage-seo.cjs http://127.0.0.1:3200` | Passed initial metadata, graph, headings, image alts, social links, robots, sitemap and favicon |
| `node scripts/check-wedding-cards-seo.cjs http://127.0.0.1:3200` | Passed all six pagination/filter/sort/category/normalized URL variants and schema assertions |
| Desktop/mobile browser smoke | Passed sorting, transient pagination, numeric-price exclusion, clearing filters, native page 2/page 4 navigation, product navigation, history restoration and schema matching; zero page errors |
| JavaScript-disabled desktop/mobile | 24 visible product cards, 48 product anchors, no overflow |
| Read-only link and source reconciliation | Four pages and all 77 unique products verified; all 174 internal destinations HTTP 200, no redirects |

Temporary audit logs, source summaries, screenshots and browser results are under `%TEMP%\beyond-shagun-seo`. Browser checks declined cookie consent and blocked analytics domains; no live analytics events were intentionally sent. Existing GA/GTM code and identifiers were not changed by this task.

## Modified files for this task

- Routes/API: `app/collections/shagun-envelopes/page.tsx`, `app/collections/[category]/page.tsx`, `app/api/catalog/browse/route.ts`.
- Collection UI: `components/CollectionPageShell.tsx`, `components/FilterableProductGrid.tsx`, `components/CatalogSidebarGrid.tsx`, `components/ProductGrid.tsx`, `components/ProductCard.tsx`, `components/seo/CollectionStructuredData.tsx`.
- Catalogue/SEO/schema: `lib/catalog-browse-options.ts`, `lib/catalog-browse.ts`, `lib/collection-seo.ts`, `lib/shagun-envelopes-seo.ts`, `lib/collection-schema.ts`, `lib/wedding-cards-schema.ts`, `types/index.ts`.
- Verification: `tests/collection-seo.test.cjs`, `tests/collection-schema.test.cjs`, `tests/collection-page-shell.test.cjs`, `tests/shagun-catalogue.test.cjs`, `scripts/check-shagun-envelopes-seo.cjs`.
- Report: `docs/SHAGUN_ENVELOPES_SEO.md`.

Some shared files already contained earlier SEO changes; those were preserved. No dependencies, database schema, inventory, product URLs, global indexing policies or analytics configuration were changed.

## Remaining work outside this implementation

1. **Catalogue content:** all 77 published envelopes lack product photographs, descriptions and positive Selling prices. Their existing product names are codes; cards correctly retain “Image coming soon” and “Price on request.” Product-specific imagery, descriptive names/copy and selling prices require authorised catalogue work. This is why the image count remains one after the rendering fix. The other 851 unpublished envelope-related records were not made visible.
2. **Sharing artwork:** the existing square graphic is a valid stable fallback, but is 2.85 MB and is not a dedicated branded 1200 × 630 social asset. A future supplied, compressed branded collection asset would be preferable; no original artwork was altered.
3. **Production verification:** no deployment was performed. After an authorised deployment, repeat the committed HTML check against the public origin and verify production headers/cache, search engine indexing and social preview refresh. Local checks cannot prove those post-deployment outcomes.
4. **Shared metadata impact:** the duplicate-brand defect affected non-wedding pages using `app/collections/[category]`; Housewarming was directly verified. The shared helper now fixes that route family, including consistent social titles and valid image fallback. Previously optimized homepage and `/wedding-cards` metadata remain unchanged and passed their integration checks.
