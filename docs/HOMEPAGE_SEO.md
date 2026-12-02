# Homepage SEO implementation report

Verified on 1 December 2026 against the live website and a local Next.js 15.5.18 production build. Changes are local; nothing was deployed.

| SEO Issue | Previous Status | Changes Made | Verification Result |
|---|---|---|---|
| Homepage title/description | Long title and previous sales description; title relied on global template behavior | Applied exact requested copy; homepage uses an absolute title | One title and one description in initial production HTML; About, Bengali collection and AC-623 product titles unchanged |
| Keywords | Homepage and layout supplied keywords | Homepage explicitly clears inherited keywords | No homepage keywords tag; other pages retain their metadata |
| Canonical/OG/sitemap | Canonical had `/`; OG and sitemap homepage entry omitted it | Made all three exactly `https://www.beyondinvitation.co.in/`; normalized known production host aliases | Production HTML and parsed sitemap pass exact-match assertions |
| Redirects/indexing | Existing HTTPS/WWW redirects and robots exclusions worked | Preserved redirect configuration and other-page indexing rules; retained preview directives for Googlebot and added them to general robots | Live HTTP/non-WWW variants reach canonical HTTPS WWW host; robots, sitemap and favicon return 200; no homepage `X-Robots-Tag` restriction |
| Business identity | LocalBusiness and WebSite existed; legal owner/brand relationship was implicit | Connected Organization, Brand, LocalBusiness and WebSite using stable IDs; retained existing showroom and ItemList data | Four distinct graph entities; references, address, phone, logo and supplied official socials verified locally; no invented reviews, ratings or dates |
| Headings | H1 described brand/gifting; footer used H4; service H3s lacked a parent section heading | Exact requested H1; footer H2s; visually hidden service H2 | Hydrated counts: H1 1, H2 14, H3 43, H4–H6 0. All product H3s retained |
| Images | All 43 had alt attributes; one product alt was only `414040`; catalogue backgrounds repeated labels; some sizing hints/intrinsic dimensions were inaccurate | Description-based alt fallback for numeric product titles; empty decorative alts; accurate showroom/catalogue dimensions and responsive sizes | All 43 images loaded on both viewports, with no missing alt attributes; rendered image positions and dimensions unchanged |
| Links/socials | 109 links; Shagun Boxes destination returned 404; Facebook pointed to old profile | Shagun Boxes links to existing `/wedding-boxes`; official Facebook constant used by footer/blog; Threads included in entity data | Audited 67 unique original destinations: 61/62 internal URLs returned 200 without redirects; fixed sole 404. All 28 product and 10 enquiry destinations returned 200. Corrected social URLs reachable. No unnamed links |
| Sharing image | AC-623 product photo; no suitable branded composite | Retained exact working image, accurate dimensions and alt on OG/Twitter; removed catalogue read solely for metadata | Public image downloaded successfully; identical OG/Twitter URL and alt in initial HTML. Branded replacement remains outstanding |
| Performance | Metadata waited for catalogue; unused Inter font loaded; oversized image hints | Static homepage metadata, removed unused Inter import/variable, corrected image sizes | Production build and browser checks pass; typography/geometry unchanged. Core Web Vitals targets have **not** been measured or certified |
| Analytics | Existing consent-aware GA4/Ads tracking; GTM bootstrap omitted its startup event | Queue documented `gtm.start`/`gtm.js` once, after consent defaults | Regression tests and intercepted public-runtime integration check pass; IDs unchanged; external account verification remains required |

## Before and after metadata

| Field | Before, observed live | After, verified production HTML |
|---|---|---|
| Title, OG title, Twitter title | Wedding Cards in Kolkata \| Wedding Invitation Cards Online India - Beyond Invitation | Wedding Cards in Kolkata \| Beyond Invitation |
| Description, OG description, Twitter description | Shop premium wedding cards in Kolkata from Beyond Invitation. Explore Indian wedding invitation cards, designer wedding cards, shagun envelopes and wedding stationery with pan-India delivery. | Explore Bengali, traditional and designer wedding cards, shagun envelopes and wedding stationery at Beyond Invitation, Kolkata. Delivery across India. |
| Keywords | Present | Absent on homepage |
| Canonical | `https://www.beyondinvitation.co.in/` | Unchanged |
| OG URL / sitemap homepage | `https://www.beyondinvitation.co.in` | `https://www.beyondinvitation.co.in/` |
| General robots | `index, follow` | `index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1` |
| Googlebot | `index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1` | Unchanged |
| OG type / locale / site | `website` / `en_IN` / Beyond Invitation | Unchanged |
| Twitter card | `summary_large_image` | Unchanged |
| OG/Twitter image | Public AC-623 photograph | Same photograph, verified 3468 × 4624; shared descriptive alt |
| Language / encoding / viewport | `en` / UTF-8 / responsive | Retained and verified |
| Application / author / publisher | Beyond Invitation / Bharat Agency Wedding Cards Pvt. Ltd. / Beyond Invitation | Retained and verified |

The retained image is [the existing AC-623 photo](https://ldjcivtrbmxmkemjqqdi.supabase.co/storage/v1/object/public/item_images/gallery/AC-623-Aakarshak/1792749456800_AC-623-Aakarshak-1.jpg). Its alt is “Cream Square Indian Wedding Invitation Card with Royal Couple and Palace Illustration (AC-623)”. All 28 public raster assets were inspected; none supplies the requested 1200 × 630 branded composite.

## Tests and browser validation

| Check | Actual result |
|---|---|
| `npm test` | **160 passed, 0 failed**; 18 new SEO/content/schema/tracking/image-alt regressions |
| `npx tsc --noEmit` | **Passed** after final build. An initial concurrent run encountered generated `.next/types` files being replaced by the build; rerun after build passed |
| `npm run lint` | **Passed**, with two existing `no-img-element` warnings in `InstagramReels.tsx` and `WeddingBoxesEditorial.tsx`, plus Next's `next lint` deprecation notice |
| `npm run build` | **Passed**, 40 static pages generated; homepage remains dynamic. Existing configuration skips build-integrated type/lint validation, so both were run separately |
| `node scripts/check-homepage-seo.cjs http://127.0.0.1:3200` | **Passed** against `next start`: unique initial-head metadata, graph relationships, H1, image alt presence, corrected links, robots, sitemap XML and favicon |
| Existing `node scripts/check-google-tag.cjs` | **Passed** before and after correction. Intercepted runtime observed three GA4 page views for three routes, one Ads lead and one Ads purchase. No GA requests/cookies before consent; zero real measurements sent |
| Desktop 1440 × 1000 / mobile 390 × 844 | Full-page screenshots inspected; all 14 section/footer rectangles, image rectangles and computed section fonts match the live baseline. No horizontal overflow or JavaScript page errors |
| Interaction checks, both viewports | Hero autoplay, menu open/close, catalogue modal/product load, sale pagination, product navigation/back, restored homepage metadata and search API all passed |

Visual comparisons paused videos and the testimonial rotation consistently in both versions to compare stable layout. Separate interaction runs allowed the original hero video to play. Existing testimonials, checkout/payment submissions, and real enquiries were not changed or submitted.

The 43-image inventory comprises 28 product photos, six collection illustrations, three editorial images, three decorative catalogue backgrounds, a showroom photo, a testimonial image and a logo. Product photos use existing product information. Below-fold lazy loading, reserved aspect ratios, Next/Image optimization and ImageKit responsive transformations remain in place. The above-fold main media is a video, not a hero image.

The homepage keeps its existing sections; no keyword-only sections were added. The H1 remains visually hidden as in the existing design. Original H1/H2/H3/H4 counts were 1/11/43/2. The three added H2s are two footer columns and a service-strip parent heading; product heading count is unchanged. These original counts used the settled browser DOM. The follow-up below also checks the raw streamed HTML.

## Follow-up: duplicate streamed copy and SKU-only titles

The repeated Sale, Trendy, Premium and service headings came from the Suspense fallback, followed by the completed product sections in the response. The fallback now contains decorative, aria-hidden placeholders and one accessible loading status. The actual sections retain their responsive layouts and appear once in the raw HTML as well as the settled page. `tests/homepage-streaming.test.cjs` exercises a delayed React stream, and `scripts/check-homepage-seo.cjs` checks the deployed HTML for duplicate section copy.

`mapCatalogRowToProduct` now resolves code-only names before descriptions and category details are removed from compact listing responses. Design `414040` uses “Ivory White, Gold and Blush Pink Floral Wedding Invitation (414040)”, drawn from its existing public description. No paper type is documented or added. Other verified identifiers use their recorded product type, such as “Potli bag (P13W)” or “Shagun envelope (G22201)”. Descriptive catalogue Web Titles take precedence; unknown classifications remain unchanged until reliable details are supplied. Slugs, item identifiers and prices are preserved. This shared mapping supplies product cards, headings, metadata, structured data and search results without a database rewrite. `tests/product-name.test.cjs` covers title precedence, category fallbacks and product identity preservation.

Follow-up validation: all 200 tests passed, including six new streaming/title cases; TypeScript and the final production build passed. Lint passed with the two existing image warnings. The local production HTTP audit verified unique homepage section copy; product pages for `414040`, `p13w` and `g22201` verified descriptive headings and metadata, matching breadcrumbs and unchanged canonical URLs. `414040` also retained its INR 15 Offer with the new Product name and was found by both its code and descriptive words in the search API. These changes have not been deployed to the public host.

## Remaining issues and external checks

- Supply a real 1200 × 630 branded sharing image showing Beyond Invitation, its wedding-card range and the parent-company relationship. The retained product photograph is 8.9 MB and portrait-oriented; its social-platform crop/acceptance remains a manual check. No dummy asset was created.
- Core Web Vitals require representative production measurements after deployment. The current hero MP4 is about 26.7 MB, autoplays and has no poster. Existing testimonial slides can differ in height on mobile. These remain performance review items; no LCP/INP/CLS target is claimed achieved.
- Use GTM Preview and GA4 DebugView/report access to verify external tags, enhanced-history settings and event delivery. Source code has explicit page views and successful-enquiry/purchase Ads conversions, but no dedicated product-view, collection-view, WhatsApp, telephone or Maps events. Adding these without inspecting the external container could duplicate events, so they were not added.
- Google Maps retains its verified 302 → 301 → 200 destination chain. HTTP non-WWW retains the host's two-step HTTPS/WWW redirect; existing correct host rules were preserved. WhatsApp link target was preserved without initiating a message.
- Other-page metadata was preserved as requested. The About page already duplicates the brand in its title, and product brand metadata uses the legal-company constant; these are separate follow-ups, not homepage fixes.
- After an authorized deployment, rerun the HTML check against the public host and verify Google Rich Results/Search Console and social preview caches. Local graph checks do not certify search-engine eligibility or indexing. Existing testimonial identities were not independently authenticated, and no review/rating schema was added.

The implementation follows Next's [metadata/title guidance](https://nextjs.org/docs/app/api-reference/functions/generate-metadata), Schema.org's [brand](https://schema.org/brand) and [parentOrganization](https://schema.org/parentOrganization) relationships, and Google's [consent/GTM bootstrap](https://developers.google.com/tag-platform/security/guides/consent). The installed Next 15 resolver is also regression-tested for the exact trailing-slash OG URL.

## Files changed

- `app/page.tsx`, `app/layout.tsx`, `app/sitemap.ts`
- `lib/homepage-seo.ts`, `lib/site-config.ts`, `lib/business-schema.ts`, `lib/product-name.ts`, `lib/google-tag.ts`
- `components/HeroVideo.tsx`, `components/Sections.tsx`, `components/Footer.tsx`, `components/CatalogueAnimatedCard.tsx`, `components/ProductCardPhotos.tsx`, `components/blog/BlogShare.tsx`
- `tests/homepage-seo.test.cjs`, `tests/homepage-content.test.cjs`, `tests/business-schema.test.cjs`, `tests/product-image-alt.test.cjs`, `tests/google-tag.test.cjs`
- `scripts/check-homepage-seo.cjs`
- `docs/HOMEPAGE_SEO.md`

Detailed local evidence (HTML, headers, link inventory, screenshots, layout comparison and logs) is saved in `C:\Users\Design\AppData\Local\Temp\beyond-home-seo`.
