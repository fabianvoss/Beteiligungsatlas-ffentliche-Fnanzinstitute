// Der Himmel, in dem nichts ausgewählt ist (#168), ohne Browser: Die
// Schriftbreite wird hier geschätzt. Dass alle Namen Platz haben, prüft genauer
// tests/closeup.test.ts, und das Wachsen der Sterne tests/stars.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph } from "../src/atlas.ts";
import { spots } from "../src/closeup.ts";
import { loneNote } from "../src/frame.ts";
import { atlas } from "../src/model.ts";
import { Skies, type OpenSky } from "../src/open-sky.ts";
import { overlaps, square } from "../src/point.ts";
import { symbolFrom, symbolFull } from "../src/sizes.ts";
import { graph, stressGraph } from "./graphs.ts";
import { letters } from "./letters.ts";

const phone = { width: 393, height: 566, foot: 0, narrow: true };
const laptop = { width: 1264, height: 418, foot: 0, narrow: false };

const skiesOf = (net: Graph) => new Skies(net, letters(net).measure);

/** From the whole sky to as close as one gets. */
function* zooms({ closest }: OpenSky) {
  for (let zoom = 1; zoom < closest; zoom *= 1.04) yield zoom;
  yield closest;
}
/** All that a sky tells, apart from its functions. */
const told = (sky: OpenSky) => {
  const { at, degree, ...rest } = sky;
  return {
    ...rest,
    degrees: [...sky.places.keys()].map(degree),
    at: [...zooms(sky)].map(at),
  };
};

const stress = stressGraph(atlas.graph, 2000);
for (const [stock, net] of [
  ["heute", atlas.graph],
  [`${stress.institutions.length} Institutionen`, stress],
] as const)
  for (const [format, screen] of [
    ["Handy", phone],
    ["Rechner", laptop],
  ] as const) {
    const skies = skiesOf(net);
    const sky = skies.for(screen);

    test(`Kein Zeichen ragt in ein anderes: ${stock}, ${format}`, () => {
      for (const zoom of zooms(sky)) {
        const k = zoom * sky.fit;
        const symbols = [...sky.at(zoom)]
          .filter(([, { size }]) => size > symbolFrom)
          .map(([id, { size }]) => ({ id, size, ...sky.places.get(id)! }))
          .sort((a, b) => a.x - b.x);
        symbols.forEach((a, i) => {
          // None is larger than 40 pixels.
          for (let j = i + 1; (symbols[j]?.x - a.x) * k < 40; j++) {
            const b = symbols[j];
            assert.ok(
              Math.hypot(a.x - b.x, a.y - b.y) * k >= (a.size + b.size) / 2,
              `${a.id} in ${b.id}, ${zoom}`,
            );
          }
        });
      }
    });

    test(`Beim Heranzoomen wird kein Zeichen wieder Stern: ${stock}, ${format}`, () => {
      let before = sky.at(1);
      assert.equal(before.size, net.institutions.length);
      for (const zoom of zooms(sky)) {
        const now = sky.at(zoom);
        for (const [id, { size }] of now)
          assert.ok(size >= before.get(id)!.size - 1e-9, `${id}, ${zoom}`);
        before = now;
      }
      // As close as one gets, all of them are symbols.
      for (const [id, { size }] of before) assert.ok(size >= symbolFull, id);
    });

    test(`Zweimal gefragt, dieselbe Antwort: ${stock}, ${format}`, () => {
      const first = sky.at(3);
      const kept = structuredClone(first);
      for (const zoom of [1, sky.closest, 2.9]) sky.at(zoom);
      assert.deepEqual(sky.at(3), kept);
      assert.deepEqual(first, kept);
    });
  }

test("Ein Himmel bleibt, wie er ist, auch wenn der Bildschirm ein anderer wird", () => {
  const skies = skiesOf(atlas.graph);
  const lower = { ...phone, height: 500 };
  const first = skies.for(phone);
  const before = structuredClone(told(first));
  for (const screen of [lower, laptop, { ...phone, narrow: false }]) {
    // Whatever was asked before, it is the same as if nothing had been.
    const fresh = skiesOf(atlas.graph).for(screen);
    assert.deepEqual(told(skies.for(screen)), told(fresh));
    assert.deepEqual(told(first), before);
  }
  assert.deepEqual(told(skies.for(phone)), before);
});

test("Von Nahem ist der Himmel gleich, wie groß er auch im Ganzen ist", () => {
  const skies = skiesOf(atlas.graph);
  const all = skies.for(phone),
    lower = skies.for({ ...phone, height: 400, foot: 96 });
  assert.ok(lower.fit < all.fit);
  assert.ok(Math.abs(lower.near * lower.fit - all.near * all.fit) < 1e-9);
  assert.deepEqual(lower.places, all.places);
  assert.deepEqual(lower.sides, all.sides);
});

test("Ist die Schrift da, wird neu gemessen, vorher nicht", () => {
  const { font, measure } = letters(atlas.graph);
  let blocks=0,rows=0;
  const traced={block(...args:Parameters<typeof measure.block>){blocks++;return measure.block(...args)},row(...args:Parameters<typeof measure.row>){rows++;return measure.row(...args)}};
  const skies = new Skies(atlas.graph, traced);
  const before = skies.for(phone);
  const measuredBefore={blocks,rows};
  font.letter = 8;
  assert.deepEqual(told(skies.for(phone)), told(before));
  const measuredCached={blocks,rows};
  skies.forget();
  const after = skies.for(phone);
  const measuredAfter={blocks,rows};
  const a=before.at(1.8),b=after.at(1.8);
  const sidesChanged=[...before.sides].filter(([id,s])=>after.sides.get(id)!==s).length;
  const growthChanged=[...a].filter(([id,s])=>JSON.stringify(s)!==JSON.stringify(b.get(id))).length;
  const positionsChanged=[...before.places].filter(([id,s])=>JSON.stringify(s)!==JSON.stringify(after.places.get(id))).length;
  const fresh=new Skies(atlas.graph,measure).for(phone);
  assert.deepEqual(told(after),told(fresh));
  console.log("GEOM_FONT",JSON.stringify({before:before.near,after:after.near,closestBefore:before.closest,closestAfter:after.closest,measuredBefore,measuredCached,measuredAfter,sidesChanged,growthChanged,positionsChanged}));
  assert.ok(after.near > before.near);
  assert.deepEqual(
    told(after),
    told(new Skies(atlas.graph, measure).for(phone)),
  );
});

test("Wenige sind von Anfang an alle Zeichen und haben Platz", () => {
  const ids = ["Mitte", "Nord", "Ost", "Süd"];
  const net = graph(
    ids,
    ids.slice(1).map((id) => ["Mitte", id]),
  );
  const sky = skiesOf(net).for(phone);
  assert.equal(sky.sparse, true);
  assert.equal(sky.few, true);
  assert.equal(sky.near, 1);
  assert.deepEqual(ids.map(sky.degree), [3, 1, 1, 1]);
  for (const zoom of zooms(sky))
    for (const { size } of sky.at(zoom).values()) assert.equal(size, 28);
  const at = ids.map((id) => sky.places.get(id)!);
  at.forEach((p, i) => {
    for (const q of at.slice(i + 1))
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) * sky.fit > 28);
  });
});

test("Wer keine Linie hat, hat von Nahem auch für den Hinweis Platz", () => {
  const lone = "ohne Linie";
  const base = atlas.graph;
  const net = {
    ...base,
    institutions: [
      ...base.institutions,
      { id: lone, short: lone, kind: "Bank" as const },
    ],
  };
  const { measure } = letters(net);
  const sky = new Skies(net, measure).for(phone);
  const k = sky.near * sky.fit;
  const at = (id: string) => {
    const { x, y } = sky.places.get(id)!;
    return { x: x * k, y: y * k };
  };
  const { width, height } = measure.block(
    lone,
    loneNote.map((text) => ({ text })),
  );
  const [left, top] = spots(at(lone), 14, width, height)[sky.sides.get(lone)!];
  const text = { left, top, right: left + width, bottom: top + height };
  for (const { id } of base.institutions)
    assert.ok(!overlaps(text, square(at(id), 14 - 1e-6)), id);
});
