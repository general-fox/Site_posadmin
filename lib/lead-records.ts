import "server-only";
import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getAdminDatabase, withAdminTransaction } from "./admin-db";
import {
  LEAD_RETENTION_DAYS,
  PERSONAL_DATA_CONSENT_URL,
  PERSONAL_DATA_CONSENT_VERSION,
} from "./privacy-config";
import { PERSONAL_DATA_CONSENT_SNAPSHOT } from "./legal-content";

export type LeadSource = "callback" | "project-request" | "automation-questionnaire";
export type LeadDeliveryFailure = "telegram_configuration_missing" | "telegram_delivery_failed";

const initialized = new WeakSet<DatabaseSync>();
const DAY_MS = 24 * 60 * 60 * 1000;
const moscowDay = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** No contacts, request bodies, headers or database errors are written to console. */
function prepareLeadDatabase(now: number) {
  const db = getAdminDatabase();
  if (!initialized.has(db)) {
    db.exec(`
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS lead_records (
        request_id TEXT PRIMARY KEY,
        source TEXT NOT NULL CHECK (source IN ('callback', 'project-request', 'automation-questionnaire')),
        received_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
        consent_accepted INTEGER NOT NULL CHECK (consent_accepted = 1),
        consent_accepted_at INTEGER NOT NULL,
        consent_version TEXT NOT NULL,
        consent_document_url TEXT NOT NULL,
        consent_document_sha256 TEXT NOT NULL,
        consent_document_snapshot TEXT NOT NULL,
        delivery_status TEXT NOT NULL CHECK (delivery_status IN ('pending', 'sent', 'failed')),
        delivery_updated_at INTEGER NOT NULL,
        delivery_error_code TEXT CHECK (delivery_error_code IS NULL OR delivery_error_code IN ('telegram_configuration_missing', 'telegram_delivery_failed')),
        delivered_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS lead_records_expiry ON lead_records(expires_at);
      CREATE TABLE IF NOT EXISTS web_lead_daily_counters (
        moscow_day TEXT PRIMARY KEY NOT NULL,
        last_number INTEGER NOT NULL CHECK (last_number > 0)
      );
    `);
    initialized.add(db);
  }
  const purged = Number(db.prepare("DELETE FROM lead_records WHERE expires_at <= ?").run(now).changes);
  // secure_delete clears deleted cells; checkpoint also removes obsolete WAL pages
  // when no other reader is holding them. Backups have their own retention policy.
  if (purged > 0) db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  return { db, purged };
}

/** Run by scheduled maintenance as well as automatically on each store/open. */
export function purgeExpiredLeadRecords(): number {
  return prepareLeadDatabase(Date.now()).purged;
}

/** Called only after validation, before any external delivery is attempted. */
export function storeAcceptedLead(input: {
  source: LeadSource;
  payload: Record<string, unknown>;
}): string {
  if (!PERSONAL_DATA_CONSENT_SNAPSHOT.trim() || !Number.isInteger(LEAD_RETENTION_DAYS) || LEAD_RETENTION_DAYS <= 0) {
    throw new Error("Lead privacy configuration is missing.");
  }
  const payload = JSON.stringify(input.payload);
  if (!payload || Buffer.byteLength(payload, "utf8") > 32 * 1024) throw new Error("Invalid normalized lead.");
  const now = Date.now();
  prepareLeadDatabase(now);
  const date = moscowDay.format(now);
  const documentHash = createHash("sha256").update(PERSONAL_DATA_CONSENT_SNAPSHOT, "utf8").digest("hex");
  // Allocate the number and save the lead in one transaction.
  return withAdminTransaction((db) => {
    const counter = db.prepare(`
      INSERT INTO web_lead_daily_counters (moscow_day, last_number) VALUES (?, 1)
      ON CONFLICT(moscow_day) DO UPDATE SET last_number = last_number + 1
      RETURNING last_number
    `).get(date);
    if (typeof counter?.last_number !== "number") throw new Error("Lead number was not allocated.");
    const requestId = `WEB-${date}-${String(counter.last_number).padStart(2, "0")}`;

    db.prepare(`INSERT INTO lead_records (
      request_id, source, received_at, expires_at, payload_json,
      consent_accepted, consent_accepted_at, consent_version, consent_document_url,
      consent_document_sha256, consent_document_snapshot,
      delivery_status, delivery_updated_at, delivery_error_code, delivered_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'pending', ?, NULL, NULL)`).run(
      requestId, input.source, now, now + LEAD_RETENTION_DAYS * DAY_MS, payload,
      now, PERSONAL_DATA_CONSENT_VERSION, PERSONAL_DATA_CONSENT_URL,
      documentHash, PERSONAL_DATA_CONSENT_SNAPSHOT, now,
    );
    return requestId;
  });
}

export function markLeadDelivery(requestId: string, result: "sent" | LeadDeliveryFailure): void {
  const now = Date.now();
  const { db } = prepareLeadDatabase(now);
  const sent = result === "sent";
  const update = db.prepare(`UPDATE lead_records SET
    delivery_status = ?, delivery_updated_at = ?, delivery_error_code = ?, delivered_at = ?
    WHERE request_id = ? AND delivery_status = 'pending'`).run(
    sent ? "sent" : "failed", now, sent ? null : result, sent ? now : null, requestId,
  );
  if (Number(update.changes) !== 1) throw new Error("Lead delivery state was not updated.");
}
