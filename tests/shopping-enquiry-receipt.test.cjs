const assert = require("node:assert/strict");
const test = require("node:test");
const { load } = require("./channels/helper.cjs");

const ID = "11111111-2222-4333-8444-555555555555";
const USER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const OTHER = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
const request = (cookie = "", origin = "https://example.test") =>
  new Request("https://example.test/api/contact-lead", {
    method: "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: "{}",
  });

function harness(t, options = {}) {
  const original = new Map(
    [
      "SUPABASE_SECRET_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "ERPNEXT_URL",
      "ERPNEXT_API_KEY",
      "ERPNEXT_API_SECRET",
      "NODE_ENV",
    ].map((key) => [key, process.env[key]]),
  );
  process.env.SUPABASE_SECRET_KEY =
    "synthetic-test-signing-key-never-used-outside-this-test";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.ERPNEXT_URL;
  delete process.env.ERPNEXT_API_KEY;
  delete process.env.ERPNEXT_API_SECRET;
  t.after(() => {
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const calls = { auth: 0, save: 0 };
  const receipt = load("lib/shopping-enquiry-receipt.ts", {
    "@/lib/supabase/auth-server": {
      getSupabaseAuthServerClient: async () => ({
        auth: {
          getUser: async () => {
            calls.auth++;
            return {
              data: { user: options.user || null },
              error: options.authError || null,
            };
          },
        },
      }),
    },
  });
  class ContactEnquiryError extends Error {}
  const route = load("app/api/contact-lead/route.ts", {
    "next/server": {
      NextResponse: { json: (body, init) => Response.json(body, init) },
    },
    "@/lib/shopping-enquiry-receipt": receipt,
    "@/lib/contact-enquiries": {
      ContactEnquiryError,
      contactEnquiryHeaders: { "Cache-Control": "private, no-store" },
      readContactEnquiryBody: async () => options.body || {},
      saveContactEnquiry: async () => {
        calls.save++;
        if (options.saveError) throw new Error("Synthetic storage failure");
        return {
          enquiry: {
            id: ID,
            name: "Fixture Customer",
            mobile: "9000000000",
            email: "fixture@example.test",
          },
          created: options.created ?? true,
        };
      },
    },
  });
  return { receipt, route, calls };
}

const cookiePair = (value) => value.split(";")[0];

test("successful guest enquiries issue a scoped HttpOnly receipt without contact details", async (t) => {
  const h = harness(t, { authError: { name: "AuthSessionMissingError" } });
  process.env.NODE_ENV = "production";
  const response = await h.route.POST(request());
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=86400; Secure/);
  const pair = cookiePair(cookie);
  assert.equal(
    h.receipt.readShoppingEnquiryReceipt(request(pair), "guest"),
    ID,
  );
  assert.equal(h.receipt.readShoppingEnquiryReceipt(request(pair), USER), null);
  const payload = JSON.parse(
    Buffer.from(pair.split("=")[1].split(".")[0], "base64url"),
  );
  assert.deepEqual(Object.keys(payload).sort(), [
    "expiresAt",
    "id",
    "owner",
    "v",
  ]);
  assert.doesNotMatch(
    JSON.stringify(payload),
    /9000000000|Fixture Customer|fixture@example/,
  );
});

test("successful retries restore the receipt and scope it to the exact existing account", async (t) => {
  const h = harness(t, { user: { id: USER }, created: false });
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await h.route.POST(request());
    const pair = cookiePair(response.headers.get("set-cookie"));
    assert.equal(response.status, 200);
    assert.equal(h.receipt.readShoppingEnquiryReceipt(request(pair), USER), ID);
    assert.equal(
      h.receipt.readShoppingEnquiryReceipt(request(pair), "guest"),
      null,
    );
    assert.equal(
      h.receipt.readShoppingEnquiryReceipt(request(pair), OTHER),
      null,
    );
  }
});

test("forged, duplicated and expired receipt cookies cannot attach enquiries", async (t) => {
  const h = harness(t);
  const pair = cookiePair(
    await h.receipt.createShoppingEnquiryCookie(request(), ID),
  );
  const value = pair.split("=")[1];
  const [payload, signature] = value.split(".");
  const changed = JSON.parse(Buffer.from(payload, "base64url"));
  changed.id = OTHER;
  const forged = `${h.receipt.SHOPPING_ENQUIRY_COOKIE}=${Buffer.from(JSON.stringify(changed)).toString("base64url")}.${signature}`;
  assert.equal(
    h.receipt.readShoppingEnquiryReceipt(request(forged), "guest"),
    null,
  );
  assert.equal(
    h.receipt.readShoppingEnquiryReceipt(request(`${pair}; ${pair}`), "guest"),
    null,
  );
  assert.equal(
    h.receipt.readShoppingEnquiryReceipt(
      request(`${h.receipt.SHOPPING_ENQUIRY_COOKIE}=${ID}`),
      "guest",
    ),
    null,
  );
  const now = Date.now;
  try {
    const issuedAt = now();
    Date.now = () => issuedAt + 86401_000;
    assert.equal(
      h.receipt.readShoppingEnquiryReceipt(request(pair), "guest"),
      null,
    );
  } finally {
    Date.now = now;
  }
});

test("declined consent clears the receipt, while cross-origin submissions never issue one", async (t) => {
  const h = harness(t);
  const declined = await h.route.POST(
    request("beyond_invitation_cookie_consent=v3%3Adeclined"),
  );
  assert.equal(declined.status, 200);
  assert.match(
    declined.headers.get("set-cookie"),
    /beyond_enquiry_receipt=;.*Max-Age=0/,
  );
  for (const origin of ["https://other.test", "null", ""]) {
    const response = await h.route.POST(request("", origin));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("set-cookie"), null);
  }
  assert.equal(h.calls.auth, 0);
});

test("failed enquiries and honeypots never receive a contact receipt", async (t) => {
  const h = harness(t, { saveError: true });
  const failed = await h.route.POST(request());
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("set-cookie"), null);
  assert.equal(h.calls.auth, 0);
});

test("honeypot success never stores a contact or issues a receipt", async (t) => {
  const h = harness(t, { body: { website: "synthetic-bot-field" } });
  const response = await h.route.POST(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(h.calls.save, 0);
  assert.equal(h.calls.auth, 0);
});

test("auth outages preserve the saved enquiry and clear any older contact receipt", async (t) => {
  const h = harness(t, { authError: { name: "AuthApiError" } });
  const response = await h.route.POST(request());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, ID);
  assert.match(
    response.headers.get("set-cookie"),
    /beyond_enquiry_receipt=;.*Max-Age=0/,
  );
});

test("missing signing configuration preserves enquiry success and rejects existing receipts", async (t) => {
  const h = harness(t);
  const pair = cookiePair(
    await h.receipt.createShoppingEnquiryCookie(request(), ID),
  );
  delete process.env.SUPABASE_SECRET_KEY;
  const response = await h.route.POST(request());
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("set-cookie"),
    /beyond_enquiry_receipt=;.*Max-Age=0/,
  );
  assert.equal(
    h.receipt.readShoppingEnquiryReceipt(request(pair), "guest"),
    null,
  );
});
