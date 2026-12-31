// node focused-proof.mjs <Playwright --reporter=list log>
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

const log = stripVTControlCharacters(readFileSync(process.argv[2], "utf8"));
assert.match(log, /^\s*4 passed\b/m);
const rows = (tag) =>
  log
    .split(/\r?\n/)
    .filter((line) => line.startsWith(tag + " "))
    .map((line) => JSON.parse(line.slice(tag.length + 1)));
const visual = rows("ATLAS_TEMPO_VISUAL");
for (const [phase, expected] of [
  [
    "SVB-Unmittelbar",
    ["52 Zweckverbände", "54 Sparkassen", "18 Gesellschaften"],
  ],
  ["SVWL-Unmittelbar", ["15 Städte", "28 Zweckverbände", "39 Sparkassen"]],
]) {
  const { project, heading, net, header, outside, conflicts, rasterMissing } =
    visual.find((v) => v.phase === phase);
  assert.deepEqual([...outside, ...conflicts, ...rasterMissing], []);
  const gaps = Object.fromEntries(
    heading.map((h) => [h.text, net.top + h.top * net.scale - header.bottom]),
  );
  for (const text of expected) assert.ok(gaps[text] >= 0, text);
  const result = { project, phase, headerGapPx: gaps };
  if (phase === "SVWL-Unmittelbar") {
    const city = heading.find((h) => h.text === "15 Städte");
    const association = heading.find((h) => h.text === "28 Zweckverbände");
    result.verticalGapPx = (association.top - city.bottom) * net.scale;
    assert.ok(result.verticalGapPx > 0);
  }
  console.log(JSON.stringify(result));
}
const [tap] = rows("ATLAS_TEMPO_TAP");
console.log(JSON.stringify({ phase: "star-position", point: tap.point }));
const tempo = rows("ATLAS_TEMPO");
const sample = (phase) => tempo.find((t) => t.phase === phase).proof;
assert.equal(sample("star-tap").focus, "Gemeinde Ittlingen");
assert.equal(sample("back-to-SVBW").focus, "SVBW");
const start = sample("select-SVBW-cold");
assert.equal(start.focus, "SVBW");
assert.ok(Math.abs(sample("drag-0").center.x - start.center.x - 75) < 1);
assert.ok(sample("zoom-in-0").inbounds < start.inbounds);
for (const phase of ["drag-back-0", "zoom-out-0"]) {
  const after = sample(phase);
  assert.equal(after.focus, start.focus);
  assert.equal(after.inbounds, start.inbounds);
  assert.ok(
    Math.hypot(
      after.center.x - start.center.x,
      after.center.y - start.center.y,
    ) < 1,
  );
}
for (const { project, phase, elapsed, p95, max, long, proof } of tempo)
  console.log(
    JSON.stringify({ project, phase, elapsed, p95, max, long, proof }),
  );
