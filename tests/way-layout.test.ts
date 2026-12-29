// Die Anordnung eines Wegs auf der Karte (#128), ohne Browser: Die
// Schriftbreite wird hier großzügig geschätzt. Mit der wirklichen Schrift misst
// tests/all-nets.spec.ts nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, hyphenated, stepFigure } from "../src/model.ts";
import type { Point, Rect } from "../src/point.ts";
import { layoutWay } from "../src/way-layout.ts";
import { figureFaults } from "../src/way-figures.ts";
import { sharedThreeHubFan } from "../src/way-dense-layout.ts";
import type { WayStep } from "../src/views.ts";

/** What the map leaves for a way above its result, as measured in the browser. */
const phone = { width: 393, height: 415, down: true, symbol: 28 };
const desktop = { width: 1264, height: 319, down: false, symbol: 34 };
const screens = { phone, desktop };
type Screen = typeof phone;

/** A generous estimate of the width of a text in the font of the atlas. */
const estimate = (text: string, size: number) =>
  [...text].reduce(
    (sum, c) =>
      sum +
      (/[ .,:;'|!()ijlIft\-/]/.test(c)
        ? 0.42
        : /[mwMW%]/.test(c)
          ? 0.95
          : /\p{Lu}/u.test(c)
            ? 0.74
            : 0.61),
    0,
  ) * size;
/** Line by line, a part only breaks where the atlas allows it. */
function nameSize(name: string) {
  const lines = [""];
  for (const part of name.split(/(?<=[ \u00ad-])/)) {
    const plain = part.replace("\u00ad", "");
    if (lines.at(-1) && estimate(lines.at(-1) + plain, 12) > 96)
      lines.push(plain);
    else lines[lines.length - 1] += plain;
  }
  return {
    width: Math.max(...lines.map((line) => estimate(line, 12))) + 4,
    height: 14 * lines.length,
  };
}

type Step = { from: string; to: string; figure?: string };
const idsOf = (steps: Step[]) => [
  ...new Set(steps.flatMap((s) => [s.from, s.to])),
];
function arrange(
  steps: Step[],
  screen: Screen,
  name: (id: string) => string = (id) => id,
) {
  const nodes = idsOf(steps).map((id) => ({
    id,
    radius: screen.symbol / 2,
    ...nameSize(name(id)),
  }));
  const edges = steps.map(({ from, to, figure }) => ({
    from,
    to,
    figure: figure === undefined ? undefined : estimate(figure, 11) + 6,
  }));
  return { ...layoutWay(nodes, edges, screen), nodes, edges };
}
type Arranged = ReturnType<typeof arrange>;

const boxAround = ({ x, y }: Point, width: number, height: number): Rect => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});
const meet = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** Points along a line, so many pixels apart. */
function along(a: Point, b: Point, apart = 3) {
  const count = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / apart);
  return Array.from({ length: count + 1 }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / count,
    y: a.y + ((b.y - a.y) * i) / count,
  }));
}
const holds = (box: Rect, { x, y }: Point) =>
  x > box.left && x < box.right && y > box.top && y < box.bottom;

/** Symbol and name of an institution, the name on the side meant for it. */
function boxesOf({ places, nodes }: Arranged, symbol: number) {
  return nodes.map(({ id, width, height }) => {
    const { x, y, side } = places.get(id)!;
    const beside = symbol / 2 + 3 + width / 2,
      under = symbol / 2 + 3 + height / 2;
    const middle = [
      { x: x + beside, y },
      { x: x - beside, y },
      { x, y: y + under },
      { x, y: y - under },
    ][side];
    return {
      id,
      sign: boxAround({ x, y }, symbol, symbol),
      name: boxAround(middle, width, height),
    };
  });
}

/** What covers something, is passed by a foreign line or has no place. */
function flaws(way: Arranged, screen: Screen) {
  const found: string[] = [];
  const all = boxesOf(way, screen.symbol);
  const ends = way.edges.map((e) => ({
    ...e,
    a: way.places.get(e.from)!,
    b: way.places.get(e.to)!,
  }));
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1))
      for (const p of [a.sign, a.name])
        for (const q of [b.sign, b.name])
          if (meet(p, q)) found.push(`${a.id} auf ${b.id}`);
  });
  for (const { from, to, a, b } of ends)
    for (const { id, sign, name } of all)
      if (
        id !== from &&
        id !== to &&
        along(a, b).some((p) => holds(sign, p) || holds(name, p))
      )
        found.push(`${from} → ${to} läuft durch ${id}`);
  // Each figure has some place on its line that is clear of everything else.
  const lines = ends.map(({ a, b }) => along(a, b));
  ends.forEach(({ from, to, a, b, figure }, i) => {
    if (figure === undefined) return;
    const free = along(a, b, 1).some((p) => {
      const box = boxAround(p, figure, 14);
      return (
        all.every(({ sign, name }) => !meet(sign, box) && !meet(name, box)) &&
        lines.every((line, j) => i === j || !line.some((q) => holds(box, q)))
      );
    });
    if (!free) found.push(`${from} → ${to} ohne Platz für die Zahl`);
  });
  return found;
}

/** Whether all of it is in the picture at its zoom, seen from its middle. */
function inside(way: Arranged, screen: Screen) {
  const boxes = boxesOf(
    {
      ...way,
      places: new Map(
        [...way.places].map(([id, p]) => [
          id,
          { ...p, x: p.x * way.zoom, y: p.y * way.zoom },
        ]),
      ),
    },
    screen.symbol,
  ).flatMap(({ sign, name }) => [sign, name]);
  const size = (low: "left" | "top", high: "right" | "bottom") =>
    Math.max(...boxes.map((b) => b[high])) -
    Math.min(...boxes.map((b) => b[low]));
  return (
    size("left", "right") <= screen.width &&
    size("top", "bottom") <= screen.height
  );
}

/** Geometry at the actual opening zoom: names and symbols keep their size. */
function displayed(way: Arranged): Arranged {
  return {
    ...way,
    places: new Map(
      [...way.places].map(([id, p]) => [
        id,
        {
          ...p,
          x: (p.x - way.middle.x) * way.zoom,
          y: (p.y - way.middle.y) * way.zoom,
        },
      ]),
    ),
  };
}

/** How often two lines cross that share no end. */
function crossings({ edges, places }: Pick<Arranged, "edges" | "places">) {
  const turn = (a: Point, b: Point, c: Point) =>
    Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  let count = 0;
  edges.forEach((e, i) => {
    for (const o of edges.slice(i + 1)) {
      if (new Set([e.from, e.to, o.from, o.to]).size < 4) continue;
      const [a, b, c, d] = [e.from, e.to, o.from, o.to].map((id) =>
        places.get(id)!,
      );
      if (turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b))
        count++;
    }
  });
  return count;
}

const chain = (length: number) =>
  Array.from({ length }, (_, i) => ({
    from: "n" + i,
    to: "n" + (i + 1),
    figure: "100,00 %",
  }));

test("Am Handy steht die obere Institution oben, am Rechner links", () => {
  const down = arrange(chain(2), phone).places,
    right = arrange(chain(2), desktop).places;
  const [a, b, c] = ["n0", "n1", "n2"];
  assert.ok(down.get(a)!.y < down.get(b)!.y && down.get(b)!.y < down.get(c)!.y);
  assert.ok(
    right.get(a)!.x < right.get(b)!.x && right.get(b)!.x < right.get(c)!.x,
  );
});

test("Wen eine Linie überspringt, der weicht zur Seite", () => {
  const fork = [
    { from: "Land", to: "Holding", figure: "100,00 %" },
    { from: "Holding", to: "Bank", figure: "3,66 %" },
    { from: "Land", to: "Bank", figure: "54,45 %" },
  ];
  for (const [what, screen] of Object.entries(screens)) {
    const way = arrange(fork, screen);
    assert.deepEqual(flaws(way, screen), [], what);
    assert.equal(crossings(way), 0, what);
  }
});

test("Halten sich zwei gegenseitig, steht trotzdem jede einmal da", () => {
  const circle = [
    { from: "A", to: "B", figure: "10,00 %" },
    { from: "B", to: "C", figure: "20,00 %" },
    { from: "C", to: "B", figure: "5,00 %" },
    { from: "C", to: "D", figure: "30,00 %" },
  ];
  for (const screen of Object.values(screens)) {
    const { places } = arrange(circle, screen);
    assert.deepEqual([...places.keys()].sort(), ["A", "B", "C", "D"]);
  }
});

test("Ein sehr langer Weg bekommt Platz statt kleinerer Schrift", () => {
  for (const screen of Object.values(screens)) {
    const way = arrange(chain(30), screen);
    assert.deepEqual(flaws(way, screen), []);
    const { left, right, top, bottom } = way.box;
    assert.ok(right - left > screen.width || bottom - top > screen.height);
    assert.ok(way.zoom < 0.5);
  }
});

/**
 * All ways in both views, each as it is around its focus: Between the same two
 * another way can lead, depending on whose net it belongs to.
 */
function allWays() {
  const ways = new Map<string, { steps: WayStep[]; target: string }>();
  for (const { id } of atlas.graph.institutions)
    for (const [view, net] of Object.entries({
      Einfluss: atlas.influenceNet(id, []),
      Vermögen: atlas.assetsNet(id, []),
    }))
      for (const { source, target, steps } of net.stakes)
        ways.set(`${view} ${id}: ${source} → ${target}`, { steps, target });
  return ways;
}

test("Jeder Weg des Bestands steht vollständig, geordnet und frei auf der Karte", () => {
  const ways = allWays();
  assert.ok(ways.size > 5000);
  const known = new Set<string>();
  let crossed = 0;
  for (const [what, { steps: recorded, target }] of ways) {
    const steps = recorded.map((step) => ({
      from: step.from,
      to: step.to,
      figure: step.share ? stepFigure(step) : undefined,
    }));
    // The same steps are arranged alike, whoever stands in the middle.
    const key = JSON.stringify(steps);
    if (known.has(key)) continue;
    known.add(key);
    for (const [name, screen] of Object.entries(screens)) {
      const at = `${what}, ${name}: `;
      const way = arrange(steps, screen, (id) =>
        hyphenated(atlas.profile(id).short),
      );
      assert.deepEqual(
        [...way.places.keys()].sort(),
        idsOf(steps).sort(),
        at + "unvollständig",
      );
      assert.deepEqual(flaws(way, screen), [], at);
      assert.ok(inside(way, screen), at + "nicht ganz im Bild");
      // Ten levels still stand clear of each other on a small phone.
      assert.ok(way.zoom >= 0.44, at + "zu weit weg");
      // The target is the last one, and every step leads on towards it.
      assert.equal([...way.places.keys()].at(-1), target, at + "Reihenfolge");
      const ahead = name === "phone" ? "y" : "x";
      for (const { from, to } of steps)
        assert.ok(
          way.places.get(from)![ahead] < way.places.get(to)![ahead],
          `${at}${from} → ${to} führt zurück`,
        );
      crossed += Math.min(1, crossings(way));
    }
  }
  // Hardly any way has lines that cross.
  assert.ok(crossed < known.size / 50, `${crossed} Wege mit Kreuzungen`);
});

test("Der NRW-Weg vom Kreis Paderborn zur Helaba lässt Platz für jeden Anteil", () => {
  const way = atlas
    .assetsNet("kreis-paderborn", [])
    .stakes.find(({ target }) => target === "helaba");
  assert.ok(way);
  const steps = way.steps.map((step) => ({
    from: step.from,
    to: step.to,
    figure: step.share ? stepFigure(step) : undefined,
  }));
  for (const [name, screen] of Object.entries(screens)) {
    const arranged = arrange(steps, screen, (id) =>
      hyphenated(atlas.profile(id).short),
    );
    assert.deepEqual(flaws(arranged, screen), [], name);
  }
});

test("Der NRW-Weg von Bad Oeynhausen zur Helaba lässt am Handy Platz für jeden Anteil", () => {
  const way = atlas
    .assetsNet("stadt-bad-oeynhausen", [])
    .stakes.find(({ target }) => target === "helaba");
  assert.ok(way);
  const steps = way.steps.map((step) => ({
    from: step.from,
    to: step.to,
    figure: step.share ? stepFigure(step) : undefined,
  }));
  for (const [name, screen] of Object.entries(screens)) {
    const arranged = arrange(steps, screen, (id) =>
      hyphenated(atlas.profile(id).short),
    );
    assert.deepEqual(flaws(arranged, screen), [], name);
  }
});

test("Der verzweigte Weg von Sparkasse Saarbrücken zur Bürgschaftsbank hat keine Kreuzung", () => {
  const way = atlas
    .assetsNet("sparkasse-saarbruecken", [])
    .stakes.find(({ target }) => target === "buergschaftsbank-saarland");
  assert.ok(way);
  const steps = way.steps.map((step) => ({
    from: step.from,
    to: step.to,
    figure: step.share ? stepFigure(step) : undefined,
  }));
  assert.ok(idsOf(steps).includes("sparkassen-srv"));
  assert.ok(idsOf(steps).length >= 8);
  assert.ok(steps.length >= 9);
  for (const [name, screen] of Object.entries(screens)) {
    const arranged = arrange(steps, screen, (id) =>
      hyphenated(atlas.profile(id).short),
    );
    assert.equal(arranged.places.size, idsOf(steps).length, name);
    assert.deepEqual(flaws(arranged, screen), [], name);
    assert.equal(crossings(arranged), 0, name);
  }
});

test("Ein verzweigter Weg bleibt bei der angezeigten Nähe lesbar", () => {
  const members = [
    "Handwerk",
    "Handel",
    "Industrie Verkehr Gastgewerbe",
    "Freie Berufe",
    "Gartenbau",
  ];
  const steps = [
    { from: "A", to: "Z", figure: "10,00 %" },
    ...members.flatMap((id) => [
      { from: "A", to: id, figure: "10,00 %" },
      { from: id, to: "B", figure: "offen" },
    ]),
    { from: "B", to: "Z", figure: "offen" },
  ];
  const way = arrange(steps, phone, (id) =>
    id === "B"
      ? "Bürgschaftsbank Testland-West"
      : id === "Z"
        ? "Beteiligung Testland-West"
        : id === "A"
          ? "Bank"
          : "KGG " + id + " BW",
  );
  assert.deepEqual(flaws(way, phone), []);
  assert.deepEqual(flaws(displayed(way), phone), []);
  assert.ok(way.zoom >= 0.44, "zu weit weg");
  assert.ok(inside(way, phone), "nicht ganz im Bild");
});

test("Auch bei der kleinsten Nähe liegt der Weg mittig", () => {
  const way = arrange(chain(30), phone, (id) =>
    id === "n0" ? "Ein ungewöhnlich langer Name" : id,
  );
  assert.equal(way.zoom, 0.2);
  const boxes = boxesOf(displayed(way), phone.symbol).flatMap(
    ({ sign, name }) => [sign, name],
  );
  const left = Math.min(...boxes.map((b) => b.left)),
    right = Math.max(...boxes.map((b) => b.right));
  const top = Math.min(...boxes.map((b) => b.top)),
    bottom = Math.max(...boxes.map((b) => b.bottom));
  assert.ok(Math.abs(left + right) <= 6, "nicht horizontal zentriert");
  assert.ok(Math.abs(top + bottom) <= 6, "nicht vertikal zentriert");
});

// A densely branched path with long multi-line names and 14 figures.
test("Ein verzweigter Weg mit sechs Zwischenstationen bleibt am Handy vollständig lesbar", () => {
  const nodes = [
    { id: "n0", radius: 14, width: 42.04, height: 14 },
    { id: "n1", radius: 14, width: 88.12, height: 28 },
    { id: "n2", radius: 14, width: 93.52000000000001, height: 28 },
    { id: "n3", radius: 14, width: 115.84, height: 42 },
    { id: "n4", radius: 14, width: 83.92, height: 28 },
    { id: "n5", radius: 14, width: 92.92000000000002, height: 70 },
    { id: "n6", radius: 14, width: 76.6, height: 28 },
    { id: "n7", radius: 14, width: 94.48000000000002, height: 28 },
    { id: "n8", radius: 14, width: 92.44000000000001, height: 28 },
  ];
  const edges = [
    { from: "n0", to: "n1", figure: 45.82 },
    { from: "n0", to: "n2", figure: 45.82 },
    { from: "n2", to: "n3", figure: 35.37 },
    { from: "n3", to: "n1", figure: 35.37 },
    { from: "n0", to: "n4", figure: 45.82 },
    { from: "n4", to: "n3", figure: 35.37 },
    { from: "n0", to: "n5", figure: 52.529999999999994 },
    { from: "n5", to: "n3", figure: 35.37 },
    { from: "n0", to: "n6", figure: 45.82 },
    { from: "n6", to: "n3", figure: 35.37 },
    { from: "n0", to: "n7", figure: 45.82 },
    { from: "n7", to: "n3", figure: 35.37 },
    { from: "n0", to: "n8", figure: 52.529999999999994 },
    { from: "n8", to: "n3", figure: 35.37 },
  ];
  const way = { ...layoutWay(nodes, edges, phone), nodes, edges };
  assert.deepEqual(flaws(way, phone), []);
  assert.deepEqual(flaws(displayed(way), phone), []);
  assert.ok(inside(way, phone));
  assert.ok(way.zoom >= 0.44);
  assert.ok(crossings(way) <= 5);
  for (const { from, to } of edges)
    assert.ok(way.places.get(from)!.y < way.places.get(to)!.y);
});

// A dense unresolved graph must not be made worse by a failed screen-space search.
test("Ein ungelöster dichter Weg behält die bisherige Anordnung unverändert", () => {
  const nodes = [
    { id: "n0", radius: 14, width: 42.04, height: 14 },
    { id: "n1", radius: 14, width: 88.12, height: 28 },
    { id: "n2", radius: 14, width: 42.04, height: 14 },
    { id: "n3", radius: 14, width: 93.52000000000001, height: 28 },
    { id: "n4", radius: 14, width: 115.84, height: 42 },
    { id: "n5", radius: 14, width: 83.92, height: 28 },
    { id: "n6", radius: 14, width: 92.92000000000002, height: 70 },
    { id: "n7", radius: 14, width: 76.6, height: 28 },
    { id: "n8", radius: 14, width: 94.48000000000002, height: 28 },
    { id: "n9", radius: 14, width: 92.44000000000001, height: 28 },
  ];
  const edges = [
    { from: "n0", to: "n1", figure: 35.37 },
    { from: "n0", to: "n2", figure: 52.529999999999994 },
    { from: "n2", to: "n1", figure: 45.82 },
    { from: "n0", to: "n3", figure: 35.37 },
    { from: "n3", to: "n4", figure: 35.37 },
    { from: "n4", to: "n1", figure: 35.37 },
    { from: "n0", to: "n5", figure: 35.37 },
    { from: "n5", to: "n4", figure: 35.37 },
    { from: "n0", to: "n6", figure: 35.37 },
    { from: "n6", to: "n4", figure: 35.37 },
    { from: "n0", to: "n7", figure: 35.37 },
    { from: "n7", to: "n4", figure: 35.37 },
    { from: "n0", to: "n8", figure: 35.37 },
    { from: "n8", to: "n4", figure: 35.37 },
    { from: "n0", to: "n9", figure: 35.37 },
    { from: "n9", to: "n4", figure: 35.37 },
    { from: "n2", to: "n3", figure: 45.82 },
    { from: "n2", to: "n5", figure: 45.82 },
    { from: "n2", to: "n6", figure: 52.529999999999994 },
    { from: "n2", to: "n7", figure: 45.82 },
    { from: "n2", to: "n8", figure: 45.82 },
    { from: "n2", to: "n9", figure: 52.529999999999994 },
  ];
  const way = layoutWay(nodes, edges, phone);
  const expected = {
    places: [
      ["n0", { x: 91.9599599490001, y: 0, side: 0 }],
      ["n2", { x: 122.6132799320001, y: 217.87436664840016, side: 2 }],
      ["n3", { x: -398.4931597790002, y: 435.7487332968003, side: 3 }],
      ["n5", { x: 275.8798798470002, y: 435.7487332968003, side: 2 }],
      ["n6", { x: 551.7597596940004, y: 435.7487332968003, side: 0 }],
      ["n7", { x: -429.14647976200035, y: 653.6230999452005, side: 2 }],
      ["n8", { x: -30.653319983000024, y: 653.6230999452005, side: 0 }],
      ["n9", { x: 551.7597596940004, y: 653.6230999452005, side: 0 }],
      ["n4", { x: 183.9199198980002, y: 871.4974665936006, side: 2 }],
      ["n1", { x: -429.14647976200035, y: 1089.371833242001, side: 2 }],
    ],
    box: {
      left: -473.20647976200036,
      right: 661.6797596940005,
      top: -20,
      bottom: 1134.371833242001,
    },
    zoom: 0.23347797249919805,
    middle: { x: 202.34778250938555, y: 598.2241577929506 },
  };
  const candidate = { ...way, nodes, edges };
  // Later a fully correct arrangement may supersede this fallback.
  const complete =
    way.zoom >= 0.44 &&
    inside(candidate, phone) &&
    flaws(candidate, phone).length === 0 &&
    flaws(displayed(candidate), phone).length === 0;
  if (complete) {
    assert.ok(crossings(candidate) <= 17);
    for (const { from, to } of edges)
      assert.ok(way.places.get(from)!.y < way.places.get(to)!.y);
  } else assert.deepEqual({ ...way, places: [...way.places] }, expected);
});

// The production nine-slot placement chooses a clear box on each line, even if
// a wide figure then projects beyond the visible centered frame.
test("Eine Zahl außerhalb des Bildrands gilt nicht als sichtbarer Weganteil", () => {
  const places = new Map([
    ["a", { x: 60, y: -40 }],
    ["b", { x: 60, y: 40 }],
    ["c", { x: -50, y: -40 }],
    ["d", { x: -50, y: 40 }],
  ]);
  const edges = [
    { from: "a", to: "b", figure: 100 },
    { from: "c", to: "d", figure: 40 },
  ];
  const occupied = [...places.values()].map((p) => boxAround(p, 28, 28));
  assert.deepEqual(figureFaults(places, edges, occupied), []);
  assert.deepEqual(
    figureFaults(places, edges, occupied, {
      left: -98,
      right: 98,
      top: -98,
      bottom: 98,
    }),
    ["Zahl a → b außerhalb des Bilds"],
  );
});

// Two figures can each stand on their own line, yet cannot both occupy their
// available slots. The oracle must reserve the first selected box.
test("Weganteile belegen ihre neun möglichen Plätze gemeinsam", () => {
  const places = new Map([
    ["a", { x: -20, y: -30 }],
    ["b", { x: -20, y: 30 }],
    ["c", { x: 20, y: -30 }],
    ["d", { x: 20, y: 30 }],
  ]);
  const edges = [
    { from: "a", to: "b", figure: 50 },
    { from: "c", to: "d", figure: 50 },
  ];
  const occupied = [...places.values()].map((p) => boxAround(p, 28, 28));
  const frame = { left: -98, right: 98, top: -98, bottom: 98 };
  for (const edge of edges)
    assert.deepEqual(figureFaults(places, [edge], occupied, frame), []);
  assert.deepEqual(figureFaults(places, edges, occupied, frame), [
    "Zahl c → d ohne Platz",
  ]);
});

// The two-hub fan is tractable with the current screen-space search; the
// shared three-hub fan still requires an alternate geometry strategy (#192).
test("Die Suche unterscheidet zwei und drei gemeinsame Endpunkte", () => {
  const fan = (count: number, sources: string[], targets: string[]) =>
    Array.from({ length: count }, (_, i) => [
      ...sources.map((from) => ({ from, to: `m${i}` })),
      ...targets.map((to) => ({ from: `m${i}`, to })),
    ]).flat();
  assert.equal(sharedThreeHubFan(fan(6, ["a"], ["z"])), false);
  assert.equal(sharedThreeHubFan(fan(3, ["a", "b"], ["z"])), false);
  assert.equal(sharedThreeHubFan(fan(4, ["a", "b"], ["z"])), true);
  assert.equal(sharedThreeHubFan(fan(6, ["a", "b"], ["z"])), true);
});
