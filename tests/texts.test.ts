// Der Platzgeber für Namen und Zahlen (#170), ohne Browser: Die Schriftbreite
// wird hier geschätzt, 6,5 Pixel je Buchstabe. Wer in der Karte einen Namen
// haben möchte, stellen die Fälle am echten Bestand vereinfacht nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Graph } from "../src/atlas.ts";
import type { Open } from "../src/frame.ts";
import { rowsOf, touches, type Line } from "../src/lines.ts";
import { atlas } from "../src/model.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { crosses, overlaps, square, type Point } from "../src/point.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { Nets } from "../src/selection.ts";
import { halfSymbol, symbolFrom } from "../src/sizes.ts";
import type { SeatDirection } from "../src/sky.ts";
import { recordedLines, stepLines } from "../src/surroundings.ts";
import {
  placeTexts,
  type Ground,
  type Memory,
  type Placed,
  type Want,
} from "../src/texts.ts";
import { graph, stressGraph } from "./graphs.ts";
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
function* skies(net: Graph, screen: Screen, seat?: SeatDirection) {
  const { measure } = letters(net);
  const sky = new Skies(net, measure, seat).for(screen);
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
  const sky = new Skies(atlas.graph, measure, seatDirection).for(screen);
  const around = new Nets(atlas.graph, measure);
  const steps = stepLines(
    atlas
      .assetsNet("kreis-paderborn")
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

const stress = stressGraph(atlas.graph, 2000);
for (const [format, screen] of Object.entries(screens)) {
  const stocks = {
    "Himmel, heute": () => skies(atlas.graph, screen, seatDirection),
    [`Himmel, ${stress.institutions.length} Institutionen`]: () =>
      skies(stress, screen),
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

test("Im Filter bekommt die gewählte Institution den Platz vor der verbundenen", () => {
  const chosen = want("Nord", 600, 200, { sides: [0], priority: 2 });
  const neighbor = want("Ost", 675, 200, {
    sides: [1],
    promised: 1,
    priority: 1,
  });
  const { labels, symbols, shrunk } = placeTexts(
    [neighbor, chosen],
    { screen: laptop, zoom: 2, sparse: false, open: [] },
    nowhere,
    measure,
  );
  assert.ok(labels.has(chosen.id));
  assert.ok(!labels.has(neighbor.id));
  assert.deepEqual(symbols, new Set([neighbor.id, chosen.id]));
  assert.equal(shrunk.size, 0);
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

test("Neben einem Namen bleibt die unbezifferte eigene Linie antippbar", () => {
  const town = "Stadt Osterburken";
  const bank = "Sparkasse Neckartal-Odenwald";
  const { measure } = letters(graph([town, bank], []));
  const wants = [
    want(bank, 196.5, 283, { role: "chosen", size: 32, sides: [0] }),
    want(town, 86, 281, { role: "neighbor", size: 28, sides: [0, 3] }),
  ];
  const own = line(town, bank);
  delete own.value;
  own.recorded = own.id;
  const ground: Ground = {
    screen: phone,
    zoom: 5,
    sparse: false,
    net,
    open: [{ line: own, own: true, from: wants[1], to: wants[0] }],
  };
  const labels = placeTexts(wants, ground, nowhere, measure).labels;
  assert.ok(labels.has(bank));
  assert.ok(labels.has(town));
  assert.ok(
    !crosses({ x: 108, y: 281.4 }, { x: 171, y: 282.6 }, labels.get(town)!),
  );

  // With only the horizontal side available, the name uses the existing
  // three-pixel padding, without covering its own symbol or shrinking.
  const fixed = [
    { ...wants[0], x: 199.5 },
    { ...wants[1], sides: [0] },
  ];
  const between = {
    ...ground,
    open: [{ line: own, own: true, from: fixed[1], to: fixed[0] }],
  };
  const names = placeTexts(fixed, between, nowhere, measure).labels;
  assert.equal(names.get(town)!.left, 100);
  assert.deepEqual(names.get(town)!.lines, labels.get(town)!.lines);
  const quoted = { ...own, value: "25 %" };
  const withQuote = placeTexts(
    fixed,
    { ...between, open: [{ ...between.open[0], line: quoted }] },
    nowhere,
    measure,
  ).labels;
  assert.equal(withQuote.get(town)!.left, 103);
});

test("Ein kompakter Weg wahrt die Enden und zeigt ein Zwischenzeichen nur ohne Fremdlinie", () => {
  const wants = [
    want("Mitte", 100, 150, { role: "chosen", size: 48, first: 1 }),
    want("Ost", 600, 150, { role: "neighbor", first: 0 }),
    want("Nord", 350, 161, { role: "neighbor", first: 2 }),
    want("Süd", 350, 285, { role: "neighbor", first: 2 }),
  ];
  const open = [
    ["Mitte", "Ost"],
    ["Mitte", "Nord"],
    ["Nord", "Ost"],
    ["Mitte", "Süd"],
    ["Süd", "Ost"],
  ].map(([from, to]) => ({
    line: line(from, to),
    own: true,
    from: wants.find((w) => w.id === from)!,
    to: wants.find((w) => w.id === to)!,
  }));
  const actual = place(wants, {
    net: {
      way: true,
      figures: false,
      compact: { destination: "Ost", protectedFigures: new Set<string>() },
    },
    open,
  });
  for (const id of ["Mitte", "Ost"]) {
    assert.ok(actual.symbols.has(id));
    assert.ok(actual.labels.has(id));
  }
  assert.ok(!actual.symbols.has("Nord"));
  assert.ok(actual.symbols.has("Süd"));
});

test("Ein kompakter Weg lässt den Ring der Auswahl vor einer Quote frei", () => {
  const chosen = want("Mitte", 195, 40, {
    role: "chosen",
    size: 40,
    first: 1,
  });
  const next = want("Nord", 234, 89, { role: "neighbor", size: 28 });
  const end = want("Ost", 276, 220, {
    role: "neighbor",
    size: 28,
    first: 0,
  });
  const step = line(chosen.id, next.id);
  const actual = place([chosen, next, end], {
    screen: phone,
    net: {
      way: true,
      figures: false,
      compact: { destination: end.id, protectedFigures: new Set() },
    },
    open: [{ from: chosen, to: next, own: true, line: step }],
  });
  const quote = actual.figures.find((figure) => figure.line === step);
  assert.ok(quote);
  assert.ok(!overlaps(quote, square(chosen, halfSymbol(true, true))));
});

test("Ein Zwischenzeichen bleibt ein Stern, wenn sein Vollsymbol den Schritt verdeckt", () => {
  const chosen = want("Mitte", 195, 40, {
    role: "chosen",
    size: 40,
    first: 1,
  });
  const from = want("Nord", 151, 83.125, {
    role: "neighbor",
    size: 28,
    name: false,
  });
  const to = want("Süd", 190, 126.25, {
    role: "neighbor",
    size: 28,
    name: false,
  });
  const end = want("Ost", 276, 220, {
    role: "neighbor",
    size: 28,
    first: 0,
  });
  const step = { ...line(from.id, to.id), value: "3,67 %" };
  const actual = place([chosen, from, to, end], {
    screen: phone,
    net: {
      way: true,
      figures: false,
      compact: { destination: end.id, protectedFigures: new Set() },
    },
    open: [{ from, to, own: true, line: step }],
  });
  assert.ok(actual.figures.some((figure) => figure.line === step));
  assert.ok(actual.symbols.has(from.id));
  assert.ok(!actual.symbols.has(to.id));
});

test("Eine fremde Quote bleibt neben einem Stern der Wolke frei", () => {
  const star = want("Stern", 224, 200, {
    role: "neighbor",
    size: 0,
    name: false,
  });
  const open: Open[] = [
    {
      line: { ...line("Mitte", "Stern"), value: undefined },
      own: true,
      from: { x: 224, y: 400 },
      to: star,
    },
    {
      line: { ...line("West", "Ost"), value: "17,00 %" },
      own: false,
      from: { x: 96.5, y: 200 },
      to: { x: 296.5, y: 200 },
    },
  ];
  const ground = { screen: phone, open, net: { ...net, cloud: true } };
  const [figure] = place([star], ground).figures;
  assert.ok(figure);
  assert.ok(!overlaps(figure, square(star, 3)));
  assert.equal(figure.text, "17,00 %");
  const [ordinary] = place([star], { ...ground, net }).figures;
  assert.ok(overlaps(ordinary, square(star, 3)));
});

test("Wachsende Wolkenzeichen teilen ihre Lücke und geben dem örtlichen Spitzenreiter Vorrang", () => {
  const ids = ["Nachbar", "Spitzenreiter"];
  const { measure } = letters(graph(ids, []));
  const [neighbor, leader] = ids.map((id, i): Want => ({
    id,
    x: 150 + 14 * i,
    y: 120,
    degree: 2,
    role: "neighbor",
    alpha: 1,
    size: 0,
    name: false,
    rows: [],
    sides: anySide,
    cloudOpening: "star",
  }));
  const ground: Ground = {
    screen: phone,
    zoom: 5.8,
    sparse: false,
    open: [],
    net: { way: false, cloud: true, figures: false, cloudZoom: 1.16 },
  };
  const peers = placeTexts([neighbor, leader], ground, nowhere, measure);
  assert.deepEqual([...peers.symbols], ids);
  const priority = placeTexts(
    [neighbor, { ...leader, cloudLeader: true }],
    ground,
    nowhere,
    measure,
  );
  assert.deepEqual([...priority.symbols], [leader.id]);
  assert.ok(
    priority.shrunk.get(leader.id)![0] > peers.shrunk.get(leader.id)![0],
  );
});

test("Eine Wolkenbeschriftung zeigt schon beim Öffnen den Namen und nur vollständige Anteilsangaben", () => {
  const id = "Verband";
  const { measure } = letters(graph([id], []));
  const line = recorded[0];
  const want: Want = {
    id,
    x: 150,
    y: 42,
    degree: 2,
    role: "neighbor",
    alpha: 1,
    size: 28,
    name: true,
    rows: [
      { text: "12 %", line },
      { text: "davon zugerechnet", line },
    ],
    sides: [2],
    cloudOpening: "symbol",
  };
  const ground: Ground = {
    screen: { ...phone, height: 115 },
    zoom: 5,
    sparse: false,
    open: [],
    net: { way: false, cloud: true, figures: false },
  };
  const narrow = placeTexts([want], ground, nowhere, measure);
  assert.deepEqual(narrow.labels.get(id)?.lines, [id]);
  assert.deepEqual(narrow.labels.get(id)?.rows, []);
  const earlier = { text: "4 %", line: recorded[1] };
  const partial = placeTexts(
    [{ ...want, rows: [earlier, ...want.rows] }],
    ground,
    nowhere,
    measure,
  );
  assert.deepEqual(partial.labels.get(id)?.rows, [earlier]);
  const roomy = placeTexts(
    [want],
    { ...ground, screen: { ...phone, height: 140 } },
    nowhere,
    measure,
  );
  assert.deepEqual(roomy.labels.get(id)?.rows, want.rows);
  const nearer = placeTexts(
    [want],
    { ...ground, zoom: 5.8, net: { ...ground.net!, cloudZoom: 1.16 } },
    nowhere,
    measure,
  );
  assert.deepEqual(nearer.labels.get(id)?.lines, [id]);
  assert.deepEqual(nearer.labels.get(id)?.rows, []);
});

test("Beim Herauszoomen behält ein Wolkenzeichen die kleinere freie Größe", () => {
  const ids = ["Erster", "Zweiter"];
  const { measure } = letters(graph(ids, []));
  const wants = ids.map((id, index): Want => ({
    id,
    x: 150 + 24 * index,
    y: 120,
    degree: 2,
    role: "neighbor",
    alpha: 1,
    size: 28,
    name: false,
    rows: [],
    sides: [2],
    cloudOpening: "symbol",
  }));
  const ground: Ground = {
    screen: phone,
    zoom: 4.9,
    sparse: false,
    open: [],
    net: { way: false, cloud: true, figures: false, cloudZoom: 0.98 },
  };
  const placed = placeTexts(wants, ground, nowhere, measure);
  assert.deepEqual([...placed.symbols], ids);
  const diameter = placed.shrunk.get(ids[1])![0];
  assert.ok(diameter > symbolFrom && diameter < wants[1].size);
});
