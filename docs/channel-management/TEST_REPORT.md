# Phase 2 implementation and test report

28 November 2026. Branch: `feature/channel-management-phase-2`.

The Product Manager is implemented at `/admin/channels/google-merchant`. The owner's revised scope cancels Phase 1A/global admin hardening. The dashboard page and browser-local file workspace require no login in development or production. Anonymous GET responses contain an empty workspace; server account data and retrieval retain the existing guard. User-authorized developer registration and read-only retrieval succeeded: 53 products and 1 data source were saved locally and opened in the browser. No production deployment, production migration, database writes or Google product modifications were performed.

## Completed

- Spreadsheet-style product table with thumbnails, identities, descriptions, prices, availability, categories/types, eligibility, issues and draft status. Search, six filters, sorting, column visibility, pagination and selection across pages are available. Table rendering is limited to 20/50/100 rows.
- Nineteen editable Merchant attributes with current/proposed comparison, changed fields, validation, timestamps, save, discard and reset. Unknown identifiers/specifications stay unknown. Stale drafts require review.
- Bulk find/replace, title prefix/suffix, attribute assignment, optional clearing and draft reset. A preview shows affected/unchanged/rejected counts before an atomic draft save.
- CSV and Excel export/import using existing dependencies. Exact identity/current-value checks reject unknown, duplicate, conflicting and stale rows. Accepted and rejected changes are previewed. Imports do not create products or write website data.
- Account- and mode-scoped IndexedDB draft storage, honest storage-failure messages, unsaved-edit confirmation and preview invalidation. Exports provide a portable backup; browser drafts are not shared between devices.
- Read-only local Merchant API v1 retrieval CLI with explicit live opt-in, complete pagination and bounded output. Its JSON snapshot can be opened locally with **Open retrieval file** and remembered in a separate IndexedDB database. **Refresh snapshot** preserves imported data, and remembered-data restoration does not depend on a successful or timely server workspace response. Only the separate **Forget imported snapshot** action under retrieval details clears the saved import, after confirmation; drafts remain. Refresh and reload do not contact Google. Storage failures are reported without claiming persistence.

## Main files

| Area | Files |
| --- | --- |
| UI | `components/admin/GoogleMerchantDashboard.tsx`, `GoogleMerchantDashboard.module.css`, `GoogleMerchantEditors.tsx` |
| Drafts and transfer | `lib/channels/google-merchant/{drafts,draft-store,transfer,snapshot-import,snapshot-store}.ts` |
| Phase 1 extensions | `lib/channels/core/types.ts`; `lib/channels/google-merchant/{mapper,mock,sync,access,local-workspace}.ts`; public channel page and guarded data/retrieval APIs; exact Merchant-page exception in `middleware.ts` |
| CLI and SQL validation | `scripts/merchant-retrieve.cjs`, `merchant-runtime.cjs`, `check-merchant-migration.cjs` |
| Configuration and checks | `.env.example`, `.gitignore`, `tests/channels/{cli,dashboard,drafts,local-workspace,snapshot-store,transfer}.test.cjs`, this report and `GOOGLE_MERCHANT_SETUP.md` |

The existing admin navigation additions and Phase 1 channel files remain. User product-gallery edits and all 26 tracked test/helper deletions were preserved. Package dependencies/lockfile, existing admin authentication, checkout, pricing, GST and MOQ code were not changed for Phase 2.

## Verification

| Check | Result |
| --- | --- |
| Final `npm test` | **123 passed**, 0 failed |
| `npx tsc --noEmit --incremental false` after build | Passed, exit 0 |
| `npm run lint` | Passed with two existing image warnings |
| `npm run build` | Passed, 40 static pages generated; Merchant page and APIs dynamic |
| Anonymous HTTP, existing development server | Page 200 without redirect; API 200 with empty file workspace |
| Anonymous HTTP, compiled production server and public Host header | Page 200 without redirect; API 200 with null-only snapshot/private-no-store; privileged retrieval POST 401. Google retrieval disabled for this check. |
| Actual migration in isolated PGlite 0.6.1 / PostgreSQL 19 WASM | **10 checks passed** |
| Actual draft adapter with temporary fake-indexeddb 6.2.8 | **10 checks passed** |
| User-authorized live Merchant CLI retrieval | **53 products, 1 data source**, complete at `2026-11-28T08:43:16.458Z`; local JSON only |
| Mapping against existing public catalogue | **53 matched, 0 unmatched, 0 ambiguous**, from **814 published identities**; all non-mapping snapshot values preserved |
| Native browser import and refresh | Real retrieval opened without dashboard login and restored after refresh from browser storage; no Google refresh |
| Refresh-loss correction, native Chrome | After reopening the existing JSON, **Refresh snapshot**, Ctrl+R and Ctrl+Shift+R each retained all **53 products** on the same localhost origin/profile; startup displayed Loading… then restored data |
| `git diff --check` | Passed |

Final suites: access 14, client 18, mapper 9, sync 16, CLI 6, local workspace 5, dashboard 28, drafts 10, transfer 12 and snapshot store 5: **123 tests passed**. Tests execute actual TS/React modules with isolated dependencies. UI tests cover individual editing/validation, discard, bulk preview and save across pages, filtering, sorting, columns, import previews, unsaved edits and storage failures. Public-workspace tests open a complete retrieval file and save a draft without another HTTP request. Snapshot-persistence tests cover non-destructive refresh, restoration despite failed or delayed API responses, available configured-data priority, explicit forget without deleting drafts, storage failures, cancellation and obsolete asynchronous results. Startup loading feedback is also covered. Production/public page and middleware tests verify no authentication call; API tests verify anonymous/non-admin/unavailable-auth responses contain no account data and privileged retrieval remains guarded. Retrieval tests include thousands of products, pagination, failures and identity matching; CSV/Excel tests include round trips, formula handling and invalid identities. Error classification tests cover API enablement, developer registration and account permission failures, including Google's HTTP 401 permission response, without exposing provider details or credentials.

The database check executes the existing migration with stub application tables and roles, then exercises RLS/grants, read contracts, leases, complete/idempotent publication, rollback, invalid accounts/duplicates, missing reconciliation and identity bounds. No additional database table or migration is required for local drafts. This does not verify deployed Supabase, PostgREST or simultaneous connections. Staging validation remains necessary before using the optional database path in production.

The fake-indexeddb draft checks cover reload persistence, account/mock isolation, atomic save/reset, invalid batches, unknown fields and a simulated quota-error rollback. These remain API simulations, and real browser quota exhaustion was not tested. Separately, the native browser check verified actual imported-snapshot persistence across a page refresh. Snapshot storage uses its own database, so forgetting a retrieval does not erase saved drafts. Neither validation package was added to app dependencies.

The existing image warnings are in `components/InstagramReels.tsx:157` and `components/WeddingBoxesEditorial.tsx:61`. Next's existing build configuration skips its bundled lint/type checks, so both were run independently. The temporary production test server was stopped after verification; the owner's existing development server remains running.

## Connection and remaining checks

Follow [GOOGLE_MERCHANT_SETUP.md](GOOGLE_MERCHANT_SETUP.md) for exact local commands, Merchant ID, Cloud project/API enablement, one-time developer registration, read-only service-account membership, environment variables and the authorized retrieval command. No account credentials are needed to try mock editing/import/export.

- Connection checks on 28 November 2026 progressed from `SERVICE_DISABLED` through `PERMISSION_DENIED_ACCOUNTS` and `GCP_NOT_REGISTERED`. After enabling Merchant API and adding the service account, the owner explicitly authorized registration of project `beyond-invitation-508806` with Merchant account `5898273309`, using `Digi@khushionline.net` as the human developer contact. That one-time registration succeeded. The local invalid mode `enabled` was corrected to `live`; credentials were not changed. The service account's temporary Merchant Admin role has **not yet been reduced**; returning it to Read-only remains an owner action.
- The subsequent GET-only CLI retrieval saved `.merchant-local/account-snapshot.json` with **53 products and 1 data source** at **2026-11-28T08:43:16.458Z (2:13 pm IST)**. Existing public `http://127.0.0.1:3000/api/catalog/browse` reads supplied **814 identities across 34 pages**, saved to `.merchant-local/identities.json`. Canonical URLs were based on the site's public sitemap origin. The shared mapper matched all 53 products by exact product URL and modified only mapping fields; retrieved values and timestamps were checked unchanged. The original retrieval is backed up at `.merchant-local/account-snapshot.before-identity-mapping.json`.
- Native browser verification opened the real retrieval in the public dashboard, then refreshed the page and confirmed the snapshot was remembered. Retrieved eligibility totals were **45 disapproved, 5 pending, 3 unknown and 0 approved**; the UI showed **50 products with issues**. This supersedes the earlier browser-provider limitation. ReactDOM/jsdom and local HTTP checks remain complementary coverage. Browser reload restores local data; it does not retrieve newer Google values.
- A subsequent unavailable-after-refresh report was checked in the same `localhost:3000` origin and Chrome profile. The browser's snapshot `imports` store had **zero entries**. Anonymous API requests were healthy HTTP 200 with the expected null-only workspace on both `localhost:3000` and `127.0.0.1:3000`; the only local server was the development instance on port 3000. The prior refresh-position control contained a confirmed-import deletion path, but there is no evidence establishing that the user clicked it. The correction separates non-destructive **Refresh snapshot** from explicit **Forget imported snapshot**, and allows saved-data restoration despite API failures or delays. The existing JSON was reopened, then native Chrome checks verified that the refresh button, Ctrl+R and Ctrl+Shift+R each retained all **53 products**. Startup showed **Loading…** before restoring the snapshot. Independent code review found no blocking concurrency or data-preservation issue: late operations are ignored, failed forgetting retains the open file, and drafts use a separate database.
- The optional database-backed path still needs an approved Supabase staging check before production use. The local CLI and browser drafts do not require Supabase.
- No deployment was made. No global admin authentication or unrelated security remediation was introduced.

Historical baseline: Phase 1 initially ran 266 tests. After external deletions, 259 tracked baseline tests were run in memory from Git without restoring files. Phase 2's final `npm test` result is the **123 channel tests** above, not a rerun of that deleted baseline.
