// Ephemeral Postgres only; never reads or connects to configured Supabase credentials.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { randomUUID } = require("node:crypto");
const { PGlite } = require(process.argv[2] || "@electric-sql/pglite");

async function main() {
  const db = new PGlite();
  let checks = 0;
  const check = (actual, expected) => { assert.deepEqual(actual, expected); checks++; };
  const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
  const visitor = randomUUID(), user = randomUUID();
  const early = randomUUID(), later = randomUUID(), initialRequest = randomUUID();
  const cart = [{ slug: "card-a", quantity: 50 }];
  const record = async (requestId, enquiryId, owner = null, items = cart, browser = visitor) =>
    (await rows("select public.record_website_shopping_snapshot_with_contact($1::uuid,$2::uuid,$3::uuid,$4::jsonb,$5::text[],$6::uuid) as receipt",
      [requestId, browser, owner, JSON.stringify(items), [], enquiryId]))[0].receipt;
  const session = async (owner = null) => (await rows(
    "select * from public.website_shopping_sessions where visitor_id=$1 and user_id is not distinct from $2::uuid", [visitor, owner]))[0];
  const addEnquiry = (id, time) => db.query(
    "insert into public.website_contact_enquiries(id,name,mobile,requirement,sub_requirement,created_at) values ($1,'Fixture','9876543210','Wedding Cards','None Of The Above',$2)", [id, time]);
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);");
    for (const file of ["20261121_website_contact_enquiries.sql", "20261207_shopping_activity.sql", "20261207_shopping_activity_contacts.sql"])
      await db.exec(readFileSync(resolve(__dirname, "../supabase/migrations", file), "utf8"));
    await db.query("insert into auth.users values ($1)", [user]);
    await addEnquiry(early, "2026-12-01T09:00:00Z");
    await addEnquiry(later, "2026-12-02T09:00:00Z");

    await record(initialRequest, null);
    const original = await session();
    check(original.contact_enquiry_id, null);
    // An identical request retry may attach a newly submitted contact without a new event.
    await record(initialRequest, early);
    check((await session()).contact_enquiry_id, early);
    check((await session()).updated_at, original.updated_at);
    check((await rows("select count(*)::int as total from public.website_shopping_events"))[0].total, 1);
    const noop = randomUUID();
    await record(noop, later);
    check((await session()).contact_enquiry_id, later);
    check((await session()).updated_at, original.updated_at);
    check((await rows("select changes from public.website_shopping_events where id=$1", [noop]))[0].changes, []);
    await record(initialRequest, early);
    check((await session()).contact_enquiry_id, later);
    await record(randomUUID(), null);
    check((await session()).contact_enquiry_id, later);
    await record(randomUUID(), randomUUID());
    check((await session()).contact_enquiry_id, later);

    const receipts = await rows("select request_snapshot, changes from public.website_shopping_events");
    check(JSON.stringify(receipts).includes("9876543210"), false);
    check(JSON.stringify(receipts).includes(later), false);
    for (const receipt of receipts) check(Object.keys(receipt.request_snapshot).sort(), ["cart", "wishlist"]);

    // Same browser has distinct guest and authenticated sessions.
    await record(randomUUID(), early, user);
    check((await session(user)).contact_enquiry_id, early);
    check((await session()).contact_enquiry_id, later);
    await assert.rejects(record(initialRequest, early, user), (error) => error.code === "23505"); checks++;
    await assert.rejects(record(initialRequest, early, null, [{ slug: "card-a", quantity: 100 }]), (error) => error.code === "23505"); checks++;
    await assert.rejects(record(initialRequest, early, null, cart, randomUUID()), (error) => error.code === "23505"); checks++;

    // FK cleanup keeps shopping records and source time; stale receipts cannot restore an old contact.
    const sourceTime = (await session()).contact_enquiry_created_at;
    await db.query("delete from public.website_contact_enquiries where id=$1", [later]);
    check((await session()).contact_enquiry_id, null);
    check((await session()).contact_enquiry_created_at, sourceTime);
    await record(initialRequest, early);
    check((await session()).contact_enquiry_id, null);
    await record(randomUUID(), later);
    check((await session()).contact_enquiry_id, null);

    const newest = randomUUID();
    await addEnquiry(newest, "2026-12-03T09:00:00Z");
    await record(randomUUID(), newest);
    check((await session()).contact_enquiry_id, newest);
    const empty = await record(randomUUID(), newest, null, [], randomUUID());
    check(empty.session_id, null);
    check((await rows("select count(*)::int as total from public.website_shopping_sessions"))[0].total, 2);

    for (const role of ["anon", "authenticated"]) {
      await db.exec(`SET ROLE ${role};`);
      await assert.rejects(record(randomUUID(), newest), (error) => error.code === "42501"); checks++;
      await assert.rejects(db.query("select contact_enquiry_id from public.website_shopping_sessions"), (error) => error.code === "42501"); checks++;
      await db.exec("RESET ROLE;");
    }
    await db.exec("SET ROLE service_role;");
    await record(randomUUID(), newest, user);
    checks++;
    await db.exec("RESET ROLE;");
    check((await session(user)).contact_enquiry_id, newest);
    await db.query("delete from auth.users where id=$1", [user]);
    check(await session(user), undefined);
    console.log(`Passed ${checks} shopping contact SQL checks in isolated Postgres.`);
  } finally { await db.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
