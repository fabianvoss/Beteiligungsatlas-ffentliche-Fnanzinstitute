import { test } from "node:test";
import assert from "node:assert/strict";
import { composeSnapshot, loadAtlas } from "../src/atlas.ts";
import { example } from "./example.ts";
import { Lettering } from "../src/lettering.ts";
import { plexWidth } from "./plex-widths.ts";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import { chooseCompact, hit, sceneOf, type Tappable } from "../src/touch.ts";
import { center, crosses, overlaps, square } from "../src/point.ts";
import type { Label, Item, Open } from "../src/frame.ts";
const long =
  "Zweckverband Vereinigte Sparkassen Beispielstadt Musterstadt Oberdorf Unterdorf und Weitere Mitgliedsgemeinden";
const compact = "Testverband Beispiel";
const proof = {
  source: "register",
  location: "Tabelle 1",
  extract: `Der ${compact} tagte`,
  asOf: null,
};
const display = { text: compact, evidence: [proof] };
const input = (value: unknown = display) => {
  const data = structuredClone(example);
  const i = data.institutions.find((i) => i.id === "Verband")!;
  Object.assign(i, { short: long, name: long, compactDisplay: value });
  return data;
};
test("Die kompakte Kartenbeschriftung hat einen eigenen belegten Namen; Firma und Kurzname bleiben", () => {
  const atlas = loadAtlas(composeSnapshot(input()));
  const p = atlas.profile("Verband");
  assert.equal(p.name, long);
  assert.equal(p.short, long);
  assert.deepEqual(p.compactDisplay, display);
  assert.deepEqual(
    atlas.graph.institutions.find((i) => i.id === "Verband")?.compactDisplay,
    display,
  );
  assert.equal(
    loadAtlas(example).graph.institutions.some((i) => "compactDisplay" in i),
    false,
  );
});
for (const [reason, value] of Object.entries({
  "ohne Belege": { text: compact },
  "leere Belege": { ...display, evidence: [] },
  "unbekannte Quelle": {
    ...display,
    evidence: [{ ...proof, source: "fehlt" }],
  },
  "Wortlaut nicht belegt": {
    ...display,
    evidence: [{ ...proof, extract: "anderer Name" }],
  },
  "nicht kürzer": { ...display, text: long },
  "leerer Name": { ...display, text: " " },
  "ungültiges Datum": {
    ...display,
    evidence: [{ ...proof, asOf: "irgendwann" }],
  },
}))
  test("Kompakte Beschriftung verwirft Fehler: " + reason, () =>
    assert.throws(() => loadAtlas(input(value))),
  );
const names = new Map([
  ["long", long],
  ["other", "Nachbar"],
]);
const measure = new Lettering(
  (id) => names.get(id)!,
  plexWidth,
  (id) => (id === "long" ? compact : undefined),
);
const make = (id: string, x: number, y: number): Want => ({
  id,
  x,
  y,
  degree: 9,
  alpha: 1,
  size: 34,
  name: true,
  rows: [],
  promised: 2,
  sides: [2, 0, 1, 3, 4, 5, 6, 7],
});
const wants = [make("other", 25, 20), make("long", 110, 65)];
const ground: Ground = {
  screen: { width: 220, height: 130, narrow: true, foot: 0 },
  zoom: 50,
  nearSky: true,
  compactSky: true,
  sparse: false,
  open: [],
};
const place = (g = ground) =>
  placeTexts(wants, g, { sides: new Map(), slots: new Map() }, measure);
function frame(placed: ReturnType<typeof place>, open: Open[] = []): Tappable {
  const items: Item[] = wants.map((w) => ({ ...w, rank: 0, clear: 1 }));
  return {
    screen: ground.screen!,
    sky: { fit: 1, degree: () => 9 },
    institutions: new Map(
      items.map((i) => [i.id, { id: i.id, short: i.id, kind: "Bank" }]),
    ),
    shown: { recorded: open.map((l) => l.line), own: [] },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 50 },
    away: false,
    active: false,
    morph: 0,
    positions: new Map(items.map((i) => [i.id, i])),
    items,
    symbols: new Set(items.filter((i) => placed.symbols.has(i.id))),
    labels: new Map(
      items.flatMap((i) =>
        placed.labels.has(i.id) ? [[i, placed.labels.get(i.id)!] as const] : [],
      ),
    ),
    figures: placed.figures,
    open,
  };
}
const foreignLine = {
  id: "foreign",
  source: "outside-a",
  target: "outside-b",
  kind: "Kapitalbeteiligung" as const,
  style: "recorded" as const,
  value: "20 %",
  name: "Fremde Verbindung",
  share: 20,
};
const labelAt = (
  left: number,
  top: number,
  right: number,
  bottom: number,
): Label => ({
  left,
  top,
  right,
  bottom,
  lines: [compact],
  rows: [],
  align: "center",
});
test("Ein kompakter Himmelsname ergänzt erst nach allen vollständigen Namen", () => {
  const before = place({ ...ground, compactSky: false }),
    after = place();
  assert.ok(!before.labels.has("long"));
  assert.deepEqual(after.labels, before.labels);
  assert.deepEqual(after.figures, before.figures);
  assert.deepEqual(after.symbols, before.symbols);
  assert.deepEqual(after.shrunk, before.shrunk);
  assert.deepEqual(after.memory, before.memory);
  const choice = chooseCompact(frame(after), after.compactCandidates!);
  assert.ok(choice);
  assert.equal(
    chooseCompact({ ...frame(after), active: true }, after.compactCandidates!),
    undefined,
  );
  assert.equal(
    chooseCompact({ ...frame(after), morph: 0.5 }, after.compactCandidates!),
    undefined,
  );
  assert.equal(choice.label.lines.join(" "), compact);
  assert.ok(!overlaps(choice.label, square(wants[0], 9)));
  for (const old of after.labels.values())
    assert.ok(!overlaps(choice.label, old));
  assert.deepEqual(
    place({ ...ground, nearSky: false }).compactCandidates,
    undefined,
  );
  assert.deepEqual(
    place({ ...ground, compactSky: false }).compactCandidates,
    undefined,
  );
  assert.deepEqual(
    place({ ...ground, growing: true }).compactCandidates,
    undefined,
  );
  assert.deepEqual(
    place({ ...ground, net: { way: false, figures: false } }).compactCandidates,
    undefined,
  );
  assert.deepEqual(
    place({
      ...ground,
      net: { way: false, figures: false },
      unfolding: { part: 0.5, sky: wants },
    }).compactCandidates,
    undefined,
  );
});
test("Ein kompakter Name verändert kein altes Trefferziel und lässt fremde Striche frei", () => {
  const before = place();
  const open: Open[] = [
    {
      line: foreignLine,
      own: true,
      from: { x: -100, y: 100 },
      to: { x: 500, y: 100 },
    },
  ];
  const withLine = place({ ...ground, open });
  const old = frame(withLine, open);
  const scene = sceneOf(old);
  const line = scene.lines.find((l) => l.line.id === foreignLine.id);
  assert.ok(line);
  const target = center(line.box);
  assert.deepEqual(hit(old, target), { line: foreignLine });
  const bad = {
    id: "long",
    label: {
      ...labelAt(target.x - 10, target.y - 7, target.x + 10, target.y + 7),
    },
  };
  const good = withLine.compactCandidates?.find(
    (c) => !crosses(open[0].from, open[0].to, c.label),
  );
  assert.ok(good);
  const choice = chooseCompact(old, [bad, good]);
  assert.deepEqual(choice, good);
  const item = old.items.find((i) => i.id === "long")!;
  const after = {
    ...old,
    labels: new Map([...old.labels, [item, choice!.label]]),
  };
  assert.deepEqual(hit(after, target), hit(old, target));
  assert.deepEqual(
    sceneOf(after).lines.map((l) => l.line.id),
    scene.lines.map((l) => l.line.id),
  );
  assert.deepEqual(withLine.figures, before.figures);
});

test("Auch bei einer eigenen Linie verwirft der Trefferwächter zuerst eine alte Treffermitte", () => {
  const own = {
    ...foreignLine,
    id: "own",
    source: "long",
    target: "other",
    value: undefined,
    share: null,
  };
  const open: Open[] = [{ line: own, own: true, from: wants[0], to: wants[1] }];
  const placed = place({ ...ground, open });
  const old = frame(placed, open);
  const target = center(sceneOf(old).lines.find((l) => l.line === own)!.box);
  assert.deepEqual(hit(old, target), { line: own });
  const bad = {
    id: "long",
    label: labelAt(target.x - 10, target.y - 7, target.x + 10, target.y + 7),
  };
  const good = placed.compactCandidates!.find(
    (c) => !crosses(open[0].from, open[0].to, c.label),
  )!;
  assert.ok(good);
  assert.equal(chooseCompact(old, [bad]), undefined);
  assert.deepEqual(chooseCompact(old, [bad, good]), good);
});
