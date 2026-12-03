// Offline privacy regression checks: fake DOM only, no counter or network requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const code = ts.transpileModule(readFileSync(new URL("../lib/cookie-consent.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture({ origin = "https://posadmin.ru", pathname = "/", production = true, review = false } = {}) {
  const scripts = [];
  const cookieWrites = [];
  const url = new URL(origin + pathname);
  const window = { location: { origin, hostname: url.hostname, pathname, protocol: url.protocol } };
  const document = {
    get cookie() { return "_ym_uid=123; _ym_d=123; posadmin_session=leave; unrelated=value"; },
    set cookie(value) { cookieWrites.push(value); },
    createElement(tag) {
      assert.equal(tag, "script");
      return { removed: false, remove() { this.removed = true; } };
    },
    head: { appendChild(script) { scripts.push(script); } },
  };
  const api = {};
  new Function("exports", "window", "document", "process", code)(api, window, document, {
    env: { NODE_ENV: production ? "production" : "development", NEXT_PUBLIC_REVIEW_DEMO: review ? "true" : "false" },
  });
  return { api, window, document, scripts, cookieWrites };
}

test("preference expires exactly at 180 days; refusals persist too", () => {
  const { api } = fixture();
  const now = 1_800_000_000_000;
  for (const analytics of [true, false]) {
    const preference = api.createCookieConsent(analytics, now);
    assert.equal(preference.expiresAt - now, 180 * 24 * 60 * 60 * 1000);
    assert.equal(api.parseCookieConsent(JSON.stringify(preference), now).analytics, analytics);
    assert.equal(api.parseCookieConsent(JSON.stringify(preference), preference.expiresAt), null);
    assert.equal(api.parseCookieConsent(JSON.stringify(preference), now - 1), null);
  }
});

test("malformed or unsupported preferences fail closed", () => {
  const { api } = fixture();
  const now = 1_800_000_000_000;
  const valid = api.createCookieConsent(true, now);
  const inputs = [null, "", "bad-json", "null", "[]", "{}",
    JSON.stringify({ ...valid, version: "old" }),
    JSON.stringify({ ...valid, analytics: "true" }),
    JSON.stringify({ ...valid, updatedAt: "yesterday" }),
    JSON.stringify({ ...valid, expiresAt: valid.expiresAt + 1 }),
  ];
  for (const input of inputs) assert.equal(api.parseCookieConsent(input, now), null);
});

test("counter IDs and allowed production origins are strictly validated", () => {
  const { api } = fixture();
  for (const raw of [undefined, "", "0", "-1", "1.5", "1e4", "1;alert(1)", "NaN", "9007199254740992"]) assert.equal(api.getMetrikaId(raw), null);
  assert.equal(api.getMetrikaId(" 12345678 "), 12345678);
  assert.equal(api.isAnalyticsEnvironment("https://posadmin.ru", true, false), true);
  for (const args of [["http://posadmin.ru", true, false], ["https://posadmin.ru.attacker.test", true, false], ["https://posadmin.ru", false, false], ["https://posadmin.ru", true, true], ["http://localhost:3000", true, false]]) assert.equal(api.isAnalyticsEnvironment(...args), false);
});

test("without consent or a permitted environment no script is requested", () => {
  const denied = fixture();
  denied.api.startMetrika(12345678, () => false);
  assert.equal(denied.scripts.length, 0);
  for (const opts of [{ origin: "http://localhost:3000" }, { production: false }, { review: true }]) {
    const f = fixture(opts);
    f.api.startMetrika(12345678, () => true);
    assert.equal(f.scripts.length, 0);
  }
});

test("revocation while a script loads prevents deferred initialization", () => {
  const f = fixture();
  const stop = f.api.startMetrika(12345678, () => true);
  assert.equal(f.scripts.length, 1);
  const script = f.scripts[0];
  const staleLoadCallback = script.onload;
  stop();
  assert.equal(script.onload, null);
  assert.equal(script.removed, true);
  assert.equal(f.window.ym, undefined);
  staleLoadCallback();
  assert.equal(f.window.ym, undefined);
  f.api.startMetrika(12345678, () => true);
  const replacement = f.window.ym;
  staleLoadCallback();
  assert.equal(f.window.ym, replacement, "a stale callback must not remove a later explicitly accepted session");
});

test("consent is checked again after download; no calls after expiry", () => {
  const f = fixture();
  let allowed = true;
  f.api.startMetrika(12345678, () => allowed);
  allowed = false;
  f.scripts[0].onload();
  assert.equal(f.window.ym, undefined);
  assert.equal(f.scripts[0].removed, true);
});

test("accepted analytics disable intrusive options and send only approved paths", () => {
  const f = fixture();
  const calls = [];
  f.api.startMetrika(12345678, () => true);
  assert.equal(f.scripts[0].src, "https://mc.yandex.ru/metrika/tag.js");
  assert.equal(f.scripts[0].referrerPolicy, "origin");
  f.window.ym = (...args) => calls.push(args);
  f.scripts[0].onload();
  const options = calls.find((call) => call[1] === "init")[2];
  for (const name of ["webvisor", "trackLinks", "clickmap", "trackHash", "ecommerce", "childIframe", "sendTitle"]) assert.equal(options[name], false);
  assert.equal(options.defer, true);
  assert.equal(calls.filter((call) => call[1] === "hit").length, 1);
  f.api.recordAnalyticsPage("/");
  f.api.recordAnalyticsPage("/admin");
  f.api.recordAnalyticsPage("/contacts?email=private@example.test");
  f.api.recordAnalyticsPage("/contacts");
  const hits = calls.filter((call) => call[1] === "hit");
  assert.deepEqual(hits.map((hit) => hit[2]), ["https://posadmin.ru/", "https://posadmin.ru/contacts"]);
  assert.equal(hits[1][3].referer, "https://posadmin.ru/");
  f.api.stopMetrika();
  assert.equal(calls.at(-1)[1], "destruct");
  assert.equal(f.window.ym, undefined);
  assert.ok(f.cookieWrites.every((cookie) => cookie.startsWith("_ym_")));
  assert.ok(f.cookieWrites.some((cookie) => cookie.includes("Domain=.posadmin.ru")));
  const count = calls.length;
  f.api.recordAnalyticsPage("/");
  assert.equal(calls.length, count);
});
