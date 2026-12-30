import { test } from "node:test";
import assert from "node:assert/strict";
import type { Line } from "../src/lines.ts";
import type { Selection } from "../src/frame.ts";
import { tangentWayStars } from "../src/way-stars.ts";

function geometry(y: number, opening = 0.6) {
  const net = new Map([
    ["a", { x: 0, y: 0 }],
    ["b", { x: 100, y }],
    ["c", { x: 100, y: 100 }],
    ["d", { x: 200, y: 0 }],
  ]);
  const lines: Line[] = [
    ["a", "d"],
    ["a", "b"],
    ["b", "d"],
    ["a", "c"],
    ["c", "d"],
  ].map(([source, target]) => ({
    id: source + target,
    source,
    target,
    kind: "Kapitalbeteiligung",
    style: "recorded",
    name: source + target,
    share: null,
  }));
  const way: NonNullable<Selection["way"]> = {
    lines,
    told: new Set(),
    sides: new Map([...net.keys()].map((id) => [id, 2])),
    box: { left: -25, right: 225, top: -25, bottom: 125 },
    middle: { x: 100, y: 50 },
  };
  const selection = { id: "a", way, net, lines, opens: opening, k0: 1 };
  const view = (z = opening, destination = "d") => ({
    destination,
    narrow: false,
    z,
    positions: new Map(
      [...net].map(([id, p]) => [id, { x: p.x * z, y: p.y * z }]),
    ),
    lanes: new Map<Line, number>(),
  });
  return { selection, view };
}
test("A measured dense hard-square chord may show only its clear intermediate star", () => {
  const { selection, view } = geometry(27);
  assert.deepEqual([...tangentWayStars(selection, view())!], ["b"]);
  // Full hard square now clears, but its actual half-stroke still touches.
  assert.deepEqual([...tangentWayStars(selection, view(0.65))!], ["b"]);
  assert.equal(tangentWayStars(selection, view(0.67)), undefined);
  assert.equal(tangentWayStars(selection, view(1)), undefined);
  assert.equal(tangentWayStars(selection, view(0.6, "b")), undefined);
  assert.equal(tangentWayStars(selection, view(0.6, "absent")), undefined);
});
test("A point-room conflict, an ordinary opening and a margin-only opening keep default symbols", () => {
  for (const g of [geometry(14), geometry(27, 1), geometry(29)]) {
    assert.equal(tangentWayStars(g.selection, g.view()), undefined);
  }
});
