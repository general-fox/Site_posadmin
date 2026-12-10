import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const moduleUrl = new URL("./request-number.js", import.meta.url).href;

function fixture(t) {
  const root = realpathSync(tmpdir());
  const directory = mkdtempSync(join(root, "posadmin-request-number-"));
  t.after(() => {
    // Recursive cleanup is limited to this test's newly created temp directory.
    assert.equal(dirname(realpathSync(directory)), root);
    assert.ok(basename(directory).startsWith("posadmin-request-number-"));
    rmSync(directory, { recursive: true, force: true });
  });
  return directory;
}

async function allocate(directory, dates) {
  const source = `
    import { nextRequestNumber } from ${JSON.stringify(moduleUrl)};
    const dates = ${JSON.stringify(dates)};
    process.stdout.write(JSON.stringify(dates.map(date => nextRequestNumber(new Date(date)))));
  `;
  const { stdout } = await run(process.execPath, ["--input-type=module", "--eval", source], {
    env: { BOT_DATA_DIR: directory, TZ: "Pacific/Honolulu" },
    timeout: 30000,
  });
  return JSON.parse(stdout);
}

test("numbers follow Moscow midnight and year boundaries, independently of server timezone", async (t) => {
  const directory = fixture(t);
  assert.deepEqual(await allocate(directory, [
    "2026-12-07T20:59:59.999Z",
    "2026-12-07T21:00:00.000Z",
    "2026-12-07T21:00:00.001Z",
    "2026-12-31T20:59:59.999Z",
    "2026-12-31T21:00:00.000Z",
    "2026-12-07T20:59:59.999Z",
  ]), [
    "BOT-07.12.2026-01", "BOT-08.12.2026-01", "BOT-08.12.2026-02",
    "BOT-31.12.2026-01", "BOT-01.01.2027-01", "BOT-07.12.2026-02",
  ]);
});

test("99 wraps to 01 on the same day and the database contains counters only", async (t) => {
  const directory = fixture(t);
  const numbers = await allocate(directory, Array(101).fill("2026-12-08T12:00:00.000Z"));
  assert.equal(numbers[0], "BOT-08.12.2026-01");
  assert.deepEqual(numbers.slice(97), ["BOT-08.12.2026-98", "BOT-08.12.2026-99", "BOT-08.12.2026-01", "BOT-08.12.2026-02"]);
  const db = new DatabaseSync(join(directory, "request-numbers.sqlite"), { readOnly: true });
  try {
    assert.deepEqual(db.prepare("PRAGMA table_info(request_number_counters)").all().map(row => row.name), ["moscow_day", "last_number"]);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM request_number_counters").get().count, 1);
  } finally {
    db.close();
  }
});

test("a new process continues the persisted number after a restart", async (t) => {
  const directory = fixture(t);
  const dates = ["2026-12-08T12:00:00.000Z"];
  assert.deepEqual(await allocate(directory, dates), ["BOT-08.12.2026-01"]);
  assert.deepEqual(await allocate(directory, dates), ["BOT-08.12.2026-02"]);
});

test("the BOT prefix preserves an existing daily counter without migration or reset", async (t) => {
  const directory = fixture(t);
  const db = new DatabaseSync(join(directory, "request-numbers.sqlite"));
  try {
    db.exec(`
      CREATE TABLE request_number_counters (
        moscow_day TEXT PRIMARY KEY NOT NULL,
        last_number INTEGER NOT NULL CHECK (last_number BETWEEN 1 AND 99)
      );
      INSERT INTO request_number_counters VALUES ('2026-12-08', 42);
    `);
  } finally {
    db.close();
  }
  assert.deepEqual(await allocate(directory, ["2026-12-08T12:00:00.000Z"]), ["BOT-08.12.2026-43"]);
});

test("concurrent processes atomically allocate distinct numbers before wrap", async (t) => {
  const directory = fixture(t);
  const batches = await Promise.all(Array.from({ length: 6 }, () =>
    allocate(directory, Array(12).fill("2026-12-08T12:00:00.000Z"))));
  const numbers = batches.flat().sort();
  assert.deepEqual(numbers, Array.from({ length: 72 }, (_, index) => `BOT-08.12.2026-${String(index + 1).padStart(2, "0")}`));
});

test("a relative BOT_DATA_DIR is rejected", async () => {
  await assert.rejects(allocate("relative-data", ["2026-12-08T12:00:00.000Z"]), /BOT_DATA_DIR must be an absolute path/);
});
