import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceToStroke } from "./way-observation.ts";

test("A foreign star 4.78 pixels from a real straight line still intersects its radius 7", () => {
  const from = { x: 0, y: 0 },
    to = { x: 40, y: 0 };
  assert.ok(distanceToStroke({ x: 20, y: 4.781931 }, from, to) < 7);
  assert.ok(distanceToStroke({ x: 20, y: 9.1 }, from, to) > 9);
  assert.ok(distanceToStroke({ x: 50, y: 0 }, from, to) > 9);
});
