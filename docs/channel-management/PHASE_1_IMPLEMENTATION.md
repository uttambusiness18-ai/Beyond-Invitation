# Phase 1 implementation report

> Historical Phase 1 report. The owner's Phase 2 instructions cancel Phase 1A/global admin hardening and permit local mock development without login. Current behavior and verification are in [TEST_REPORT.md](TEST_REPORT.md); current connection instructions are in [GOOGLE_MERCHANT_SETUP.md](GOOGLE_MERCHANT_SETUP.md).

28 November 2026. Branch: `feature/channel-management-phase-1`. This is a locally implemented foundation, **not a verified live Merchant integration**.

## 1. Executive summary

Completed repository discovery and an independently protected read-only Google Merchant module inside the existing application. It supports stored product/account/source snapshots, country/destination eligibility, deterministic product matching, bounded retrieval, explicit local mock data and failure-safe publication. Production enablement is blocked pending legacy admin-security remediation, approved database setup and authorized live verification. No AI or ERPNext integration was introduced.

## 2. Verified repository architecture

Next.js 15.5.18 App Router, React 19.2.6, TypeScript, existing Supabase PostgreSQL/Storage and SSR authentication. Existing `items` UUIDs remain the product master. `v_web_products` is defined and used as a fallback; optimized catalogue views/RPCs also exist. Existing CSS modules, admin navigation and verified-admin helper are reused. See [Phase 0 audit](PHASE_0_AUDIT.md) for evidence paths and pricing/MOQ findings.

## 3. Security findings and new boundaries

Pre-existing admin item/blog writes and several customer/order/contact reads lack verified authorization; noindex and Origin checks do not secure them. Broad remediation is deliberately outside this change and requires approval under brief section 6.3. New page and APIs independently verify Supabase user identity and trusted admin role/UUID allowlist before service access. New storage is service-role-only with RLS and revoked browser-role privileges. Merchant methods are fixed-origin GET-only; the only Google POST exchanges an OAuth JWT for a token. Secrets, raw provider errors and data-source fetch credentials are never returned to the browser. No auth bypass exists for mock mode.

## 4. Files created

Application:

- `app/admin/channels/google-merchant/page.tsx`
- `app/api/admin/channels/google-merchant/route.ts`
- `app/api/admin/channels/google-merchant/sync/route.ts`
- `components/admin/GoogleMerchantDashboard.tsx`
- `components/admin/GoogleMerchantDashboard.module.css`
- `lib/channels/core/types.ts`
- `lib/channels/google-merchant/{access,auth,client,config,mapper,mock,repository,service,sync,types}.ts`

Schema/configuration/tests:

- `supabase/migrations/20261128_channel_management.sql`
- `.env.example`
- `tests/channels/{access,client,dashboard,mapper,sync}.test.cjs`
- `tests/channels/helper.cjs`

Documentation:

- `docs/channel-management/PHASE_0_AUDIT.md`
- `docs/channel-management/ARCHITECTURE.md`
- `docs/channel-management/PHASE_1_IMPLEMENTATION.md`
- `docs/channel-management/GOOGLE_MERCHANT_SETUP.md`
- `docs/channel-management/DATABASE_SCHEMA.md`
- `docs/channel-management/TEST_REPORT.md`
- `docs/channel-management/ROADMAP.md`

## 5. Files modified

`.gitignore` gains an exception allowing the placeholder `.env.example` to be tracked. Five existing admin navigation components gain only a Channel Management link/icon: `ItemDashboard.tsx`, `BlogAdminShell.tsx`, `OrderShippingDashboard.tsx`, `OrderHelpDashboard.tsx`, `ContactEnquiriesDashboard.tsx`. Existing product, pricing, checkout, order, catalogue and SEO logic is unchanged by this feature. No package or lockfile changes.

## 6. Database tables proposed

Four tables: `channel_accounts`, `channel_sync_runs`, `merchant_products`, `channel_product_mappings`. Issues remain embedded in normalized product snapshots; no redundant issue table or duplicated product master. Account/full-resource uniqueness, item foreign keys, indices, leases and atomic complete publication are included. See [schema and RPC contracts](DATABASE_SCHEMA.md). Migration remains unapplied.

## 7. API endpoints implemented

| Endpoint | Behavior |
| --- | --- |
| `GET /api/admin/channels/google-merchant` | Verified-admin-only; reads stored live snapshot, explicit mock fixtures or unavailable disabled state. Does not contact Google or write storage. |
| `POST /api/admin/channels/google-merchant/sync` | Verified-admin-only, same-origin JSON confirmation, explicit server retrieval gate; bounded GET retrieval plus atomic local snapshot persistence. No Google mutations. |

Both return private/no-store responses and sanitized failures. Unauthenticated callers receive 401; authenticated non-admin callers receive 403. The page redirects anonymous users to sign-in and renders no Merchant dashboard for denied users.

## 8. Screens and features implemented

`/admin/channels/google-merchant` uses the existing admin palette, typography, sidebar and responsive styling. It shows configuration/snapshot status, account, sources, last run/success/error and unavailable-versus-zero statistics. Approved/disapproved/pending counts intentionally overlap across countries/destinations; unknown eligibility is separate.

The listing supports search, 20-row pagination, eligibility, issue presence, Google category and matched/unmatched/ambiguous filters. Rows include images and a details view for the complete requested product fields, identity dimensions, links, description, price/currency, source, timestamps, issues and destination-country breakdown. Exact product URLs generate reviewable matches; duplicate/conflicting candidates stay ambiguous. Offer-ID conventions remain unverified and are not assumed. Synthetic mode is visibly labeled and rejected in production; it never writes database records.

## 9. Tests executed and actual results

Final `npm test`: **57 passed, 0 failed**. Compiled production HTTP checks confirmed 401 for anonymous GET/POST and 307 to sign-in for the page. See [TEST_REPORT.md](TEST_REPORT.md) for coverage. Initial pre-change baseline: 266 tests passed. After an external process deleted the old tests, the user explicitly requested that deletions remain untouched. All **259 Git-tracked baseline tests passed** when loaded from `HEAD` in memory against the current application source, without restoring files. The seven initial untracked media tests could not be rerun after deletion. New channel tests exercise actual TS modules and ReactDOM interactions with isolated dependencies.

## 10. Build results

Final production build passed (exit 0), generated 40 static pages and recognized the protected dynamic channel page and two API routes. Sequential post-build TypeScript passed (exit 0). Lint passed with only two pre-existing image warnings. Independent checks are required because pre-existing `next.config.js` skips both during build. Details are in [TEST_REPORT.md](TEST_REPORT.md).

## 11. Outstanding issues and limitations

- Critical existing admin authorization exposures must be addressed before production enablement.
- No actual Merchant account permissions, credentials, products, feed identities, totals or price agreement have been verified.
- SQL has been reviewed and tested for static invariants, but not executed against PostgreSQL/Supabase. Local PostgreSQL/Docker tools were unavailable. Concurrency, RLS grants and transaction rollback require approved staging verification.
- Complete retrieval is bounded to 1,000 products, 100 sources, 20 pages per collection and 45 seconds. Matching input is capped at 10,000 existing website identities. Larger datasets fail safely; resumable queueing is future scope.
- A lost publication response can make the HTTP outcome uncertain even if the transaction committed; refresh the saved snapshot. Expired runs are recovered when the next retrieval begins; no scheduler is installed.
- Historical missing products/mappings/runs are retained. Operational retention and manual mapping review are future work.
- Unit-price/MOQ/GST/printing/shipping, Draft/future price revisions, referral pricing and availability need business/account verification before any publishing.
- Browser UI interaction tests run in jsdom; a signed-in real browser/staging smoke test remains pending.

## 12. Required manual Google Cloud configuration

Enable Merchant API in a dedicated Cloud project; complete developer registration from that project using a Merchant admin and human developer contact; provision the runtime service account and server secrets. Registration is not implemented as a runtime mutation. Follow [setup instructions](GOOGLE_MERCHANT_SETUP.md).

## 13. Required Merchant Center permissions

Use Merchant **Read-only** membership for the runtime service account and verify all required GET methods when authorized. One-time project registration requires ADMIN separately. Runtime OAuth requires the broad `auth/content` scope; application code enforces the read-only resource contract regardless of scope breadth.

## 14. Required environment variables

Channel variables: `GOOGLE_MERCHANT_MODE`, `GOOGLE_MERCHANT_ENABLE_RETRIEVAL`, `GOOGLE_MERCHANT_ACCOUNT_ID`, `GOOGLE_MERCHANT_CLIENT_EMAIL`, `GOOGLE_MERCHANT_PRIVATE_KEY`. Existing dependencies: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, server-only `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`, optional `ADMIN_USER_IDS` and `NEXT_PUBLIC_SITE_URL`. The example contains placeholders only. Defaults disable retrieval; mock mode requires no Google credentials or channel database, while browser access still requires development Supabase admin authentication. Automated tests require no credentials.

## 15. Production database migration plan

No production migration is authorized or applied. First verify actual master/auth UUID keys, views, roles and grants; review the migration; apply it only in an approved disposable/staging database; execute the schema document's RLS, rollback, consistent-read and lease-concurrency checklist. Obtain separate production approval, back up relevant schema, apply the exact reviewed migration once, verify privileges and keep retrieval disabled until approved live verification.

## 16. Rollback plan

Disable retrieval, then set channel mode disabled. Roll back the application revision through the normal approved deployment flow if necessary. Retain isolated channel tables and audit history; storefront/checkout have no dependency on them. Table/function removal is an optional destructive operation requiring separate review/approval and backups. No automatic destructive down migration is supplied.

## 17. Git status and diff summary

Work is uncommitted on `feature/channel-management-phase-1`, based on `93e956e`; nothing pushed, merged or deployed. Feature changes add **31 files** and modify **6 existing files**: `.gitignore` plus five navigation components (17 added / 4 replaced lines across those tracked files). Pre-existing media modifications remain in `ProductGallery.tsx`, `ProductGalleryVideo.tsx`, `ProductVideoThumbnail.tsx`. Twenty-six tracked test/helper deletions appeared externally during implementation and remain untouched at the user's request; the previously untracked media test also disappeared. Those deletions are **not feature changes** and were not caused by this implementation. Review/stage feature paths separately from those unrelated changes.

## 18. Recommended next steps

Review this branch and the audit, approve a separate existing-admin security remediation, provision development/staging admin access, and validate the migration in staging. Then complete Google setup and explicitly authorize the first retrieval/database write. Review real matching/eligibility/price results before considering scheduling or editing.

## 19. Phase 2 prerequisites

Secure existing admin routes, validate staging schema/concurrency, verify live account identity/permissions, resolve matching ambiguity and commerce semantics, define operational ownership and add resumable retrieval if scale requires it. Human-approved editing, AI proposals, performance analysis and additional marketplaces are documented in [ROADMAP.md](ROADMAP.md), not implemented.

## 20. Explicit operational confirmation

**No live Google Merchant products were inserted, updated, deleted or published. No live Merchant synchronization ran. No production database migration or retrieved-record write occurred. No push, merge, deployment, production cron or AI integration was performed.**
