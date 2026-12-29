// Das Netz um die Auswahl (#169), ohne Browser: Die Schriftbreite wird hier
// geschätzt. Den Kreis und die Umgebung prüft genauer
// tests/surroundings.test.ts, die Anordnung der Wege tests/way-layout.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph } from "../src/atlas.ts";
import { rowsOf, touches, type Line } from "../src/lines.ts";
import { atlas, hyphenated } from "../src/model.ts";
import { Lettering } from "../src/lettering.ts";
import { placeTexts, type Want } from "../src/texts.ts";
import { plexWidth } from "./plex-widths.ts";

import { Skies, type Screen } from "../src/open-sky.ts";
import { gap, overlaps, type Point, type Rect } from "../src/point.ts";
import { Nets, type Chosen, type Selection } from "../src/selection.ts";
import {
  focusSides,
  namedCircle,
  outwardSides,
} from "../src/selection-names.ts";
import { membersOf, recordedLines, stepLines } from "../src/surroundings.ts";
import { room, split } from "../src/circle.ts";
import { clearChords } from "../src/circle-clearance.ts";
import { graph, reversed } from "./graphs.ts";
import { letters } from "./letters.ts";

const phone = { width: 393, height: 566, foot: 0, narrow: true };
const laptop = { width: 1264, height: 418, foot: 0, narrow: false };
const screens = { Handy: phone, Rechner: laptop };
const recorded = recordedLines(atlas.graph);

/** Nets as the map asks for them: each with the sky on its screen. */
function netsOf(graph: Graph = atlas.graph, lines = recorded) {
  const { font, measure } = letters(graph);
  const skies = new Skies(graph, measure);
  const nets = new Nets(graph, measure);
  const chosen = (id: string, more: Partial<Chosen> = {}): Chosen => ({
    id,
    own: lines.filter((line) => touches(line, id)),
    foot: 0,
    ...more,
  });
  const around = (
    id: string,
    screen: Screen,
    more?: Partial<Chosen>,
    shown: readonly Line[] = lines,
  ) => nets.around(chosen(id, more), shown, skies.for(screen), screen);
  return { around, font, measure, nets, skies };
}

/** A way on which others stand between its two ends. */
const focus = "kreis-paderborn";
const way = stepLines(
  atlas.assetsNet(focus, []).stakes.find(({ target }) => target === "helaba")!
    .steps,
);
const onWay = new Set(way.flatMap((l) => [l.source, l.target]));
/** Who stands elsewhere than before, apart from those on the way. */
const moved = (before: Selection, after: Selection) =>
  [...before.net].filter(([id, { x, y }]) => {
    const p = after.net.get(id)!;
    return !onWay.has(id) && Math.hypot(p.x - x, p.y - y) > 1e-9;
  }).length;

/** All that is told of a net, whatever the order of its lists. */
const told = ({ own, lines, figures, ...rest }: Selection) => ({
  ...rest,
  own: own.map(({ id }) => id).sort(),
  lines: lines.map(({ id }) => id).sort(),
  figures: new Map(
    [...figures].map(([id, list]) => [id, list.map((l) => l.id).sort()]),
  ),
});

for (const [format, screen] of Object.entries(screens)) {
  test(`Das Netz hängt nicht von der Reihenfolge der Beziehungen ab: ${format}`, () => {
    const { institutions } = atlas.graph;
    const { relationships } = reversed(atlas.graph);
    const turned = { institutions, relationships };
    for (const id of ["nordlb", focus])
      assert.deepEqual(
        told(netsOf(turned, recordedLines(turned)).around(id, screen)),
        told(netsOf().around(id, screen)),
        id,
      );
  });

  // Those further out are laid out one after the other, in the order of the
  // data, so only what belongs to the selection is the same.
  test(`Die Nachbarn hängen auch nicht von der Reihenfolge der Institutionen ab: ${format}`, () => {
    const turned = reversed(atlas.graph);
    for (const id of ["nordlb", focus]) {
      const of = (selection: Selection) => {
        const { net, extent, members, ...rest } = told(selection);
        const circle = [...members.keys()].map((id) => [id, net.get(id)]);
        return { ...rest, members, circle: new Map(circle as []) };
      };
      assert.deepEqual(
        of(netsOf(turned, recordedLines(turned)).around(id, screen)),
        of(netsOf().around(id, screen)),
        id,
      );
    }
  });

  test(`Ein Weg behält sein Netz, auch wenn die Fußzeile höher wird: ${format}`, () => {
    const { around } = netsOf();
    const net = around(focus, screen, { foot: 28 });
    const low = around(focus, { ...screen, foot: 60 }, { foot: 28, way });
    const foot = Math.round(screen.height / 2);
    const high = around(focus, { ...screen, foot }, { foot: 0, way });
    // Only those step aside in whose place the way leads.
    for (const open of [low, high])
      assert.ok(moved(net, open) < 25, String(moved(net, open)));
    // Opened with that note, nearly all of them would stand elsewhere.
    const other = netsOf().around(focus, screen, { foot: 0 });
    assert.ok(moved(net, other) > 500, String(moved(net, other)));
  });

  test(`Verlassen oder anders gefiltert steht ein Weg in einem neuen Netz: ${format}`, () => {
    for (const [more, shown] of [
      [{ left: true }, recorded],
      [{}, [...recorded]],
    ] as const) {
      const { around } = netsOf();
      const net = around(focus, screen, { foot: 28 });
      const after = around(focus, screen, { foot: 0, way, ...more }, shown);
      assert.ok(moved(net, after) > 500, String(moved(net, after)));
    }
  });

  test(`Ab der genannten Nähe hat jeder Nachbar Platz für Name und Anteil: ${format}`, () => {
    const { around, measure } = netsOf();
    for (const id of ["nordlb", "svn", "helaba", "bayernlb"]) {
      const { figures, members, net, roomy } = around(id, screen);
      assert.ok(roomy >= 1 && roomy < 12, id);
      const texts = [...members.keys()].map((id): [string, Rect] => {
        const { x, y } = net.get(id)!;
        const rows = (figures.get(id) ?? []).map((line) => ({
          text: line.value!,
        }));
        const { width, height } = measure.block(id, rows);
        const left = x * roomy - width / 2,
          top = y * roomy + (screen.narrow ? 16 : 19);
        return [id, { left, top, right: left + width, bottom: top + height }];
      });
      texts.forEach(([a, box], i) => {
        for (const [b, other] of texts.slice(i + 1))
          assert.ok(!overlaps(box, other), `${id}: ${a} und ${b}`);
      });
    }
  });

  test(`Ein offener Weg steht ganz im Bild und für sich: ${format}`, () => {
    const { around } = netsOf();
    for (const foot of [100, Math.round(screen.height / 2)]) {
      const open = around(focus, { ...screen, foot }, { way });
      const { box, sides } = open.way!;
      const z = open.opens / open.k0;
      assert.ok((box.right - box.left) * z <= screen.width);
      assert.ok((box.bottom - box.top) * z <= screen.height - foot);
      assert.deepEqual(new Set(sides.keys()), onWay);
      assert.deepEqual(new Set([focus, ...open.members.keys()]), onWay);
      // Nobody stands on a symbol of the way, none of which covers another.
      const near = (p: Point) =>
        [...onWay].filter((id) => gap(open.net.get(id)!, p) * z < 28);
      for (const [id, p] of open.net)
        assert.deepEqual(near(p), onWay.has(id) ? [id] : [], id);
    }
  });
}

test("Ist die Schrift da, wird auch das Netz eines offenen Wegs neu gemessen", () => {
  const { around, font, nets, skies } = netsOf();
  const net = around(focus, phone);
  font.letter = 8;
  assert.ok(moved(net, around(focus, phone, { way })) < 25);
  nets.forget();
  skies.forget();
  assert.ok(moved(net, around(focus, phone, { way })) > 500);
});

test("Alles, was im Netz steht, liegt in seinem Umfang", () => {
  const { around, skies } = netsOf();
  const { extent, id, k0, net } = around("nordlb", phone);
  const { places } = skies.for(phone);
  const at = places.get(id)!;
  for (const p of [
    ...places.values(),
    ...[...net.values()].map(({ x, y }) => ({
      x: at.x + x / k0,
      y: at.y + y / k0,
    })),
  ])
    assert.ok(
      p.x >= extent.left &&
        p.x <= extent.right &&
        p.y >= extent.top &&
        p.y <= extent.bottom,
    );
});

test("Nach dem Verlassen und einer neuen Größe öffnet der Weg sein Netz mit der richtigen Fußzeile", () => {
  const { around } = netsOf();
  around(focus, phone, { foot: 28 });
  around(focus, phone, { foot: 28, way });
  const resized = { ...phone, height: phone.height + 40 };
  around(focus, resized, { left: true, foot: 0, way });
  const reopened = around(focus, { ...resized, foot: 100 }, { foot: 28, way });
  const fresh = netsOf();
  fresh.around(focus, resized, { foot: 28 });
  const expected = fresh.around(
    focus,
    { ...resized, foot: 100 },
    { foot: 28, way },
  );
  assert.equal(moved(expected, reopened), 0);
});

// A dense net in which all owners crowd the inner circle. The chosen name
// needs its own space as well; every neighbor must keep its place. The same
// placement seam as Picture uses tests the opening at a phone's dimensions.
test("Auch der Mittelpunkt eines Netzes mit 54 bis 69 Linien trägt seinen vollständigen Namen", () => {
  const id = "SV Gebäudeversicherung";
  const screen = { ...phone, foot: 28 };
  for (const count of [54, 55, 60, 64, 68, 69]) {
    const ids = Array.from(
      { length: count },
      (_, i) => `Ort ${String(i).padStart(2, "0")}`,
    );
    const stock = graph(
      [id, ...ids],
      ids.map((other) => [other, id]),
    );
    const measure = new Lettering(hyphenated, plexWidth);
    const recorded = recordedLines(stock);
    const sky = new Skies(stock, measure).for(screen);
    const selection = new Nets(stock, measure).around(
      { id, own: recorded, foot: 28 },
      recorded,
      sky,
      screen,
    );
    assert.equal(selection.members.size, count);
    const wantsOf = (places: ReadonlyMap<string, Point>): Want[] =>
      [id, ...ids].map((name, i) => {
        const p = i ? places.get(name)! : { x: 0, y: 0 };
        return {
          id: name,
          x: p.x + screen.width / 2,
          y: p.y + (screen.height - screen.foot) / 2,
          role: i ? "neighbor" : "chosen",
          size: i ? 28 : 40,
          alpha: 1,
          name: true,
          degree: 1,
          rows: [],
          sides: i ? outwardSides(p.x, p.y, true) : selection.sides,
        };
      });
    const ground = {
      screen,
      zoom: 5,
      sparse: false,
      open: [],
      net: { way: false, figures: true },
    };
    const place = (wants: Want[]) =>
      placeTexts(
        wants,
        ground,
        { sides: new Map(), slots: new Map() },
        measure,
      );
    // Independently obtain the names that could be seen on the original
    // circle, using the same actual placement interface. Not one may disappear.
    const original = split(
      membersOf(stock, id, recorded),
      room(screen.width, screen.height - screen.foot, count),
    );
    const before = place(wantsOf(original));
    const wants = wantsOf(selection.net);
    const placed = place(wants);
    for (const other of before.labels.keys())
      assert.ok(
        placed.labels.has(other),
        `${count} Linien: ${other} fehlt nachher`,
      );
    const label = placed.labels.get(id);
    assert.ok(label, `${count} Linien: eigener Name fehlt`);
    assert.equal(
      label.lines.join("").replace(/[- ]/g, ""),
      id.replace(/[- ]/g, ""),
    );
    for (const other of wants.slice(1))
      assert.ok(
        !overlaps(label, {
          left: other.x - 9,
          right: other.x + 9,
          top: other.y - 9,
          bottom: other.y + 9,
        }),
        other.id,
      );
    assert.equal(new Set(wants.map(({ x, y }) => `${x},${y}`)).size, count + 1);
  }
});

test("Das Wolkennetz mit hunderten Mitgliedern behält bis #174 seinen ursprünglichen Kreis", () => {
  const id = "Verband";
  const ids = Array.from({ length: 205 }, (_, i) => `Ort ${i}`);
  const stock = graph(
    [id, ...ids],
    ids.map((other) => [other, id]),
  );
  const screen = { ...phone, foot: 28 };
  const measure = new Lettering(hyphenated, plexWidth);
  const own = recordedLines(stock);
  const sky = new Skies(stock, measure).for(screen);
  const members = membersOf(stock, id, own);
  const space = room(screen.width, screen.height - screen.foot, members.length);
  const before = split(members, space);
  const after = namedCircle(id, members, own, sky, space, screen, measure);
  assert.deepEqual(after, before);
});

test("Verbundene Nachbarn stehen mit ihrer Linie frei neben der Auswahl", () => {
  const id = "Öffentliche Sach Braunschweig";
  const ni = "Land Niedersachsen",
    bank = "NORD/LB",
    verb = "SVN",
    oev = "OEV";
  const stock = graph(
    [id, ni, bank, verb, oev],
    [
      [ni, id],
      [verb, id],
      [bank, id],
      [id, oev],
      [ni, bank],
    ],
  );
  stock.institutions[1].kind = "Land";
  stock.institutions[3].kind = "Verband";
  stock.institutions[4].kind = "Gesellschaft";
  stock.relationships.forEach((edge, i) => {
    edge.bp = [625, 1250, 7500, 419, 912][i];
  });
  const lines = recordedLines(stock);
  const own = lines.filter((line) => touches(line, id));
  const measure = new Lettering(hyphenated, plexWidth);
  const members = membersOf(stock, id, own);
  for (const screen of [
    { ...phone, height: 550 },
    { ...laptop, height: 470 },
  ]) {
    const sky = new Skies(stock, measure).for(screen);
    const space = room(screen.width, screen.height, members.length);
    const before = split(members, space);
    const { net } = new Nets(stock, measure).around(
      { id, own, foot: 0 },
      lines,
      sky,
      screen,
    );
    const a = net.get(ni)!,
      b = net.get(bank)!;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(1, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy)),
    );
    assert.ok(
      Math.hypot(a.x + t * dx, a.y + t * dy) > (screen.narrow ? 28 : 32),
    );
    assert.deepEqual(net.get(verb), before.get(verb));
    assert.deepEqual(net.get(oev), before.get(oev));
    const placed = (places: ReadonlyMap<string, Point>) => {
      const shown = [
        id,
        ...[...members]
          .sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
          .map((m) => m.id),
      ];
      const wants: Want[] = shown.map((name, i) => {
        const p = i ? places.get(name)! : { x: 0, y: 0 };
        return {
          id: name,
          x: p.x + screen.width / 2,
          y: p.y + screen.height / 2,
          role: i ? "neighbor" : "chosen",
          size: i ? (screen.narrow ? 28 : 34) : screen.narrow ? 40 : 48,
          alpha: 1,
          degree: sky.degree(name),
          name: true,
          rows: i
            ? own
                .filter((line) => touches(line, name) && line.value)
                .flatMap(rowsOf)
            : [],
          sides: i
            ? outwardSides(p.x, p.y, screen.narrow)
            : focusSides(id, new Map(places), measure, screen),
        };
      });
      return placeTexts(
        wants,
        {
          screen,
          zoom: 5,
          sparse: false,
          open: [],
          net: { way: false, figures: false },
        },
        { sides: new Map(), slots: new Map() },
        measure,
      );
    };
    const after = placed(net);
    const previously = placed(before);
    for (const symbol of previously.symbols)
      assert.ok(after.symbols.has(symbol), symbol);
    for (const [name, label] of previously.labels) {
      const retained = after.labels.get(name);
      assert.ok(retained, name);
      assert.deepEqual(
        retained.rows.map((r) => r.text),
        label.rows.map((r) => r.text),
      );
    }
    const hidden = new Nets(stock, measure).around(
      { id, own, foot: 0 },
      own,
      sky,
      screen,
    );
    for (const member of members)
      assert.deepEqual(hidden.net.get(member.id), before.get(member.id));
  }
});

// The line clears the selected disk before both moved endpoint disks do.
test("Eine freiere Sehne bedrängt die Auswahl nicht mit ihrem Endsymbol", () => {
  const before = new Map([
    ["a", { x: 5, y: 35 }],
    ["b", { x: -80, y: -30 }],
  ]);
  const chord = recordedLines(graph(["a", "b"], [["a", "b"]]));
  const moved = clearChords(
    before,
    chord,
    28,
    15,
    24,
    { x: 100, y: 100 },
    () => true,
  );
  assert.ok(
    moved === before ||
      [...moved.values()].every((p) => Math.hypot(p.x, p.y) >= 39),
  );
});
