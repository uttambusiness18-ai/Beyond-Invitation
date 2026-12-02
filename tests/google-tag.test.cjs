const assert = require("node:assert/strict");
const test = require("node:test");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

function harness(t, pathname = "/") {
  // Execute only our inline bootstrap; Google scripts and measurement requests
  // never run. This also checks the self-contained code shipped in server HTML.
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
    url: `https://www.beyondinvitation.co.in${pathname}?private=private-value#secret`,
    referrer: "https://www.beyondinvitation.co.in/catalog?email=private-email#secret",
    runScripts: "outside-only",
  });
  t.after(() => dom.window.close());
  const tag = load("lib/google-tag.ts");
  const bootstrap = dom.window.document.createElement("script");
  bootstrap.id = tag.GOOGLE_TAG_BOOTSTRAP_ID;
  bootstrap.textContent = tag.GOOGLE_TAG_BOOTSTRAP;
  dom.window.document.head.append(bootstrap);
  const run = () => dom.window.eval(bootstrap.textContent);
  const commands = () => dom.window.dataLayer.filter(value => !value.event).map(value => Array.from(value));
  const starts = () => (dom.window.dataLayer || []).filter(value => value.event === "gtm.js");
  return { dom, tag, run, commands, starts };
}

test("the server bootstrap initializes GTM once after denied consent and clean URLs", t => {
  const h = harness(t);
  h.run();
  const { window } = h.dom;
  const commands = h.commands();
  assert.equal(commands[0][0], "consent");
  assert.equal(commands[0][1], "default");
  assert.equal(commands[0][2].ad_storage, "denied");
  assert.equal(commands[0][2].analytics_storage, "denied");
  assert.equal(commands[1][1].page_location, "https://www.beyondinvitation.co.in/");
  assert.equal(commands[1][1].page_referrer, "https://www.beyondinvitation.co.in/catalog");
  assert.equal(h.starts().length, 1);
  assert.ok(Number.isFinite(h.starts()[0]["gtm.start"]));
  assert.ok(window.dataLayer.indexOf(h.starts()[0]) > window.dataLayer.findIndex(value => value[0] === "consent"));
  const script = window.document.getElementById(h.tag.GOOGLE_TAG_SCRIPT_ID);
  assert.equal(script.src, "https://www.googletagmanager.com/gtm.js?id=GTM-PM7X2BZK");
  assert.equal(script.async, true);
  assert.ok(!JSON.stringify(window.dataLayer).includes("private"));
});

test("hydration, navigation and a failed script retry never duplicate GTM initialization", t => {
  const h = harness(t);
  h.run();
  h.run();
  const { window } = h.dom;
  window.history.pushState({}, "", "/catalog");
  h.tag.initializeGoogleTag(h.tag.GOOGLE_TAG_ID, h.tag.GOOGLE_TAG_SCRIPT_ID, h.tag.GOOGLE_TAG_BOOTSTRAP_ID, window, window.document);
  assert.equal(window.document.querySelectorAll(`#${h.tag.GOOGLE_TAG_SCRIPT_ID}`).length, 1);
  assert.equal(h.starts().length, 1);
  window.document.getElementById(h.tag.GOOGLE_TAG_SCRIPT_ID).dispatchEvent(new window.Event("error"));
  assert.equal(window.document.querySelectorAll(`#${h.tag.GOOGLE_TAG_SCRIPT_ID}`).length, 0);
  h.run();
  assert.equal(window.document.querySelectorAll(`#${h.tag.GOOGLE_TAG_SCRIPT_ID}`).length, 1);
  assert.equal(h.starts().length, 1);
  assert.equal(h.commands().filter(command => command[0] === "js").length, 1);
  assert.equal(h.commands().filter(command => command[0] === "consent" && command[1] === "default").length, 1);
});

test("admin pages remain excluded from the GTM bootstrap", t => {
  for (const pathname of ["/admin", "/admin/orders"]) {
    const h = harness(t, pathname);
    h.run();
    assert.equal(h.dom.window.dataLayer, undefined);
    assert.equal(h.dom.window.document.getElementById(h.tag.GOOGLE_TAG_SCRIPT_ID), null);
  }
});
