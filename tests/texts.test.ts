// Der Platzgeber für Namen und Zahlen (#170), ohne Browser: Die Schriftbreite
// wird hier geschätzt, 6,5 Pixel je Buchstabe. Wer in der Karte einen Namen
// haben möchte, stellen die Fälle am echten Bestand vereinfacht nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph } from "../src/atlas.ts";
import type { Open } from "../src/frame.ts";
import { rowsOf, touches, type Line } from "../src/lines.ts";
import { atlas, hyphenated } from "../src/model.ts";
import { Lettering } from "../src/lettering.ts";
import { plexWidth } from "./plex-widths.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { crosses, overlaps, square, type Point } from "../src/point.ts";
import { Nets } from "../src/selection.ts";
import { symbolFrom } from "../src/sizes.ts";
import { recordedLines, stepLines } from "../src/surroundings.ts";
import {
  placeTexts,
  type Ground,
  type Memory,
  type Placed,
  type Want,
} from "../src/texts.ts";
import { graph, grown, stressCount } from "./graphs.ts";
import { letters } from "./letters.ts";

const phone = { width: 393, height: 566, foot: 0, narrow: true };
const laptop = { width: 1264, height: 418, foot: 0, narrow: false };
const screens = { Handy: phone, Rechner: laptop };
const nowhere: Memory = { sides: new Map(), slots: new Map() };
const anySide = [0, 1, 2, 3, 4, 5, 6, 7];

const close = ({ x, y }: Point, { width, height }: Screen) =>
  x >= -40 && y >= -40 && x <= width + 40 && y <= height + 40;
const byDegree = (a: Want, b: Want) =>
  b.degree - a.degree || (a.id < b.id ? -1 : 1);

/* The recorded stock */

/** The open sky at several places and zooms, as the map asks for its names. */
function* skies(net: Graph, screen: Screen) {
  const { measure } = letters(net);
  const sky = new Skies(net, measure).for(screen);
  const hubs = [...sky.places.keys()].sort(
    (a, b) => sky.degree(b) - sky.degree(a),
  );
  const mid = { x: screen.width / 2, y: screen.height / 2 };
  for (const hub of [0, 3, 11, 29].map((i) => hubs[i]))
    for (const zoom of [1, 1.5, 2.6, 4.5, 8, 14, sky.near, sky.closest]) {
      const k = zoom * sky.fit;
      const middle = zoom > 1 ? sky.places.get(hub)! : sky.middle;
      const stars = sky.at(zoom);
      const all = [...sky.places].map(([id, p]): Want => ({
        id,
        x: (p.x - middle.x) * k + mid.x,
        y: (p.y - middle.y) * k + mid.y,
        degree: sky.degree(id),
        alpha: 1,
        size: stars.get(id)!.size,
        name: true,
        rows: [],
        promised: stars.get(id)!.side,
        sides: [sky.sides.get(id)!, ...anySide],
      }));
      const wants = all.filter((want) => close(want, screen)).sort(byDegree);
      const { sparse } = sky;
      const ground: Ground = { screen, zoom, sparse, open: [] };
      yield { wants, ground, measure, at: `${hub}, ${zoom.toFixed(1)}` };
    }
}

const recorded = recordedLines(atlas.graph);
/** Nets and a way at several zooms, as the map asks for their names. */
function* nets(screen: Screen) {
  const { measure } = letters(atlas.graph);
  const sky = new Skies(atlas.graph, measure).for(screen);
  const around = new Nets(atlas.graph, measure);
  const steps = stepLines(
    atlas
      .assetsNet("kreis-paderborn", [])
      .stakes.find(({ target }) => target === "helaba")!.steps,
  );
  const mid = { x: screen.width / 2, y: screen.height / 2 };
  for (const [id, way] of [
    ["nordlb"],
    ["helaba"],
    ["kreis-paderborn"],
    ["kreis-paderborn", steps],
  ] as [string, Line[]?][])
    for (const zoom of [1, 1.3, 2, 3.5]) {
      const own = recorded.filter((line) => touches(line, id));
      const net = around.around(
        { id, own, foot: 0, way },
        recorded,
        sky,
        screen,
      );
      const at = new Map(
        [...net.net].map(([id, p]) => [
          id,
          { x: p.x * zoom + mid.x, y: p.y * zoom + mid.y },
        ]),
      );
      const all = [...at].map(([other, p]): Want => {
        const role =
          other === id
            ? "chosen"
            : net.members.has(other)
              ? "neighbor"
              : undefined;
        const side = net.way?.sides.get(other);
        return {
          id: other,
          ...p,
          degree: sky.degree(other) + (role ? 1000 : 0),
          role,
          alpha: role ? 1 : 0.6,
          size: role === "chosen" ? 40 : 28,
          name: !!role || zoom > 2,
          rows:
            side === undefined
              ? (net.figures.get(other) ?? []).flatMap(rowsOf)
              : [],
          first: side,
          promised: role && zoom >= net.roomy ? (side ?? 2) : undefined,
          sides: anySide,
        };
      });
      const open = net.lines.map((line): Open => ({
        line,
        own: true,
        from: at.get(line.source)!,
        to: at.get(line.target)!,
      }));
      const ground: Ground = {
        screen,
        zoom: 5 * zoom,
        sparse: false,
        open: [
          ...open,
          ...recorded
            .filter((line) => !touches(line, id))
            .map((line) => ({
              line,
              own: false,
              from: at.get(line.source)!,
              to: at.get(line.target)!,
            })),
        ],
        net: { way: !!way, figures: true },
      };
      const wants = all.filter((want) => close(want, screen)).sort(byDegree);
      const name = `${way ? "Weg" : "Netz"} ${id}, ${zoom}`;
      yield { wants, ground, measure, at: name };
    }
}

function clear(
  { labels, figures, symbols, shrunk }: Placed,
  wants: readonly Want[],
  { screen, net }: Ground,
  at: string,
) {
  const texts = [
    ...[...labels].map(([id, box]) => ({ id, box })),
    ...figures.map((box) => ({ id: box.line.id, box })),
  ];
  texts.forEach(({ id, box }, i) => {
    for (const other of texts.slice(i + 1))
      assert.ok(!overlaps(box, other.box), `${id} auf ${other.id}, ${at}`);
    for (const want of wants)
      if (
        want.id !== id &&
        (net ? symbols.has(want.id) : want.size > symbolFrom) &&
        !shrunk.has(want.id)
      )
        assert.ok(
          !overlaps(box, square(want, want.size / 2)),
          `${id} auf dem Zeichen von ${want.id}, ${at}`,
        );
  });
  for (const [id, { left, right, top, bottom }] of labels)
    assert.ok(
      left >= 0 &&
        top >= 0 &&
        right <= screen!.width &&
        bottom <= screen!.height,
      `${id} ragt aus dem Bild, ${at}`,
    );
}
/** Who got something first, which also settles what is drawn first. */
const order = ({ symbols, labels }: Placed) => [[...symbols], [...labels]];

for (const [format, screen] of Object.entries(screens)) {
  const stocks = {
    "Himmel, heute": () => skies(atlas.graph, screen),
    "Himmel, großer Bestand": () =>
      skies(
        grown(atlas.graph, stressCount(atlas.graph.institutions.length, 2000)),
        screen,
      ),
    "Netze und ein Weg": () => nets(screen),
  };
  for (const [stock, all] of Object.entries(stocks))
    test(`Kein Text überdeckt etwas, gleiche Eingaben geben gleiche Ausgabe: ${stock}, ${format}`, () => {
      let names = 0;
      for (const { wants, ground, measure, at } of all()) {
        const first = placeTexts(wants, ground, nowhere, measure);
        names += first.labels.size;
        clear(first, wants, ground, at);
        const same = placeTexts(wants, ground, nowhere, measure);
        assert.deepEqual(same, first, at);
        assert.deepEqual(order(same), order(first), at);
        // Asked again with what came of it, all stays where it is.
        const again = placeTexts(wants, ground, first.memory, measure);
        clear(again, wants, ground, at);
        assert.deepEqual(again.labels, first.labels, at);
        assert.deepEqual(again.memory, first.memory, at);
      }
      assert.ok(names > 90, `nur ${names} Namen geprüft`);
      assert.equal(nowhere.sides.size + nowhere.slots.size, 0);
    });
}

/* Single cases */

const { measure } = letters(
  graph(["Mitte", "Nord", "Ost", "Süd", "West", "Stern"], []),
);
/** A symbol of 34 pixels in the middle of the picture, below which there is room. */
const want = (id: string, x: number, y: number, more: Partial<Want> = {}) => ({
  id,
  x,
  y,
  degree: 1,
  alpha: 1,
  size: 34,
  name: true,
  rows: [],
  sides: [2, 0, 1, 3],
  ...more,
});
const line = (source: string, target: string): Line => ({
  id: source + target,
  source,
  target,
  kind: "Kapitalbeteiligung",
  style: "solid" as Line["style"],
  value: "25 %",
  name: "",
  share: 25,
});
const place = (
  wants: Want[],
  ground: Partial<Ground> = {},
  memory: Partial<Memory> = {},
) =>
  placeTexts(
    wants,
    { screen: laptop, zoom: 5, sparse: false, open: [], ...ground },
    { ...nowhere, ...memory },
    measure,
  );
const sideOf = (placed: Placed, id: string) => placed.memory.sides.get(id);
const net = { way: false, figures: true };

test("Ein Name steht auf der liebsten Seite, auf der nichts ist", () => {
  const { labels } = place([want("Mitte", 600, 200)]);
  const { left, right, top, bottom, align, lines } = labels.get("Mitte")!;
  // Five letters and 4 pixels, one line of 14, 3 pixels below the symbol.
  assert.deepEqual(
    { left, right, top, bottom, align, lines },
    {
      left: 600 - 36.5 / 2,
      right: 600 + 36.5 / 2,
      top: 220,
      bottom: 234,
      align: "center",
      lines: ["Mitte"],
    },
  );
  assert.equal(
    sideOf(place([want("Mitte", 600, 200), want("Süd", 600, 240)]), "Mitte"),
    0,
  );
  // At the lower edge, where a note covers more of the picture.
  const screen = { ...laptop, foot: 190 };
  assert.equal(
    sideOf(place([want("Mitte", 600, 200)], { screen }), "Mitte"),
    0,
  );
});

test("Beim Heranzoomen bleibt ein Name, wo er war, der ganze Himmel ist immer gleich", () => {
  const memory = { sides: new Map([["Mitte", 3]]) };
  const at = (zoom: number, goal?: Ground["goal"]) =>
    sideOf(place([want("Mitte", 600, 200)], { zoom, goal }, memory), "Mitte");
  assert.equal(at(1.2), 3);
  assert.equal(at(1), 2);
  // On the move it goes where it will stand in the end.
  assert.equal(at(1.2, { sides: new Map([["Mitte", 1]]) }), 1);
  // What isn't asked for is not forgotten.
  assert.equal(sideOf(place([], {}, memory), "Mitte"), 3);
  assert.deepEqual([...memory.sides], [["Mitte", 3]]);
});

test("Sterne tragen nur Namen, wenn sie viele Verbindungen haben und Namen übrig sind", () => {
  const named = (zoom: number, degree: number) =>
    place([want("Stern", 600, 200, { size: 0, degree })], { zoom }).labels.size;
  assert.equal(named(1, 6), 1);
  assert.equal(named(1, 5), 0);
  assert.equal(named(0.01, 6), 0);
});

test("Dem Namen der letzten Auswahl machen andere Platz", () => {
  const around = [
    want("Nord", 600, 165),
    want("Süd", 600, 235),
    want("Ost", 640, 200),
    want("West", 560, 200),
  ];
  const mitte = want("Mitte", 600, 200, { sides: [2] });
  assert.equal(place([...around, mitte]).labels.has("Mitte"), false);
  const placed = place([...around, { ...mitte, role: "left" }]);
  assert.equal(sideOf(placed, "Mitte"), 2);
  assert.deepEqual([...placed.shrunk.keys()], ["Süd"]);
  assert.equal(placed.symbols.has("Süd"), false);
});

test("Um eine Auswahl bekommt nur ein Zeichen, wer Platz hat, die Nachbarn zuerst", () => {
  const { symbols } = place(
    [
      want("Mitte", 600, 200, { role: "chosen", size: 48 }),
      want("Ost", 700, 200, { role: "neighbor" }),
      // Too close to the larger symbol of the selection.
      want("West", 565, 200, { role: "neighbor" }),
      want("Stern", 720, 200, { alpha: 0.6 }),
    ],
    { net },
  );
  assert.deepEqual([...symbols], ["Mitte", "Ost"]);
});

for (const [where, ground, role] of [
  ["um eine Auswahl", { net }, "neighbor"],
  ["im Himmel, für einen Knotenpunkt", {}, undefined],
] as const)
  test(`Fehlt ein Name, macht ein anderer ihm Platz: ${where}`, () => {
    // Both only fit if the first one gives up the side it likes best.
    const wants = [
      want("Nord", 600, 200, { role, sides: [0, 1], degree: 9 }),
      want("Ost", 675, 200, { role, sides: [1], degree: 8 }),
    ];
    const alone = place(wants.slice(0, 1), ground);
    assert.equal(alone.memory.sides.get("Nord"), 0);
    const placed = place(wants, ground);
    assert.deepEqual(
      ["Nord", "Ost"].map((id) => sideOf(placed, id)),
      [1, 1],
    );
  });

test("Zugesagte Namen stehen, bevor andere wählen", () => {
  const wants = [
    want("Nord", 600, 200, { sides: [0, 1] }),
    want("Ost", 675, 200, { sides: [1], promised: 1 }),
  ];
  const placed = place(wants);
  assert.equal(sideOf(placed, "Ost"), 1);
  assert.equal(sideOf(placed, "Nord"), 1);
});

test("Die Planung nimmt nur eine Seite, die bis zur nächsten Stufe frei bleibt", () => {
  const nord = want("Nord", 600, 200, { sides: [0, 1], size: 20 });
  // Free right of it now, but a step closer the other symbol stands there.
  const ost = want("Ost", 700, 200, { name: false, size: 20, degree: 9 });
  const planned = (closer: number) =>
    placeTexts(
      [
        { ...ost, promised: undefined, also: { x: 700, y: 200, size: closer } },
        { ...nord, also: { x: 600, y: 200, size: 20 } },
      ],
      { zoom: 2, sparse: false, open: [], growing: true },
      nowhere,
      measure,
    ).memory.sides.get("Nord");
  assert.equal(planned(20), 0);
  assert.equal(planned(150), 1);
});

test("Zugesagter Platz bleibt frei, bis der Name dort steht", () => {
  // Right of its symbol, where it stood before, the first name would take the
  // room below the other symbol.
  const memory = { sides: new Map([["Nord", 0]]) };
  const at = (promised?: number) =>
    sideOf(
      place(
        [
          want("Nord", 600, 200, { role: "neighbor", promised }),
          want("Ost", 640, 160, { role: "neighbor", promised }),
        ],
        { net },
        memory,
      ),
      "Nord",
    );
  assert.equal(at(), 0);
  assert.equal(at(2), 2);
});

test("Auf einem Weg stehen Namen neben den Linien und Zahlen, wo sie standen", () => {
  const open = [
    {
      line: line("Nord", "Süd"),
      own: true,
      from: { x: 600, y: 60 },
      to: { x: 600, y: 300 },
    },
  ];
  const wants = [
    want("Nord", 600, 60, { role: "chosen" }),
    want("Süd", 600, 300, { role: "neighbor", sides: [3, 0] }),
  ];
  const ground = { open, net: { way: true, figures: false } };
  const placed = place(wants, ground);
  assert.equal(sideOf(placed, "Süd"), 0);
  for (const box of placed.labels.values())
    assert.equal(crosses(open[0].from, open[0].to, box), false);
  assert.equal(placed.figures[0].top, 180 - 7);
  assert.deepEqual([...placed.memory.slots], [["NordSüd", 0.5]]);
  const slots = new Map([["NordSüd", 0.35]]);
  assert.equal(
    place(wants, ground, { slots }).memory.slots.get("NordSüd"),
    0.35,
  );
  const goal = { slots: new Map([["NordSüd", 0.6]]) };
  assert.equal(
    place(wants, { ...ground, goal }, { slots }).memory.slots.get("NordSüd"),
    0.6,
  );
});

test("Zahlen stehen mitten im Bild auf ihren Linien, höchstens zehn", () => {
  const lines = Array.from({ length: 14 }, (_, i) => ({
    line: line("West", "Ost" + i),
    own: true,
    from: { x: 500, y: 90 + 17 * i },
    to: { x: 760, y: 90 + 17 * i },
  }));
  const figures = (open: Open[], more: Partial<Ground> = {}) =>
    place([], { open, ...more }).figures;
  assert.equal(figures(lines).length, 10);
  const [{ left, right, text }] = figures(lines);
  assert.equal((left + right) / 2, 630);
  assert.equal(text, "25 %");
  // Too short a line, or one that ends outside the picture on both sides.
  const from = { x: 600, y: 200 };
  const [first] = lines;
  assert.equal(figures([{ ...first, from, to: { x: 680, y: 200 } }]).length, 0);
  const past = { from: { x: 632, y: -90 }, to: { x: 632, y: 500 } };
  assert.equal(figures([{ ...first, ...past }]).length, 0);
  // Around a selection its own are told under the names, and right after it
  // opened no others are.
  assert.equal(figures(lines, { net }).length, 0);
  const others = lines.map((o) => ({ ...o, own: false }));
  assert.equal(figures(others, { net }).length, 10);
  assert.equal(
    figures(others, { net: { way: false, figures: false } }).length,
    0,
  );
});

// The selection was panned close to the left edge. Its usual eight places
// are either outside the screen or would hide a neighbor's point. The same
// between-the-directions places that neighbors can use have room for its name.
test("Eine Auswahl am Rand nutzt einen freien Zwischenplatz für ihren Namen", () => {
  const id = "Zweckverband Sparkasse Kulturbank";
  const focus = want(id, 39, 388, {
    role: "chosen",
    size: 40,
    sides: [2, 3, 0, 1, 4, 5, 6, 7],
  });
  const points = [
    [157, 343],
    [67, 456],
    [75, 395],
    [87, 457],
    [148, 418],
    [161, 454],
  ];
  const wants = [
    focus,
    ...points.map(([x, y], i) =>
      want(`Nachbar ${i}`, x, y, {
        role: "neighbor",
        size: 28,
        sides: [...anySide, 8, 9, 10, 11, 12, 13, 14, 15],
      }),
    ),
  ];
  const ground: Ground = {
    screen: { ...phone, foot: 28 },
    zoom: 5,
    sparse: false,
    open: [],
    net,
  };
  const placed = placeTexts(
    wants,
    ground,
    nowhere,
    new Lettering(hyphenated, plexWidth),
  );
  assert.ok(placed.labels.has(id), "Der ausgewählte eigene Name fehlt");
  assert.equal(placed.memory.sides.get(id), 10);
  clear(placed, wants, ground, "Auswahl am Rand");
});

// The close neighbors at the opening of a 68-line calculated net, measured
// at the real mobile dimensions. The full name fits on two lines in its clear
// slot, but not at the default width on any side.
test("Die Auswahl im dichten Netz bricht ihren Namen schmaler um", () => {
  const id = "Deutsche Rück";
  const focus = want(id, 196.5, 269, {
    role: "chosen",
    size: 40,
    sides: [2, 3, 0, 1, 4, 5, 6, 7],
  });
  const points = [
    [136, 339],
    [157, 308],
    [126, 312],
    [151, 291],
    [121, 284],
    [149, 274],
    [120, 255],
    [150, 256],
    [125, 227],
    [154, 239],
    [136, 200],
    [161, 222],
    [172, 209],
    [188, 200],
    [205, 200],
    [221, 209],
    [250, 188],
    [232, 222],
    [263, 213],
    [239, 239],
    [271, 241],
    [243, 256],
    [273, 269],
    [244, 274],
    [271, 298],
    [242, 291],
    [263, 326],
    [236, 308],
    [249, 351],
  ];
  const wants = [
    focus,
    ...points.map(([x, y], i) =>
      want(`Nachbar ${i}`, x, y, {
        role: "neighbor",
        size: 28,
        sides: [...anySide, 8, 9, 10, 11, 12, 13, 14, 15],
      }),
    ),
  ];
  const ground: Ground = {
    screen: { ...phone, foot: 28 },
    zoom: 5,
    sparse: false,
    open: [],
    net,
  };
  const placed = placeTexts(
    wants,
    ground,
    nowhere,
    new Lettering(hyphenated, plexWidth),
  );
  assert.deepEqual(placed.labels.get(id)?.lines, ["Deutsche", "Rück"]);
  clear(placed, wants, ground, "dichte Auswahl");
});
