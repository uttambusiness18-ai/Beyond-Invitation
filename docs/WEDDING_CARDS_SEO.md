# Wedding Cards collection SEO report

Implemented and verified locally on 1 December 2026 for `/wedding-cards`. Previous homepage improvements are preserved. Nothing was deployed; no database records, schemas, product URLs or collection membership rules were changed.

| SEO Issue | Previous Status | Changes Made | Verification Result |
|---|---|---|---|
| Search intent/title | Kolkata-focused title overlapped with homepage | Exact requested online-invitation title using an absolute title override | One effective title in initial production HTML; homepage title unchanged |
| Description/keywords | Previous Kolkata copy; shared keywords included unrelated products | Exact requested description; explicitly cleared inherited keywords | One description, no keywords tag; all four named categories confirmed in catalogue |
| Canonical/indexing | Base canonical and pagination/filter strategy already worked | Preserved normalized self-canonicals and index rules; retained complete preview directives | Base and page 2 indexable; price/type/sort variants remain noindex/follow; canonical and OG URL agree |
| Content/headings | Generic H1, no introduction/breadcrumb, locally focused FAQ | Requested H1, short visible introduction with four category links, Home > Wedding Cards breadcrumb, online-shopping FAQs, invisible grid H2 | One H1; all 24 product H3s retained; FAQ content matches schema |
| Images | 23 images; 21 product alternatives were only codes; unnecessary extra product preloads | Reused shared alt helper with concise description/category fallback; priority on first product only | All 23 images loaded on desktop/mobile; no missing or code-only alts; two image preloads including logo |
| OG/Twitter | First sorted product determined image; alt was `535121` | Pinned existing verified 535121 image with descriptive alt and actual dimensions | Same image across base, pagination, price/type filters and sorting; both sharing tag sets agree |
| Structured data | Local business repeated; BreadcrumbList/ItemList/FAQ existed; no CollectionPage; filtered grid could leave stale list schema | One CollectionPage/BreadcrumbList/ItemList/FAQ graph referencing existing business/site IDs; list follows browser state | Exact visible product URLs/names/order and page positions verified in initial HTML and after filtering, sorting and navigation |
| Internal/social links | 105 links; old Facebook shown in live deployment | Reused prior shared Facebook fix; added breadcrumb Home link and four collection links | All 67 original distinct internal destinations returned 200 without redirects; 110 links after additions, none unnamed |
| Performance/layout | Server-rendered grid, cached catalogue reads and responsive image delivery already present | Preserved those mechanisms; sends compact image alts instead of full descriptions; reduced preloads | Product order, card/image widths and heights, positions within cards and fonts unchanged at both tested widths; no overflow or page errors |

## Before and after metadata

| Field | Before | After |
|---|---|---|
| HTML title | Wedding Cards in Kolkata \| Wedding Invitation Cards Online India \| Beyond Invitation | Wedding Invitation Cards Online \| Beyond Invitation |
| Meta description | Explore premium wedding cards in Kolkata from Beyond Invitation. Shop Hindu, Muslim, Christian and designer Indian wedding invitation cards with pan-India delivery. | Explore Bengali, Hindu, Muslim, Christian and designer wedding invitation cards at Beyond Invitation. Browse designs with delivery across India. |
| Keywords | Inherited/shared keyword list | Absent on this page |
| H1 | Wedding cards | Indian Wedding Invitation Cards |
| Canonical / OG URL | `https://www.beyondinvitation.co.in/wedding-cards` | Retained exactly |
| OG/Twitter title and description | Previous collection copy | Same title and description as updated HTML metadata |
| OG type / locale / site | `website` / `en_IN` / Beyond Invitation | Retained |
| Twitter card | `summary_large_image` | Retained |
| Sharing image | Product 535121, selected dynamically | Same real image, now stable; verified PNG 1080 × 1080 |
| Sharing alt | `535121` | Ivory and green wedding invitation card with a floral palace arch, elephants and peacocks (535121) |
| Robots / Googlebot | Index/follow on base, Googlebot preview directives | Both retain index/follow and `max-video-preview:-1`, `max-image-preview:large`, `max-snippet:-1` |

The retained [535121 image](https://ldjcivtrbmxmkemjqqdi.supabase.co/storage/v1/object/public/item_images/gallery/535121/1793683807223_535121-1.png) was downloaded and inspected. It returned HTTP 200 and is approximately 1.64 MB. No suitable branded 1200 × 630 collection sharing image exists among the previously inspected project assets.

## Verification

- **177 tests passed, zero failed**, including 17 additional collection metadata, schema, content and image regressions.
- **TypeScript passed:** `npx tsc --noEmit` after the production build.
- **Lint passed:** `npm run lint`, with the same two existing native-image warnings in `InstagramReels.tsx` and `WeddingBoxesEditorial.tsx`, and Next's existing lint-command deprecation notice.
- **Production build passed:** `npm run build`. Existing build-integrated type/lint checks remain disabled in configuration; both were run independently.
- **Production HTML check passed:** `node scripts/check-wedding-cards-seo.cjs http://127.0.0.1:3200`, covering base, page 2, price sorting, under-₹25 filtering, Bengali filtering and default/tracking parameters. Verified HTTP 200, unique initial-head tags, graph, product links, headings, alts and sitemap inclusion.
- **Homepage regression check passed:** `node scripts/check-homepage-seo.cjs http://127.0.0.1:3200`, including its exact metadata, business graph and sitemap URL.
- **Desktop/mobile browser checks passed:** 1440 × 1000 and 390 × 844. Verified filtering, sorting, browser back restoration, native page-2 navigation/self-canonical, product navigation/back, FAQ interaction and Bengali category link. The settled page has one collection graph, whose ItemList matches the visible grid throughout.
- **Visual comparison passed for the existing design:** same product order, card/image dimensions and fonts. The requested breadcrumb/introduction naturally moves the grid down 100 px on desktop and 219 px on mobile; this is new visible content, not a redesign. All 23 images loaded; no horizontal overflow, unnamed links or JavaScript page errors.
- **Image delivery checked:** the first two product images return WebP through the existing Supabase transformation service, approximately 8.4 KB and 8.6 KB at the tested desktop width. Artwork and storage remain unchanged. The first product is eager; the other 21 product photos remain lazy. Two existing products use “Photo on request” placeholders rather than nonexistent images.

Settled heading counts are H1: 1, H2: 6, H3: 28, H4–H6: 0. The previous homepage task had already corrected shared footer H4s to H2s; this task adds the product-grid parent H2. Product headings were not removed.

## Pagination and inventory findings

Unfiltered page 2 remains indexable with `/wedding-cards?page=2` as its own canonical. Price, sorting and type-filter URLs retain their existing `noindex, follow` treatment and normalized self-canonicals. Explicit defaults, invalid values and tracking parameters do not create new canonical variants. Out-of-range pagination still resolves to the actual last page. Existing religious/regional landing pages remain separate indexable routes. This follows Google's [pagination guidance](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading).

Catalogue reads verified 831 current collection entries and nonempty Hindu, Muslim, Christian and Bengali categories (335, 252, 252 and 188 respectively; these categories overlap). All existing price bands contain products. The introduction links to the four real landing pages. No dedicated affordable wedding-card page exists, and the existing Luxe collection describes invitation boxes; neither a new landing page nor an arbitrary “premium” price boundary was introduced.

**Unresolved catalogue issue:** 13 products on the initial page are correctly classified as Potli Bags, but the existing wedding-collection eligibility rule includes them. Both the TypeScript fallback and SQL eligibility rule exclude envelopes, wedding boxes and Rakhi, but omit potli bags. Fixing membership consistently needs a separate change before pagination and facet calculation. Filtering them out of only the displayed page would produce incorrect totals and pagination, so membership was preserved. Image alternatives and ItemList entries truthfully reflect the current visible products; metadata does not target bags or envelopes.

Many code-only items also have no source description. The new fallback uses verified classification, such as “Hindu wedding invitation card (535121)”, “Wedding invitation card (O1201)” and “Potli bag (P13W)”. It does not invent colour, artwork or materials. Richer product descriptions remain a content follow-up.

## Remaining manual checks

- Supply an actual 1200 × 630 collection sharing image. The current working square image is retained; social-platform crops/cache refresh require external preview checks.
- Core Web Vitals were not measured; no LCP/INP/CLS target is claimed achieved.
- After an authorized deployment, rerun the HTML checks against the public host and inspect Search Console, structured-data validation and social previews. Local correctness does not guarantee indexing or rich-result eligibility.
- Analytics IDs/configuration and official social constants were reused from the homepage task. No external GA4/GTM configuration was changed.

## Files changed for this task

- `app/wedding-cards/page.tsx`
- `lib/wedding-cards-seo.ts`, `lib/wedding-cards-schema.ts`, `lib/wedding-cards-content.ts`, `lib/wedding-cards.ts`, `lib/catalog-browse.ts`, `lib/product-name.ts`
- `components/ProductCard.tsx`, `components/ProductCardPhotos.tsx`
- `components/wedding-cards/WeddingCardTile.tsx`, `components/wedding-cards/WeddingCardsBrowser.tsx`, `components/wedding-cards/WeddingCardsCollection.tsx`, `components/wedding-cards/WeddingCardsIntro.tsx`, `components/wedding-cards/WeddingCardsStructuredData.tsx`
- `tests/wedding-cards-seo.test.cjs`, `tests/wedding-cards-schema.test.cjs`, `tests/wedding-cards-content.test.cjs`, `tests/product-image-alt.test.cjs`
- `scripts/check-wedding-cards-seo.cjs`, `docs/WEDDING_CARDS_SEO.md`

Detailed HTML, headers, link audits, inventory responses, before/after screenshots and test logs are saved in `C:\Users\Design\AppData\Local\Temp\beyond-collection-seo`.
