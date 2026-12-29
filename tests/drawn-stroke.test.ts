import { test } from "node:test";
import assert from "node:assert/strict";
import { drawnStroke } from "./drawn-stroke.ts";

// Native Chromium Mobil pixel alpha samples at half-pixel spacing from exact
// immutable full stock (CI 52632825022). Solid/missing replay changes only the
// selected stroke; the arrowhead, erasures and background remain as painted.
const actual = [
  107, 194, 194, 170, 180, 189, 189, 166, 200, 200, 142, 152, 152, 14, 14, 0, 0,
  0, 0, 105, 105, 116, 187, 187, 144, 172, 172, 163, 163, 150, 182, 113, 113,
  22, 22, 0, 0, 0, 0, 54, 54, 217, 217, 132, 204, 204, 193, 193, 193, 178, 178,
  178, 164, 42, 8, 8, 6, 4, 3, 80, 80, 128, 208, 208, 150, 196, 196, 168, 183,
  183, 183, 160, 160, 34, 0, 0, 2, 5, 6, 19, 202, 202, 202, 201, 201, 107, 190,
  190, 133, 175, 175, 153, 153, 210, 210, 210, 215, 218, 218, 224, 224, 230,
  230, 230, 212, 212, 212, 127, 102, 75, 75, 6, 6, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
];
const solid = [
  144, 193, 193, 163, 180, 189, 189, 166, 200, 200, 148, 208, 208, 110, 214,
  214, 214, 214, 214, 208, 208, 208, 199, 199, 163, 180, 180, 180, 180, 163,
  200, 149, 208, 208, 208, 214, 214, 214, 214, 214, 110, 208, 208, 144, 199,
  199, 187, 187, 187, 180, 163, 193, 193, 145, 209, 209, 214, 214, 214, 216,
  216, 216, 208, 208, 133, 199, 199, 155, 187, 187, 180, 172, 193, 193, 144,
  204, 204, 211, 211, 211, 216, 216, 216, 211, 211, 133, 199, 199, 155, 187,
  187, 172, 172, 210, 210, 210, 219, 238, 238, 249, 249, 228, 228, 228, 211,
  211, 211, 133, 102, 77, 77, 8, 8, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0,
];
const missing = [
  0, 0, 0, 3, 5, 7, 7, 8, 8, 8, 8, 8, 8, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 4, 5, 10, 14, 10, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  6, 8, 8, 8, 8, 6, 4, 3, 5, 5, 5, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2,
  5, 6, 8, 8, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 78, 127, 210, 210, 210, 215, 218,
  218, 218, 217, 106, 87, 87, 2, 0, 0, 0, 0, 5, 5, 3, 3, 2, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];
const clean = [
  217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 7, 7, 8, 8, 0, 0,
  0, 0, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 0, 0, 0, 0,
  0, 0, 0, 0, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 0, 0,
  0, 0, 0, 0, 0, 0, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217, 217,
  8, 8, 4, 4, 0, 0, 0, 0, 217, 217, 217, 217, 203, 203, 176, 176, 164, 164, 164,
  164, 0, 0, 0, 0, 0, 0, 0, 0, 164, 164, 164, 164, 164, 164, 164, 164, 164, 164,
  164, 164, 0, 0, 0, 0, 0, 0, 0, 0, 164, 164, 166, 166, 164, 164, 164, 164, 164,
  164, 164, 164, 0, 0, 0, 0, 0, 0, 0, 0, 164, 164, 164, 164, 164, 164, 164, 164,
  164, 164, 164, 164, 0, 0, 0, 0, 0, 0, 0, 0, 217, 217, 217, 217, 217, 217, 217,
  217, 217, 217, 218, 218, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 217, 217, 217, 217, 108,
  108, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 108, 108, 218, 218, 219, 219, 18, 18, 14, 14, 0, 0, 0, 0, 217,
  217,
];
const classify = (alpha: number[]) =>
  drawnStroke(alpha.map((a) => [118, 184, 255, a])).dash;

test("Die wiederholte gestrichelte Linie bleibt trotz des eigenen Pfeilkopfes gestrichelt", () => {
  assert.equal(classify(actual), "dashed");
  assert.equal(classify([...actual].reverse()), "dashed");
  assert.equal(classify(clean), "dashed");
});
test("Die tatsächlich durchgezogene veränderte Linie und der verbliebene Pfeil allein bestehen die Strichelprobe nicht", () => {
  assert.equal(classify(solid), "solid");
  assert.equal(classify([...solid].reverse()), "solid");
  assert.notEqual(classify(missing), "dashed");
});
test("Einzelne Lücken einer sichtbaren durchgezogenen Linie ändern ihren Stil nicht", () => {
  const alpha = Array.from({ length: 160 }, (_, i) =>
    i >= 45 && i < 75 ? 0 : 210,
  );
  assert.equal(classify(alpha), "solid");
});
test("Punkte und fehlende Linien bleiben verschieden", () => {
  const dots = Array.from({ length: 160 }, (_, i) => (i % 10 < 2 ? 210 : 0));
  assert.equal(classify(dots), "dotted");
  assert.equal(classify(Array(160).fill(0)), "none");
});

test("Eine lange durchgezogene Strecke bleibt trotz vorheriger ähnlicher Lücken durchgezogen", () => {
  const alpha = Array.from({ length: 270 }, (_, i) =>
    i >= 60 || i % 20 < 12 ? 210 : 0,
  );
  assert.equal(classify(alpha), "solid");
});
