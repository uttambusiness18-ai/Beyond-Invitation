const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Optional local verification tool; PGlite is installed separately outside the
// application. It never accepts a database URL or contacts Supabase.
async function checkMigration(modulePath) {
  if (!modulePath) throw new Error("Pass the local @electric-sql/pglite package path as the only argument.");
  const { PGlite } = require(path.resolve(modulePath));
  const db = await PGlite.create();
  const passed = [];
  const account = { name: "accounts/123", accountId: "123", accountName: "Isolated test account", timeZone: null, languageCode: "en" };
  const userId = "00000000-0000-4000-8000-000000000001";
  const itemId = "00000000-0000-4000-8000-000000000002";
  const itemId2 = "00000000-0000-4000-8000-000000000003";
  const json = value => JSON.stringify(value);
  const queryValue = async (sql, values = []) => Object.values((await db.query(sql, values)).rows[0])[0];
  const begin = () => queryValue("SELECT public.begin_merchant_sync($1::jsonb,$2::uuid)", [json(account), userId]);
  const snapshot = () => queryValue("SELECT public.read_merchant_snapshot('123')");
  const fail = id => db.query("SELECT public.fail_merchant_sync($1::uuid,'TEST_FAILURE')", [id]);
  const publish = (id, products, targetAccount = account) => queryValue("SELECT public.publish_merchant_sync($1::uuid,$2::jsonb,'[]'::jsonb,$3::jsonb,clock_timestamp()+interval '1 minute')", [id, json(targetAccount), json(products)]);
  const product = (offerId, mappedId = null, title = "Old title") => ({
    name: `accounts/123/products/en~IN~${offerId}`, offerId, feedLabel: "IN", contentLanguage: "en", title,
    mapping: mappedId ? { status: "matched", internalProductId: mappedId, designNumber: "test", candidateIds: [mappedId], evidence: ["exact_product_url"] } : { status: "unmatched", internalProductId: null, designNumber: null, candidateIds: [], evidence: [] },
  });
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE public.items(id uuid PRIMARY KEY, design_no text, slug text);
      CREATE VIEW public.v_web_products AS SELECT id, design_no, slug FROM public.items;
      GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
      GRANT SELECT ON public.v_web_products TO service_role;
      INSERT INTO auth.users VALUES ('${userId}');
      INSERT INTO public.items VALUES ('${itemId}','DUPLICATE','same-slug'),('${itemId2}','DUPLICATE','same-slug');
    `);
    await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261128_channel_management.sql"), "utf8"));
    assert.equal(await queryValue("SELECT count(*)::int FROM pg_class WHERE relname IN ('channel_accounts','channel_sync_runs','merchant_products','channel_product_mappings') AND relrowsecurity"), 4);
    passed.push("actual migration executes and enables RLS on all four tables");
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role}`);
      for (const table of ["channel_accounts", "channel_sync_runs", "merchant_products", "channel_product_mappings"]) {
        await assert.rejects(db.query(`SELECT * FROM public.${table}`), error => error.code === "42501");
      }
      await assert.rejects(db.query("SELECT public.read_merchant_snapshot('123')"), error => error.code === "42501");
      await assert.rejects(db.query("SELECT public.read_merchant_identities()"), error => error.code === "42501");
      await db.exec("RESET ROLE");
    }
    passed.push("anon/authenticated table and RPC access denied");
    await db.exec("SET ROLE service_role");
    assert.equal((await snapshot()).products, null);
    const identities = await queryValue("SELECT public.read_merchant_identities()");
    assert.equal(identities.length, 2);
    assert.equal(identities[0].slug, identities[1].slug);
    passed.push("service role reads null first snapshot and preserves duplicate identity candidates");
    const first = await begin();
    await assert.rejects(begin(), /CHANNEL_SYNC_BUSY/);
    await fail(first);
    assert.equal((await snapshot()).products, null);
    passed.push("active lease excludes another begin; failed first run remains unavailable");
    let run = await begin();
    await publish(run, [product("one", itemId), product("two")]);
    assert.equal((await snapshot()).products.length, 2);
    run = await begin();
    await publish(run, [product("one", itemId), product("two")]);
    assert.equal(await queryValue("SELECT count(*)::int FROM public.merchant_products"), 2);
    assert.equal(await queryValue("SELECT count(*)::int FROM public.channel_product_mappings"), 1);
    passed.push("complete publication and repeated reconciliation do not duplicate products/mappings");
    run = await begin();
    await assert.rejects(publish(run, [product("one", itemId, "Should roll back"), product("two", "00000000-0000-4000-8000-999999999999")]), error => error.code === "23503");
    assert.equal((await snapshot()).products[0].title, "Old title");
    await fail(run);
    passed.push("mid-publication foreign-key failure rolls back earlier upserts");
    run = await begin();
    await assert.rejects(publish(run, [product("one"), product("one")]), /CHANNEL_DUPLICATE_PRODUCT/);
    await assert.rejects(publish(run, [{ ...product("bad"), name: "accounts/999/products/en~IN~bad" }]), /CHANNEL_ACCOUNT_INVALID/);
    await assert.rejects(publish(run, [], { ...account, accountId: "999" }), /CHANNEL_ACCOUNT_INVALID/);
    await fail(run);
    assert.equal((await snapshot()).products.length, 2);
    passed.push("duplicate/wrong-account publication preserves prior complete snapshot");
    const expired = await begin();
    await db.query("UPDATE public.channel_sync_runs SET lease_expires_at=clock_timestamp()-interval '1 second' WHERE id=$1", [expired]);
    const replacement = await begin();
    await assert.rejects(publish(expired, []), /CHANNEL_LEASE_INVALID/);
    await fail(expired);
    assert.equal(await queryValue("SELECT status FROM public.channel_sync_runs WHERE id=$1", [expired]), "incomplete");
    assert.equal(await queryValue("SELECT status FROM public.channel_sync_runs WHERE id=$1", [replacement]), "running");
    await publish(replacement, []);
    assert.deepEqual((await snapshot()).products, []);
    assert.equal(await queryValue("SELECT count(*)::int FROM public.merchant_products WHERE missing_since IS NOT NULL"), 2);
    passed.push("expired owner cannot publish/fail replacement; only complete empty run marks missing");
    run = await begin();
    await publish(run, [product("one", itemId)]);
    assert.equal(await queryValue("SELECT count(*)::int FROM public.merchant_products WHERE missing_since IS NULL"), 1);
    await db.exec("RESET ROLE");
    await db.query("DELETE FROM public.items WHERE id=$1", [itemId]);
    assert.equal(await queryValue("SELECT internal_product_id FROM public.channel_product_mappings LIMIT 1"), null);
    await db.query("DELETE FROM auth.users WHERE id=$1", [userId]);
    assert.equal(await queryValue("SELECT count(*)::int FROM public.channel_sync_runs WHERE actor_id IS NOT NULL"), 0);
    passed.push("returning product is restored; item/user deletion is not blocked by channel history");
    await db.exec("INSERT INTO public.items SELECT gen_random_uuid(), 'bulk-' || n, 'bulk-' || n FROM generate_series(1,10001) n; SET ROLE service_role;");
    await assert.rejects(db.query("SELECT public.read_merchant_identities()"), /CHANNEL_IDENTITY_LIMIT/);
    await db.exec("RESET ROLE");
    passed.push("identity limit rejects truncation");
    const version = await queryValue("SELECT version()");
    console.log(JSON.stringify({ engine: version, checks: passed.length, passed }, null, 2));
    return passed;
  } finally { await db.close(); }
}

if (require.main === module) checkMigration(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { checkMigration };
