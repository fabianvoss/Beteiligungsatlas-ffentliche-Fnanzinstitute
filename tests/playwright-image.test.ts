import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";

const script = resolve(
  import.meta.dirname,
  "../scripts/check-playwright-image.ts",
);
const { version } = createRequire(import.meta.url)(
  "@playwright/test/package.json",
) as { version: string };

const folder = mkdtempSync(join(tmpdir(), "playwright-image-"));
after(() => rmSync(folder, { recursive: true }));

/** Runs the check as the CI does, against a stand-in for the image's note. */
function check(note?: object) {
  const path = join(folder, note ? "docker-info.json" : "missing.json");
  if (note) writeFileSync(path, JSON.stringify(note));
  return spawnSync(process.execPath, [script, path], { encoding: "utf8" });
}

test("Ein Image in der Playwright-Version des Projekts geht durch", () => {
  assert.equal(check({ driverVersion: version }).status, 0);
});

test("Ein Image in anderer Version scheitert und nennt beide Versionen", () => {
  const run = check({ driverVersion: "1.0.0" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Image.*1\.0\.0/);
  assert.ok(run.stderr.includes(version));
  assert.match(run.stderr, /pages\.yml/);
});

test("Ohne Versionsangabe im Image scheitert der Lauf verständlich", () => {
  for (const run of [check(), check({})]) {
    assert.equal(run.status, 1);
    assert.match(run.stderr, /Playwright-Image/);
  }
});
