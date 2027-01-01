import assert from "node:assert/strict";
import { test } from "node:test";
import {
  reachableGalaxyPoint,
  strongestGalaxyBinding,
} from "./galaxy-gesture.ts";
import type { ReleasePoint } from "./release-point.ts";

test("Die Galaxie-Stichprobe erfasst das tatsächlich engere der möglichen Paare", () => {
  const body = (id: string, x: number) => ({
    id,
    center: { x, y: 0 },
    radius: 5,
    name: { left: -8, right: 8, top: 8, bottom: 20 },
  });
  const pair = strongestGalaxyBinding(
    [body("a", 0), body("b", 3), body("c", 100), body("d", 106)],
    2,
    9,
  );
  assert.deepEqual(pair && [pair.first.id, pair.second.id], ["a", "b"]);
  assert.equal(pair?.constraint, "names");
});

test("Nur ein vollständiger gemalter Name, ein Symbol und der exakte Treffer gelten als erreichbar", () => {
  const id = "institut";
  const name = "Zweckverband Kulmbach-Kronach";
  const location = { x: 100, y: 70 };
  const point: ReleasePoint = {
    id,
    at: location,
    local: location,
    screen: { width: 393, height: 300, foot: 30 },
    k: 7,
    step: 1,
    rested: true,
    kind: "Verband",
    tiles: [{ kind: "Verband", symbol: true, diameter: 26 }],
    exact: id,
    rounded: id,
    name: "Zweckverband Kulmbach- Kronach",
  };
  const label = {
    lines: ["Zweckverband", "Kulmbach-", "Kronach"],
    left: 55,
    right: 145,
    top: 84,
    bottom: 125,
  };
  assert.ok(reachableGalaxyPoint({ point, label }, id, name));
  for (const other of [
    { ...point, rounded: "Nachbar" },
    { ...point, rested: false },
    { ...point, name: undefined },
    { ...point, local: { x: 8, y: 70 } },
    { ...point, tiles: [{ kind: "Verband", symbol: false, diameter: 9 }] },
  ])
    assert.ok(!reachableGalaxyPoint({ point: other, label }, id, name));
  assert.ok(
    !reachableGalaxyPoint(
      { point, label: { ...label, bottom: 271 } },
      id,
      name,
    ),
  );
});
