import { test } from "node:test";
import assert from "node:assert/strict";
import { qualifyDissolveGrid } from "./dissolve-grid.ts";

test("a missed coarse raster can only defer to a stable, actually painted center", () => {
  const rounded = { x: 7, y: 8 };
  const other = { x: 7, y: 9 };
  const evidence = {
    painted: true,
    visible: true,
    exact: true,
    roundedHit: true,
    rounded,
    pixels: [other, rounded],
  };
  assert.deepEqual(qualifyDissolveGrid(evidence), [rounded, other]);
  for (const field of ["painted", "visible", "exact", "roundedHit"] as const)
    assert.deepEqual(qualifyDissolveGrid({ ...evidence, [field]: false }), []);
  assert.deepEqual(qualifyDissolveGrid({ ...evidence, pixels: [other] }), []);
});
