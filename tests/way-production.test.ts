// Real-size regression fixtures: geometry of the #164 paths, independent of
// which data fragments are active. The nominal bundled Plex advances are not
// Canvas shaping; real opening labels and pointer hits remain browser checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Lettering, figureFont } from "../src/lettering.ts";
import { hyphenated } from "../src/model.ts";
import { halfSymbol } from "../src/sizes.ts";
import { square, overlaps } from "../src/point.ts";
import { layoutWay, nameBox, within } from "../src/way-layout.ts";
import { figureFaults } from "../src/way-figures.ts";
import { plexWidth } from "./plex-widths.ts";

const screen = { width: 393, height: 415, down: true };
function check(
  names: string[],
  steps: [number, number, string][],
  maximumCrossings: number,
) {
  const lettering = new Lettering(
    (id) => hyphenated(names[Number(id)]),
    plexWidth,
  );
  const nodes = names.map((_, i) => ({
    id: String(i),
    radius: halfSymbol(i === 0, true),
    ...lettering.block(String(i)),
  }));
  const edges = steps.map(([f, t, v]) => ({
    from: String(f),
    to: String(t),
    figure: plexWidth(v, figureFont) + 6,
  }));
  const way = layoutWay(nodes, edges, screen);
  assert.ok(way.zoom >= 0.44, `Öffnungsnähe ${way.zoom}`);
  const display = new Map(
    [...way.places].map(([id, p]) => [
      id,
      {
        ...p,
        x: (p.x - way.middle.x) * way.zoom,
        y: (p.y - way.middle.y) * way.zoom,
      },
    ]),
  );
  const frame = {
    left: -screen.width / 2 + 2,
    right: screen.width / 2 - 2,
    top: -screen.height / 2 + 2,
    bottom: screen.height / 2 - 2,
  };
  const signs = nodes.map((n) => ({
    id: n.id,
    box: square(display.get(n.id)!, n.radius),
  }));
  for (const [i, s] of signs.entries()) {
    assert.ok(
      s.box.left >= frame.left &&
        s.box.right <= frame.right &&
        s.box.top >= frame.top &&
        s.box.bottom <= frame.bottom,
      `Zeichen ${s.id} außerhalb`,
    );
    for (const t of signs.slice(i + 1))
      assert.ok(!overlaps(s.box, t.box), `Zeichen ${s.id} auf ${t.id}`);
  }
  for (const e of edges) {
    const a = display.get(e.from)!,
      b = display.get(e.to)!;
    assert.ok(b.y > a.y, `${e.from} → ${e.to} führt zurück`);
    assert.ok(
      Math.hypot(a.x - b.x, a.y - b.y) -
        nodes[Number(e.from)].radius -
        nodes[Number(e.to)].radius >=
        26,
      `Linie ${e.from} → ${e.to} nicht frei`,
    );
    for (const s of signs)
      if (s.id !== e.from && s.id !== e.to)
        assert.ok(
          !within(a, b, s.box),
          `Linie ${e.from} → ${e.to} durch Zeichen ${s.id}`,
        );
  }
  const turn = (
    a: { x: number; y: number },
    b: { x: number; y: number },
    c: { x: number; y: number },
  ) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let crosses = 0;
  for (const [i, e] of edges.entries())
    for (const o of edges.slice(i + 1))
      if (new Set([e.from, e.to, o.from, o.to]).size === 4) {
        const a = display.get(e.from)!,
          b = display.get(e.to)!,
          c = display.get(o.from)!,
          d = display.get(o.to)!;
        if (
          turn(a, b, c) * turn(a, b, d) < 0 &&
          turn(c, d, a) * turn(c, d, b) < 0
        )
          crosses++;
      }
  assert.ok(crosses <= maximumCrossings, `${crosses} Kreuzungen`);
  const boxes = nodes.flatMap((n) => {
    const p = way.places.get(n.id)!;
    return [
      { id: n.id, box: square(p, n.radius) },
      { id: n.id, box: nameBox(p, p.side, n.radius, n.width, n.height) },
    ];
  });
  for (const [i, s] of boxes.entries())
    for (const t of boxes.slice(i + 1))
      if (s.id !== t.id)
        assert.ok(!overlaps(s.box, t.box), `Nah: ${s.id} auf ${t.id}`);
  for (const e of edges)
    for (const s of boxes)
      if (s.id !== e.from && s.id !== e.to)
        assert.ok(
          !within(way.places.get(e.from)!, way.places.get(e.to)!, s.box),
          `Nah: Linie ${e.from} → ${e.to} durch ${s.id}`,
        );
  assert.deepEqual(
    figureFaults(
      way.places,
      edges,
      boxes.map((s) => s.box),
    ),
    [],
  );
}
test("LBBW-MBG: der reale Schriftkörper und Fokus passen in die Öffnung", () =>
  check(
    [
      "LBBW",
      "MBG Baden-Württemberg",
      "KGG Handwerk BW",
      "Bürgschaftsbank Baden-Württemberg",
      "KGG Handel BW",
      "KGG Industrie, Verkehr, Gastgewerbe BW",
      "KGG Freie Berufe BW",
      "KGG Gartenbau BW",
      "KGG allgemein BW",
    ],
    [
      [0, 1, "9,94 %"],
      [0, 2, "9,76 %"],
      [2, 3, "offen"],
      [3, 1, "offen"],
      [0, 4, "9,14 %"],
      [4, 3, "offen"],
      [0, 5, "15,28 %"],
      [5, 3, "offen"],
      [0, 6, "4,76 %"],
      [6, 3, "offen"],
      [0, 7, "4,50 %"],
      [7, 3, "offen"],
      [0, 8, "20,00 %"],
      [8, 3, "offen"],
    ],
    7,
  ));
test("Helaba-S-MM: der lange reale Weg bleibt am Handy vollständig erreichbar", () =>
  check(
    [
      "Helaba",
      "DSV",
      "S-Communication Services",
      "S-MM Geschäftsführung",
      "Frankfurter Sparkasse",
      "SGVHT",
      "SV Lebensversicherung",
      "ÖRAG",
      "Deutsche Assistance",
      "SV Holding Stuttgart",
      "BSÖ Beteiligungsgesellschaft",
      "S.V. Holding Dresden",
      "Sparkassen-Versicherung Sachsen Allgemeine",
    ],
    [
      [0, 1, "5,41 %"],
      [1, 2, "offen"],
      [2, 3, "52,00 %"],
      [0, 4, "100,00 %"],
      [4, 5, "15,54 %"],
      [5, 6, "offen"],
      [6, 7, "17,00 %"],
      [7, 8, "100,00 %"],
      [8, 3, "48,00 %"],
      [5, 9, "33,03 %"],
      [9, 6, "99,99 %"],
      [9, 10, "55,00 %"],
      [10, 11, "49,00 %"],
      [11, 12, "100,00 %"],
      [12, 7, "0,50 %"],
    ],
    0,
  ));
