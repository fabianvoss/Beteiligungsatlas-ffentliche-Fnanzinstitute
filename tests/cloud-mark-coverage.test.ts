import { test } from "node:test";
import assert from "node:assert/strict";
import { paintedCloudMembers } from "./net-observation.ts";

test("overlapping overview stars require separate real sprite draws", () => {
  const points = [
    { id: "a", x: 1, y: 2, symbol: false },
    { id: "b", x: 1.0003, y: 2, symbol: false },
  ];
  const kinds = new Map([
    ["a", { kind: "Stadt" }],
    ["b", { kind: "Stadt" }],
  ]);
  const tile = { kind: "Stadt", symbol: false };
  const marks = (...tiles: (typeof tile)[]) =>
    new Map([["1.000,2.000", tiles]]);
  assert.deepEqual(
    [...paintedCloudMembers(points, kinds, marks(tile, tile))].sort(),
    ["a", "b"],
  );
  assert.equal(paintedCloudMembers(points, kinds, marks(tile)).size, 0);
  assert.equal(
    paintedCloudMembers(points, kinds, marks(tile, { ...tile, kind: "Bank" }))
      .size,
    0,
  );
  assert.equal(
    paintedCloudMembers(points, kinds, marks(tile, { ...tile, symbol: true }))
      .size,
    0,
  );
});
