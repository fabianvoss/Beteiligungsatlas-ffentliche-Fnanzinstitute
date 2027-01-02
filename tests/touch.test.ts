// Was ein Tipp auf die Karte bedeutet (#167), ohne Browser: Jedes Einzelbild ist
// hier aus Daten gebaut. An den wirklichen Netzen misst tests/all-nets.spec.ts nach.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ends, visible } from "../src/frame.ts";
import {
  compactWayFits,
  legacyWayNeedsCompact,
} from "../src/compact-way-opening.ts";
import { letters } from "./letters.ts";
import type { Item, Label, Selection } from "../src/frame.ts";
import { atlas } from "../src/model.ts";
import { center, holds, type Point } from "../src/point.ts";
import { boxOf, direction, separate, sky } from "../src/sky.ts";
import { recordedLines, touches, type Line } from "../src/surroundings.ts";
import {
  cloudRelationFigures,
  cloudRelationFiguresReference,
  CloudTapProbes,
  sceneReference,
  hintAt,
  hit,
  hitReference,
  sceneOf,
  type Tappable,
} from "../src/touch.ts";

import { visibleStrokeLength } from "../src/texts.ts";

const width = 400,
  height = 600;
const line = (source: string, target: string, value?: string): Line => ({
  id: source + ">" + target + (value ?? ""),
  source,
  target,
  kind: "Trägerschaft",
  style: "recorded",
  value,
  name: `${source} → ${target}`,
  share: null,
});
/** A name of one line whose small text below it tells these lines. */
const label = (left: number, top: number, told: Line[] = []): Label => ({
  left,
  top,
  right: left + 80,
  bottom: top + 14 + told.length * 13,
  lines: ["Name"],
  rows: told.map((line) => ({ text: line.value!, line })),
  align: "center",
});

/** The line a tap opens. */
const told = (found: ReturnType<typeof hit>) =>
  found && "line" in found ? found.line : undefined;

/** What is chosen, with its neighbors or a way from it. */
function chosenOf(
  id: string,
  { own = [], way }: { own?: Line[]; way?: Line[] } = {},
): Selection {
  const lines = way ?? own;
  const ids = new Set(lines.flatMap((l) => [l.source, l.target]));
  const nowhere = { left: 0, right: 0, top: 0, bottom: 0 };
  return {
    id,
    members: new Map([...ids].filter((n) => n !== id).map((n) => [n, 1])),
    own,
    lines,
    way: way && {
      lines: way,
      told: new Set(way),
      sides: new Map([...ids].map((id) => [id, 0])),
      box: nowhere,
      middle: { x: 0, y: 0 },
    },
    figures: new Map(),
    net: new Map([id, ...ids].map((id) => [id, { x: 0, y: 0 }])),
    extent: nowhere,
    k0: 5,
    opens: 5,
    roomy: 1,
    sides: [],
  };
}

/** Who stands where, in the open sky if nothing else is told. */
function frame(
  at: Record<string, readonly [x: number, y: number]>,
  {
    labels = {},
    open = [],
    ...more
  }: Partial<Omit<Tappable, "labels" | "open">> & {
    labels?: Record<string, Label>;
    /** Lines that can be opened, those of the selection first. */
    open?: { line: Line; own: boolean }[];
  } = {},
): Tappable {
  const positions = new Map<string, Point>(
    Object.entries(at).map(([id, [x, y]]) => [id, { x, y }]),
  );
  const items = [...positions].map(([id, p]): Item => ({
    id,
    ...p,
    alpha: 1,
    rank: 0,
    clear: 1,
    size: 0,
  }));
  return {
    screen: { width, height, foot: 0, narrow: true },
    sky: { fit: 1, degree: () => 1 },
    institutions: new Map(
      items.map(({ id }) => [id, { id, short: id, kind: "Bank" }]),
    ),
    shown: { recorded: open.map(({ line }) => line), own: [] },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 5 },
    away: false,
    active: false,
    morph: 0,
    positions,
    items,
    symbols: new Set(),
    labels: new Map(
      items.flatMap((item) =>
        labels[item.id] ? [[item, labels[item.id]] as const] : [],
      ),
    ),
    figures: [],
    open: open.map(({ line, own }) => ({
      line,
      own,
      from: positions.get(line.source)!,
      to: positions.get(line.target)!,
    })),
    ...more,
  };
}

test("Ein Tipp trifft die nächste Institution, daneben nichts", () => {
  const sky = frame({ a: [100, 100], b: [130, 100] });
  assert.deepEqual(hit(sky, { x: 112, y: 100 }), { institution: "a" });
  assert.deepEqual(hit(sky, { x: 118, y: 100 }), { institution: "b" });
  assert.equal(hit(sky, { x: 100, y: 121 }), undefined);
});

test("Eine Zahl geht vor der Institution, auf der sie steht", () => {
  const ab = line("a", "b", "50 %");
  const at = { a: [100, 100], b: [300, 100] } as const;
  const under = frame(
    { ...at, c: [300, 125] },
    { labels: { b: label(260, 105, [ab]) } },
  );
  // First the name, below it the figure.
  assert.deepEqual(hit(under, { x: 285, y: 110 }), { institution: "b" });
  assert.deepEqual(hit(under, { x: 300, y: 125 }), { line: ab });
  const box = { left: 90, right: 130, top: 93, bottom: 107 };
  const beside = frame(at, { figures: [{ ...box, text: "50 %", line: ab }] });
  assert.equal(told(hit(beside, { x: 100, y: 100 })), ab);
});

test("Der Name öffnet seine Institution, auch weit neben ihr", () => {
  const sky = frame({ a: [100, 100] }, { labels: { a: label(120, 93) } });
  assert.deepEqual(hit(sky, { x: 195, y: 100 }), { institution: "a" });
});

test("Kaum zu sehen, ist eine Institution nicht zu treffen", () => {
  const sky = frame({ a: [100, 100] });
  const faint = { ...sky, items: sky.items.map((n) => ({ ...n, alpha: 0.1 })) };
  assert.equal(hit(faint, { x: 100, y: 100 }), undefined);
});

test("Eine Linie der Auswahl geht vor einer fremden, die etwas näher liegt", () => {
  const [ab, cd] = [line("a", "b"), line("c", "d")];
  const net = frame(
    { a: [50, 100], b: [350, 100], c: [50, 110], d: [350, 110] },
    {
      open: [
        { line: ab, own: true },
        { line: cd, own: false },
      ],
    },
  );
  assert.equal(told(hit(net, { x: 200, y: 106.2 })), ab);
  assert.equal(told(hit(net, { x: 200, y: 109 })), cd);
  assert.equal(hit(net, { x: 200, y: 122 }), undefined);
});

test("Ein Weg geht vor allem, was blass hinter ihm steht", () => {
  const ab = line("a", "b");
  const at = {
    a: [50, 100],
    b: [350, 100],
    pale: [200, 100],
  } as const;
  const open = [{ line: ab, own: true }];
  const selection = chosenOf("a", { way: [ab] });
  const net = frame(at, { open, selection, active: true, morph: 1 });
  assert.equal(told(hit(net, { x: 200, y: 100 })), ab);
  assert.deepEqual(hit(net, { x: 335, y: 100 }), { institution: "b" });
  // Once it is left, only its light remains, and it folds into the sky.
  for (const sky of [
    { ...net, active: false },
    { ...net, morph: 0.4 },
  ])
    assert.deepEqual(hit(sky, { x: 200, y: 100 }), { institution: "pale" });
});

test("Eine blasse Linie öffnet nur, wo keine andere nahe ist", () => {
  const [far, near] = [line("a", "b"), line("c", "d")];
  const at = {
    focus: [200, 100],
    a: [20, 500],
    b: [380, 500],
    c: [20, 505],
    d: [380, 560],
  } as const;
  const how = { selection: chosenOf("focus"), active: true, morph: 1 };
  const shown = { recorded: [far, near], own: [] };
  const net = frame(at, { ...how, shown });
  assert.equal(told(hit(net, { x: 300, y: 500 })), far);
  assert.equal(told(hit(net, { x: 300, y: 506.5 })), far);
  assert.equal(hit(net, { x: 300, y: 507.5 }), undefined);
  assert.equal(hit(net, { x: 50, y: 503 }), undefined);
  // Through the middle, where the selection stands, none is opened.
  const middle = frame({ ...at, focus: [200, 450] }, { ...how, shown });
  assert.equal(hit(middle, { x: 300, y: 500 }), undefined);
});

test("Wer keinen Namen im Bild hat, bekommt ihn als Hinweis", () => {
  const sky = frame(
    { a: [100, 100], b: [200, 200] },
    { labels: { b: label(160, 215) } },
  );
  assert.deepEqual(hintAt(sky, "a"), { x: 100, y: 100, text: "a" });
  assert.equal(hintAt(sky, "b"), undefined);
  assert.equal(hintAt(sky, "nicht im Bild"), undefined);
});

test("Der Hinweis sagt, wenn keine Beziehung erfasst ist", () => {
  const sky = frame({ a: [9, 9] }, { sky: { fit: 1, degree: () => 0 } });
  assert.equal(hintAt(sky, "a")!.text, "a noch ohne erfasste Beziehungen");
  // One that is only calculated counts as well.
  const own = [line("a", "b")];
  const net = { ...sky, shown: { recorded: [], own } };
  assert.equal(hintAt(net, "a")!.text, "a");
});

const places = separate(
  sky(atlas.graph, 0.75, (id) => direction(atlas.landsOf(id))).positions,
);
const recorded = recordedLines(atlas.graph);
/** The recorded lines in the open sky, seen from this close at one spot. */
function closeTo(spot: string, zoom: number): Tappable {
  const { left, right } = boxOf(places);
  const fit = width / (right - left);
  const { x, y } = places.get(spot)!;
  const k = fit * zoom;
  const all = frame(
    Object.fromEntries(
      [...places].map(([id, p]) => [
        id,
        [(p.x - x) * k + width / 2, (p.y - y) * k + height / 2] as const,
      ]),
    ),
    { camera: { x, y, k }, sky: { fit, degree: () => 1 } },
  );
  return {
    ...all,
    shown: { recorded, own: [] },
    items: all.items.filter(
      ({ x, y }) => x > -40 && y > -40 && x < width + 40 && y < height + 40,
    ),
    open: recorded.flatMap((line) => {
      const [from, to] = ends(line, all);
      return visible(from, to, all.screen)
        ? [{ line, own: true, from, to }]
        : [];
    }),
  };
}
/** The lines whose button opens something else, by their names. */
const wrong = (frame: Tappable) =>
  sceneOf(frame)
    .lines.filter(({ line, box }) => told(hit(frame, center(box))) !== line)
    .map(({ line }) => line.name);

test("Jede Linie öffnet an ihrer Stelle sich selbst: der erfasste Himmel", () => {
  for (const spot of ["nordlb", "helaba", "lbbw", "bayernlb"])
    for (const zoom of [4, 7, 12]) {
      const sky = closeTo(spot, zoom);
      assert.ok(sceneOf(sky).lines.length > 5, `${spot}, ${zoom}`);
      assert.deepEqual(wrong(sky), [], `${spot}, ${zoom}`);
    }
});

/** A selection in the middle with its neighbors around it, all of them named. */
function net({ count = 12, named = true } = {}): Tappable {
  const ids = Array.from({ length: count }, (_, i) => "n" + i);
  // Every third is told by two lines, which run side by side.
  const own = ids.flatMap((id, i) => [
    line("focus", id, i % 2 ? "50 %" : undefined),
    ...(i % 3 ? [] : [line(id, "focus", "10 %")]),
  ]);
  const among = ids.map((id, i) => line(id, ids[(i + 5) % count]));
  const at = Object.fromEntries([
    ["focus", [200, 300] as const],
    ...ids.map((id, i) => {
      const turn = (2 * Math.PI * i) / count;
      const p = [200 + 150 * Math.sin(turn), 300 - 230 * Math.cos(turn)];
      return [id, p as [number, number]] as const;
    }),
  ]);
  const all = frame(at, {
    selection: chosenOf("focus", { own }),
    active: true,
    morph: 1,
    lanes: new Map(
      own.flatMap((back, i) =>
        back.target === "focus"
          ? [[own[i - 1], 3.5] as const, [back, 3.5] as const]
          : [],
      ),
    ),
    shown: { recorded: [...own, ...among], own },
  });
  return {
    ...all,
    symbols: new Set(all.items),
    labels: new Map(
      all.items.flatMap((item) =>
        named
          ? [
              [
                item,
                label(
                  item.x - 40,
                  item.y + 17,
                  own.filter(
                    (line) =>
                      line.value &&
                      item.id !== "focus" &&
                      touches(line, item.id),
                  ),
                ),
              ] as const,
            ]
          : [],
      ),
    ),
    open: [...own, ...among].map((line, i) => {
      const [from, to] = ends(line, all);
      return { line, own: i < own.length, from, to };
    }),
  };
}

test("Jede Linie öffnet an ihrer Stelle sich selbst: ein Netz mit Anteilen", () => {
  for (const count of [3, 12, 24])
    for (const named of [true, false]) {
      const around = net({ count, named });
      const { lines } = sceneOf(around);
      const own = around.open.filter((o) => o.own).length;
      assert.equal(lines.filter((l) => l.own).length, own, `${count}`);
      assert.deepEqual(wrong(around), [], `${count}, ${named}`);
    }
});

test("Keine Schaltfläche einer Linie ragt in die Mitte einer anderen", () => {
  for (const frame of [closeTo("nordlb", 7), net({ count: 24 })]) {
    const { lines } = sceneOf(frame);
    for (const { line, box, figure } of lines)
      for (const other of lines)
        if (other.line !== line && !figure)
          assert.ok(!holds(box, center(other.box)), line.name);
  }
});

test("Zwei Zeilen zu einer Linie sind eine Schaltfläche", () => {
  const ab = line("a", "b", "50 %");
  const two = label(260, 317, [ab, ab]);
  const sky = frame(
    { a: [100, 300], b: [300, 300] },
    { labels: { b: two }, open: [{ line: ab, own: true }] },
  );
  const [button, ...others] = sceneOf(sky).lines;
  assert.deepEqual(others, []);
  assert.equal(button.figure, true);
  assert.deepEqual([button.box.top, button.box.bottom], [331, 357]);
  // The name above them belongs to the institution.
  assert.equal(sceneOf(sky).institutions[1].name!.bottom, 331);
});

test("Im weiten Himmel sind nur Zeichen und Namen Schaltflächen, nah alle", () => {
  const at = { star: [50, 50], symbol: [150, 50], named: [250, 50] } as const;
  const all = frame(at, { labels: { named: label(210, 65) } });
  const [star, symbol, named] = all.items;
  const sky = {
    ...all,
    symbols: new Set([{ ...symbol, size: 30 }]),
    // Only in a large stock are there too many of them.
    institutions: new Map(
      atlas.graph.institutions.slice(0, 101).map((n) => [n.id, n]),
    ),
  };
  const items = [star, ...sky.symbols, named];
  const from = (k: number) =>
    sceneOf({ ...sky, items, camera: { x: 0, y: 0, k } }).institutions.map(
      ({ id, size }) => [id, size],
    );
  assert.deepEqual(from(3.9), [
    ["symbol", 30],
    ["named", 24],
  ]);
  assert.deepEqual(from(4), [
    ["star", 24],
    ["symbol", 30],
    ["named", 24],
  ]);
});

test("Um eine Auswahl folgen die Nachbarn einander wie auf dem Kreis", () => {
  const around = net({ count: 6 });
  const mixed = { ...around, items: [...around.items].reverse() };
  const { focus, institutions } = sceneOf(mixed);
  assert.equal(focus, "focus");
  assert.deepEqual(
    institutions.map((n) => n.id),
    ["focus", "n0", "n1", "n2", "n3", "n4", "n5"],
  );
});

test("Blass ist, wer nicht zur Auswahl gehört und nicht angesehen wird", () => {
  const around = net({ count: 3 });
  const extra = (id: string, clear: number): Item => ({
    ...{ id, x: 40, y: 40, alpha: 1, rank: 0, size: 28 },
    clear,
  });
  const others = [extra("blass", 0.4), extra("angesehen", 0.6)];
  const scene = sceneOf({
    ...around,
    items: [...around.items.map((n) => ({ ...n, clear: 0 })), ...others],
    symbols: new Set(others),
    labels: new Map(),
  });
  assert.deepEqual(
    scene.institutions.filter((n) => n.pale).map((n) => n.id),
    ["blass"],
  );
});

test("Fehlt einem Nachbarn der Name, sagt es die Karte, bis alle Platz haben", () => {
  const seen = (named: boolean, more: Partial<Tappable> = {}) => {
    const all = net({ named });
    // Opened at a zoom of 5, all have their room at twice that.
    const selection = { ...all.selection!, roomy: 2 };
    return sceneOf({ ...all, selection, ...more }).unnamed;
  };
  const from = (k: number) => ({ camera: { x: 0, y: 0, k } });
  assert.equal(seen(true), false);
  assert.equal(seen(false), true);
  assert.equal(seen(false, { active: false }), false);
  assert.equal(seen(false, from(9)), true);
  assert.equal(seen(false, from(10)), false);
});

test("Ein kompaktes Bild behält alle Stationen und Linien und verwirft Fremdlinien", () => {
  const lines = [line("a", "b"), line("b", "c"), line("a", "c")];
  const { measure } = letters(atlas.graph);
  const example = (
    middle: readonly [number, number],
    compact: boolean,
    value?: Line,
    end: readonly [number, number] = [300, 500],
  ) => {
    const route = value ? [...lines.slice(0, 2), value] : lines;
    const net = chosenOf("a", { way: route });
    const selected = {
      ...net,
      k0: compact ? 5 : 10,
      way: {
        ...net.way!,
        destination: "c",
        ...(compact && {
          compact: { detailAt: 2, protectedFigures: new Set<string>() },
        }),
      },
    };
    const t = frame(
      { a: [100, 100], b: middle, c: end },
      {
        selection: selected,
        active: true,
        morph: 1,
        open: route.map((line) => ({ line, own: true })),
        labels: {
          a: { ...label(10, 55), lines: ["a"] },
          c: { ...label(310, 530), lines: ["c"] },
        },
      },
    );
    for (const n of t.items) if (n.id !== "b") n.size = n.id === "a" ? 40 : 28;
    return { ...t, symbols: new Set(t.items.filter((n) => n.id !== "b")) };
  };
  assert.equal(legacyWayNeedsCompact(example([80, 300], false)), false);
  assert.equal(
    legacyWayNeedsCompact(example([80, 300], false, undefined, [385, 500])),
    false,
  );
  assert.equal(legacyWayNeedsCompact(example([80, 620], false)), true);
  // The straight stroke cuts the point's reserved space beside its center.
  assert.equal(legacyWayNeedsCompact(example([211, 300], false)), true);
  assert.equal(compactWayFits(example([80, 300], true), measure), true);
  assert.equal(compactWayFits(example([211, 300], true), measure), false);
  assert.equal(compactWayFits(example([200, 300], true), measure), false);
  // An exact figure may not be omitted if its actual permitted slot is free.
  assert.equal(
    compactWayFits(example([80, 300], true, line("a", "c", "50 %")), measure),
    false,
  );
});

test("Sternwolken: eine lange Linie hat erst am eröffneten Stern einen echten robusten Nah-Treffraum", () => {
  const edge = line("focus", "n");
  const ordinary = chosenOf("focus", { own: [edge] });
  const clouds: NonNullable<Selection["clouds"]> = {
    at: new Map([["n", { x: 300, y: 100 }]]),
    middle: { x: 0, y: 0 },
    clouds: [
      {
        sort: "Banken",
        above: false,
        members: ["n"],
        heading: { text: "1 Banken", at: { x: 300, y: 75 } },
      },
    ],
    opens: new Map([["n", { sign: 4, name: 5 }]]),
  };
  const selection = { ...ordinary, clouds };
  const base = frame(
    { focus: [-6000, 300], n: [300, 300] },
    {
      active: true,
      morph: 1,
      selection,
      screen: { width, height, foot: 28, narrow: true },
      open: [{ line: edge, own: true }],
      shown: { recorded: [edge], own: [edge] },
    },
  );
  const point = base.items.find((i) => i.id === "n")!;
  assert.equal(sceneOf(base).lines.length, 0);
  // A real physical stroke remains hit-tested; withholding the invisible
  // keyboard/touch affordance does not silently remove competing geometry.
  assert.equal(told(hit(base, { x: 200, y: 300 })), edge);
  const close = {
    ...base,
    camera: { x: 0, y: 0, k: 25 },
    symbols: new Set([point]),
  };
  const target = sceneOf(close).lines.find((l) => l.line === edge);
  assert.ok(
    target,
    "Die sichtbaren letzten Pixel sind nicht die letzten sieben Prozent der langen Linie",
  );
  const p = center(target.box);
  assert.equal(told(hit(close, p)), edge);
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      assert.equal(told(hit(close, { x: p.x + x, y: p.y + y })), edge);
  for (let dx = -7; dx <= 7; dx++)
    assert.equal(told(hit(close, { x: p.x + dx, y: p.y })), edge);
  assert.equal(
    sceneOf({ ...close, selection: ordinary }).lines.length,
    0,
    "Gewöhnliche Wege/Netze bleiben unverändert",
  );
});

test("Eine echte sichtbare Beziehungsart ergänzt einen eröffneten Nachbarn erst ohne eigenen robusten Strich", () => {
  const long = line("focus", "b"),
    short = line("focus", "a"),
    own = [long, short];
  const normal = chosenOf("focus", { own });
  const selection: Selection = {
    ...normal,
    clouds: {
      at: new Map([
        ["a", { x: 200, y: 300 }],
        ["b", { x: 300, y: 300 }],
      ]),
      middle: { x: 0, y: 0 },
      clouds: [
        {
          sort: "Banken",
          above: false,
          members: ["a", "b"],
          heading: { text: "2 Banken", at: { x: 250, y: 275 } },
        },
      ],
      opens: new Map([
        ["a", { sign: 4, name: 5 }],
        ["b", { sign: 4, name: 5 }],
      ]),
    },
  };
  const base = frame(
    { focus: [-6000, 300], a: [200, 300], b: [300, 300] },
    {
      active: true,
      morph: 1,
      selection,
      camera: { x: 0, y: 0, k: 25 },
      open: own.map((line) => ({ line, own: true })),
      shown: { recorded: own, own },
      labels: { a: label(160, 318), b: label(260, 318) },
    },
  );
  const close = {
    ...base,
    symbols: new Set(base.items.filter((i) => i.id !== "focus")),
  };
  assert.ok(sceneOf(close).lines.some((l) => l.line === long));
  assert.ok(!sceneOf(close).lines.some((l) => l.line === short));
  const measure = {
    block: () => ({ lines: ["Name"], rows: [], width: 80, height: 14 }),
    row: ({ text }: { text: string }) => text.length * 6,
  };
  const figures = cloudRelationFigures(close, measure);
  assert.deepEqual(figures, cloudRelationFiguresReference(close, measure));
  assert.deepEqual(
    figures.map((f) => [f.line.id, f.text, f.marker]),
    [[short.id, short.kind, true]],
  );
  const after = { ...close, figures };
  const marker = sceneOf(after).lines.find((l) => l.line === short)!;
  assert.equal(marker.marker, short.kind);
  for (const p of [
    { x: 200, y: 300 },
    { x: 300, y: 300 },
  ])
    assert.deepEqual(hit(after, p), hit(close, p));
  assert.equal(told(hit(after, center(marker.box))), short);
  assert.ok(sceneOf(after).lines.some((l) => l.line === long));
  assert.deepEqual(cloudRelationFigures(after, measure), []);
  assert.deepEqual(
    cloudRelationFigures({ ...close, selection: normal }, measure),
    [],
  );
});

test("Bei einer unbenannten Institution passt der vollständige belegte Anteil auf die freie Linie", () => {
  const owned = {
    ...line("focus", "a", "12,00 %"),
    after: "inkl. zugerechneter",
  };
  const selection = {
    ...chosenOf("focus", { own: [owned] }),
    clouds: {
      at: new Map([["a", { x: 290, y: 0 }]]),
      middle: { x: 0, y: 0 },
      clouds: [],
      opens: new Map([["a", { sign: 1, name: 2 }]]),
    },
  };
  const opening = frame(
    { focus: [51, 160], a: [341, 160] },
    {
      active: true,
      morph: 1,
      selection,
      open: [{ line: owned, own: true }],
      shown: { recorded: [owned], own: [owned] },
    },
  );
  const base = { ...opening, symbols: new Set(opening.items) };
  const measure = letters({ institutions: [] }).measure;
  assert.ok(sceneOf(base).lines.some(({ line }) => line === owned));
  const figures = cloudRelationFigures(base, measure);
  assert.deepEqual(figures, cloudRelationFiguresReference(base, measure));
  assert.equal(figures.length, 1);
  assert.equal(figures[0].text, "12,00 % inkl. zugerechneter");
  assert.equal(center(figures[0]).y, 160);
  const display = { ...base, figures };
  const target = sceneOf(display).lines.find(({ line }) => line === owned)!;
  const point = center(target.box);
  assert.equal(
    told(hit(display, { x: Math.round(point.x), y: Math.round(point.y) })),
    owned,
  );
});

test("Mehrere echte Ausstanzungen dürfen zusammen keinen ganzen vorher sichtbaren Strich verdecken", () => {
  const edge = {
    line: line("a", "b"),
    own: true,
    from: { x: -10, y: 100 },
    to: { x: 110, y: 100 },
  };
  const view = { left: 0, right: 100, top: 0, bottom: 200 };
  const name = { left: 40, right: 60, top: 90, bottom: 110 };
  const first = { left: -5, right: 40, top: 90, bottom: 110 },
    second = { left: 60, right: 105, top: 90, bottom: 110 };
  assert.ok(Math.abs(visibleStrokeLength(edge, view, [name]) - 80) < 1e-6);
  assert.ok(
    Math.abs(visibleStrokeLength(edge, view, [name, first]) - 40) < 1e-6,
  );
  assert.ok(
    Math.abs(visibleStrokeLength(edge, view, [name, second]) - 40) < 1e-6,
  );
  assert.ok(visibleStrokeLength(edge, view, [name, first, second]) < 1e-6);
});

test("Sternwolken: räumliche Vorwahl liefert für jeden echten Treffer exakt dieselbe geordnete Antwort", () => {
  const edges = [
    line("focus", "a"),
    line("focus", "b", "5,0 %"),
    line("focus", "c"),
    line("d", "e"),
    line("e", "f"),
    line("focus", "a", "2,0 %"),
  ];
  const own = edges.filter((l) => touches(l, "focus"));
  const selection = {
    ...chosenOf("focus", { own }),
    clouds: {
      at: new Map([
        ["a", { x: 2, y: 100 }],
        ["b", { x: 100, y: 2 }],
        ["c", { x: 300, y: -100 }],
      ]),
      middle: { x: 0, y: 0 },
      clouds: [],
      opens: new Map(["a", "b", "c"].map((id) => [id, { sign: 1, name: 1 }])),
    },
  };
  const baseline = frame(
    {
      focus: [200, 300],
      a: [64, 96],
      b: [96, 64],
      c: [350, 500],
      d: [-100, 480],
      e: [500, 480],
      f: [500, 520],
    },
    {
      active: true,
      morph: 1,
      selection,
      screen: { width, height, foot: 28, narrow: true },
      open: edges.map((l) => ({ line: l, own: own.includes(l) })),
      shown: { recorded: edges, own },
      labels: { a: label(44, 110, [edges[5]]), b: label(75, 84, [edges[1]]) },
      figures: [
        {
          ...label(180, 340),
          text: "Mitgliedschaft",
          line: edges[2],
          marker: true,
        },
      ],
      headings: [
        {
          left: 135,
          right: 260,
          top: 200,
          bottom: 214,
          text: "3 Gemeinden",
          alpha: 1,
        },
      ],
    },
  );
  // Dense fractional and boundary samples, including all cell borders,
  // overlapping institution radii, equal competing rays, labels and rows,
  // visible figures/headings and the unindexed fallback beyond the screen.
  for (let y = -2; y <= height + 2; y += 2)
    for (let x = -2; x <= width + 2; x += 2) {
      for (const delta of [0, 0.5]) {
        const p = { x: x + delta, y: y + delta };
        assert.deepEqual(
          hit(baseline, p),
          hitReference(baseline, p),
          JSON.stringify(p),
        );
      }
    }
  for (const p of [
    { x: 64, y: 128 },
    { x: 96, y: 64 },
    { x: 200, y: 300 },
    { x: 320, y: 480 },
    { x: 400, y: 600 },
    { x: 1e10, y: 1e10 },
  ])
    assert.deepEqual(hit(baseline, p), hitReference(baseline, p));
});

test("Sternwolke: benachbarte Linien behalten über den Zellrand hinweg ihre genauen Tippflächen", () => {
  const edges = [line("a", "b"), line("c", "d")];
  // The distant group enables the spatial index for the two background lines.
  const selection = chosenOf("focus", { own: [line("focus", "n")] });
  const ordinary = frame(
    {
      focus: [200, 200],
      a: [100, 319],
      b: [140, 319],
      c: [100, 327],
      d: [140, 327],
      n: [260, 275],
    },
    {
      active: true,
      morph: 1,
      selection,
      open: edges.map((line) => ({ line, own: false })),
    },
  );
  const cloud: Tappable = {
    ...ordinary,
    selection: {
      ...selection,
      clouds: {
        at: new Map([["n", { x: 60, y: 75 }]]),
        middle: { x: 0, y: 0 },
        clouds: [
          {
            sort: "Banken",
            above: false,
            members: ["n"],
            heading: { text: "1 Banken", at: { x: 60, y: 50 } },
          },
        ],
        opens: new Map([["n", { sign: 4, name: 5 }]]),
      },
    },
  };
  // Only the midpoint is exactly 20 px from both ends. The other
  // line lies 8 px away, leaving a half-width of 6 rather than 12.
  const actual = sceneOf(cloud).lines;
  assert.deepEqual(actual, sceneOf(ordinary).lines);
  assert.deepEqual(
    actual.map(({ box }) => box.right - box.left),
    [12, 12],
  );
  for (const target of actual)
    assert.equal(told(hitReference(cloud, center(target.box))), target.line);
});

test("Exakte Wolken-Stichproben: jede neue echte Markerfläche lässt die ungecachte Szene unverändert maßgeblich", () => {
  // A deterministic dense collection of crossing background rays and a
  // named cloud endpoint. Compare complete scenes, not just target counts.
  let seed = 12027;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const measure = {
    block: () => ({ lines: ["Name"], rows: [], width: 80, height: 14 }),
    row: ({ text }: { text: string }) => text.length * 6,
  };
  for (let turn = 0; turn < 20; turn++) {
    const own = [line("focus", "a"), line("focus", "b")];
    const background: Line[] = [
      line("c", "d"),
      { ...line("e", "f"), style: "computed" },
      { ...line("c", "f"), style: "unproven" },
      line("d", "e"),
      line("f", "b"),
    ];
    const all = [...own, ...background];
    const selection = {
      ...chosenOf("focus", { own }),
      clouds: {
        at: new Map([
          ["a", { x: 100, y: 100 }],
          ["b", { x: 250, y: 200 }],
        ]),
        middle: { x: 0, y: 0 },
        clouds: [],
        opens: new Map([
          ["a", { sign: 1, name: 1 }],
          ["b", { sign: 1, name: 1 }],
        ]),
      },
    };
    const noise = () => Math.round(random() * 24) - 12 + 0.125;
    const original = frame(
      {
        focus: [200, 150],
        a: [100, 100],
        b: [260, 180],
        c: [-100, 300 + noise()],
        d: [500, 300 + noise()],
        e: [70, 500 + noise()],
        f: [390, 200 + noise()],
      },
      {
        active: true,
        morph: 1,
        selection,
        camera: { x: 0, y: 0, k: 25 },
        open: all.map((l) => ({ line: l, own: own.includes(l) })),
        shown: { recorded: all, own },
        labels: { a: label(70, 120), b: label(220, 200) },
      },
    );
    const base = {
      ...original,
      symbols: new Set(
        original.items.filter(
          (i) => i.id === "a" || i.id === "b" || i.id === "focus",
        ),
      ),
    };
    const originalScene = sceneReference(base);
    // Cold and repeat real marker allocator, with independent no-sample path.
    assert.deepEqual(
      cloudRelationFigures(base, measure),
      cloudRelationFiguresReference(base, measure),
    );
    const memo = new CloudTapProbes(base);
    assert.deepEqual(sceneOf(base), originalScene);
    const chosen = originalScene.lines.find((t) => !t.own && !t.figure);
    assert.ok(chosen, "background target needed");
    const p = center(chosen.box);
    const mask = {
      left: p.x,
      right: p.x + 24,
      top: p.y - 5,
      bottom: p.y + 5,
      text: "right at a sample boundary",
      line: own[0],
      marker: true as const,
    };
    const initial = hitReference(base, p);
    assert.equal(told(initial), chosen.line);
    const edgeVariant = memo.variant([mask]);
    assert.equal(told(hitReference(edgeVariant, p)), mask.line);
    assert.deepEqual(sceneOf(edgeVariant), sceneReference(edgeVariant));
    // Both randomized overlap/marker choices and a return to the exact base
    // must recheck the ordered distance to all selected target centers.
    for (let n = 0; n < 6; n++) {
      const proposed = Array.from({ length: n % 3 }, (_, i) => {
        const x = 60 + random() * 260,
          y = 140 + random() * 350;
        return {
          left: x,
          right: x + 15 + random() * 70,
          top: y,
          bottom: y + 14,
          text: "Marker " + i,
          line: all[(n + i) % all.length],
          marker: true as const,
        };
      });
      if (n === 4) proposed.push(mask);
      const variant = memo.variant(proposed);
      const actual = sceneOf(variant);
      assert.deepEqual(actual, sceneReference(variant), `${turn}/${n}`);
      for (const t of actual.lines) {
        const c = center(t.box);
        for (const q of [
          c,
          { x: Math.round(c.x), y: Math.round(c.y) },
          { x: c.x - 1, y: c.y + 1 },
          { x: c.x + 1, y: c.y - 1 },
        ])
          assert.deepEqual(hit(variant, q), hitReference(variant, q));
      }
    }
    // A changed pose is a different immutable frame, never a variant
    // merely because endpoints/line IDs happened to be similar.
    const shifted = {
      ...base,
      camera: { ...base.camera, x: base.camera.x + 1 },
      open: base.open.map((o) => ({
        ...o,
        to: { x: o.to.x + 0.25, y: o.to.y },
      })),
    };
    assert.deepEqual(sceneOf(shifted), sceneReference(shifted));
    // Mutating just a caller's array must not mutate the actual registered
    // frame's added rectangles or the memo's guard.
    const mutable = [mask];
    const saved = memo.variant(mutable);
    mutable.length = 0;
    assert.deepEqual(sceneOf(saved), sceneReference(saved));
  }
});

test("Stichproben werden nicht zwischen anderen Netzen, Linienobjekten, Lagen oder Intervallen übertragen", () => {
  const edge = line("a", "b");
  const selection = {
    ...chosenOf("focus", { own: [] }),
    clouds: {
      at: new Map(),
      middle: { x: 0, y: 0 },
      clouds: [],
      opens: new Map(),
    },
  };
  const base = frame(
    { focus: [200, 100], a: [30, 200], b: [350, 200] },
    { active: true, morph: 1, selection, open: [{ line: edge, own: false }] },
  );
  const memo = new CloudTapProbes(base);
  const search = { ...base.open[0], part: { start: 0.07, end: 0.93 } };
  const first = memo.for(search);
  first[0] = 2;
  assert.equal(first.length, 177);
  assert.equal(memo.for({ ...search, part: { ...search.part } }), first);
  assert.notEqual(new CloudTapProbes(base).for(search), first);
  for (const changed of [
    { ...search, line: { ...edge } },
    { ...search, from: { ...search.from, x: search.from.x + 0.00001 } },
    { ...search, to: { ...search.to, y: search.to.y + 0.00001 } },
    { ...search, own: true },
    { ...search, part: { start: 0.071, end: 0.93 } },
    { ...search, part: { start: 0.07, end: 0.929 } },
  ]) {
    const prior = new CloudTapProbes(base);
    const old = prior.for(search);
    old[0] = 2;
    const next = prior.for(changed);
    assert.notEqual(next, old);
    assert.equal(next[0], 0);
  }
  assert.throws(
    () => new CloudTapProbes({ ...base, selection: chosenOf("focus") }),
    /dieselbe Wolke/,
  );
  const way = chosenOf("focus", { way: [edge] }).way!;
  assert.throws(
    () => new CloudTapProbes({ ...base, selection: { ...selection, way } }),
    /dieselbe Wolke/,
  );
});
