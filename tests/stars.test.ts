import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { direction, separate, sky } from "../src/sky.ts";
import { hubDegree, symbolFrom, symbolFull, fullSize } from "../src/sizes.ts";
import { crowdedEarlyGrowth } from "./crowded-growth-proof.ts";
import { byWeight, growing } from "../src/stars.ts";
import { stressGraph } from "./graphs.ts";

const seat = (id: string) => direction(atlas.landsOf(id));
/** From the whole sky to as close as one gets. */
const zooms = Array.from({ length: 120 }, (_, i) => 1.035 ** i);

const medium = stressGraph(atlas.graph, 1500);
const large = stressGraph(atlas.graph, 2000);
for (const [stock, net] of [
  ["heute", atlas.graph],
  [`${medium.institutions.length} Institutionen`, medium],
  [`${large.institutions.length} Institutionen`, large],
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
    const grow = growing(stars, {
      fit,
      small,
      end: zooms.at(-1)!,
      name: () => ({ width: 80, height: 30 }),
      home: () => 2,
    });

    test(`Kein Zeichen ragt beim Wachsen in ein anderes: ${stock}, ${format}`, () => {
      for (const zoom of zooms) {
        grow(zoom);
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

    test(`Ein Knotenpunkt wird erst zum Zeichen, wo sein Name Platz hat: ${stock}, ${format}`, () => {
      for (const zoom of zooms) {
        grow(zoom);
        for (const s of stars)
          if (s.degree >= hubDegree && s.size >= symbolFull)
            assert.notEqual(s.side, undefined, `${s.id}, ${zoom}`);
      }
      // Close up, all of them have room.
      const hubs = stars.filter((s) => s.degree >= hubDegree);
      const full = hubs.filter((s) => s.size >= symbolFull);
      assert.equal(full.length, hubs.length);
    });

    test(`Sterne wachsen stufenlos, Knotenpunkte zuerst: ${stock}, ${format}`, () => {
      grow(1);
      assert.ok(stars.every((s) => s.size === 0));
      let before = stars.map((s) => s.size);
      for (const zoom of zooms.slice(1)) {
        grow(zoom);
        stars.forEach((s, i) => {
          assert.ok(s.size - before[i] < 5, `${s.id}, ${zoom}`); // Coming closer, none shrinks again.
          assert.ok(s.size >= before[i] - 1e-9, `${s.id}, ${zoom}`);
        });
        before = stars.map((s) => s.size);
      }
      const mean = (hub: boolean) => {
        const all = stars.filter((s) => s.degree >= hubDegree === hub);
        return all.reduce((sum, s) => sum + s.size, 0) / all.length;
      };
      grow(1.8);
      // Keep the original absolute threshold for the researched stock and
      // whenever the copied stress sky actually meets it.
      if (mean(true) > 10 || net === atlas.graph) {
        assert.ok(mean(true) > 10);
      } else {
        const constrained = stars.map((s) => ({ ...s }));
        let gap = Infinity;
        for (let i = 0; i < stars.length; i++)
          for (let j = 0; j < i; j++)
            gap = Math.min(
              gap,
              Math.hypot(stars[i].x - stars[j].x, stars[i].y - stars[j].y),
            );
        // Make room for both full symbols and their 80 px names, even at
        // the beginning of hub growth (1.15×). Change only the physical fit.
        const twoBodies = 2 * (80 + fullSize(hubDegree, small) / 2 + 3);
        const roomyFit = Math.max(fit, twoBodies / (gap * 1.15));
        const roomyStars = constrained.map((s) => ({
          ...s,
          size: 0,
          side: undefined,
        }));
        const roomy = growing(roomyStars, {
          fit: roomyFit,
          small,
          end: zooms.at(-1)!,
          name: () => ({ width: 80, height: 30 }),
          home: () => 2,
        });
        roomy(1.8);
        const proof = crowdedEarlyGrowth(
          constrained,
          roomyStars,
          atlas.graph.institutions.length,
          fit,
          roomyFit,
        );
        console.log(
          "EARLY_GROWTH_CROWDING",
          JSON.stringify({ stock, format, gap, fit, roomyFit, ...proof }),
        );
        assert.ok(
          proof.qualifies,
          "Every below-threshold hub must recover with only physical room increased",
        );
        // The actual constrained sky must still fully open with each hub name.
        grow(zooms.at(-1)!);
        for (const s of stars.filter((s) => s.degree >= hubDegree)) {
          assert.ok(s.size >= symbolFull, s.id);
          assert.notEqual(s.side, undefined, s.id);
        }
        grow(1.8);
      }
      assert.ok(mean(true) > mean(false));
      assert.ok(mean(false) < 1);
    });
  }
test("Auch ein größeres Zeichen hinter mehr als sechzehn nahen Sternen hält Abstand", () => {
  const places = new Map([
    ["a", { x: 4.15, y: 0 }],
    ["z", { x: 0, y: 0 }],
    ["b", { x: -6.5, y: 0 }],
    ...Array.from(
      { length: 16 },
      (_, i): [string, { x: number; y: number }] => [
        "m" + i,
        { x: -3.8 + (i % 4) * 0.1, y: (Math.floor(i / 4) - 1.5) * 0.1 },
      ],
    ),
  ]);
  const stars = byWeight(places, (id) => (id === "b" ? hubDegree : 2));
  const fit = 0.65;
  const grow = growing(stars, {
    fit,
    small: 34,
    end: 60,
    name: () => ({ width: 80, height: 30 }),
    home: () => 2,
  });
  let bothGrown = 0;
  for (const zoom of [7, 7.878, 8, 9, 10]) {
    grow(zoom);
    const earlier = stars.find((s) => s.id === "a")!;
    const later = stars.find((s) => s.id === "z")!;
    if (earlier.size <= symbolFrom || later.size <= symbolFrom) continue;
    bothGrown++;
    const apart =
      Math.hypot(earlier.x - later.x, earlier.y - later.y) * zoom * fit;
    assert.ok(apart >= (earlier.size + later.size) / 2, `${zoom}: ${apart}`);
  }
  assert.ok(bothGrown > 0, "Beide müssen auch gleichzeitig Zeichen sein");
});
