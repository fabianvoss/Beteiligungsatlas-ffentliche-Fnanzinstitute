import { test } from "node:test";
import assert from "node:assert/strict";
import { crowdedEarlyGrowth } from "./crowded-growth-proof.ts";
import type { Star } from "../src/stars.ts";

test("early growth crowd qualification needs recovery of every low hub on an unchanged artificial sky", () => {
  const actual: Star[] = [
    { id: "a", degree: 50, x: 0, y: 0, size: 15 },
    { id: "b", degree: 10, x: 0.1, y: 0, size: 0 },
    { id: "c", degree: 8, x: 0.2, y: 0, size: 8 },
    { id: "d", degree: 2, x: 0.3, y: 0, size: 0.1 },
  ];
  const roomier = actual.map((s) => ({ ...s, size: s.degree >= 8 ? 26 : 0.1 }));
  const qualify = (
    a = actual,
    b = roomier,
    stock = 3,
    fit = 1,
    roomyFit = 10,
  ) => crowdedEarlyGrowth(a, b, stock, fit, roomyFit).qualifies;
  assert.ok(qualify());
  assert.ok(!qualify(actual, roomier, 4));
  assert.ok(!qualify(actual, roomier, 3, 1, 1));
  assert.ok(
    !qualify(
      actual,
      roomier.map((s) => (s.id === "b" ? { ...s, size: 9 } : s)),
    ),
  );
  assert.ok(
    !qualify(
      actual,
      roomier.map((s) => (s.id === "b" ? { ...s, x: 1 } : s)),
    ),
  );
  assert.ok(!qualify(actual, [...roomier].reverse()));
  assert.ok(
    !qualify(actual.map((s) => (s.id === "a" ? { ...s, size: 9 } : s))),
  );
  assert.ok(
    !qualify(
      actual,
      roomier.map((s) => (s.id === "d" ? { ...s, size: 2 } : s)),
    ),
  );
});
