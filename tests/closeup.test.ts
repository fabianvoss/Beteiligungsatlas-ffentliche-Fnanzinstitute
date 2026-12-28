import { test } from "node:test";
import assert from "node:assert/strict";
import { closeUp, spots, type Body } from "../src/closeup.ts";
import { atlas } from "../src/model.ts";
import type { Point, Rect } from "../src/point.ts";
import { boxOf, direction, separate, sky } from "../src/sky.ts";
import { graph, grown } from "./graphs.ts";

const seat = (id: string) => direction(atlas.landsOf(id));
const stocks = [
  ["heute", atlas.graph],
  ["1.500 Institutionen", grown(atlas.graph, 1500)],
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
          bodyOf(
            n.short,
            (size + (whole.neighbors.get(n.id)!.size > 7 ? 6 : 0)) / 2,
          ),
        ]),
      );
      const { k, sides } = closeUp(positions, bodies);
      for (const scale of [k, k * 1.07, k * 1.25, k * 2]) {
        const boxes: { id: string; symbol: Rect; name: Rect }[] = [];
        for (const [id, p] of positions) {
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
      // Close enough to use. How close depends on who stands next to each other
      // by chance, so there is room for other seats and institutions.
      const { left, right, top, bottom } = boxOf(positions);
      const [width, height] = format === "hoch" ? [365, 538] : [1236, 390];
      const fit = Math.min(width / (right - left), height / (bottom - top));
      const most = 45 * Math.sqrt(net.institutions.length / 741);
      assert.ok(k / fit < most, `${k / fit}-fach`);
    });
  }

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
