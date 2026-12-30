import { test } from "node:test";
import assert from "node:assert/strict";
import { Lettering } from "../src/lettering.ts";
import { figureWidth, type Line } from "../src/lines.ts";
import { hyphenated } from "../src/model.ts";
import { gap, overlaps, square, type Point } from "../src/point.ts";
import { halfSymbol, symbolSizes } from "../src/sizes.ts";
import { placeTexts, type Want } from "../src/texts.ts";
import { layoutWay, within } from "../src/way-layout.ts";
import { compactWay } from "../src/way-compact.ts";
import { plexWidth } from "./plex-widths.ts";

// Exact names, routes and figures from the full-stock SVB → BGG example
// (#164), independent of which data fragments are active in the test graph.
const names = [
  "SVB",
  "BGG Bayern",
  "BayBG",
  "BayernLB Holding AG",
  "BayernLB",
  "KGG Handel Bayern",
  "Bürgschaftsbank Bayern",
  "KGG Handwerk Bayern",
  "KGG HoGa Bayern",
  "KGG Gartenbau Bayern",
  "Versicherungskammer Bayern",
  "Bayern-Versicherung Leben",
];
const steps: [number, number, string][] = [
  [0, 1, "4,63 %"],
  [0, 2, "9,35 %"],
  [2, 1, "offen"],
  [0, 3, "19,83 %"],
  [3, 4, "100,00 %"],
  [4, 1, "8,20 %"],
  [0, 5, "5,88 %"],
  [5, 6, "offen"],
  [6, 1, "offen"],
  [0, 7, "10,00 %"],
  [7, 6, "offen"],
  [0, 8, "7,14 %"],
  [8, 6, "offen"],
  [0, 9, "7,81 %"],
  [9, 6, "offen"],
  [4, 2, "12,90 %"],
  [0, 10, "14,22 %"],
  [10, 11, "75,00 %"],
  [11, 2, "6,80 %"],
  [4, 5, "5,80 %"],
  [4, 7, "9,90 %"],
  [4, 8, "6,90 %"],
  [4, 9, "6,10 %"],
];
const lines: Line[] = steps.map(([f, t, value]) => ({
  id: f + ">" + t,
  source: String(f),
  target: String(t),
  kind: "Kapitalbeteiligung",
  style: "recorded",
  value,
  name: names[f] + " → " + names[t],
  share: null,
}));

const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))];
for (const height of [538, 545])
  for (const factor of [0.988, 0.994, 0.997, 1, 1.003, 1.006, 1.012])
    test(
      "Dichter Weg: Fenster " + height + ", gemessene Schriftbreite " + factor,
      () => {
        const screen = { width: 393, height, foot: 103, narrow: true };
        const area = { width: 393, height: height - 123, down: true };
        const measure = new Lettering(
          (id) => hyphenated(names[Number(id)]),
          (s, f) => plexWidth(s, f) * factor,
        );
        const nodes = ids.map((id) => ({
          id,
          radius: halfSymbol(id === "0", true),
          ...measure.block(id),
        }));
        const edges = lines.map((l) => ({
          from: l.source,
          to: l.target,
          figure: figureWidth(l, measure),
        }));
        const before = layoutWay(nodes, edges, area);
        const compact = compactWay(before, nodes, lines, "0", screen, measure);
        assert.equal(compact.compact, true);
        assert.ok(compact.zoom >= 0.44);
        assert.equal(compact.places.size, nodes.length);
        const at = (id: string) => {
          const a = compact.places.get(id)!;
          return {
            x: (a.x - compact.middle.x) * compact.zoom + area.width / 2,
            y:
              (a.y - compact.middle.y) * compact.zoom +
              (screen.height - screen.foot) / 2,
          };
        };
        const boxes = nodes.map((n) => ({
          id: n.id,
          box: square(at(n.id), n.radius),
        }));
        for (const b of boxes) {
          assert.ok(
            b.box.left >= 3 &&
              b.box.right <= area.width - 3 &&
              b.box.top >= 3 &&
              b.box.bottom <= area.height - 3,
            b.id,
          );
          for (const other of boxes)
            if (other !== b) assert.ok(!overlaps(b.box, other.box));
          for (const edge of edges)
            if (edge.from !== b.id && edge.to !== b.id)
              assert.equal(within(at(edge.from), at(edge.to), b.box, 1), 0);
        }
        const wants: Want[] = [...compact.places.keys()]
          .sort(
            (a, b) =>
              (b === "0" ? 2 : b === "1" ? 1 : 0) -
              (a === "0" ? 2 : a === "1" ? 1 : 0),
          )
          .map((id) => ({
            id,
            ...at(id),
            degree: 0,
            alpha: 1,
            role: id === "0" ? "chosen" : "neighbor",
            size:
              id === "0" ? symbolSizes(true).large : symbolSizes(true).small,
            name: true,
            rows: [],
            first: compact.places.get(id)!.side,
            sides: [0, 1, 2, 3, 4, 5, 6, 7],
          }));
        const open = lines.map((line) => ({
          line,
          own: true,
          from: at(line.source),
          to: at(line.target),
        }));
        const placed = placeTexts(
          wants,
          {
            screen,
            zoom: 1,
            sparse: false,
            open,
            net: { way: true, figures: false, compactWay: true },
          },
          { sides: new Map(), slots: new Map() },
          measure,
        );
        assert.equal(placed.symbols.size, nodes.length);
        assert.ok(placed.labels.has("0") && placed.labels.has("1"));
        for (const step of open)
          assert.ok(
            gap(step.from, step.to) -
              nodes.find((n) => n.id === step.line.source)!.radius -
              nodes.find((n) => n.id === step.line.target)!.radius >=
              26,
          );
      },
    );

test("Kompakte Gesamtansicht auch von der anderen ausgewählten Endstation", () => {
  const screen = { width: 393, height: 538, foot: 103, narrow: true };
  const area = { width: 393, height: 415, down: true };
  const measure = new Lettering(
    (id) => hyphenated(names[Number(id)]),
    plexWidth,
  );
  const nodes = ids.map((id) => ({
    id,
    radius: halfSymbol(id === "1", true),
    ...measure.block(id),
  }));
  const edges = lines.map((l) => ({
    from: l.source,
    to: l.target,
    figure: figureWidth(l, measure),
  }));
  const before = layoutWay(nodes, edges, area);

  const compact = compactWay(before, nodes, lines, "1", screen, measure);
  assert.equal(compact.compact, true);
});
