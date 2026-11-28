# Phase 0 repository audit

Audit date: 28 November 2026. Baseline: `93e956e` on `main`; work branch: `feature/channel-management-phase-1`. This document records repository evidence, not a claim about deployed configuration. No live database, Merchant account or credentials were inspected.

## Verified application

- Next.js 15.5.18, React 19.2.6, TypeScript; App Router in `app/` (`package.json`, `package-lock.json`). Supabase PostgreSQL/Storage, Supabase SSR cookie authentication. Existing Node runtime routes and CSS modules are the integration conventions.
- Public pages live under `app/`; server services under `lib/`; shared components under `components/`; SQL under `supabase/migrations/`. Tests use Node's test runner and transpile actual TS modules with isolated dependencies.
- Existing admin routes: `/admin`, `/admin/blogs`, `/admin/blogs/new`, `/admin/blogs/[id]`, `/admin/orders`, `/admin/order-help`, `/admin/contact-enquiries`. Navigation is duplicated in `components/admin/{ItemDashboard,BlogAdminShell,OrderShippingDashboard,OrderHelpDashboard,ContactEnquiriesDashboard}.tsx`; shared styling is `ItemDashboard.module.css`.
- `lib/supabase/server.ts` is a public, anon-key catalogue client; `auth-server.ts` is request-scoped cookie auth; `admin.ts` is a server-only service-role client. Public configuration uses `NEXT_PUBLIC_SUPABASE_*`; service credentials use `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`.
- Vercel-related `.vercelignore` and Next configuration exist, but deployed settings are unverified. No `vercel.json` or GitHub workflows were found. `/api/refresh-instagram-token` is bearer protected by `CRON_SECRET`; no repository cron schedule was found.

## Product data flow and identity

`public.items` → `v_storefront_products` / `storefront_product_page` RPC → `lib/storefront-data.ts` → `lib/catalog.ts` → product pages and checkout. The legacy `v_web_products` view is defined in `20260914_web_catalog.sql` and remains a fallback in catalogue reads. Its actual deployed presence is unverified. Optimized definitions are in `20261012_storefront_products.sql` and `20261015_storefront_print_name.sql`.

The existing item UUID is the internal product identity. `items.name` maps to design number; `items.code` is a separate item code. Despite its name, the application property `CatalogProduct.itemCode` contains the design number; view field `item_code` represents the separate master code. Slugs and titles are presentation values and are not guaranteed unique across companies. Subject, item group and item category are separate classification fields (`lib/catalog.ts`, `lib/admin/item-fields.ts`). Base item/company/price-table creation DDL is absent from this repository; deployment must verify the UUID key contract before adding foreign keys.

Images are existing item image/gallery URLs, including Supabase public storage (`lib/admin/item-photo.ts`, `lib/admin/item-gallery.ts`, `lib/catalog.ts`); do not copy media into channel storage. Product URLs use the canonical site URL and `/products/{slug}` (`lib/site-config.ts`, `app/products/[slug]/page.tsx`). Gallery order and SEO image filtering are implemented in `lib/catalog.ts` and `lib/seo-images.ts`.

## Pricing, GST, MOQ and availability

- `lib/catalog-pricing.ts` resolves Selling price revisions, including eligible Draft rows, with preferred price-list/website-price/PL0001 precedence. Missing website price remains unpriced; MRP/rate is separate. The optimized SQL also resolves price selection. Check both paths against live data before later publishing.
- `lib/product-quantity.ts` calculates MOQ and increments by subject/group/name: wedding boxes 25/25; envelopes 50/50; other products 50/25. Master `min_order_qty` and `order_multiple` are exposed but are not the checkout rule source.
- Displayed prices are per-piece prices; minimum merchandise cost is unit price × applicable MOQ. Product copy and structured data explicitly describe tax-inclusive prices and additional printing charges. Checkout adds shipping and does not add GST separately. Source price-entry compliance with that convention requires accounting confirmation.
- Product structured data uses the unit Offer price with MOQ information, while the minimum payable merchandise total is higher. Merchant/landing-page minimum-price consistency is a material risk requiring product-specific verification. No prices are changed in Phase 1.
- Google's [price specification](https://support.google.com/merchants/answer/6324371?hl=en-gb) requires the price of the minimum quantity available to purchase when single units cannot be bought. Landing pages may clearly present MOQ plus unit price. The [product specification](https://support.google.com/merchants/answer/7052112) requires GST/VAT-inclusive submitted prices outside the US/Canada, including India. These are Merchant submission rules, not a verification of the business's tax accounting. Actual Merchant values remain unverified.
- Nonpositive/missing-price products are price-on-request and cannot be treated as purchasable offers. Stock status is carried through catalogue models but is not consistently enforced by purchase flows; do not infer `in_stock` from publication or positive price.
- `lib/reseller.ts` contains legacy ERPNext referral-pricing code. ERPNext is discontinued per the brief. It is neither reused nor extended; removal is a separate existing-system decision. Referral-cookie pricing can create landing-page/merchant price differences.
- Eligible Draft Selling rows can affect live pricing, and effective-date filtering checks expiration but does not exclude future effective-from revisions. `lib/cart-shipping.ts` adds ₹50 to courier shipping quotes. These existing behaviors require review before later publishing, not changes in Phase 1.

## SEO and existing Merchant discovery

`app/products/[slug]/page.tsx`, `components/seo/JsonLd.tsx`, `lib/seo.ts`, `lib/seo-images.ts`, `lib/business-schema.ts`, `app/sitemap.ts`, `app/robots.ts` and `app/llms.txt/route.ts` implement canonical metadata, Product/business/breadcrumb data and product/image discovery. Repository searches found no XML/CSV Merchant feed, Merchant API client, scheduled Merchant feed, Merchant verification meta or Merchant automatic-discovery configuration. Analytics/Ads tags in `lib/google-tag.ts` are not a Merchant integration. Merchant account feeds, website claim, automatic discovery, existing identities and destinations require account access to verify.

## Critical security findings

`app/admin/layout.tsx` only sets noindex. Middleware refreshes sessions and excludes APIs; neither is an authorization boundary. Existing item/blog mutations rely on Origin checks, which are not authentication (`app/api/admin/items/route.ts`, `app/api/admin/blogs/route.ts`, import/media routes). Existing orders, contact-enquiries, order-help and printing-file reads use service-role access without verified admin authorization. Existing enquiry tests even assert the absence of an admin-auth dependency. These are critical pre-existing exposures.

`lib/admin-auth.ts` provides a suitable existing boundary: Supabase `auth.getUser()`, followed by trusted `app_metadata.role === "admin"` or server-only `ADMIN_USER_IDS`. User-editable metadata is not trusted. There is no separate marketing role. New channel pages and every channel API must invoke this guard before data access; new tables must revoke anon/authenticated access and enable RLS. Existing migration policies are evidence of intended policy, not proof of production RLS.

**Decision:** proceed with an isolated, disabled-by-default, read-only foundation. Do not change global authentication in this branch. Before production enablement, approve and implement a separate remediation of all existing admin pages/APIs, provision staff roles, review base-table/storage policies and inspect access logs. That significant change requires the user's approval under section 6.3 of the brief.

## Google API research

Official stable API is **v1**; use separate `accounts/v1`, `datasources/v1` and `products/v1` resource paths. Product fields live under `productAttributes`; destination/country eligibility and item-level issues are embedded under `productStatus`. Preserve the full returned product resource name; identifiers include account, content language, feed label, offer ID and legacy-local distinctions.

Runtime service-account OAuth uses `https://www.googleapis.com/auth/content`; it is not a read-only scope. Use Merchant Center Read-only membership where supported and enforce GET-only Merchant calls in application code. One-time Cloud-project registration requires a Merchant admin and verified website; keep it outside the runtime application. See [Merchant API](https://developers.google.com/merchant/api), [products reference](https://developers.google.com/merchant/api/reference/rest/products_v1/accounts.products), [registration](https://developers.google.com/merchant/api/guides/quickstart/registration), [authorization](https://developers.google.com/merchant/api/guides/authorization/access-your-account), [permissions](https://support.google.com/merchants/answer/12160472), [quota guidance](https://developers.google.com/merchant/api/guides/quotas-limits/quotas), and [error handling](https://developers.google.com/merchant/api/guides/error-handling).

Follow opaque page tokens until absent; a short page is not completion. Quotas are account/group-specific. Bound page sizes, total run time and retries; retry transient network/5xx/minute-rate failures with backoff, respect Retry-After, and stop on daily quotas/auth failures. Preserve the previous complete snapshot on incomplete retrieval.

## Safe Phase 1 scope and remaining boundaries

Build protected dashboard/listing, server-only GET adapter, deterministic identity matching, mock fixtures, bounded reconciliation, service-only migrations and local tests. No AI, remote product writes, production cron, migration application, live synchronization, push, merge or deployment. Merchant client credentials, account ID, developer registration and access roles are prerequisites for later authorized verification. Live account totals/prices, production policy state and hosting runtime limits remain unverified.

Baseline checks before implementation: `npm test` 266 passed; `npx tsc --noEmit --incremental false` passed; `npm run lint` passed with two existing `<img>` warnings in InstagramReels and WeddingBoxesEditorial. `next.config.js` already skips lint/type checks during build, so independent checks remain mandatory.

Pre-existing changes preserved: `components/ProductGallery.tsx`, `components/ProductGalleryVideo.tsx`, `components/ProductVideoThumbnail.tsx`, and untracked `tests/product-media-loading.test.cjs`. No resets, overwrites or discarded changes.
