// Was die Planung des Himmels zusagt, löst das Bild ein (#172): Ein Knotenpunkt
// mit vollem Zeichen trägt seinen Namen, wo der ganz ins Bild passt. Ohne
// Browser, die Schriftbreite ist geschätzt. Mit BESTAND=<Verzeichnis> läuft
// dieselbe Prüfung mit den Daten eines anderen Checkouts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spots } from "../src/closeup.ts";
import { atlas } from "../src/model.ts";
import { Skies } from "../src/open-sky.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { hubDegree, symbolFull } from "../src/sizes.ts";
import type { SeatDirection } from "../src/sky.ts";
import { placeTexts, type Memory, type Want } from "../src/texts.ts";
import { stressGraph } from "./graphs.ts";
import { letters } from "./letters.ts";

const formats = {
  Handy: { width: 393, height: 566, foot: 0, narrow: true },
  Rechner: { width: 1264, height: 418, foot: 0, narrow: false },
};
/** Those that went without a name with more data (#159). */
const known = [
  "zv-darmstadt-dieburg",
  "zv-sparkasse-muensterland-ost",
  "zv-sparkasse-an-volme-und-ruhr",
  "zv-sparkasse-vest-recklinghausen",
  "zv-niederrheinische-sparkasse-rheinlippe",
  "zv-vereinigte-sparkasse-im-maerkischen-kreis",
];

const stress = stressGraph(atlas.graph, 2000);
const stocks = [
  ["heute", atlas.graph, seatDirection],
  [`${stress.institutions.length} Institutionen`, stress],
] as [string, typeof atlas.graph, SeatDirection?][];
const other = process.env.BESTAND;
if (other) {
  const model = pathToFileURL(resolve(other, "src/model.ts")).href;
  stocks.push([
    other,
    ((await import(model)) as { atlas: typeof atlas }).atlas.graph,
  ]);
}

for (const [stock, net, seat] of stocks)
  for (const [format, screen] of Object.entries(formats)) {
    const { measure } = letters(net);
    const sky = new Skies(net, measure, seat).for(screen);

    /** All who are in the picture around one place, the important first. */
    const wantsAt = (zoom: number, mid: { x: number; y: number }) => {
      const k = zoom * sky.fit;
      const grown = sky.at(zoom);
      return [...sky.places]
        .map(([id, p]): Want => {
          const { size, side } = grown.get(id)!;
          return {
            id,
            x: (p.x - mid.x) * k + screen.width / 2,
            y: (p.y - mid.y) * k + screen.height / 2,
            degree: sky.degree(id),
            alpha: 1,
            size,
            name: true,
            rows: [],
            promised: side,
            sides: [sky.sides.get(id)!, 2, 0, 1, 3],
          };
        })
        .filter(
          ({ x, y }) =>
            x > -40 &&
            y > -40 &&
            x < screen.width + 40 &&
            y < screen.height + 40,
        )
        .sort((a, b) => b.degree - a.degree || (a.id < b.id ? -1 : 1));
    };
    const draw = (wants: Want[], zoom: number, memory: Memory) =>
      placeTexts(
        wants,
        { screen, zoom, sparse: sky.sparse, open: [] },
        memory,
        measure,
      );
    const fresh: Memory = { sides: new Map(), slots: new Map() };
    /** Whose promised name fits in the picture, as far as it is a full symbol. */
    const due = (wants: Want[]) =>
      wants.filter((want) => {
        if (want.degree < hubDegree || want.size < symbolFull) return false;
        if (want.promised === undefined) return true;
        const { width, height } = measure.block(want.id, []);
        const all = spots(want, want.size / 2, width, height);
        const [left, top] = all[want.promised];
        return (
          left >= 2 &&
          top >= 2 &&
          left + width <= screen.width - 2 &&
          top + height <= screen.height - 2
        );
      });

    test(`Jede Zusage wird im Bild eingelöst: ${stock}, ${format}`, () => {
      let kept = 0;
      const hubs = [...sky.places].filter(
        ([id]) => sky.degree(id) >= hubDegree,
      );
      // Between the steps of the plan as well, and while names remember their side.
      for (let zoom = 1, i = 0; zoom < sky.closest; zoom *= 1.031) {
        let memory = fresh;
        for (let n = 0; n < 4; n++) {
          const [, mid] = hubs[i++ % hubs.length];
          const wants = wantsAt(zoom, mid);
          const { labels, memory: next } = draw(wants, zoom, memory);
          memory = next;
          for (const { id, promised } of due(wants)) {
            assert.ok(labels.has(id), `${id} ohne Namen, Zoom ${zoom}`);
            assert.equal(memory.sides.get(id), promised, `${id}, Zoom ${zoom}`);
            kept++;
          }
        }
      }
      assert.ok(kept > 500, `nur ${kept}`);
    });

    test(`Die Knotenpunkte aus #159 tragen ihren Namen: ${stock}, ${format}`, () => {
      for (const id of known) {
        const at = sky.places.get(id)!;
        const { width, height } = measure.block(id, []);
        let named = 0;
        for (let zoom = 1; zoom < sky.closest; zoom *= 1.031) {
          const { size, side } = sky.at(zoom).get(id)!;
          if (size < symbolFull) continue;
          // With the name in the middle, as the longest fill half a phone.
          const k = zoom * sky.fit;
          const [left, top] = spots({ x: 0, y: 0 }, size / 2, width, height)[
            side!
          ];
          const mid = {
            x: at.x + (left + width / 2) / k,
            y: at.y + (top + height / 2) / k,
          };
          const { labels } = draw(wantsAt(zoom, mid), zoom, fresh);
          assert.ok(labels.has(id), `${id}, Zoom ${zoom}`);
          named++;
        }
        assert.ok(named > 20, `${id} hat nur ${named}-mal ein Zeichen`);
      }
    });
  }
