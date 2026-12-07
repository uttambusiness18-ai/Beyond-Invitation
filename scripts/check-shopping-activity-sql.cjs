// Runs only against an ephemeral in-memory Postgres, never the configured Supabase.
// Pass a temporary installation's @electric-sql/pglite module directory as argv[2].
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { randomUUID } = require("node:crypto");
const { PGlite } = require(process.argv[2] || "@electric-sql/pglite");

async function main() {
  const db = new PGlite();
  let checks = 0;
  const check = (actual, expected) => {
    assert.deepEqual(actual, expected);
    checks++;
  };
  const rows = async (query, params = []) =>
    (await db.query(query, params)).rows;
  const record = (id, visitor, cart, wishlist, user = null) =>
    db.query(
      "select public.record_website_shopping_snapshot($1::uuid,$2::uuid,$3::uuid,$4::jsonb,$5::text[]) as receipt",
      [id, visitor, user, JSON.stringify(cart), wishlist],
    );
  const visitor = randomUUID();
  const user = randomUUID();
  const id = randomUUID();
  try {
    await db.exec(
      "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);",
    );
    await db.exec(
      readFileSync(
        resolve(
          __dirname,
          "../supabase/migrations/20261207_shopping_activity.sql",
        ),
        "utf8",
      ),
    );
    for (const cart of [
      [{ slug: "card-a", other: 1 }],
      [{ slug: "card-a", quantity: null }],
      [{ slug: "card-a", quantity: 1.5 }],
      [{ slug: "card-a", quantity: -1 }],
    ]) {
      check(
        (
          await rows(
            "select public.valid_website_shopping_snapshot($1::jsonb,'{}') as valid",
            [JSON.stringify(cart)],
          )
        )[0].valid,
        false,
      );
    }
    await record(id, visitor, [{ slug: "card-a", quantity: 50 }], ["card-b"]);
    check(
      (
        await rows(
          "select changes from public.website_shopping_events where id=$1",
          [id],
        )
      )[0].changes.map((change) => change.kind),
      ["cart_present", "wishlist_present"],
    );
    const original = (
      await rows("select * from public.website_shopping_sessions")
    )[0];
    await record(id, visitor, [{ slug: "card-a", quantity: 50 }], ["card-b"]);
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_events",
        )
      )[0].count,
      1,
    );
    await assert.rejects(
      record(id, visitor, [{ slug: "card-a", quantity: 100 }], ["card-b"]),
      (error) => error.code === "23505",
    );
    checks++;
    await assert.rejects(
      record(id, randomUUID(), [{ slug: "card-a", quantity: 50 }], ["card-b"]),
      (error) => error.code === "23505",
    );
    checks++;
    const noop = randomUUID();
    await record(noop, visitor, [{ slug: "card-a", quantity: 50 }], ["card-b"]);
    check(
      (await rows("select updated_at from public.website_shopping_sessions"))[0]
        .updated_at,
      original.updated_at,
    );
    check(
      (
        await rows(
          "select changes from public.website_shopping_events where id=$1",
          [noop],
        )
      )[0].changes,
      [],
    );
    const delta = randomUUID();
    await record(
      delta,
      visitor,
      [
        { slug: "card-a", quantity: 100 },
        { slug: "card-c", quantity: 20 },
      ],
      ["card-d"],
    );
    const changes = (
      await rows(
        "select changes from public.website_shopping_events where id=$1",
        [delta],
      )
    )[0].changes;
    check(
      changes.find((change) => change.kind === "cart_quantity"),
      {
        kind: "cart_quantity",
        slug: "card-a",
        quantity: 100,
        previousQuantity: 50,
      },
    );
    check(changes.map((change) => change.kind).sort(), [
      "cart_added",
      "cart_quantity",
      "wishlist_added",
      "wishlist_removed",
    ]);
    const cleared = randomUUID();
    await record(cleared, visitor, [], []);
    check(
      (
        await rows(
          "select changes from public.website_shopping_events where id=$1",
          [cleared],
        )
      )[0].changes
        .map((change) => change.kind)
        .sort(),
      ["cart_removed", "cart_removed", "wishlist_removed"],
    );
    check(
      (
        await rows("select cart,wishlist from public.website_shopping_sessions")
      )[0],
      { cart: [], wishlist: [] },
    );
    await record(randomUUID(), randomUUID(), [], []);
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_sessions",
        )
      )[0].count,
      1,
    );
    await db.query("insert into auth.users values ($1)", [user]);
    await record(randomUUID(), visitor, [], ["card-a"], user);
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_sessions",
        )
      )[0].count,
      2,
    );
    await db.query("delete from auth.users where id=$1", [user]);
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_sessions",
        )
      )[0].count,
      1,
    );
    await db.exec("SET ROLE anon;");
    await assert.rejects(
      db.query("select * from public.website_shopping_sessions"),
      (error) => error.code === "42501",
    );
    checks++;
    await assert.rejects(
      record(randomUUID(), visitor, [], []),
      (error) => error.code === "42501",
    );
    checks++;
    await db.exec("RESET ROLE; SET ROLE authenticated;");
    await assert.rejects(
      db.query("select * from public.website_shopping_events"),
      (error) => error.code === "42501",
    );
    checks++;
    await db.exec("RESET ROLE; SET ROLE service_role;");
    await record(randomUUID(), visitor, [{ slug: "card-z", quantity: 10 }], []);
    checks++;
    await db.exec("RESET ROLE;");
    await db.exec(
      "update public.website_shopping_events set created_at=now()-interval '91 days'; update public.website_shopping_sessions set updated_at=now()-interval '91 days';",
    );
    const prune = (
      await rows("select public.prune_website_shopping_activity(1) as result")
    )[0].result;
    check(prune.events, 1);
    check(prune.sessions, 0);
    await db.query("select public.prune_website_shopping_activity(500)");
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_sessions",
        )
      )[0].count,
      0,
    );
    check(
      (
        await rows(
          "select count(*)::int as count from public.website_shopping_events",
        )
      )[0].count,
      0,
    );
    console.log(
      `Passed ${checks} shopping activity SQL checks in isolated Postgres.`,
    );
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
