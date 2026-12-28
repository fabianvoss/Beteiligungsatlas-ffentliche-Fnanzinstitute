import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
const tests = join(self, "..");

// A pause by the clock catches a movement elsewhere on every machine.
test("Kein Test wartet eine feste Zeit ab", () => {
  const waiting = readdirSync(tests, { recursive: true, encoding: "utf8" })
    .map((file) => join(tests, file))
    .filter((path) => path !== self && /\.tsx?$/.test(path))
    .filter((path) => readFileSync(path, "utf8").includes("waitForTimeout"))
    .map((path) => relative(tests, path));
  assert.deepEqual(
    waiting,
    [],
    "Statt waitForTimeout auf einen Zustand warten oder die Uhr anhalten (installClock und freeze in controls.ts).",
  );
});
