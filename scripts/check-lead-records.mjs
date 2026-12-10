// Offline integration: real temporary SQLite, frozen server clock, stub Telegram.
// No credentials, real submissions or production databases are accessed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = mkdtempSync(path.join(tmpdir(), "posadmin-leads-test-"));
const require = createRequire(import.meta.url);
const env = { NODE_ENV: "production", POSADMIN_DATA_DIR: directory };
const isolatedGlobal = {};
const modules = new Map();
const deliveries = [];
const diagnosticLogs = [];
let clock = Date.UTC(2026, 11, 3, 12, 0, 0);
let deliveryFails = false;
let configurationAvailable = true;
let serial = 0;
class TestDate extends Date {
  constructor(...args) { super(...(args.length ? args : [clock])); }
  static now() { return clock; }
}
const defaultConfig = { token: "offline-token", chatId: "offline-chat" };
const managerConfig = { ...defaultConfig, messageThreadId: 23 };

function load(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const resolve = (id) => {
    if (id === "server-only") return {};
    if (id === "next/server") return { NextResponse: { json: (body, init) => Response.json(body, init) } };
    if (id === "@/lib/pricing-store") return { getPricingSnapshot: () => ({ config: load("lib/pricing-config.ts").DEFAULT_PRICING, revision: 0, updatedAt: null }) };
    if (id === "@/lib/telegram-leads") return {
      getTelegramLeadConfig: () => configurationAvailable ? defaultConfig : null,
      getTelegramCallbackConfig: () => configurationAvailable ? managerConfig : null,
      deliverTelegramLead: async (config, message) => {
        const requestId = message.match(/WEB-\d{2}\.\d{2}\.\d{4}-\d{2,}/)?.[0];
        assert.ok(requestId, "the Telegram message includes its persisted, dated website ID");
        const persisted = db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(requestId);
        assert.ok(persisted, "primary local record exists before external delivery");
        assert.equal(persisted.delivery_status, "pending");
        assert.equal(persisted.consent_accepted, 1);
        assert.equal(persisted.consent_document_snapshot, consentSnapshot);
        assert.equal(persisted.consent_document_sha256, createHash("sha256").update(consentSnapshot).digest("hex"));
        deliveries.push({ requestId, config, message });
        if (deliveryFails) throw new Error("sensitive-token-url-private-contact");
      },
    };
    if (id.startsWith("@/")) return load(`${id.slice(2)}.ts`);
    if (id.startsWith(".") && id.endsWith(".json")) return require(path.resolve(path.dirname(filename), id));
    if (id.startsWith(".")) return load(path.relative(root, path.resolve(path.dirname(filename), `${id}.ts`)));
    // Source reads only use this test loader. Runtime credential-file reads are blocked.
    if (id === "node:fs") return { ...require(id), readFileSync() { throw new Error("Credential reads are disabled."); } };
    return require(id);
  };
  new Function("require", "module", "exports", "process", "globalThis", "Date", "fetch", "console", code)(
    resolve, module, module.exports, { env, cwd: () => root, platform: process.platform }, isolatedGlobal, TestDate,
    async () => { throw new Error("Network is disabled."); },
    { error(...values) { diagnosticLogs.push(values.join(" ")); } },
  );
  return module.exports;
}

const privacy = load("lib/privacy-config.ts");
const consentSnapshot = load("lib/legal-content.ts").PERSONAL_DATA_CONSENT_SNAPSHOT;
let records = load("lib/lead-records.ts");
let db = load("lib/admin-db.ts").getAdminDatabase();
records.purgeExpiredLeadRecords();
const callback = load("app/api/callback/route.ts");
const project = load("app/api/project-request/route.ts");
const consent = { personalDataConsent: true, personalDataConsentVersion: privacy.PERSONAL_DATA_CONSENT_VERSION };
const routes = [
  { name: "callback", handler: callback.POST, body: { ...consent, phone: " +7 (999) 123-45-67 ", contactSoon: true }, source: "callback" },
  { name: "project-request", handler: project.POST, body: { ...consent, projectStage: "new", contactMethod: "phone", contact: " +7 (999) 123-45-67 ", task: "  Подключить кассу  " }, source: "project-request" },
];
const count = () => db.prepare("SELECT COUNT(*) AS count FROM lead_records").get().count;
const latest = () => db.prepare("SELECT * FROM lead_records ORDER BY received_at DESC, rowid DESC LIMIT 1").get();
const sequence = (requestId) => Number(requestId.slice(requestId.lastIndexOf("-") + 1));
const post = (route, body = route.body) => {
  clock += 1000;
  return route.handler(new Request(`https://posadmin.ru/api/${route.name}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": `private-ip-${++serial}`, "user-agent": "private-agent", "referer": "https://example.test/?private-query=secret" },
    body: JSON.stringify(body),
  }));
};
const assertEvidence = (record) => {
  assert.equal(record.consent_version, privacy.PERSONAL_DATA_CONSENT_VERSION);
  assert.equal(record.consent_document_url, privacy.PERSONAL_DATA_CONSENT_URL);
  assert.equal(record.consent_accepted_at, record.received_at);
  assert.equal(record.expires_at - record.received_at, privacy.LEAD_RETENTION_DAYS * 86400000);
  assert.equal(record.consent_document_snapshot, consentSnapshot);
  assert.equal(record.consent_document_sha256, createHash("sha256").update(consentSnapshot).digest("hex"));
};

test("dated website IDs, lead consent evidence, local-first delivery and bounded retention", async (t) => {
  try {
    await t.test("callback, project and questionnaire share the same Moscow-day sequence", async () => {
      const projectSelection = load("lib/project-scope.ts").getDefaultProjectSelection("quick-service");
      for (const [route, body, expectedId] of [
        [routes[0], routes[0].body, "WEB-03.12.2026-01"],
        [routes[1], routes[1].body, "WEB-03.12.2026-02"],
        [routes[1], { ...routes[1].body, projectSelection }, "WEB-03.12.2026-03"],
      ]) {
        const response = await post(route, body);
        assert.equal(response.status, 200);
        assert.equal((await response.json()).requestId, expectedId);
        assert.equal(deliveries.at(-1).requestId, expectedId);
        assert.equal(latest().request_id, expectedId);
      }
    });

    for (const route of routes) {
      await t.test(`${route.name}: current explicit consent persists normalized data before delivery`, async () => {
        const response = await post(route, { ...route.body, unknownPrivateField: "must-not-be-saved" });
        assert.equal(response.status, 200);
        const { requestId } = await response.json();
        assert.match(requestId, /^WEB-03\.12\.2026-\d{2,}$/);
        const record = db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(requestId);
        assertEvidence(record);
        assert.equal(record.source, route.source);
        assert.equal(record.delivery_status, "sent");
        assert.equal(record.delivered_at, clock);
        assert.equal(record.delivery_error_code, null);
        const payload = JSON.parse(record.payload_json);
        assert.equal(payload.phone || payload.contact, "+79991234567");
        assert.equal(payload.unknownPrivateField, undefined);
        assert.equal(record.payload_json.includes("private-"), false);
        assert.equal(record.payload_json.includes("must-not-be-saved"), false);
        if (route.name === "callback") assert.deepEqual(payload.schedule, { mode: "soon" });
        else assert.equal(payload.task, "Подключить кассу");
      });

      await t.test(`${route.name}: invalid consent/version and honeypots never persist or deliver`, async () => {
        const before = count();
        const outbound = deliveries.length;
        const previousNumber = sequence(latest().request_id);
        for (const version of [undefined, null, "2026-12-03", "2026-12-07", 20261203, {}, `${privacy.PERSONAL_DATA_CONSENT_VERSION} `]) {
          assert.equal((await post(route, { ...route.body, personalDataConsentVersion: version })).status, 400);
        }
        for (const accepted of [undefined, false, "true", 1]) {
          assert.equal((await post(route, { ...route.body, personalDataConsent: accepted })).status, 400);
        }
        const honeypot = await post(route, { ...route.body, website: "bot.example" });
        assert.equal(honeypot.status, 200);
        const honeypotResult = await honeypot.json();
        assert.equal(honeypotResult.ok, true);
        if (route.name === "project-request") assert.match(honeypotResult.requestId, /^PRJ-/);
        else assert.equal(honeypotResult.requestId, undefined);
        assert.equal(count(), before);
        assert.equal(deliveries.length, outbound);
        const accepted = await post(route);
        assert.equal(accepted.status, 200);
        assert.equal(sequence((await accepted.json()).requestId), previousNumber + 1);
      });

      await t.test(`${route.name}: Telegram failure retains the consent record and a fixed error code`, async () => {
        deliveryFails = true;
        try { assert.equal((await post(route)).status, 502); }
        finally { deliveryFails = false; }
        const record = latest();
        assertEvidence(record);
        assert.equal(record.delivery_status, "failed");
        assert.equal(record.delivery_error_code, "telegram_delivery_failed");
        assert.equal(record.delivered_at, null);
      });

      await t.test(`${route.name}: missing Telegram configuration still retains a primary local record`, async () => {
        const outbound = deliveries.length;
        configurationAvailable = false;
        try { assert.equal((await post(route)).status, 503); }
        finally { configurationAvailable = true; }
        assertEvidence(latest());
        assert.equal(latest().delivery_error_code, "telegram_configuration_missing");
        assert.equal(deliveries.length, outbound);
      });

      await t.test(`${route.name}: persistence failure stops external delivery`, async () => {
        const before = count();
        const outbound = deliveries.length;
        const previousNumber = sequence(latest().request_id);
        db.exec("CREATE TEMP TRIGGER fail_lead_insert BEFORE INSERT ON lead_records BEGIN SELECT RAISE(FAIL, 'sensitive-db-error'); END");
        try { assert.equal((await post(route)).status, 503); }
        finally { db.exec("DROP TRIGGER fail_lead_insert"); }
        assert.equal(count(), before);
        assert.equal(deliveries.length, outbound);
        const accepted = await post(route);
        assert.equal(accepted.status, 200);
        assert.equal(sequence((await accepted.json()).requestId), previousNumber + 1, "failed INSERT rolls back its sequence allocation");
      });

      await t.test(`${route.name}: an audit update failure never asks to resend an already delivered request`, async () => {
        const outbound = deliveries.length;
        db.exec("CREATE TEMP TRIGGER fail_lead_update BEFORE UPDATE ON lead_records BEGIN SELECT RAISE(FAIL, 'sensitive-db-error'); END");
        try { assert.equal((await post(route)).status, 200); }
        finally { db.exec("DROP TRIGGER fail_lead_update"); }
        assert.equal(deliveries.length, outbound + 1);
        assert.equal(latest().delivery_status, "pending");
        assertEvidence(latest());
      });
    }

    await t.test("automation questionnaire preserves normalized selection and its existing manager topic", async () => {
      const route = routes[1];
      const projectSelection = load("lib/project-scope.ts").getDefaultProjectSelection("quick-service");
      assert.equal((await post(route, { ...route.body, projectSelection })).status, 200);
      assert.equal(latest().source, "automation-questionnaire");
      assert.deepEqual(JSON.parse(latest().payload_json).projectSelection, projectSelection);
      assert.equal(deliveries.at(-1).config.messageThreadId, 23);
    });

    await t.test("new allocations preserve existing consent evidence and completed delivery state", () => {
      const record = latest();
      const requestId = records.storeAcceptedLead({ source: "callback", payload: { phone: "+70000000000" } });
      assert.notEqual(requestId, record.request_id);
      assert.equal(sequence(requestId), sequence(record.request_id) + 1);
      assert.deepEqual(db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(record.request_id), record);
      assert.throws(() => records.markLeadDelivery(record.request_id, "telegram_delivery_failed"));
      assert.equal(db.prepare("SELECT delivery_status FROM lead_records WHERE request_id = ?").get(record.request_id).delivery_status, "sent");
    });

    await t.test("the sequence resets at Moscow midnight while UTC is still on the previous date", async () => {
      clock = Date.UTC(2026, 11, 3, 20, 59, 58);
      const beforeMidnight = await post(routes[0]);
      assert.equal(beforeMidnight.status, 200);
      assert.match((await beforeMidnight.json()).requestId, /^WEB-03\.12\.2026-\d{2,}$/);
      const midnight = await post(routes[1]);
      assert.equal(midnight.status, 200);
      assert.equal((await midnight.json()).requestId, "WEB-04.12.2026-01");
      assert.equal(deliveries.at(-1).requestId, "WEB-04.12.2026-01");
    });

    await t.test("a reopened database preserves sequence and legacy WEB/PRJ records unchanged", () => {
      const sample = latest();
      const legacyRows = ["WEB-LEGACY-42", "PRJ-LEGACY-43"].map((requestId) => {
        const row = { ...sample, request_id: requestId };
        const columns = Object.keys(row);
        db.prepare(`INSERT INTO lead_records (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...Object.values(row));
        return db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(requestId);
      });
      db.close();
      delete isolatedGlobal.posadminDatabase;
      modules.clear();
      records = load("lib/lead-records.ts");
      db = load("lib/admin-db.ts").getAdminDatabase();
      clock += 1000;
      assert.equal(records.storeAcceptedLead({ source: "callback", payload: { phone: "+70000000000" } }), "WEB-04.12.2026-02");
      for (const legacy of legacyRows) assert.deepEqual(db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(legacy.request_id), legacy);
    });

    await t.test("the daily counter continues beyond 99 without truncating or reusing identifiers", () => {
      const allocated = [];
      for (let number = 3; number <= 101; number += 1) {
        const source = number % 2 ? "callback" : "project-request";
        const requestId = records.storeAcceptedLead({ source, payload: { contact: "offline@example.test" } });
        assert.equal(requestId, `WEB-04.12.2026-${String(number).padStart(2, "0")}`);
        allocated.push(requestId);
      }
      assert.equal(new Set(allocated).size, allocated.length);
      assert.deepEqual(allocated.slice(-3), ["WEB-04.12.2026-99", "WEB-04.12.2026-100", "WEB-04.12.2026-101"]);
    });

    await t.test("expired leads and consent evidence are purged at the exact boundary, including on the next store", () => {
      const target = latest();
      clock = target.expires_at - 1;
      records.purgeExpiredLeadRecords();
      assert.ok(db.prepare("SELECT request_id FROM lead_records WHERE request_id = ?").get(target.request_id));
      records.storeAcceptedLead({ source: "project-request", payload: { contact: "new@example.test" } });
      clock += 1;
      records.storeAcceptedLead({ source: "project-request", payload: { contact: "later@example.test" } });
      assert.equal(db.prepare("SELECT * FROM lead_records WHERE request_id = ?").get(target.request_id), undefined);
      assert.equal(count(), 2);
      clock += privacy.LEAD_RETENTION_DAYS * 86400000;
      assert.equal(records.purgeExpiredLeadRecords(), 2);
      assert.equal(count(), 0);
    });

    await t.test("maintenance CLI requires an explicit command and cleans a separate temporary database", () => {
      const cliDirectory = path.join(directory, "cli-case");
      const cliEnv = { ...process.env, POSADMIN_DATA_DIR: cliDirectory, NODE_ENV: "production" };
      const script = path.join(root, "scripts/purge-leads.mjs");
      const usage = spawnSync(process.execPath, [script], { env: cliEnv, encoding: "utf8", timeout: 20000 });
      assert.equal(usage.status, 0, usage.stderr);
      assert.equal(existsSync(cliDirectory), false);
      const init = spawnSync(process.execPath, [script, "--apply"], { env: cliEnv, encoding: "utf8", timeout: 20000 });
      assert.equal(init.status, 0, init.stderr);
      const cliDb = new DatabaseSync(path.join(cliDirectory, "posadmin.sqlite"));
      try {
        const row = {
          id: "PRJ-CLI-EXPIRED", source: "project-request", received: 1, expires: 2,
          payload: JSON.stringify({ contact: "expired@example.test" }),
        };
        cliDb.prepare(`INSERT INTO lead_records VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'sent', ?, NULL, ?)`).run(
          row.id, row.source, row.received, row.expires, row.payload, row.received,
          privacy.PERSONAL_DATA_CONSENT_VERSION, privacy.PERSONAL_DATA_CONSENT_URL,
          createHash("sha256").update(consentSnapshot).digest("hex"), consentSnapshot, row.received, row.received,
        );
        const purge = spawnSync(process.execPath, [script, "--apply"], { env: cliEnv, encoding: "utf8", timeout: 20000 });
        assert.equal(purge.status, 0, purge.stderr);
        assert.match(purge.stdout, /removed: 1/);
        assert.equal(cliDb.prepare("SELECT COUNT(*) AS count FROM lead_records").get().count, 0);
      } finally { cliDb.close(); }
      const invalid = spawnSync(process.execPath, [script, "--apply"], { env: { ...cliEnv, POSADMIN_DATA_DIR: "relative-directory" }, encoding: "utf8", timeout: 20000 });
      assert.equal(invalid.status, 1);
    });

    await t.test("diagnostic logs never include private payloads, exception details or tokens", () => {
      assert.ok(diagnosticLogs.length > 0);
      assert.doesNotMatch(diagnosticLogs.join("\n"), /sensitive-|9991234567|private-|offline-token|example\.test/);
    });
  } finally {
    isolatedGlobal.posadminDatabase?.connection.close();
    const cleanupTarget = path.resolve(directory);
    const tempRoot = path.resolve(tmpdir());
    if (!cleanupTarget.startsWith(`${tempRoot}${path.sep}`) || !path.basename(cleanupTarget).startsWith("posadmin-leads-test-")) {
      throw new Error("Refusing to remove an unexpected test directory.");
    }
    rmSync(cleanupTarget, { recursive: true, force: true });
  }
});
