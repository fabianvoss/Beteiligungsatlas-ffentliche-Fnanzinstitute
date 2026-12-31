import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const lines = (file) =>
  readFileSync(new URL(file, import.meta.url), "utf8")
    .trim()
    .split("\n");
const runs = lines("initial.jsonl").map((line) => JSON.parse(line));
assert.equal(runs.length, 4);
assert.equal(new Set(runs.map((r) => r.sceneHash)).size, 1);
for (const { focus, sceneHash, timings, elapsed } of runs) {
  assert.equal(focus, "svbw");
  assert.match(sceneHash, /^[a-f0-9]{64}$/);
  const totals = {};
  for (const name of [
    "sky",
    "build",
    "surround",
    "compose",
    "paint",
    "scene",
  ]) {
    const values = timings[name];
    assert.ok(values.length > 0 && values.every(Number.isFinite));
    totals[name] = values.reduce((a, b) => a + b, 0).toFixed(1);
  }
  console.log({ elapsed, ...totals });
}
const prod = lines("initial-prod.log");
assert.ok(prod.some((line) => line.includes("1 passed")));
const state = (phase) =>
  prod
    .filter((line) => line.startsWith("ATLAS_TEMPO "))
    .map((line) => JSON.parse(line.slice("ATLAS_TEMPO ".length)))
    .find((row) => row.phase === phase).proof;
const start = state("select-SVBW-cold");
assert.equal(start.focus, "SVBW");
assert.equal(start.inbounds, 514);
assert.ok(Math.abs(state("drag-0").center.x - start.center.x - 75) < 1);
assert.ok(state("zoom-in-0").inbounds < start.inbounds);
for (const phase of ["drag-back-0", "zoom-out-0"]) {
  const after = state(phase);
  assert.equal(after.focus, start.focus);
  assert.equal(after.inbounds, start.inbounds);
  assert.ok(
    Math.hypot(
      after.center.x - start.center.x,
      after.center.y - start.center.y,
    ) < 1,
  );
}
