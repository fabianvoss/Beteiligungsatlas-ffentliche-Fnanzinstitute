import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import { foreignStations, visibleLength } from "./physical-way.ts";

test("a stroke crosses foreign bodies and the strict point reservation even if its centerline misses", () => {
  const stroke = { from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, width: 1.6 };
  const at = (id: string, x: number, y: number, symbol: boolean) => ({
    id,
    x,
    y,
    symbol,
    size: 20,
    pale: false,
  });
  const stations = [
    at("source", 0, 0, true),
    at("crossed", 50, 0, true),
    at("point-rim-crossed", 70, 9.5, false),
    at("clear", 80, 10, false),
    at("target", 100, 0, true),
  ];
  deepEqual(foreignStations(stroke, "source", "target", stations), [
    "crossed",
    "point-rim-crossed",
  ]);
  deepEqual(
    foreignStations(stroke, "source", "target", [
      stations[0],
      stations[3],
      stations[4],
    ]),
    [],
  );
  const screen = { left: 0, right: 100, top: -1, bottom: 1 };
  equal(visibleLength(stroke, screen, [screen]), 0);
  equal(visibleLength(stroke, screen, []), 100);
});
