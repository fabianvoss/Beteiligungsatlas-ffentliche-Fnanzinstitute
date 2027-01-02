// Die Anordnung eines Wegs auf der Karte (#128), ohne Browser: Die
// Schriftbreite wird hier großzügig geschätzt. Mit der wirklichen Schrift misst
// tests/all-nets.spec.ts nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, hyphenated, stepFigure } from "../src/model.ts";
import type { Point, Rect } from "../src/point.ts";
import { layoutWay } from "../src/way-layout.ts";
import type { WayStep } from "../src/views.ts";
import {
  associationWayRisks,
  originalWaySteps,
} from "./association-way-risks.ts";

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
 * Pure layout invariants: the graph is complete, all coordinates and the
 * finite extent are valid, and each straight step follows the required order.
 * No assumed font size or opening mode is a browser visibility proof.
 */
function assertPureWay(
  way: Arranged,
  screen: Screen,
  target: string,
  at: string,
) {
  const { places, nodes, edges, box, middle, zoom } = way;
  assert.deepEqual(
    [...places.keys()].sort(),
    nodes.map((n) => n.id).sort(),
    at + "unvollständig",
  );
  assert.ok(Number.isFinite(zoom) && zoom > 0, at + "ungültiger Maßstab");
  assert.ok(
    [box.left, box.right, box.top, box.bottom, middle.x, middle.y].every(
      Number.isFinite,
    ) &&
      box.left < box.right &&
      box.top < box.bottom,
    at + "ungültiger Umriss",
  );
  const centers = new Set<string>();
  for (const [id, p] of places) {
    assert.ok(
      Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        [0, 1, 2, 3].includes(p.side),
      at + "ungültiger Punkt " + id,
    );
    assert.ok(
      p.x >= box.left - 1e-6 &&
        p.x <= box.right + 1e-6 &&
        p.y >= box.top - 1e-6 &&
        p.y <= box.bottom + 1e-6,
      at + "Punkt außerhalb des Umrisses " + id,
    );
    centers.add(JSON.stringify([p.x, p.y]));
  }
  assert.equal(centers.size, places.size, at + "doppelte Mittelpunkte");
  assert.equal([...places.keys()].at(-1), target, at + "Reihenfolge");
  const axis = screen.down ? "y" : "x";
  for (const { from, to } of edges) {
    const a = places.get(from),
      b = places.get(to);
    assert.ok(
      a && b && a[axis] < b[axis],
      at + from + " → " + to + " führt zurück",
    );
  }
}
/**
 * Historical estimated-font all-full-symbol visual proxies. Retain every raw
 * flag, including the two old geometric thresholds and all old collision/
 * figure strings. They cannot establish actual selected layout: on BY the
 * real Picture both accepted five of these paths in legacy layout and used
 * compact alternatives for other paths (runs 52975459251, 52978364830).
 * #159/#216 require actual painted identity and per-ID near access; the
 * risk-based browser acceptance owns that visual gate, not these estimates.
 */
function legacyVisualEstimate(way: Arranged, screen: Screen) {
  const zoom = way.zoom,
    insideScreen = inside(way, screen),
    collisions = flaws(way, screen);
  return {
    zoom,
    inside: insideScreen,
    flaws: collisions,
    crossings: crossings(way),
    flags: [
      ...(zoom < 0.44 ? ["zu weit weg"] : []),
      ...(!insideScreen ? ["nicht ganz im Bild"] : []),
      ...collisions,
    ],
  };
}

test("Ungültige reine Wegidentitäten, Punkte, Umrisse und Reihenfolge bleiben rot", () => {
  const way = arrange(chain(2), phone);
  const check = (w: Arranged) => assertPureWay(w, phone, "n2", "test: ");
  check(way);
  assert.throws(
    () =>
      check({
        ...way,
        places: new Map([...way.places].filter(([id]) => id !== "n1")),
      }),
    /unvollständig/,
  );
  assert.throws(() => check({ ...way, zoom: NaN }), /ungültiger Maßstab/);
  assert.throws(
    () => check({ ...way, box: { ...way.box, right: Infinity } }),
    /ungültiger Umriss/,
  );
  const move = (id: string, p: Point) => ({
    ...way,
    places: new Map(
      [...way.places].map(([key, q]) => [key, key === id ? { ...q, ...p } : q]),
    ),
  });
  assert.throws(() => check(move("n1", { x: NaN, y: 0 })), /ungültiger Punkt/);
  assert.throws(
    () => check(move("n1", { x: way.box.right + 1, y: 0 })),
    /Punkt außerhalb/,
  );
  assert.throws(
    () => check(move("n1", way.places.get("n0")!)),
    /doppelte Mittelpunkte/,
  );
  const n0 = way.places.get("n0")!,
    n2 = way.places.get("n2")!;
  assert.throws(
    () =>
      check({ ...way, edges: [{ from: "n2", to: "n0", figure: undefined }] }),
    /führt zurück/,
  );
  assert.throws(
    () =>
      check({
        ...way,
        places: new Map([
          ["n2", n2],
          ...Array.from(way.places).filter(([id]) => id !== "n2"),
        ]),
      }),
    /Reihenfolge/,
  );
});
test("Der geschätzte visuelle Rohbefund bewahrt Maßstab, Beschnitt und jede Kollisionsmeldung", () => {
  const way = arrange(chain(2), phone);
  const places = new Map(
    [...way.places].map(([id, p], i) => [id, { ...p, x: 0, y: i * 2 }]),
  );
  const visual = { ...way, places, zoom: 0.2 };
  const hit = legacyVisualEstimate(visual, phone);
  assert.equal(hit.zoom, 0.2);
  assert.equal(hit.inside, inside(visual, phone));
  assert.deepEqual(hit.flaws, flaws(visual, phone));
  assert.equal(hit.crossings, crossings(visual));
  assert.ok(hit.flaws.length > 0);
  assert.deepEqual(hit.flags, [
    "zu weit weg",
    ...(!hit.inside ? ["nicht ganz im Bild"] : []),
    ...hit.flaws,
  ]);
  // The clipping flag is retained independently from the zoom floor.
  const clipped = legacyVisualEstimate(
    { ...way, zoom: 1 },
    { ...phone, width: 1 },
  );
  assert.equal(clipped.inside, false);
  assert.ok(clipped.flags.includes("nicht ganz im Bild"));
});

/**
 * All ways in both views, each as it is around its focus: Between the same two
 * another way can lead, depending on whose net it belongs to.
 */
function allWays() {
  const ways = new Map<string, { steps: WayStep[]; target: string }>();
  for (const { id } of atlas.graph.institutions)
    for (const [view, net] of Object.entries({
      Einfluss: atlas.influenceNet(id),
      Vermögen: atlas.assetsNet(id),
    }))
      for (const { source, target, steps } of net.stakes)
        ways.set(`${view} ${id}: ${source} → ${target}`, { steps, target });
  return ways;
}

const wayShardCount = 10;
const wayShardOf = (index: number) => index % wayShardCount;
const wayShardSize = (count: number, shard: number) =>
  Math.floor((count + wayShardCount - 1 - shard) / wayShardCount);

function parseWayShard(value: string | undefined, diagnostic: boolean) {
  const shard = value === undefined ? undefined : Number(value);
  assert.ok(
    value === undefined ||
      (shard !== undefined &&
        String(shard) === value &&
        Number.isInteger(shard) &&
        shard >= 0 &&
        shard < wayShardCount),
    "Ungültiger Weg-Prüfabschnitt",
  );
  assert.ok(
    !diagnostic || shard === undefined,
    "Vollständige visuelle Diagnose ohne Prüfabschnitt",
  );
  return shard;
}

test("Zehn Weg-Prüfabschnitte teilen alle eindeutigen Wege lückenlos auf", () => {
  assert.equal(parseWayShard(undefined, false), undefined);
  assert.equal(parseWayShard(undefined, true), undefined);
  for (let shard = 0; shard <= 9; shard++) {
    assert.equal(parseWayShard(String(shard), false), shard);
    assert.throws(
      () => parseWayShard(String(shard), true),
      /ohne Prüfabschnitt/,
    );
  }
  for (const invalid of ["10", "-1", "1.5", "01", " 1", "", "NaN", "Infinity"])
    assert.throws(
      () => parseWayShard(invalid, false),
      /Ungültiger Weg-Prüfabschnitt/,
    );
  // Current full stock (29,302 unique routes), plus empty/uneven small sets:
  // enumerate all positions independently and compare the closed count formula.
  for (const count of [0, 1, 9, 10, 11, 29_302]) {
    const actual = Array.from({ length: wayShardCount }, () => 0);
    for (let index = 0; index < count; index++) actual[wayShardOf(index)]++;
    assert.deepEqual(
      actual,
      actual.map((_, shard) => wayShardSize(count, shard)),
    );
    assert.equal(
      actual.reduce((sum, size) => sum + size, 0),
      count,
    );
    if (count === 29_302)
      assert.deepEqual(
        actual,
        [2931, 2931, 2930, 2930, 2930, 2930, 2930, 2930, 2930, 2930],
      );
  }
});

test("Jeder Weg des Bestands besitzt vollständige, gültige und geordnete Mittelpunkte", () => {
  const diagnostic = process.env.ATLAS_LEGACY_VISUAL_DIAGNOSTIC === "1";
  const shard = parseWayShard(process.env.ATLAS_WAY_LAYOUT_SHARD, diagnostic);
  const ways = allWays();
  assert.ok(ways.size > 5000);
  const known = new Set<string>();
  let examined = 0;
  let crossed = 0;
  let flagged = 0;
  const raw: {
    route: string;
    screen: string;
    zoom: number;
    inside: boolean;
    flaws: string[];
    crossings: number;
    flags: string[];
  }[] = [];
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
    if (shard !== undefined && wayShardOf(known.size - 1) !== shard) continue;
    examined++;
    for (const [name, screen] of Object.entries(screens)) {
      const at = `${what}, ${name}: `;
      const way = arrange(steps, screen, (id) =>
        hyphenated(atlas.profile(id).short),
      );
      assertPureWay(way, screen, target, at);
      if (diagnostic) {
        const estimate = legacyVisualEstimate(way, screen);
        assert.ok(
          Number.isInteger(estimate.crossings) && estimate.crossings >= 0,
        );
        if (estimate.flags.length) flagged++;
        if (estimate.flags.length || estimate.crossings)
          raw.push({ route: what, screen: name, ...estimate });
        crossed += Math.min(1, estimate.crossings);
      }
    }
  }
  assert.equal(
    examined,
    shard === undefined ? known.size : wayShardSize(known.size, shard),
  );
  if (!diagnostic) {
    console.log(
      "LEGACY_VISUAL_ESTIMATE_OMITTED: run with ATLAS_LEGACY_VISUAL_DIAGNOSTIC=1; not a visual pass",
      { uniqueWays: known.size, examined, shard: shard ?? "all" },
    );
    return;
  }
  // Old numerator counts route/screen pairs, denominator counts unique routes.
  // Crossing straight lines is not crossing foreign station symbols; #159
  // requires the latter to be checked in actual native per-ID acceptance.
  const oldCrossingThreshold = known.size / 50;
  assert.ok(
    Number.isInteger(crossed) &&
      crossed >= 0 &&
      crossed <= known.size * Object.keys(screens).length,
  );
  // Bayern proof stock: 1343 flags, 729 crossing route/screen pairs, 16384
  // unique routes. The old 2% formula was exceeded, not a visual pass.
  console.log(
    "LEGACY_VISUAL_ESTIMATE_RAW",
    JSON.stringify({
      uniqueWays: known.size,
      flagged,
      crossed,
      oldCrossingThreshold,
      oldCrossingCriterionMet: crossed < oldCrossingThreshold,
      raw,
    }),
  );
});

test("Der NRW-Weg vom Kreis Paderborn zur Helaba lässt Platz für jeden Anteil", () => {
  const way = atlas
    .assetsNet("kreis-paderborn")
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

test("Bad Oeynhausen belegt zwei institutionelle Wege zur Helaba und behält seine historische Weggeometrie", () => {
  const city = "stadt-bad-oeynhausen";
  const zv = "zv-sparkasse-bad-oeynhausen-porta-westfalica";
  const bank = "sparkasse-bad-oeynhausen-porta-westfalica";
  const membership = (from: string) => atlas.relationship(from + "-svwl");
  assert.equal(atlas.relationship(city + "-" + zv).associationBp, 6300);
  assert.ok(atlas.relationship(zv + "-" + bank).soleHolder);
  for (const from of [zv, bank]) {
    const r = membership(from);
    assert.ok(r.kinds.includes("Mitgliedschaft"));
    assert.equal(r.bp, null);
    assert.equal(r.associationShare, undefined);
  }
  assert.equal(atlas.relationship("svwl-helaba").cents, 3177870069n);
  assert.ok(!atlas.assetsNet(city).stakes.some((s) => s.target === "helaba"));
  const original = originalWaySteps(atlas, city, "helaba");
  assert.deepEqual(
    original.map((s) => s.id),
    [city + "-" + zv, zv + "-" + bank, bank + "-svwl", "svwl-helaba"],
  );
  // Dieselben vier Linien mit belegten Quoten: Kreis → Zweckverband → Sparkasse → SVWL → Helaba.
  const replacement = atlas
    .assetsNet("kreis-steinfurt")
    .stakes.find((s) => s.target === "helaba");
  assert.deepEqual(
    replacement?.steps.map((s) => s.id),
    [
      "kreis-steinfurt-zv-kreissparkasse-steinfurt",
      "zv-kreissparkasse-steinfurt-kreissparkasse-steinfurt",
      "kreissparkasse-steinfurt-svwl",
      "svwl-helaba",
    ],
  );
  for (const way of [original, replacement!.steps]) {
    const steps = way.map((step) => ({
      from: step.from,
      to: step.to,
      figure: step.share ? stepFigure(step) : undefined,
    }));
    for (const [name, screen] of Object.entries(screens)) {
      const arranged = arrange(steps, screen, (id) =>
        hyphenated(atlas.profile(id).short),
      );
      assert.equal(arranged.places.size, 5, name);
      assert.deepEqual(flaws(arranged, screen), [], name);
    }
  }
});

test("Der verzweigte Weg von Sparkasse Saarbrücken zur Bürgschaftsbank hat keine Kreuzung", () => {
  const steps = originalWaySteps(
    atlas,
    ...associationWayRisks.dissolve.original,
  ).map((step) => ({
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
