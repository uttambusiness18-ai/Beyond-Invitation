# Channel management architecture

## Boundaries

```mermaid
flowchart LR
  UI[Existing admin: Channel Management] --> AUTH[Verified server admin guard]
  AUTH --> READ[Read snapshots and filter products]
  AUTH --> SYNC[Explicitly enabled bounded retrieval]
  MASTER[Existing items and catalogue views] --> MATCH[Deterministic identity matching]
  SYNC --> ADAPTER[Google Merchant v1 GET adapter]
  ADAPTER --> GOOGLE[Google Merchant API]
  SYNC --> MATCH
  MATCH --> DB[(Separate channel tables)]
  READ --> DB
  MASTER --> STORE[Storefront and checkout]
```

The item master remains authoritative for internal identity and website content/prices. Google remains authoritative for retrieved Merchant content, destination eligibility and issues. The channel database contains account metadata, complete snapshots, mappings and retrieval history only. Channel failures have no storefront or checkout callers and must never revalidate or alter catalogue/pricing data.

## Module responsibilities

- `lib/channels/core/`: shared snapshot and adapter contracts, sufficient for later channel adapters without a general workflow framework.
- `lib/channels/google-merchant/`: configuration/authentication, GET-only client, normalization, deterministic matching, mock adapter, repository and bounded synchronization.
- `app/admin/channels/google-merchant/`: independently guarded page using existing CSS and admin navigation.
- `app/api/admin/channels/google-merchant/`: independently guarded reads and explicitly enabled retrieval. Errors are sanitized; all responses are private/no-store.
- `supabase/migrations/`: reviewed but unapplied service-only schema and atomic publication of complete snapshots.

Full product resource name plus account is the external identity. Preserve offer ID, language, feed label and legacy-local indicator rather than reconstructing or changing Google IDs. Phase 1 uses exact canonical URL matching by default. The pure matcher supports explicit UUID/design-number conventions for future verified feeds; runtime does not assume either convention. Conflicting or duplicate candidates stay ambiguous. Titles and fuzzy similarity never create mappings. Previous exact-identity mappings are retained as reviewable evidence; unavailable catalogue records are surfaced for review. There is no human-confirmed mapping workflow yet.

## Database proposal

Use `channel_accounts`, `channel_sync_runs`, `merchant_products` and `channel_product_mappings`. Store product issues and eligibility arrays in each product snapshot as JSON to preserve destination/country detail without an unnecessary fifth table in Phase 1. Foreign keys target the existing item UUID, not a duplicated master. Unique account/resource constraints prevent duplicates. RLS and revoked public grants restrict access to the server service role.

Retrieval stages a bounded complete result before transactionally publishing it. A failed, timed-out, truncated or repeated-token run cannot replace valid snapshots or mark products missing. Serialize runs per account and recover stale leases. Only a complete reconciliation can mark previously seen products missing. No scheduler is enabled; initial bounded limits are documented instead of implying unlimited catalogue support.

## Security and operations

Use the existing verified admin helper for both the page and every API route. Never inherit trust from the public admin layout. Keep secrets server-only, never serialize credential objects or Google error bodies, and request the narrowest Merchant membership (Read-only) available. OAuth scope is broad, but the adapter exposes no product mutation methods. Google OAuth token exchange is the only external POST, and does not mutate products.

Disabled is the default mode. Explicit mock mode is rejected in production and never writes synthetic data to a database. Mock testing uses injected authentication; the application keeps its real admin guard. Development requires a non-production Supabase auth project for browser access, while automated tests need no credentials. Live retrieval also requires an explicit server-side enable flag; no run is executed during implementation.

Critical existing public-admin vulnerabilities block production enablement until separately reviewed/remediated. This module does not retrofit those unrelated endpoints.

## Future phases

After secured, authorized staging verification: resumable scheduling/queue, manual mapping review, richer diagnostics and approval-controlled editing. Later AI suggestions must be separate from authoritative product facts and website content, with configurable providers, strict structured output, evidence, human approval, manual batch import/export and Google AI disclosure metadata. Never invent specifications, materials, GTINs, prices or availability. No ERPNext integration is planned.
