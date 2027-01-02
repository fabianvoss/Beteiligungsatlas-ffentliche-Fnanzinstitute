// Das Netz um die Auswahl (#169), ohne Browser: Die Schriftbreite wird hier
// geschätzt. Den Kreis und die Umgebung prüft genauer
// tests/surroundings.test.ts, die Anordnung der Wege tests/way-layout.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph } from "../src/atlas.ts";
import { rowsOf, touches, type Line } from "../src/lines.ts";
import { atlas } from "../src/model.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { gap, overlaps, type Point, type Rect } from "../src/point.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { Nets, type Chosen, type Selection } from "../src/selection.ts";
import { roomUnder } from "../src/sizes.ts";
import { recordedLines, stepLines } from "../src/surroundings.ts";
import { reversed } from "./graphs.ts";
import { letters } from "./letters.ts";

const phone = { width: 393, height: 566, foot: 0, narrow: true };
const laptop = { width: 1264, height: 418, foot: 0, narrow: false };
const screens = { Handy: phone, Rechner: laptop };
const recorded = recordedLines(atlas.graph);

/** Nets as the map asks for them: each with the sky on its screen. */
function netsOf(graph: Graph = atlas.graph, lines = recorded) {
  const { font, measure } = letters(graph);
  const skies = new Skies(graph, measure, seatDirection);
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
  atlas.assetsNet(focus).stakes.find(({ target }) => target === "helaba")!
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
      assert.ok(Number.isFinite(roomy) && roomy >= 1, `${id}: ${roomy}×`);
      const texts = [...members.keys()].map((id): [string, Rect] => {
        const { x, y } = net.get(id)!;
        const rows = (figures.get(id) ?? []).flatMap(rowsOf);
        const { half, top, bottom } = roomUnder(
          id,
          rows,
          measure,
          screen.narrow,
        );
        return [
          id,
          {
            left: x * roomy - half,
            top: y * roomy - top,
            right: x * roomy + half,
            bottom: y * roomy + bottom,
          },
        ];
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

test("Das tatsächliche Ziel gehört zum Weg, ohne seine Anordnung zu ändern", () => {
  const { around } = netsOf();
  for (const [from, destination] of [
    [focus, "helaba"],
    ["helaba", focus],
  ] as const) {
    const ordinary = around(from, phone, { way });
    const selected = around(from, phone, { way, destination });
    assert.equal(selected.way?.destination, destination);
    const { destination: _, ...geometry } = selected.way!;
    assert.deepEqual({ ...selected, way: geometry }, ordinary);
    for (const unknown of ["nordlb", from]) {
      assert.deepEqual(
        around(from, phone, { way, destination: unknown }),
        ordinary,
      );
    }
    assert.deepEqual(around(from, phone, { destination }), around(from, phone));
  }
});

test("Ein ausdrücklich neu vermessener Weg eröffnet ein kompaktes Bild nur mit bekanntem Ziel", () => {
  const { nets, skies, around } = netsOf();
  const screen = { ...phone, foot: 103 };
  const chosen = {
    id: focus,
    own: recorded.filter((l) => touches(l, focus)),
    way,
    destination: "helaba",
    foot: 28,
  };
  const legacy = around(focus, screen, chosen);
  const compact = nets.around(
    chosen,
    recorded,
    skies.for(screen),
    screen,
    new Set<string>(),
  );
  assert.ok(compact.way?.compact);
  assert.equal(compact.opens / compact.k0, 1);
  assert.equal(compact.way.destination, "helaba");
  assert.deepEqual(new Set(compact.way.sides.keys()), onWay);
  assert.deepEqual(compact.lines, legacy.lines);
  assert.deepEqual(around(focus, screen, chosen), legacy);
  const unknown = nets.around(
    { ...chosen, destination: "nordlb" },
    recorded,
    skies.for(screen),
    screen,
    new Set<string>(),
  );
  assert.equal(unknown.way?.compact, undefined);
});
