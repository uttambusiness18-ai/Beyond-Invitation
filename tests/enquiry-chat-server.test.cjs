const assert = require("node:assert/strict");
const test = require("node:test");
const { randomUUID } = require("node:crypto");
const { load } = require("./channels/helper.cjs");

const ORIGIN = "https://example.netlify.app";
const SECRET = "test-only-session-secret-with-at-least-32-bytes";
const CONFIG = {
  webhookUrl: "https://make.example.test/webhook",
  apiKey: "test-only-make-key",
  secret: SECRET,
  dailyLimit: 200,
  timeoutMs: 30,
};
const sessions = load("lib/enquiry-chat/session.ts");
const unavailable = load("lib/enquiry-chat/config.ts").ENQUIRY_UNAVAILABLE;

function harness(t, options = {}) {
  const calls = { make: [], acquire: [], release: [] };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.make.push({ url, ...init, parsed: JSON.parse(init.body) });
    if (options.fetch) return options.fetch(url, init);
    return new Response(
      options.reply ??
        "A wedding card answer.\nhttps://example.test/products/card",
      { status: options.status ?? 200 },
    );
  });
  const route = load("app/api/enquiry/chat/route.ts", {
    "@/lib/enquiry-chat/config": {
      ENQUIRY_UNAVAILABLE: unavailable,
      isEnquiryChatEnabled: () => options.enabled !== false,
      getEnquirySessionSecret: () => SECRET,
      getEnquiryChatConfig: () => {
        if (options.badConfig) throw new Error(CONFIG.apiKey);
        return { ...CONFIG, timeoutMs: options.timeoutMs ?? 1000 };
      },
    },
    "@/lib/enquiry-chat/guard": {
      acquireEnquiryChatGuard: async (input, signal) => {
        calls.acquire.push({ ...input, signal });
        if (options.guardError) throw new Error(CONFIG.apiKey);
        if (options.acquire) return options.acquire(input, signal);
        return options.allowance ?? { allowed: true, leaseId: randomUUID() };
      },
      releaseEnquiryChatGuard: async (...args) => {
        calls.release.push(args);
        if (options.releaseError) throw new Error(CONFIG.apiKey);
      },
    },
  });
  function request(
    body = { message: "Which wedding cards do you offer?" },
    overrides = {},
  ) {
    const { cookie, headers, ...rest } = overrides;
    return new Request(`${ORIGIN}/api/enquiry/chat`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
      ...rest,
    });
  }
  return {
    route,
    request,
    calls,
    post: (body, overrides) => route.POST(request(body, overrides)),
  };
}

const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];
const sessionOf = (cookie) =>
  sessions.readEnquirySession(new Headers({ cookie }), SECRET);

test("plain text is returned verbatim as JSON; Make receives exactly message and server conversationId once", async (t) => {
  const h = harness(t, {
    reply: "  A card suggestion.\nhttps://example.test/card  ",
  });
  const response = await h.post({ message: "  wedding cards  " });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    reply: "  A card suggestion.\nhttps://example.test/card  ",
  });
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(response.headers.get("netlify-cdn-cache-control"), "no-store");
  assert.equal(response.headers.get("cdn-cache-control"), "no-store");
  const session = sessionOf(cookieOf(response));
  assert.ok(session);
  assert.deepEqual(h.calls.make[0].parsed, {
    message: "wedding cards",
    conversationId: session.id,
  });
  assert.equal(h.calls.make[0].url, CONFIG.webhookUrl);
  assert.equal(h.calls.make[0].headers["x-make-apikey"], CONFIG.apiKey);
  assert.equal(h.calls.make[0].redirect, "error");
  assert.equal(h.calls.make[0].cache, "no-store");
  assert.ok(h.calls.make[0].signal instanceof AbortSignal);
  assert.equal(h.calls.make.length, 1);
  assert.equal(h.calls.release.length, 1);
  assert.equal(h.calls.acquire[0].sessionId, session.id);
  assert.equal(h.calls.acquire[0].dailyLimit, 200);
});

test("signed sessions persist across independent handlers, isolate visitors and rotate on reset", async (t) => {
  const h = harness(t);
  const first = await h.post();
  const cookie = cookieOf(first);
  const id = sessionOf(cookie).id;
  const nextHandler = harness(t);
  await nextHandler.post({ message: "And in blue?" }, { cookie });
  assert.equal(nextHandler.calls.make[0].parsed.conversationId, id);
  const other = await nextHandler.post();
  assert.notEqual(sessionOf(cookieOf(other)).id, id);
  const reset = await nextHandler.route.DELETE(
    new Request(`${ORIGIN}/api/enquiry/chat`, {
      method: "DELETE",
      headers: { origin: ORIGIN, cookie },
    }),
  );
  assert.deepEqual(await reset.json(), { reset: true });
  assert.notEqual(sessionOf(cookieOf(reset)).id, id);
  const count = nextHandler.calls.make.length;
  await nextHandler.post({ message: "New chat" }, { cookie: cookieOf(reset) });
  assert.equal(nextHandler.calls.make.length, count + 1);
  assert.equal(
    nextHandler.calls.make.at(-1).parsed.conversationId,
    sessionOf(cookieOf(reset)).id,
  );
});

test("a late response for an existing session cannot overwrite a successful reset in another tab", async (t) => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const h = harness(t, { fetch: () => pending });
  const initial = sessions.newEnquirySession(SECRET);
  const cookie = `bi_enquiry_session=${initial.token}`;
  const sending = h.post(undefined, { cookie });
  await new Promise((resolve) => setImmediate(resolve));
  const reset = await h.route.DELETE(
    new Request(`${ORIGIN}/api/enquiry/chat`, {
      method: "DELETE",
      headers: { origin: ORIGIN, cookie },
    }),
  );
  assert.notEqual(sessionOf(cookieOf(reset)).id, initial.id);
  finish(new Response("An answer to the previous conversation"));
  const lateResponse = await sending;
  assert.equal(lateResponse.status, 200);
  assert.equal(lateResponse.headers.get("set-cookie"), null);
});

test("malformed, forged, expired and duplicate cookies cannot select Make conversations", async (t) => {
  const h = harness(t);
  const original = sessions.newEnquirySession(SECRET);
  const expired = sessions.newEnquirySession(SECRET, Date.now() - 86_401_000);
  for (const value of [
    "chosen-by-browser",
    original.token.replace(original.id, randomUUID()),
    original.token.slice(0, -1) + (original.token.endsWith("a") ? "b" : "a"),
    expired.token,
    `${original.token}; bi_enquiry_session=${original.token}`,
  ]) {
    const response = await h.post(undefined, {
      cookie: `bi_enquiry_session=${value}`,
    });
    assert.equal(response.status, 200);
    assert.notEqual(h.calls.make.at(-1).parsed.conversationId, original.id);
    assert.notEqual(h.calls.make.at(-1).parsed.conversationId, expired.id);
  }
  assert.equal(
    sessions.readEnquirySession(
      new Headers({ cookie: `bi_enquiry_session=${original.token}` }),
      SECRET + "wrong",
    ),
    null,
  );
});

test("session cookie is signed, HttpOnly, Lax and Secure only in production, with absolute 24h expiry", (t) => {
  const previous = process.env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  });
  const now = Date.now();
  const session = sessions.newEnquirySession(SECRET, now);
  process.env.NODE_ENV = "production";
  assert.match(
    sessions.enquirySessionCookie(session, now),
    /Path=\/api\/enquiry\/chat; HttpOnly; SameSite=Lax; Max-Age=86400; Secure$/,
  );
  assert.equal(
    sessions.readEnquirySession(
      new Headers({ cookie: `bi_enquiry_session=${session.token}` }),
      SECRET,
      now + 86_400_000,
    ),
    null,
  );
  process.env.NODE_ENV = "development";
  assert.doesNotMatch(sessions.enquirySessionCookie(session), /Secure/);
});

test("validation rejects arbitrary IDs, malformed JSON, empty and overlong text before reserving or billing", async (t) => {
  const h = harness(t);
  for (const body of [
    null,
    [],
    {},
    "hello",
    { message: null },
    { message: 1 },
    { message: " \n " },
    { message: "x".repeat(2001) },
    { message: "🌸".repeat(2001) },
    { message: "bad\u0000text" },
    { message: "hello", conversationId: randomUUID() },
    { message: "hello", history: [] },
  ]) {
    assert.equal((await h.post(body)).status, 400);
  }
  for (const overrides of [
    { body: "{" },
    { headers: { "content-type": "text/plain" } },
    { headers: { "content-length": "40000" } },
    { body: " ".repeat(32769) },
  ]) {
    assert.equal(
      (await h.route.POST(h.request(undefined, overrides))).status,
      400,
    );
  }
  assert.equal(h.calls.acquire.length, 0);
  assert.equal(h.calls.make.length, 0);
  for (const message of [
    "a",
    "x".repeat(2000),
    "🌸".repeat(2000),
    "line 1\nline 2",
  ]) {
    assert.equal((await h.post({ message })).status, 200);
  }
});

test("same-origin enforcement blocks cross-site, sibling-site and missing Origin mutations", async (t) => {
  const h = harness(t);
  for (const headers of [
    { origin: "https://evil.test" },
    { origin: "null" },
    { origin: "" },
    { "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "same-site" },
  ]) {
    assert.equal((await h.post(undefined, { headers })).status, 403);
    assert.equal(
      (
        await h.route.DELETE(
          new Request(`${ORIGIN}/api/enquiry/chat`, {
            method: "DELETE",
            headers,
          }),
        )
      ).status,
      403,
    );
  }
  assert.equal(h.calls.make.length, 0);
});

test("disabled flag hides config and blocks POST/DELETE without reading credentials or calling backend", async (t) => {
  const h = harness(t, { enabled: false, badConfig: true });
  const config = await h.route.GET();
  assert.deepEqual(await config.json(), { enabled: false });
  assert.match(config.headers.get("cache-control"), /no-store/);
  assert.equal((await h.post()).status, 404);
  assert.equal((await h.route.DELETE(h.request())).status, 404);
  assert.equal(h.calls.acquire.length, 0);
  assert.equal(h.calls.make.length, 0);
});

test("durable rate, daily cap and busy lock denials prevent Make calls with retry guidance", async (t) => {
  for (const reason of ["rate", "daily", "busy"]) {
    const h = harness(t, {
      allowance: { allowed: false, reason, retryAfter: 60 },
    });
    const response = await h.post();
    assert.equal(response.status, reason === "busy" ? 409 : 429);
    assert.equal(response.headers.get("retry-after"), "60");
    assert.deepEqual(Object.keys(await response.json()), ["error"]);
    assert.equal(h.calls.make.length, 0);
    assert.equal(h.calls.release.length, 0);
    assert.ok(response.headers.get("set-cookie"));
  }
});

test("a shared atomic lock blocks overlapping requests from separate route instances", async (t) => {
  let unlockReply;
  const pendingReply = new Promise((resolve) => {
    unlockReply = resolve;
  });
  let reserved = false;
  const acquire = async () => {
    if (reserved) return { allowed: false, reason: "busy", retryAfter: 120 };
    reserved = true;
    return { allowed: true, leaseId: randomUUID() };
  };
  const h = harness(t, { acquire, fetch: () => pendingReply });
  const cookie = `bi_enquiry_session=${sessions.newEnquirySession(SECRET).token}`;
  const first = h.post(undefined, { cookie });
  // Allow body parsing to reach the shared durable guard.
  await new Promise((resolve) => setImmediate(resolve));
  const second = await h.post(undefined, { cookie });
  assert.equal(second.status, 409);
  assert.equal(h.calls.make.length, 1);
  unlockReply(new Response("Answer"));
  assert.equal((await first).status, 200);
});

test("empty, Accepted, failed status, timeout, network and credential echoes fail safely with no retries", async (t) => {
  for (const options of [
    { reply: "" },
    { reply: " \n " },
    { reply: " Accepted \n" },
    { status: 500, reply: CONFIG.apiKey },
    { status: 429 },
    { status: 302 },
    { reply: CONFIG.apiKey },
    { reply: CONFIG.webhookUrl },
    { reply: SECRET },
    {
      fetch: async () => {
        throw new Error(CONFIG.apiKey);
      },
    },
    {
      fetch: (_url, init) =>
        new Promise((_resolve, reject) =>
          init.signal.addEventListener("abort", () =>
            reject(new Error(CONFIG.apiKey)),
          ),
        ),
    },
    { fetch: async () => new Response(new ReadableStream({ start() {} })) },
  ]) {
    const h = harness(t, { ...options, timeoutMs: 30 });
    const response = await h.post();
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: unavailable });
    assert.equal(h.calls.make.length, 1);
    if (
      options.reply === "" ||
      options.reply === " \n " ||
      options.reply === " Accepted \n" ||
      options.fetch
    ) {
      assert.equal(
        h.calls.release.length,
        0,
        "uncertain work keeps the durable lease until expiry",
      );
    }
  }
});

test("the exact Accepted sentinel alone fails; plain non-JSON content never goes through JSON parsing", async (t) => {
  for (const reply of [
    "Accepted!",
    "accepted",
    '{"answer":"plain text contract"}',
  ]) {
    const h = harness(t, { reply });
    assert.deepEqual(await (await h.post()).json(), { reply });
  }
});

test("missing config or durable infrastructure fails closed; release failure retains the lease without losing a valid reply", async (t) => {
  for (const options of [{ badConfig: true }, { guardError: true }]) {
    const h = harness(t, options);
    const response = await h.post();
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: unavailable });
    assert.equal(h.calls.make.length, 0);
  }
  const h = harness(t, { releaseError: true });
  assert.equal((await h.post()).status, 200);
  assert.equal(h.calls.make.length, 1);
});

test("only validated Netlify connecting IP drives HMAC limits; spoofed forwarded headers do not", (t) => {
  const previous = {
    SITE_ID: process.env.SITE_ID,
    SITE_NAME: process.env.SITE_NAME,
  };
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  process.env.SITE_ID = "test-only-site-id";
  process.env.SITE_NAME = "test-only-site-name";
  const key = (headers) =>
    sessions.enquiryClientKey(new Headers(headers), SECRET);
  const a = key({ "x-nf-client-connection-ip": "203.0.113.5" });
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.equal(
    a,
    key({
      "x-nf-client-connection-ip": "203.0.113.5",
      "x-forwarded-for": "1.1.1.1",
    }),
  );
  assert.notEqual(a, key({ "x-nf-client-connection-ip": "203.0.113.6" }));
  assert.equal(
    key({}),
    key({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "1.1.1.2" }),
  );
  assert.equal(
    key({}),
    key({ "x-nf-client-connection-ip": "1.1.1.1,2.2.2.2" }),
  );
});

test("production config is private, defaults disabled, and rejects unsafe/malformed budget settings", (t) => {
  const names = [
    "ENQUIRY_CHAT_ENABLED",
    "MAKE_ENQUIRY_WEBHOOK_URL",
    "MAKE_ENQUIRY_WEBHOOK_API_KEY",
    "ENQUIRY_SESSION_SECRET",
    "ENQUIRY_CHAT_TIMEOUT_MS",
    "ENQUIRY_CHAT_DAILY_LIMIT",
  ];
  const saved = Object.fromEntries(
    names.map((name) => [name, process.env[name]]),
  );
  t.after(() =>
    names.forEach((name) => {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }),
  );
  names.forEach((name) => delete process.env[name]);
  const config = load("lib/enquiry-chat/config.ts");
  assert.equal(config.isEnquiryChatEnabled(), false);
  assert.throws(() => config.getEnquiryChatConfig());
  Object.assign(process.env, {
    MAKE_ENQUIRY_WEBHOOK_URL: CONFIG.webhookUrl,
    MAKE_ENQUIRY_WEBHOOK_API_KEY: CONFIG.apiKey,
    ENQUIRY_SESSION_SECRET: SECRET,
  });
  assert.equal(config.getEnquiryChatConfig().timeoutMs, 25000);
  assert.equal(config.getEnquiryChatConfig().dailyLimit, 200);
  for (const [name, values] of [
    [
      "MAKE_ENQUIRY_WEBHOOK_URL",
      [
        "http://make.example.test",
        "https://user:pass@make.example.test",
        "bad-url",
      ],
    ],
    ["ENQUIRY_CHAT_TIMEOUT_MS", ["0", "26000", "60000", "NaN"]],
    ["ENQUIRY_CHAT_DAILY_LIMIT", ["-1", "1.2", "1000001", "NaN"]],
    ["ENQUIRY_SESSION_SECRET", ["short"]],
  ]) {
    const previousValue = process.env[name];
    for (const value of values) {
      process.env[name] = value;
      assert.throws(() => config.getEnquiryChatConfig());
    }
    if (previousValue === undefined) delete process.env[name];
    else process.env[name] = previousValue;
  }
  process.env.ENQUIRY_CHAT_DAILY_LIMIT = "0";
  assert.equal(config.getEnquiryChatConfig().dailyLimit, 0);
});
