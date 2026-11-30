#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { loadMerchantModule } = require("./merchant-runtime.cjs");

const LIMITS = Object.freeze({ products: 10000, sources: 100, pages: 1000, timeoutMs: 300000, bytes: 50_000_000 });

function problem(code) { return Object.assign(new Error(code), { code }); }

async function collectPages(read, prefix, cap, signal) {
  const values = [], names = new Set(), tokens = new Set();
  let token;
  for (let page = 0; page < LIMITS.pages; page++) {
    signal.throwIfAborted();
    const result = await read(token, signal);
    signal.throwIfAborted();
    if (!result || !Array.isArray(result.values)) throw problem("INVALID_PAGE");
    for (const value of result.values) {
      if (!value || typeof value.name !== "string" || !value.name.startsWith(prefix) || value.name.length <= prefix.length) throw problem("ACCOUNT_MISMATCH");
      if (names.has(value.name)) throw problem("DUPLICATE_IDENTITY");
      names.add(value.name); values.push(value);
      if (values.length > cap) throw problem("RETRIEVAL_LIMIT");
    }
    if (result.nextPageToken === undefined || result.nextPageToken === "") return values;
    if (typeof result.nextPageToken !== "string" || result.nextPageToken.length > 8192 || tokens.has(result.nextPageToken)) throw problem("INVALID_PAGINATION");
    token = result.nextPageToken; tokens.add(token);
  }
  throw problem("INCOMPLETE_RETRIEVAL");
}

function validateIdentities(value) {
  if (!Array.isArray(value) || value.length > LIMITS.products) throw problem("INVALID_IDENTITIES");
  const ids = new Set();
  for (const identity of value) {
    if (!identity || typeof identity.id !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(identity.id) ||
      typeof identity.designNumber !== "string" || !identity.designNumber.trim() || identity.designNumber.length > 200 ||
      typeof identity.url !== "string" || identity.url.length > 4000 || ids.has(identity.id)) throw problem("INVALID_IDENTITIES");
    let url;
    try { url = new URL(identity.url); } catch { throw problem("INVALID_IDENTITIES"); }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !/^\/products\/[^/]+\/?$/.test(url.pathname)) throw problem("INVALID_IDENTITIES");
    ids.add(identity.id);
  }
  return value;
}

/** No database dependency. Complete, bounded, read-only Google retrieval. */
async function retrieveSnapshot(adapter, { accountId, identities = [], signal = AbortSignal.timeout(LIMITS.timeoutMs), maxProducts = LIMITS.products } = {}) {
  if (adapter.mode !== "live" || !/^\d{1,30}$/.test(accountId || "")) throw problem("LIVE_ACCOUNT_REQUIRED");
  if (!Number.isInteger(maxProducts) || maxProducts < 1 || maxProducts > LIMITS.products) throw problem("INVALID_LIMIT");
  validateIdentities(identities);
  const { matchMerchantProduct, indexMerchantIdentities } = loadMerchantModule("lib/channels/google-merchant/mapper.ts");
  const identityIndex = indexMerchantIdentities(identities);
  const startedAt = new Date().toISOString();
  const account = await adapter.getAccount(signal);
  if (account.accountId !== accountId || account.name !== `accounts/${accountId}`) throw problem("ACCOUNT_MISMATCH");
  const dataSources = await collectPages(adapter.listDataSources.bind(adapter), `${account.name}/dataSources/`, LIMITS.sources, signal);
  const products = await collectPages(adapter.listProducts.bind(adapter), `${account.name}/products/`, maxProducts, signal);
  for (const product of products) product.mapping = matchMerchantProduct(product, identityIndex);
  signal.throwIfAborted();
  const completedAt = new Date().toISOString();
  return {
    format: "beyond-invitation-merchant-snapshot", version: 1, mode: "live",
    snapshot: { account, dataSources, products, lastSuccessAt: completedAt, lastError: null, lastRun: { status: "complete", startedAt, completedAt } },
  };
}

function parseArguments(args) {
  const options = { allowLive: false, output: null, identities: null, help: false, force: false };
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === "--help") options.help = true;
    else if (argument === "--force") options.force = true;
    else if (argument === "--allow-live") options.allowLive = true;
    else if (["--output", "--identities"].includes(argument)) {
      const value = args[++index];
      if (!value || value.startsWith("--")) throw problem("INVALID_ARGUMENTS");
      options[argument.slice(2)] = value;
    } else throw problem("INVALID_ARGUMENTS");
  }
  return options;
}

function validateOutputPath(value, root = path.resolve(__dirname, ".."), force = false) {
  if (!value) throw problem("OUTPUT_REQUIRED");
  const output = path.resolve(root, value);
  if (!output.toLowerCase().endsWith(".json")) throw problem("JSON_OUTPUT_REQUIRED");
  for (const directory of ["public", "app", ".next", ".next-dev"]) {
    const prohibited = path.join(root, directory).toLowerCase();
    if (output.toLowerCase() === prohibited || output.toLowerCase().startsWith(prohibited + path.sep)) throw problem("PUBLIC_OUTPUT_FORBIDDEN");
  }
  if (fs.existsSync(output) && !force) throw problem("OUTPUT_EXISTS");
  return output;
}

function writeSnapshotFile(output, serialized, force = false) {
  if (Buffer.byteLength(serialized) > LIMITS.bytes) throw problem("OUTPUT_TOO_LARGE");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const temporary = `${output}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, serialized, { encoding: "utf8", flag: "wx", mode: 0o600 });
    if (force) fs.renameSync(temporary, output);
    else {
      // Atomic exclusive publication: even another process creating the target
      // after validation cannot have its file overwritten.
      fs.linkSync(temporary, output);
      fs.unlinkSync(temporary);
    }
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

async function main(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  if (options.help) {
    console.log("Read-only Merchant retrieval to a private local file. No database or product writes.\nnode scripts/merchant-retrieve.cjs --allow-live --output .merchant-local/account-snapshot.json [--identities .merchant-local/identities.json] [--force]\nRequires GOOGLE_MERCHANT_MODE=live, GOOGLE_MERCHANT_ENABLE_RETRIEVAL=true and server credentials.\nExisting output files require --force to replace. Do not put account snapshots in public/ or commit them.");
    return;
  }
  if (!options.allowLive) throw problem("EXPLICIT_LIVE_OPT_IN_REQUIRED");
  const root = path.resolve(__dirname, "..");
  require("@next/env").loadEnvConfig(root, false, { info() {}, error() {} });
  if (process.env.GOOGLE_MERCHANT_MODE !== "live" || process.env.GOOGLE_MERCHANT_ENABLE_RETRIEVAL !== "true") throw problem("RETRIEVAL_DISABLED");
  const output = validateOutputPath(options.output, root, options.force);
  const { createGoogleMerchantClient } = loadMerchantModule("lib/channels/google-merchant/client.ts");
  const adapter = createGoogleMerchantClient();
  let identities = [];
  if (options.identities) {
    const identityPath = path.resolve(root, options.identities);
    if (fs.statSync(identityPath).size > 10 * 1024 * 1024) throw problem("INVALID_IDENTITIES");
    identities = validateIdentities(JSON.parse(fs.readFileSync(identityPath, "utf8").replace(/^\uFEFF/, "")));
  }
  const result = await retrieveSnapshot(adapter, { accountId: process.env.GOOGLE_MERCHANT_ACCOUNT_ID?.trim(), identities });
  const serialized = JSON.stringify(result, null, 2);
  writeSnapshotFile(output, serialized, options.force);
  console.log(`Saved ${result.snapshot.products.length} products to ${output}. Google products and databases were not modified.`);
}

function formatRetrievalError(error) {
  const code = typeof error?.code === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code) ? error.code : "RETRIEVAL_FAILED";
  const guidance = {
    API_NOT_ENABLED: "Enable Merchant API in the Google Cloud project that owns the service account, allow time for activation, then retry.",
    DEVELOPER_REGISTRATION_REQUIRED: "Complete Merchant API developer registration for the Google Cloud project that owns the service account, then retry.",
    ACCESS_DENIED: "Verify GOOGLE_MERCHANT_ACCOUNT_ID and add the service-account email from GOOGLE_MERCHANT_CLIENT_EMAIL as a user of that Merchant Center account with read access, then retry.",
  };
  return `Merchant retrieval stopped: ${code}. No complete output was saved. ${guidance[code] ?? "Check local configuration and retry with a new output filename."}`;
}

if (require.main === module) main().catch(error => {
  console.error(formatRetrievalError(error));
  process.exitCode = 1;
});

module.exports = { LIMITS, retrieveSnapshot, validateIdentities, parseArguments, validateOutputPath, writeSnapshotFile, formatRetrievalError };
