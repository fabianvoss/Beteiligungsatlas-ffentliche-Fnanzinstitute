import { test } from "node:test";
import assert from "node:assert/strict";
import { Lettering } from "../src/lettering.ts";
import { figureWidth, type Line } from "../src/lines.ts";
import { hyphenated } from "../src/model.ts";
import { gap, overlaps, square, type Point } from "../src/point.ts";
import { halfSymbol, symbolSizes } from "../src/sizes.ts";
import { placeTexts, type Want } from "../src/texts.ts";
import {
  figurePlace,
  layoutWay,
  nameBox,
  within,
  type WayLayout,
} from "../src/way-layout.ts";
import { repairWay } from "../src/way-repair.ts";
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
const screen = { width: 393, height: 538, foot: 103, narrow: true };
const area = { width: 393, height: 415, down: true };
const measure = new Lettering((id) => hyphenated(names[Number(id)]), plexWidth);
const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))];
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

function opened(layout: WayLayout) {
  const { places, zoom, middle } = layout;
  const at = (id: string) => {
    const p = places.get(id)!;
    return {
      x: (p.x - middle.x) * zoom + screen.width / 2,
      y: (p.y - middle.y) * zoom + (screen.height - screen.foot) / 2,
    };
  };
  const { small, large } = symbolSizes(true);
  const wants: Want[] = [...places.keys()]
    .sort((a, b) =>
      a === "0" ? -1 : b === "0" ? 1 : places.get(a)!.y - places.get(b)!.y,
    )
    .map((id) => ({
      id,
      ...at(id),
      degree: 0,
      alpha: 1,
      role: id === "0" ? "chosen" : "neighbor",
      size: id === "0" ? large : small,
      name: true,
      rows: [],
      first: places.get(id)!.side,
      sides: [0, 1, 2, 3, 4, 5, 6, 7],
    }));
  const open = lines.map((line) => ({
    line,
    own: true,
    from: at(line.source),
    to: at(line.target),
  }));
  return {
    at,
    open,
    placed: placeTexts(
      wants,
      {
        screen,
        zoom: 10,
        sparse: false,
        open,
        net: { way: true, figures: false },
      },
      { sides: new Map(), slots: new Map() },
      measure,
    ),
  };
}
const asList = <T>(set: Iterable<T>) => [...set].sort();

test("Der dichte Weg öffnet vollständig, geordnet und mit allen bisher sichtbaren Namen und Zahlen", () => {
  const base = opened(before);
  assert.equal(before.zoom, 0.2, "reproduzierter zu großer Weg");
  assert.deepEqual(asList(base.placed.labels.keys()), ["0", "3", "6", "8"]);
  const visible = asList(base.placed.figures.map((f) => f.line.id));
  assert.deepEqual(
    visible,
    asList(
      lines
        .filter((l) => !["3>4", "4>9", "0>7"].includes(l.id))
        .map((l) => l.id),
    ),
  );
  const oldHit = base.open.find((o) => o.line.id === "0>9")!;
  assert.ok(
    within(oldHit.from, oldHit.to, square(base.at("4"), 14)),
    "Linie durch BayernLB",
  );
  const repair = repairWay(before, nodes, lines, "0", screen, measure);
  assert.notEqual(repair, before, "Weg muss wirklich neu angeordnet werden");
  assert.ok(repair.zoom >= 0.44);
  const { at, open, placed } = opened(repair);
  assert.deepEqual(asList(placed.symbols), asList(ids));
  assert.deepEqual(
    asList(placed.labels.keys()).filter((id) => base.placed.labels.has(id)),
    asList(base.placed.labels.keys()),
  );
  assert.deepEqual(
    asList(placed.figures.map((f) => f.line.id)).filter((id) =>
      visible.includes(id),
    ),
    visible,
  );
  for (const n of nodes) {
    const p = at(n.id),
      b = square(p, n.radius);
    assert.ok(p.x >= 16 && p.x <= 377 && p.y >= 16 && p.y <= 419, n.id);
    assert.ok(
      b.left >= 3 && b.right <= 390 && b.top >= 3 && b.bottom <= 412,
      n.id,
    );
    for (const other of nodes)
      if (other.id !== n.id)
        assert.ok(
          !overlaps(b, square(at(other.id), other.radius)),
          n.id + " auf " + other.id,
        );
    for (const o of open)
      if (o.line.source !== n.id && o.line.target !== n.id)
        assert.ok(!within(o.from, o.to, b), o.line.id + " durch " + n.id);
  }
  for (const o of open) {
    assert.ok(o.to.y - o.from.y >= 20, o.line.id + " führt nicht nach unten");
    assert.ok(
      gap(o.from, o.to) -
        nodes.find((n) => n.id === o.line.source)!.radius -
        nodes.find((n) => n.id === o.line.target)!.radius >=
        26,
      o.line.id + " zu kurz",
    );
  }
  // At map scale 1, every name and figure has simultaneous room. This
  // checks independent rectangles and actual line intersections, not counts.
  const spaces = nodes.flatMap((n) => [
    { id: n.id, box: square(repair.places.get(n.id)!, n.radius) },
    {
      id: n.id,
      box: nameBox(
        repair.places.get(n.id)!,
        repair.places.get(n.id)!.side,
        n.radius,
        n.width,
        n.height,
      ),
    },
  ]);
  for (const [i, s] of spaces.entries()) {
    for (const other of spaces.slice(i + 1))
      if (s.id !== other.id) assert.ok(!overlaps(s.box, other.box));
    for (const e of edges)
      if (e.from !== s.id && e.to !== s.id)
        assert.ok(
          !within(repair.places.get(e.from)!, repair.places.get(e.to)!, s.box),
        );
  }
  const occupied = spaces.map((s) => s.box);
  const length = (e: (typeof edges)[number]) =>
    gap(repair.places.get(e.from)!, repair.places.get(e.to)!);
  for (const e of [...edges].sort((a, b) => length(a) - length(b))) {
    const found = figurePlace(
      repair.places.get(e.from)!,
      repair.places.get(e.to)!,
      e.figure,
      (box) =>
        occupied.every((o) => !overlaps(o, box)) &&
        edges.every(
          (f) =>
            f === e ||
            !within(repair.places.get(f.from)!, repair.places.get(f.to)!, box),
        ),
    );
    assert.ok(found, e.from + ">" + e.to + " ohne Zahl");
    occupied.push(found.box);
  }
  // Distinct crossings, with a scale-independent orientation; the old
  // invalid line touches six foreign edges at the station it passes through.
  const turn = (a: Point, b: Point, c: Point) => {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return Math.abs(v) <= 1e-10 * gap(a, b) * gap(a, c) ? 0 : Math.sign(v);
  };
  let contacts = 0,
    strict = 0;
  for (const [i, e] of open.entries())
    for (const f of open.slice(i + 1)) {
      if (
        new Set([e.line.source, e.line.target, f.line.source, f.line.target])
          .size !== 4
      )
        continue;
      const s = turn(e.from, e.to, f.from) * turn(e.from, e.to, f.to),
        t = turn(f.from, f.to, e.from) * turn(f.from, f.to, e.to);
      if (s <= 0 && t <= 0) contacts++;
      if (s < 0 && t < 0) strict++;
    }
  assert.ok(
    contacts <= 13,
    "mehr Kreuzungen als in der bisherigen strengen Prüfung",
  );
  assert.equal(contacts, strict, "kein degenerierter Kontakt");
  assert.deepEqual(
    repairWay(before, nodes, lines, "0", screen, measure),
    repair,
    "deterministisch",
  );
});

test("Ein kurzer oder quer laufender Weg bleibt genau gleich", () => {
  const small = nodes.slice(0, 2),
    line = lines.slice(0, 1);
  const original = layoutWay(small, edges.slice(0, 1), area);
  assert.equal(
    repairWay(original, small, line, "0", screen, measure),
    original,
  );
  assert.equal(
    repairWay(
      before,
      nodes,
      lines,
      "0",
      { ...screen, width: 1264, narrow: false },
      measure,
    ),
    before,
  );
});
