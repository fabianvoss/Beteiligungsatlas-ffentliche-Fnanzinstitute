import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { direction, separate, sky } from "../src/sky.ts";
import { byWeight, grow, hubDegree, symbolFrom } from "../src/stars.ts";
import { grown } from "./graphs.ts";

const seat = (id: string) => direction(atlas.landsOf(id));
/** From the whole sky to as close as one gets. */
const zooms = Array.from({ length: 120 }, (_, i) => 1.035 ** i);

for (const [stock, net] of [
  ["heute", atlas.graph],
  ["1.500 Institutionen", grown(atlas.graph, 1500)],
] as const)
  for (const [format, aspect, width, small] of [
    ["hoch", 0.75, 365, 28],
    ["quer", 1.8, 700, 34],
  ] as const) {
    const { positions, neighbors, box } = sky(net, aspect, seat);
    const stars = byWeight(
      separate(positions),
      (id) => neighbors.get(id)!.size,
    );
    const fit = width / (box.right - box.left);

    test(`Kein Zeichen ragt beim Wachsen in ein anderes: ${stock}, ${format}`, () => {
      for (const zoom of zooms) {
        grow(stars, zoom, zoom * fit, small);
        const symbols = stars.filter((s) => s.size > symbolFrom);
        symbols.forEach((a, i) => {
          for (const b of symbols.slice(i + 1)) {
            const apart = Math.hypot(a.x - b.x, a.y - b.y) * zoom * fit;
            assert.ok(
              apart >= (a.size + b.size) / 2,
              `${a.id} in ${b.id}, ${zoom}`,
            );
          }
        });
      }
    });

    test(`Sterne wachsen stufenlos, Knotenpunkte zuerst: ${stock}, ${format}`, () => {
      grow(stars, 1, fit, small);
      assert.ok(stars.every((s) => s.size === 0));
      let before = stars.map((s) => s.size);
      for (const zoom of zooms.slice(1)) {
        grow(stars, zoom, zoom * fit, small);
        stars.forEach((s, i) =>
          assert.ok(Math.abs(s.size - before[i]) < 5, `${s.id}, ${zoom}`),
        );
        before = stars.map((s) => s.size);
      }
      const mean = (hub: boolean) => {
        const all = stars.filter((s) => s.degree >= hubDegree === hub);
        return all.reduce((sum, s) => sum + s.size, 0) / all.length;
      };
      grow(stars, 1.8, 1.8 * fit, small);
      assert.ok(mean(true) > 10);
      assert.ok(mean(false) < 1);
    });
  }
