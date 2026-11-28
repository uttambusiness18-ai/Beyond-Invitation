# Channel database schema

Status: version-controlled proposal, **not applied to any database**. Migration: `supabase/migrations/20261128_channel_management.sql`. No live Merchant retrieval or production data write was performed.

## Prerequisites and scope

The migration assumes existing `public.items(id uuid)`, `auth.users(id uuid)`, the Supabase `anon`, `authenticated`, and `service_role` roles, and `gen_random_uuid()`. The repository does not contain the original item-master DDL. Verify these prerequisites, existing grants/RLS and deployed `v_web_products` shape in an approved staging environment before applying the migration. It does not create a product master, alter product pricing or change existing storefront views.

All four tables enable RLS and revoke table privileges from `PUBLIC`, `anon`, and `authenticated`. They intentionally have no browser-facing RLS policies. Only the server's service role receives table privileges and RPC execution. RPC functions use `SECURITY INVOKER` and an empty search path. Supabase's existing service role must retain its expected RLS bypass; do not grant these functions to browser roles to work around a deployment issue. Application page and API authorization remains mandatory because service-role database access bypasses RLS.

## Tables

| Table | Ownership and keys | Stored information |
| --- | --- | --- |
| `channel_accounts` | UUID primary key; unique `(channel, external_account_id)` | Google account metadata, data-source snapshot, current lease run, last successful retrieval and latest error code. No credentials. |
| `channel_sync_runs` | UUID primary key; account FK; nullable initiating `auth.users` FK (`ON DELETE SET NULL`) | `running`, `complete`, `failed`, or `incomplete`; start, completion and lease expiry; completed product count; safe error code. Partial unique index allows only one running run per account. Audit history cannot block deleting an auth user. |
| `merchant_products` | UUID primary key; unique `(account_id, product_name)` | Latest normalized product JSON, first/last seen timestamps, last run FK and nullable `missing_since`. JSON retains offer ID, language, feed label, legacy-local flag, eligibility by country/destination and issues. |
| `channel_product_mappings` | UUID primary key; unique `(account_id, product_name)`; composite FK to Merchant snapshot; nullable FK to `items.id` | Exact local identity and reviewable matching evidence. Existing mappings are never silently reassigned. Item deletion sets the FK to null so channel metadata cannot block removing an item. Historical evidence remains in JSON and requires review on the next retrieval. |

Issues and destination eligibility are nested in product JSON instead of a fifth issue table. This preserves Google's many-to-many destination/country representation without a separate diagnostics write path. Product JSON is a retrieved snapshot, not a copy of the authoritative internal master. The account plus full product resource name is authoritative external identity; offer IDs alone are not unique across languages/feed labels/accounts.

Account deletion cascades through channel history and snapshots; there is no application endpoint that deletes accounts. Historical mapping evidence and missing products remain stored; no automatic retention cleanup is installed. No account or synthetic data is seeded by the migration.

## RPC contracts

| RPC | Arguments and result | Guarantees |
| --- | --- | --- |
| `begin_merchant_sync` | Account JSON, initiating user UUID → run UUID | Creates missing account metadata; locks the account row; rejects an unexpired running lease; expires stale runs as `incomplete`; acquires a two-minute lease. Existing account metadata is not overwritten. |
| `read_merchant_snapshot` | External account ID → `MerchantSnapshot` JSON | Consistent statement snapshot across account, products and latest run. Products are `null` before any successful run, `[]` after a verified complete empty run. Rejects more than 1,000 current products. |
| `read_merchant_mappings` | External account ID → resource-name keyed mapping JSON | Reads prior exact-identity evidence; rejects more than 10,000 mapping records rather than silently truncating. |
| `read_merchant_identities` | No arguments → identity-only JSON array | Service-only STABLE RPC reads `id, design_no, slug` from `v_web_products` under one statement snapshot. Reads at most 10,001 rows and fails above 10,000, preserving all duplicate URL candidates within the supported catalogue. |
| `publish_merchant_sync` | Run UUID, account JSON, sources JSON, products JSON, deadline → completed snapshot JSON | Locks account, rechecks lease ownership/status/expiry, validates account/resource identity and counts, rejects duplicates, publishes all products and account/source metadata atomically, then completes the run. |
| `fail_merchant_sync` | Run UUID and error code → void | Updates only the owned running run and its account error. A stale owner cannot fail another run. Never updates product snapshots or missing markers. Error codes must match a bounded uppercase identifier pattern. |

`readMerchantSnapshot()` adds a ten-second request timeout. `loadInternalIdentities()` calls `read_merchant_identities()` once, validates UUIDs, nonempty design numbers, canonical slugs and unique row IDs, then builds canonical product URLs in TypeScript. It also rejects responses over 10,000 rows. There is no client OFFSET pagination: concurrent master edits cannot shift page boundaries and hide a duplicate URL candidate from this snapshot. The RPC selects only identity columns; it never imports storefront prices, referral-cookie logic or the pricing engine.

## Publication and failure behavior

The service stages products and data sources in memory, with a total retrieval deadline of 45 seconds, 20 pages per collection, 1,000 products and 100 data sources. Smaller injected limits support tests; limits cannot be raised past these bounds. Repeated page tokens, duplicate resources, wrong-account resources, timeout, exhausted pagination or catalogue-identity failure stop the run before publication.

The production call supplies the configured account ID to `runMerchantSync(adapter, actorId, { accountId })`. The service begins a lease with placeholder account metadata before Google account retrieval, so even authentication/account-read failures are recorded. A failed first run has unavailable products, never fake zero totals. Mock adapters are rejected by the persistence service before database access.

Only `publish_merchant_sync` changes product presence. The single RPC transaction upserts current snapshots, inserts new deterministic mappings without overwriting existing exact-identity mappings, and marks previously present rows missing only after the full input is validated. Complete empty retrieval intentionally marks all prior products missing. Missing products can return in a subsequent complete run and are then made present again. A final deadline/lease check rolls back the entire transaction if publication has run beyond its permitted window.

Failures before publication retain the previous valid products, source metadata and successful timestamp. Error recording is bounded to three seconds and best effort: if storage is unavailable, an abandoned lease is marked incomplete when the next retrieval acquires it. A client losing the successful publication response can report a retrieval error even when the database transaction already committed; the subsequent cached read is authoritative. Timeout and unconfirmed-publication messages instruct the operator to refresh rather than promise the old snapshot survived. `fail_merchant_sync` does not overwrite a completed run. No production cron or synchronization queue is enabled.

## Approved staging verification plan

The automated tests execute actual TypeScript with an injected in-memory repository. Migration checks are static; this is **not** an executed PostgreSQL integration test. Before production approval, apply the migration to a disposable or explicitly approved staging Supabase database and verify:

1. The existing master UUID and Supabase role/function prerequisites; deployed identity view access and row shape; no conflicting channel tables/functions.
2. `anon` and `authenticated` cannot select or mutate any channel table or execute any channel RPC; service-role operations work and authenticated non-admin API access still returns 403.
3. A first account read produces null products; failed first retrieval stays unavailable; complete empty publication returns an empty array and successful timestamp.
4. Two concurrent begins for one account allow one run; a second account can proceed independently. Expired leases become incomplete; the previous owner cannot publish or fail the replacement run.
5. Duplicate resources and wrong-account resources roll back publication. An injected FK/SQL failure halfway through publication preserves the complete old generation.
6. A complete reconciliation alone marks missing products, returning products clear missing markers, and repeated complete runs do not create duplicate records.
7. Readers during publication see either the old complete generation or the new one, with matching account/source metadata. Validate request/response size under the configured Supabase/PostgREST limits with a realistic 1,000-product fixture.
8. Stored safe error codes contain no credentials or raw Google/SQL response bodies. Confirm a deleted item nulls the mapping FK without blocking item deletion, and deleting an auth user nulls the initiating-user FK without deleting audit history.
9. Inspect grants on all six functions and four tables after migration; ensure default privileges do not add unintended roles. Verify identity retrieval preserves duplicate URL candidates while concurrent item changes occur and fails above 10,000 identities.

Application deployment and migration execution both require separate user approval. No staging or production database was used during implementation.

## Rollback

First disable retrieval (`GOOGLE_MERCHANT_ENABLE_RETRIEVAL=false`) and set `GOOGLE_MERCHANT_MODE=disabled`. Redeploy the previously approved application revision if required. Leave the isolated channel tables and snapshots in place; their presence does not affect storefront reads, checkout or existing orders. Wait for any running lease to expire and retain/export channel history for review. Removing tables/functions is an optional, separately approved destructive operation after checking dependencies and backups; no automatic down migration or data deletion is included.
