import { test } from "node:test";
import assert from "node:assert/strict";
import { closePairs, spotsOf } from "../src/spread.ts";

test("Feststehende Paare entfallen ohne Umordnung beim laufenden Verschieben", () => {
  const points = Array.from({ length: 192 }, (_, i) => ({
    x: (i % 7) * 8 - 24,
    y: (i % 5) * 8 - 16,
  }));
  const held = Uint8Array.from(points, (_, i) => Number(i % 4 !== 1));
  function run(indexed: boolean) {
    const spots = spotsOf(points);
    const visits: number[] = [];
    closePairs(
      spots,
      16,
      (a, b) => {
        if (!indexed && held[a] && held[b]) return;
        visits.push(a, b);
        if (!held[a]) spots.x[a] -= 2;
        if (!held[b]) spots.y[b] += 3;
      },
      indexed ? held : undefined,
    );
    return { visits, spots };
  }
  const original = run(false);
  assert.ok(original.visits.length > 0);
  assert.deepEqual(run(true), original);
});
