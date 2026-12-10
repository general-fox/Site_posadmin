import { chmodSync, closeSync, lstatSync, mkdirSync, openSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const moscowDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Moscow",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function databasePath() {
  const configured = process.env.BOT_DATA_DIR;
  if (configured && !isAbsolute(configured)) {
    throw new Error("BOT_DATA_DIR must be an absolute path.");
  }
  const directory = resolve(configured || fileURLToPath(new URL("../private-data/bot/", import.meta.url)));
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filename = join(directory, "request-numbers.sqlite");

  // Create only our own file with private permissions; leave existing directory
  // permissions alone because BOT_DATA_DIR may be managed by the deployment.
  try {
    closeSync(openSync(filename, "wx", 0o600));
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  if (!lstatSync(filename).isFile()) {
    throw new Error("The request counter database must be a regular file.");
  }
  if (process.platform !== "win32") {
    try { chmodSync(filename, 0o600); } catch { /* Existing volume permissions may be managed externally. */ }
  }
  return filename;
}

/** Allocates one BOT-prefixed Moscow-day number; no contacts or lead content are stored. */
export function nextRequestNumber(now = new Date()) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError("A valid Date is required for the request number.");
  }
  const parts = Object.fromEntries(moscowDate.formatToParts(now).map(({ type, value }) => [type, value]));
  const dayKey = `${parts.year}-${parts.month}-${parts.day}`;
  const db = new DatabaseSync(databasePath());
  try {
    db.exec(`
      PRAGMA busy_timeout = 10000;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS request_number_counters (
        moscow_day TEXT PRIMARY KEY NOT NULL,
        last_number INTEGER NOT NULL CHECK (last_number BETWEEN 1 AND 99)
      );
    `);
    // One SQLite write statement serializes allocation across processes. There
    // is no separate read/increment pair that could allocate the same number.
    const row = db.prepare(`
      INSERT INTO request_number_counters (moscow_day, last_number) VALUES (?, 1)
      ON CONFLICT(moscow_day) DO UPDATE SET last_number = last_number % 99 + 1
      RETURNING last_number
    `).get(dayKey);
    return `BOT-${parts.day}.${parts.month}.${parts.year}-${String(row.last_number).padStart(2, "0")}`;
  } finally {
    db.close();
  }
}
