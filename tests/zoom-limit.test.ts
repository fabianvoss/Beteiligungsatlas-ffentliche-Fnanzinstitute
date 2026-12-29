import { test } from "node:test";
import assert from "node:assert/strict";
import { closeUpZoomLimit } from "./graphs.ts";

test("Bis 2.000 Institutionen bleibt die bisherige Grenze unverändert", () => {
  assert.equal(closeUpZoomLimit(100), 16.5);
  assert.equal(closeUpZoomLimit(1600), 66);
  for (let count = 0; count <= 2000; count++)
    assert.equal(closeUpZoomLimit(count), 1.65 * Math.sqrt(count));
});

// Actual Canvas, unchanged historical graph hashes, Desktop and Mobil.
// See the measured series and CI runs in docs/wiki/dichte-netze.md.
test("Die gemessene größte Nähe passt auch in den dichten gewachsenen Bestand", () => {
  for (const [count, desktop, mobil] of [
    [1093, 30.252, 39.156],
    [1178, 31.788, 35.442],
    [1578, 45.962, 50.114], // zoom only: missing names remain a separate failure
    [2099, 87.714, 86.565],
    [2129, 95.612, 90.219],
    [2197, 88.943, 92.95],
    [2747, 90.405, 93.029],
    [3296, 81.606, 94.039],
  ]) {
    assert.ok(Math.max(desktop, mobil) < closeUpZoomLimit(count), `${count}`);
  }
});

test("Die Grenze bleibt endlich, monoton und weist übermäßige Nähe zurück", () => {
  let previous = 0;
  for (let count = 1; count <= 10000; count++) {
    const limit = closeUpZoomLimit(count);
    assert.ok(Number.isFinite(limit) && limit >= previous, `${count}`);
    previous = limit;
  }
  assert.ok(closeUpZoomLimit(2099) < 100);
  assert.equal(closeUpZoomLimit(2129), 100);
  assert.equal(closeUpZoomLimit(2500), 100);
  assert.ok(107.83 >= closeUpZoomLimit(3296));
  assert.equal(closeUpZoomLimit(4096), 105.6);
});
