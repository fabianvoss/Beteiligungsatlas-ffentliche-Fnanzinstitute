import { test } from "node:test";
import assert from "node:assert/strict";
import { closeUp, spots, type Body } from "../src/closeup.ts";
import { atlas } from "../src/model.ts";
import type { Point, Rect } from "../src/point.ts";
import { boxOf, direction, separate, sky } from "../src/sky.ts";
import { fullSize } from "../src/sizes.ts";
import { graph, grown } from "./graphs.ts";
import { closestLimit, withinClosestLimit } from "./closeup-policy.ts";

test("Die diagnostische Stressgrenze lässt die historischen Vergleichswerte zu", () => {
  // Native maxima, not values recomputed from the policy. See #157.
  for (const [count, zoom] of [
    [1093, 34.841],
    [1178, 35.442],
    [1500, 44.052],
    [1578, 50.114],
    [2099, 87.714],
    [2129, 95.612],
    [2197, 97.0390437382],
    [2747, 110.53350394442406],
    [3296, 94.039],
  ] as const)
    assert.ok(withinClosestLimit(zoom, count), `${count}: ${zoom}-fach`);

  assert.ok(withinClosestLimit(54.54, 1093));
  assert.ok(!withinClosestLimit(54.55, 1093));
  assert.equal(closestLimit(2000).toFixed(3), "73.790");
  assert.equal(closestLimit(2099).toFixed(3), "93.905");
  assert.ok(withinClosestLimit(99.99, 2129));
  assert.ok(!withinClosestLimit(100, 2129));
  assert.ok(!withinClosestLimit(102, 2197));
  assert.equal(closestLimit(2747).toFixed(3), "113.590");
  assert.ok(!withinClosestLimit(closestLimit(2747), 2747));
  assert.ok(!withinClosestLimit(114, 2747));
  assert.ok(!withinClosestLimit(138, 4000));
  for (const zoom of [0, -1, NaN, Infinity, -Infinity])
    assert.ok(!withinClosestLimit(zoom, 2197));
});

const seat = (id: string) => direction(atlas.landsOf(id));
const stocks = [
  ["heute", atlas.graph],
  ["1.500 Institutionen", grown(atlas.graph, 1500)],
  ["2.000 Institutionen", grown(atlas.graph, 2000)],
] as const;
const screens = [
  ["hoch", 0.75, 28],
  ["quer", 1.8, 34],
] as const;
/** About what a name in up to three lines takes up. */
const bodyOf = (name: string, radius: number): Body => {
  const lines = Math.min(3, Math.ceil(name.length / 14));
  return {
    radius,
    width: Math.min(92, 6.5 * Math.ceil(name.length / lines) + 4),
    height: 14 * lines,
  };
};
const overlap = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const [stock, net] of stocks)
  for (const [format, aspect, size] of screens) {
    const whole = sky(net, aspect, seat);
    const positions = separate(whole.positions);

    test(`Getrennt wird nur, was fast aufeinander steht: ${stock}, ${format}`, () => {
      const { left, right } = whole.box;
      const list = [...positions];
      list.forEach(([id, p], i) => {
        const from = whole.positions.get(id)!;
        const moved = Math.hypot(p.x - from.x, p.y - from.y);
        assert.ok(moved < (right - left) / 100, `${id} rückt ${moved}`);
        for (const [other, q] of list.slice(i + 1))
          assert.ok(
            Math.abs(p.x - q.x) > 1.79 || Math.abs(p.y - q.y) > 1.19,
            `${id} und ${other}`,
          );
      });
      // Most stay exactly where they stood.
      const still = list.filter(([id, p]) => {
        const from = whole.positions.get(id)!;
        return Math.hypot(p.x - from.x, p.y - from.y) < 1e-6;
      });
      assert.ok(still.length > list.length / 2);
    });

    test(`Von einem Maßstab an haben alle Zeichen und Namen Platz, auch noch näher: ${stock}, ${format}`, () => {
      const bodies = new Map(
        net.institutions.map((n) => [
          n.id,
          bodyOf(n.short, fullSize(whole.neighbors.get(n.id)!.size, size) / 2),
        ]),
      );
      const { k, sides, places } = closeUp(positions, bodies);
      for (const scale of [k, k * 1.07, k * 1.25, k * 2]) {
        const boxes: { id: string; symbol: Rect; name: Rect }[] = [];
        for (const [id, p] of places) {
          const at: Point = { x: p.x * scale, y: p.y * scale };
          const { radius: r, width, height } = bodies.get(id)!;
          const [left, top] = spots(at, r, width, height)[sides.get(id)!];
          boxes.push({
            id,
            symbol: {
              left: at.x - r,
              right: at.x + r,
              top: at.y - r,
              bottom: at.y + r,
            },
            name: { left, top, right: left + width, bottom: top + height },
          });
        }
        boxes.forEach((a, i) => {
          for (const b of boxes.slice(i + 1))
            for (const [one, other] of [
              [a.name, b.name],
              [a.name, b.symbol],
              [a.symbol, b.name],
            ])
              assert.ok(!overlap(one, other), `${a.id} auf ${b.id}, ${scale}`);
        });
      }
      // The copied stress stocks keep their diagnostic envelope. The real
      // stock keeps the geometric checks; its native tests exercise gestures.
      const { left, right, top, bottom } = boxOf(places);
      const [width, height] = format === "hoch" ? [365, 538] : [1236, 390];
      const fit = Math.min(width / (right - left), height / (bottom - top));
      const closest = Math.max(12, 1.25 * (k / fit));
      assert.ok(Number.isFinite(closest) && closest >= k / fit);
      if (net.institutions.length > atlas.graph.institutions.length)
        assert.ok(
          withinClosestLimit(closest, net.institutions.length),
          `${closest}-fach mit künstlichen Namenskörpern`,
        );
      // For that, hardly more than a pixel of the whole sky aside, and most
      // stay exactly where they stood.
      const moved = [...places].map(([id, p]) => {
        const from = whole.positions.get(id)!;
        return Math.hypot(p.x - from.x, p.y - from.y);
      });
      assert.ok(Math.max(...moved) < (right - left) / 100);
      assert.ok(moved.filter((way) => way < 1e-6).length > moved.length / 2);
    });
  }

test("Wo es am engsten ist, rücken Institutionen beiseite, statt dass man viel näher heranmuss", () => {
  // A dense row, in which no side is free for the names in the middle.
  const spot = (x: number, y: number) => ({ x, y });
  const places = new Map([
    ["a", spot(0, 0)],
    ["b", spot(1.8, 0)],
    ["c", spot(0, 1.2)],
    ["d", spot(1.8, 1.2)],
    ["e", spot(40, 40)],
  ]);
  const bodies = new Map(
    [...places.keys()].map((id) => [id, bodyOf("Ein Name in drei Zeilen", 14)]),
  );
  const { k, places: found } = closeUp(places, bodies);
  const fixed = (14 * 2 + 1) / 1.2;
  assert.ok(k < fixed, `${k} statt mindestens ${fixed}`);
  assert.deepEqual(found.get("e"), places.get("e"));
  assert.deepEqual(places.get("a"), spot(0, 0));
});

test("Auch eine einzelne oder gar keine Institution hat Platz", () => {
  for (const ids of [[], ["a"]]) {
    const { positions } = sky(graph(ids, []), 1, () => undefined);
    const { k, sides } = closeUp(
      separate(positions),
      new Map(ids.map((id) => [id, bodyOf(id, 14)])),
    );
    assert.ok(k > 0 && Number.isFinite(k));
    assert.equal(sides.size, ids.length);
  }
});
