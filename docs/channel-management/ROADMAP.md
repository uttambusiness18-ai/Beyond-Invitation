# Roadmap and Phase 2 prerequisites

## Phase 1 boundaries

Audit, protected read-only dashboard/listing, GET-only Google adapter, deterministic URL matching, isolated snapshots, bounded complete retrieval, migration and local tests. No Google mutation, AI API, schedule, production migration or deployment.

## Before Phase 2

1. Approve and remediate existing public admin/customer-data endpoints; verify server auth, roles, RLS and private storage with staging accounts and request-level tests.
2. Review and apply the versioned channel migration in staging; execute transactional/concurrency/RLS checks against PostgreSQL and confirm actual master UUID foreign keys.
3. Complete Cloud developer registration and runtime Read-only account access; authorize first live retrieval and verify API permissions, data sources, quotas and hosting execution limits.
4. Confirm actual Merchant offer-ID conventions, existing mappings, data ownership and product totals. Review ambiguous/unmatched items; add manual, audited mapping decisions before channel edits.
5. Resolve pricing/MOQ/pack/GST/printing/shipping, Draft/future price revisions, availability and referral-pricing discrepancies. Review the legacy ERPNext residue separately; do not introduce it into channel work.
6. Implement resumable retrieval and retention for larger catalogues before production scheduling. Define operational owners, stale-data alerts and recoverable failures.

## Later, separately approved work

- Validation and diagnostics: country/destination-aware errors, actionable checks and issue history.
- Human approval: proposed channel-specific content versions, reviewer identity, before/after differences and rollback history. Website content remains independent.
- Controlled publishing: separate write-capable adapter contract and credentials/permissions review, idempotency, audit trail, explicit approval and canary batches. Read-only Phase 1 methods cannot be repurposed implicitly.
- Scheduling: durable queue, resumable pages, retry budgets, rate limits, mutual exclusion and retention; no production cron in the current phase.
- Performance: official performance/reporting endpoints with validated metrics and attribution, after separate authorization.
- Amazon/Flipkart: independent adapters and channel-owned payloads referencing the same item master; no speculative SDKs or marketplace workflows in Phase 1.

## Future AI engine contract

Consume approved product facts and permitted images; return structured suggestions for classification, Google category, themes, titles, descriptions and attributes with provenance and confidence. Provider selection is configurable behind a narrow proposal interface. Manual batch import/export follows the same schema and validation as API suggestions. Human reviewers approve before channel writes; AI never invents materials, dimensions/specifications, GTINs, prices or availability. Unknown values remain unknown.

Store source facts, model/provider metadata, proposal, validation results, reviewer decision and approved channel revision separately from the website product master. Image analysis cannot establish unsupported physical properties. Preserve Google-required AI image provenance and use structured title/description disclosure where generated content is used; verify current rules at implementation time. [Google AI-generated content requirements](https://support.google.com/merchants/answer/14743464) describe `trained_algorithmic_media` for structured text and IPTC image metadata. No AI provider is integrated in this phase.
