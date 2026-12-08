# Product enquiry chat on Netlify

The storefront's **Ask about our products** widget uses the existing Make AI
Agent through the same-origin Next.js App Router endpoint
`/api/enquiry/chat`. It is disabled unless the server environment explicitly
sets `ENQUIRY_CHAT_ENABLED=true`. The existing `/api/enquiry/catalogue` endpoint
and its Make catalogue connection are unchanged.

## Deployment compatibility

The supplied Netlify build log confirms Next.js 15 App Router, `npm run build`,
the `.next` publish directory, and Next.js Runtime v5.16.10
(`@netlify/plugin-nextjs`). Build command, publish directory and adapter remain
configured in Netlify. The checked-in `netlify.toml` contains only a narrow
secret-scanning exception for the nonsecret timeout setting; it does not
override the site's build, adapter, redirects, or domain settings.

Netlify's automatic OpenNext adapter supports App Router route handlers in a
serverless function. This chat uses that supported synchronous Node.js route;
it does not require another proxy, a background function, or a deployment
runtime configuration change. Confirm the successful build log identifies the Next.js
adapter when testing a preview. See [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/).

The Make timeout defaults to 25 seconds and cannot be configured higher than
25 seconds. Request-body reading is bounded to 3 seconds, guard acquisition to
4 seconds, and lock release to 3 seconds: at most 35 seconds of these waits,
leaving headroom within Netlify's documented 60-second synchronous function
limit. The route declares a 45-second budget, but its own deadlines enforce
these waits; the declaration does not change Netlify's platform limit. See
[Netlify function limits](https://docs.netlify.com/build/functions/configuration/).

## Environment variables

In Netlify, open **Project configuration > Environment variables**. Configure
the following for each intended deploy context. The first six variables are
server-only and must be available to **Functions**. If your plan offers scope
selection, use Functions for these chat variables; otherwise keep them in the
server environment without a public prefix. Do not put secret values in
`netlify.toml`, Git, client components, or `NEXT_PUBLIC_*` variables.

Only `MAKE_ENQUIRY_WEBHOOK_URL`, `MAKE_ENQUIRY_WEBHOOK_API_KEY` and
`ENQUIRY_SESSION_SECRET` are secrets among the six chat variables. The enabled
flag, daily limit and timeout are ordinary server configuration; do not mark
them as **Contains secret values**. Keep all credential entries in the committed
`.env.example` blank. Next.js reads ignored `.env.local` for local credentials;
editing `.env.example` does not configure the deployed chat.

| Variable                       | Value / purpose                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `ENQUIRY_CHAT_ENABLED`         | `false` initially; only the exact value `true` enables the widget and chat operations.                                           |
| `MAKE_ENQUIRY_WEBHOOK_URL`     | The working Make webhook's HTTPS URL. Treat the full URL as private.                                                             |
| `MAKE_ENQUIRY_WEBHOOK_API_KEY` | The Make webhook API key, sent only in the server's `x-make-apikey` header.                                                      |
| `ENQUIRY_SESSION_SECRET`       | A new, high-entropy secret generated from at least 32 random bytes. Keep stable across function instances and deploys.           |
| `ENQUIRY_CHAT_DAILY_LIMIT`     | Integer from `0` to `1000000`; default `200` admitted requests per UTC day across this Supabase database. `0` blocks Make calls. |
| `ENQUIRY_CHAT_TIMEOUT_MS`      | Integer from `1000` to `25000`; default `25000`. Includes reading the Make response body.                                        |
| `NEXT_PUBLIC_SUPABASE_URL`     | Existing Supabase project URL. Keep its existing build/runtime availability; ensure Functions can read it. This URL is public.   |
| `SUPABASE_SECRET_KEY`          | Existing server-only Supabase secret key with service-role access. Must include Functions scope.                                 |
| `SUPABASE_SERVICE_ROLE_KEY`    | Supported alternative to `SUPABASE_SECRET_KEY`; configure one server credential, not both.                                       |

Generate the session secret privately with a password manager or a cryptographic
random generator and save it directly into Netlify. Do not use the placeholder
in `.env.example`. Rotating the secret invalidates existing chat cookies and
changes the hashed client identifiers, so do not rotate it as a rate-limit reset.

The browser receives only the boolean feature state from an uncached GET. No
public chat flag or Make credential is required. `NEXT_PUBLIC_CHATBOT_ENABLED`,
`GEMINI_API_KEY`, `GEMINI_MODEL`, and `CHATBOT_DAILY_LIMIT` belong to the preserved
legacy Gemini implementation and do not configure this widget.

Netlify snapshots function environment values when deploying. Create a new
deploy after changing credentials, limits, timeout, or the feature flag. Keep
production `false` while setting a separate Deploy Preview context to `true`
for testing. Use test Make/Supabase resources in previews when available;
previews pointing to the production database share its daily allowance.
See [function environment variables](https://docs.netlify.com/build/functions/environment-variables/)
and [environment variable contexts](https://docs.netlify.com/build/environment-variables/overview/).

### If Netlify blocks the build during secret scanning

The reported failure occurred after Next.js compilation and function packaging
succeeded. Netlify detected the three chat credentials in `.env.example`, plus
the ordinary timeout value `25000` in source and documentation.

The example now contains blank credential entries. `netlify.toml` sets
`SECRETS_SCAN_OMIT_KEYS` to **only** `ENQUIRY_CHAT_TIMEOUT_MS`, so that numeric
configuration does not trigger false positives if it was marked secret in the
dashboard. Make credentials and the signing secret remain scanned. Do not
disable secret scanning or exclude the whole example file. See
[Netlify secret-scanning configuration](https://docs.netlify.com/build/environment-variables/secrets-controller/).

Because the credentials were committed, removing them from the current file
does not invalidate copies in Git history. Replace the private Make webhook URL
and API key, generate a new session secret, and update Netlify Functions and
ignored local configuration before redeploying. This signs out existing chat
sessions. Keep the catalogue tool and synchronous plain-text response contract
when replacing the Make webhook. Commit the sanitized example and Netlify
configuration, then use the existing deployment workflow. No credentials are
rotated and no deployment is triggered by this repository change itself.

## Required Supabase setup

Before enabling any deployed chat, apply
[`20261207_enquiry_chat_guards.sql`](../supabase/migrations/20261207_enquiry_chat_guards.sql)
to the existing Supabase database using the project's normal migration process
or the Supabase SQL editor. Apply it to preview/test databases too. No new
database provider is required.

The migration adds durable counters and expiring locks, with row-level security
and service-role-only RPC access. Browser anon/authenticated users cannot read
or mutate the guard tables or execute the guard functions. The route reuses
`lib/supabase/admin.ts`. Missing migration, unavailable database, invalid guard
response, or missing service credentials prevents a Make request.

| Guard                     | Limit                                                 |
| ------------------------- | ----------------------------------------------------- |
| Signed session            | 6 admitted requests per fixed minute; 40 per UTC day  |
| Client connection         | 12 admitted requests per fixed minute; 80 per UTC day |
| Global database allowance | `ENQUIRY_CHAT_DAILY_LIMIT` per UTC day; default 200   |
| In-flight session lock    | One admitted call; lease expires after 120 seconds    |

All checks and counter reservations happen atomically in Postgres, so separate
serverless instances share the same limits. Admitted attempts consume allowance
even if Make fails; they are not refunded or retried automatically. Fixed minute
windows can allow traffic on both sides of a minute boundary. A busy session is
rejected before another paid call is admitted. Token-checked lock release cannot
release a newer request's lease, and an expired lease permits recovery after a
crashed function. Old guard metadata is cleaned up during later acquisitions.
If Make times out, the network outcome is uncertain, or it returns empty text
or `Accepted`, the lease remains until expiry because Make may still be working.
If the release operation fails, the lease also expires automatically.

Client limits use a keyed hash of the Netlify connecting-IP header, not raw IP
addresses. The same network can therefore share a client allowance. Netlify
staff identify `x-nf-client-connection-ip` as the supported connecting-IP header
for Functions in their [header announcement](https://answers.netlify.com/t/upcoming-change-stripping-exposed-netlify-headers-from-function-and-proxy-requests/52665).
Do not substitute browser-controlled `x-forwarded-for` values. Requests without
a valid trusted client address share the fallback bucket; local development
therefore has a shared client allowance. If another proxy sits before Netlify,
confirm how its connections affect this limit in the preview.
The route recognizes Netlify through its reserved `SITE_ID` and `SITE_NAME`
runtime variables; the build-time `NETLIFY` variable is not required in Functions.

These are **request controls, not an exact monetary spending cap**. A single Make
request may execute multiple paid operations, costs can vary, and a timed-out
request may continue running or billing in Make. Clearing cookies creates a new
session but does not reset the client or global allowance. Configure appropriate
Make account/scenario limits and monitor usage separately. Concurrent deployments
sharing a database should use the same global cap; do not use production data
with a larger preview cap.

## Make contract and session behavior

The browser sends only `{ "message": "..." }`. The server validates a nonempty
message of at most 2,000 Unicode code points, creates a random conversation ID, signs it
with `ENQUIRY_SESSION_SECRET`, and retains it in a 24-hour HttpOnly cookie with
SameSite=Lax and Secure in production, scoped to `/api/enquiry/chat`. The cookie
is named `bi_enquiry_session`. The browser cannot choose a conversation ID.
Messages in the same session reuse the ID; separate browser sessions have
different IDs. **New conversation** requests a server-generated replacement
cookie. Display history is kept in memory, without localStorage chat transcripts.
POST and DELETE require an `Origin` header matching the request URL's origin;
cross-origin requests are rejected. Browsers supply this header automatically.
Manual HTTP/curl tests must include it and retain the returned cookie between
messages. A reset neither calls Make nor consumes the Make request allowance.

For each admitted message, the server sends exactly one request:

```text
POST <private Make webhook URL>
Content-Type: application/json
x-make-apikey: <private API key>

{"message":"...","conversationId":"<server-generated ID>"}
```

The working Make scenario must return the agent's completed answer as **plain
text**, using its existing synchronous response step. The server reads text and
returns `{ "reply": "..." }` to the browser. An empty or whitespace-only answer,
the exact trimmed text `Accepted`, unsuccessful HTTP status, or timeout produces
a helpful unavailable error. Internal errors and credentials are not returned.
The app makes no automatic retry or fallback AI call.

Keep the existing Make agent and its catalogue tool. Its instructions should
remain focused on product enquiries and refer customers to `/contact` or the
existing consultation flow when a person is needed. The widget is labelled AI
and explains that a conversation does not submit an enquiry. Neither the agent
nor UI should claim an enquiry was submitted unless an actual submission action
has succeeded. The chat endpoint itself does not submit an enquiry.

Replies render as safe text with HTTPS links; raw HTML cannot execute. API
responses are uncached. The website does not log full conversations or
credentials, and guard rows contain only identifiers/counters/lease metadata.
Make still receives messages and owns its own execution-history and retention
settings; configure those separately.

## Test, then enable

1. Run the mocked integration and existing catalogue tests without contacting
   Make:

   ```text
   node --test tests/enquiry-chat*.test.cjs
   node --test tests/enquiry-catalogue.test.cjs tests/enquiry-catalogue-rate-limit.test.cjs
   npm test
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

   The guard suite also supports an isolated real SQL check through PGlite,
   without connecting to the deployed database. Its SQL tests skip unless the
   package path is configured. To run them on Windows without changing project
   dependencies:

   ```powershell
   $chatTestDirectory = Join-Path $env:TEMP 'beyond-enquiry-db-test'
   npm install --prefix $chatTestDirectory --no-save --package-lock=false @electric-sql/pglite
   $env:ENQUIRY_CHAT_PGLITE_PATH = Join-Path $chatTestDirectory 'node_modules/@electric-sql/pglite'
   node --test tests/enquiry-chat-guard.test.cjs
   Remove-Item Env:ENQUIRY_CHAT_PGLITE_PATH
   ```

2. For local live testing, put private values in ignored `.env.local`, apply the
   migration to a test database, set the flag to `true`, and run `npm run dev`.
   Live sends consume Make operations. Use a browser to retain the session cookie.

3. Through the existing Netlify workflow, create a Deploy Preview with Functions
   variables configured and the flag `true` only for that context. Keep production
   `false`. Check the build log for the Next.js adapter. This implementation does
   not deploy or alter dashboard settings automatically.

4. Open the preview on mobile and desktop. Send a product question, then a
   follow-up. Verify Make receives the same conversation ID for both. Use a
   separate private browser session to verify a different ID. Test **New
   conversation** and verify its next question uses a new ID. Confirm the cookie
   is HttpOnly, Secure on HTTPS, and SameSite=Lax, and that the browser sees no
   webhook URL, API key, signing secret, or client-chosen conversation ID.

5. Verify duplicate sending and reset are disabled during a pending request,
   the human contact link works, invalid/overlength messages do not invoke Make,
   and safe HTTPS links work while HTML is displayed inertly. Exercise timeout,
   non-2xx, empty text, and `Accepted` with mocked tests or a test scenario.
   Check that each user action triggers at most one Make request.

6. In a test database/context, temporarily use a small daily cap and confirm
   further requests are denied; verify a parallel same-session request is denied
   while the first holds its lease. Restore the intended values and redeploy.
   Verify `/api/enquiry/catalogue?q=pastel%20blue&limit=5` still works.

7. After preview acceptance, configure the production Functions values, apply the
   migration there, set `ENQUIRY_CHAT_ENABLED=true`, and redeploy using the existing
   Netlify workflow. Confirm `GET /api/enquiry/chat` returns `{ "enabled": true }`
   and the launcher appears. To hide and disable it again, set the flag to `false`
   and redeploy. Existing deployments retain their earlier environment values.
