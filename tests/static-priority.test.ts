import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import { Lettering } from "../src/lettering.ts";
import { plexWidth } from "./plex-widths.ts";
const id =
  "Zweckverband Sparkasse Kulmbach-Kronach-Ludwigsstadt mit Märkten Thurnau, Wirsberg und Marktschorgast";
const points = [
  [85.9454046934843, 440.7645254721865],
  [207.24450558423996, 446.28611653577536],
  [201.29302717745304, 469.39353104215115],
  [194.04717728495598, 321.95506803225726],
  [108.95281486213207, 421.53729158919305],
  [202.73022055625916, 355.85681691300124],
  [154.65662844479084, 331.9928042171523],
  [97.50158980488777, 345.9546772344038],
  [75.29095016419888, 458.53280070703477],
];
const wants: Want[] = points.map(([x, y], i) => ({
  id: i ? "Nachbar " + (i - 1) : id,
  x,
  y,
  role: i ? "neighbor" : "chosen",
  size: i ? 28 : 40,
  alpha: 1,
  name: true,
  degree: i ? 1 : 8,
  rows: [],
  sides: Array.from({ length: 16 }, (_, i) => i),
}));
const measure = new Lettering(
  (x) => x.replace(/(zweck)(verband)/gi, "$1\u00ad$2"),
  plexWidth,
);
const ground: Ground = {
  screen: { width: 393, height: 566, narrow: true, foot: 0 },
  zoom: 5,
  sparse: false,
  open: [],
  net: { way: false, figures: false },
};
const place = (g: Ground) =>
  placeTexts(wants, g, { sides: new Map(), slots: new Map() }, measure);
test("Im ruhenden Netz kommt der vollständige Name der Auswahl vor genau den kollidierenden Nachbarn", () => {
  const before = place(ground),
    after = place({ ...ground, restingSelection: true });
  assert.ok(!before.labels.has(id));
  assert.equal(before.labels.size, 8);
  assert.deepEqual(after.labels, before.labels);
  assert.deepEqual(after.symbols, before.symbols);
  assert.deepEqual(after.figures, before.figures);
  assert.ok(
    after.selectionCandidates?.length,
    "Kein Platzvorschlag für die Auswahl",
  );
  assert.equal(after.selectionCandidates[0].id, id);
  assert.equal(after.selectionCandidates[0].drop.length, 1);
});

import { chooseSelection, hit, sceneOf, type Tappable } from "../src/touch.ts";
import { center, overlaps } from "../src/point.ts";
import { type Open } from "../src/frame.ts";
const open: Open[] = wants.slice(1).map((w) => ({
  line: {
    id: w.id,
    source: id,
    target: w.id,
    name: w.id,
    kind: "Kapitalbeteiligung",
    style: "recorded",
    share: null,
  },
  own: true,
  from: wants[0],
  to: w,
}));
function frame(placed: ReturnType<typeof place>, lines: Open[] = []): Tappable {
  const items = wants.map((w) => ({ ...w, rank: 0, clear: 1 }));
  const positions = new Map(items.map((i) => [i.id, i]));
  return {
    screen: ground.screen!,
    sky: { fit: 1, degree: () => 8 },
    institutions: new Map(
      items.map((i) => [i.id, { id: i.id, short: i.id, kind: "Bank" }]),
    ),
    shown: {
      recorded: lines.map((o) => o.line),
      own: lines.map((o) => o.line),
      focus: id,
    },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 5 },
    away: false,
    active: true,
    morph: 1,
    positions,
    items,
    symbols: new Set(items.filter((i) => placed.symbols.has(i.id))),
    labels: new Map(
      items.flatMap((i) =>
        placed.labels.has(i.id) ? [[i, placed.labels.get(i.id)!] as const] : [],
      ),
    ),
    figures: placed.figures,
    open: lines,
    selection: {
      id,
      members: new Map(items.slice(1).map((i) => [i.id, 1])),
      own: lines.map((o) => o.line),
      lines: lines.map((o) => o.line),
      figures: new Map(),
      net: positions,
      extent: { left: 0, top: 0, right: 393, bottom: 566 },
      k0: 5,
      opens: 1,
      roomy: 10,
      sides: wants[0].sides,
    },
  };
}
test("Der neue Name verdrängt nur kollidierenden Text; die Institutionen und Leitungen bleiben treffbar", () => {
  const placed = place({ ...ground, open, restingSelection: true });
  const old = frame(placed, open);
  const c = chooseSelection(old, placed.selectionCandidates!);
  assert.ok(c, "kein sicherer Kandidat");
  const next = {
    ...old,
    labels: new Map(
      [...old.labels]
        .filter(([i]) => !c.drop.includes(i.id))
        .concat([[old.items[0], c.label]]),
    ),
  };
  assert.equal(
    c.label.lines.join("").replace(/[- ]/g, ""),
    id.replace(/[- ]/g, ""),
  );
  assert.deepEqual(hit(next, center(c.label)), { institution: id });
  for (const [item, label] of old.labels)
    if (c.drop.includes(item.id)) assert.ok(overlaps(label, c.label));
    else assert.deepEqual(next.labels.get(item), label);
  for (const p of old.items) assert.deepEqual(hit(next, p), hit(old, p));
  for (const l of sceneOf(old).lines)
    assert.deepEqual(hit(next, center(l.box)), hit(old, center(l.box)));
  for (const l of sceneOf(old).lines)
    assert.ok(sceneOf(next).lines.some((n) => n.line === l.line));
  assert.equal(
    chooseSelection({ ...old, morph: 0.99 }, placed.selectionCandidates!),
    undefined,
  );
  assert.equal(place(ground).selectionCandidates, undefined);
});

test("Auswahlvorrang deckt weder eine fremde Linie noch eine Quotenzeile ab", () => {
  const placed = place({ ...ground, open, restingSelection: true });
  const old = frame(placed, open);
  const c = chooseSelection(old, placed.selectionCandidates!);
  assert.ok(c);
  const y = center(c.label).y;
  const foreign: Open = {
    line: {
      ...open[0].line,
      id: "fremd",
      source: "Nachbar 0",
      target: "Nachbar 1",
    },
    own: false,
    from: { x: 0, y },
    to: { x: 393, y },
  };
  assert.equal(
    chooseSelection({ ...old, open: [...open, foreign] }, [c]),
    undefined,
  );
  const dropped = old.items.find((i) => c.drop.includes(i.id))!;
  const withRow = new Map(old.labels);
  const former = withRow.get(dropped)!;
  withRow.set(dropped, {
    ...former,
    rows: [{ text: "25 %", line: open[0].line }],
  });
  assert.equal(chooseSelection({ ...old, labels: withRow }, [c]), undefined);
  const retained = old.items.find(
    (i) => old.labels.has(i) && !c.drop.includes(i.id),
  )!;
  assert.equal(
    chooseSelection(old, [{ ...c, drop: [...c.drop, retained.id] }]),
    undefined,
  );
});
