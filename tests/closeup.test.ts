import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { closeUp, spots, type Body } from "../src/closeup.ts";
import { atlas, hyphenated } from "../src/model.ts";
import { loneNote } from "../src/frame.ts";
import { Lettering } from "../src/lettering.ts";
import { closestZoom } from "../src/open-sky.ts";
import { shapingSource, shapingWidth } from "./plex-shaping.ts";
import type { Point, Rect } from "../src/point.ts";
import { boxOf, direction, separate, sky } from "../src/sky.ts";
import { fullSize } from "../src/sizes.ts";
import { closeUpZoomLimit, graph, grown, stressCount } from "./graphs.ts";

const seat = (id: string) => direction(atlas.landsOf(id));
const stocks = [
  ["heute", atlas.graph],
  [
    "größerer Bestand",
    grown(atlas.graph, stressCount(atlas.graph.institutions.length, 1500)),
  ],
  [
    "großer Bestand",
    grown(atlas.graph, stressCount(atlas.graph.institutions.length, 2000)),
  ],
] as const;
const screens = [
  ["hoch", 0.75, 28],
  ["quer", 1.8, 34],
] as const;
/** The browser's wrapping and line bodies, measured with shaped bundled-font advances. */
const lettering = new Lettering(hyphenated, shapingWidth);
const bodyOf = (name: string, radius: number, alone = false): Body => {
  const { width, height } = lettering.block(
    name,
    alone ? loneNote.map((text) => ({ text })) : [],
  );
  return { radius, width, height };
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
            fullSize(whole.neighbors.get(n.id)!.size, size) / 2,
            !whole.neighbors.get(n.id)!.size,
          ),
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
      // Close enough to use. How close depends on who stands next to each other
      // by chance, so there is room for other seats and institutions.
      const { left, right, top, bottom } = boxOf(places);
      const [width, height] = format === "hoch" ? [365, 538] : [1236, 390];
      const fit = Math.min(
        width / (whole.box.right - whole.box.left),
        height / (whole.box.bottom - whole.box.top),
      );
      const most = closeUpZoomLimit(net.institutions.length);
      const closest = closestZoom(k / fit);
      assert.ok(
        closest < most,
        `${closest}-fach (ab ${k / fit} frei; höchstens ${most})`,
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

test("Ein langer Name ohne zulässige Trennstelle wird nicht abgeschnitten", () => {
  const body = bodyOf("WWWWWWWWWWWWWWWWWWWW", 14);
  assert.ok(body.width > 92, `${body.width}`);
  assert.equal(body.height, 14);
});

test("Die gemessenen Zeichenbreiten gehören zur eingebetteten Schrift", () => {
  const file = new URL(
    "../node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
    import.meta.url,
  );
  assert.equal(
    createHash("sha256").update(readFileSync(file)).digest("hex"),
    shapingSource,
  );
});
