import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import { Lettering } from "../src/lettering.ts";
import { type Line, rowsOf } from "../src/lines.ts";
import { overlaps, square, crosses, center } from "../src/point.ts";
import { rowBox } from "../src/lettering.ts";
import { plexWidth } from "./plex-widths.ts";
import { hit, type Tappable } from "../src/touch.ts";

const share: Line = {
  id: "share",
  source: "focus",
  target: "neighbor",
  kind: "Kapitalbeteiligung",
  style: "recorded",
  share: 6.2,
  value: "6,20 %",
  name: "Quote",
};
const foreign: Line = {
  ...share,
  id: "foreign",
  source: "outer-a",
  target: "outer-b",
};
const measure = new Lettering(
  (id) => (id === "neighbor" ? "GLB Verwaltung" : id),
  plexWidth,
);
const want = (
  id: string,
  x: number,
  y: number,
  more: Partial<Want> = {},
): Want => ({
  id,
  x,
  y,
  role: "neighbor",
  degree: 1,
  size: 28,
  alpha: 1,
  name: true,
  rows: [],
  sides: [0],
  ...more,
});
const focus = want("focus", 196.5, 269, { role: "chosen", size: 40 });
const neighbor = want("neighbor", 304.44, 352.68, { rows: rowsOf(share) });
const other = want("other", 245, 400, { sides: [2] });
const wants = [focus, neighbor, other];
const screen = { width: 393, height: 566, foot: 28, narrow: true };
const ground: Ground = {
  screen,
  sparse: false,
  zoom: 5,
  net: { way: false, figures: false },
  open: [
    { line: share, own: true, from: focus, to: neighbor },
    { line: foreign, own: false, from: focus, to: neighbor },
  ],
};
const place = (w = wants, g = ground) =>
  placeTexts(w, g, { sides: new Map(), slots: new Map() }, measure);

test("Ein belegter fehlender Nachbar bekommt den vollständigen Namen und seine Quote in einem schmaleren freien Platz", () => {
  const prior = place(
    wants.map((w) => (w.id === "neighbor" ? { ...w, name: false } : w)),
  );
  const result = place();
  const label = result.labels.get("neighbor");
  assert.ok(label);
  assert.deepEqual(label.lines, ["GLB", "Verwaltung"]);
  assert.equal(label.rows[0]?.line, share);
  assert.equal(label.rows[0]?.text, "6,20 %");
  assert.ok(!result.figures.some((f) => f.line === share));
  assert.deepEqual(result.symbols, prior.symbols);
  assert.deepEqual(result.figures, prior.figures);
  for (const [id, box] of prior.labels) {
    assert.deepEqual(result.labels.get(id), box);
    assert.ok(!overlaps(label, box));
  }
  for (const w of wants.filter((w) => w !== neighbor))
    assert.ok(!overlaps(label, square(w, 9)));
  assert.ok(!crosses(focus, neighbor, label));
  assert.equal(
    result.memory.sides.get("neighbor"),
    prior.memory.sides.get("neighbor"),
  );
  const items = wants.map((w) => ({ ...w, clear: 1, rank: 0 }));
  const frame: Tappable = {
    screen,
    institutions: new Map(),
    shown: { recorded: [share, foreign], own: [share] },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 5 },
    away: false,
    active: false,
    morph: 1,
    positions: new Map(items.map((i) => [i.id, i])),
    items,
    symbols: new Set(items.filter((i) => result.symbols.has(i.id))),
    labels: new Map(
      items.flatMap((i) =>
        result.labels.has(i.id) ? [[i, result.labels.get(i.id)!] as const] : [],
      ),
    ),
    figures: result.figures,
    open: ground.open,
    sky: { fit: 1, degree: () => 1 },
  };
  assert.deepEqual(hit(frame, center(rowBox(label, 0))), { line: share });
  for (const w of wants) assert.deepEqual(hit(frame, w), { institution: w.id });
});

test("Ein fehlender schmaler Name darf keine fremde Linie verdecken", () => {
  const block = {
    line: { ...foreign, id: "block" },
    own: false,
    from: { x: 350, y: 0 },
    to: { x: 350, y: 566 },
  };
  const result = place(wants, { ...ground, open: [...ground.open, block] });
  const label = result.labels.get("neighbor");
  if (label) assert.ok(!crosses(block.from, block.to, label));
  assert.ok(result.symbols.has("neighbor"));
});

test("Nur eine angefragte eigene numerische Zeile darf ergänzt werden, auch null Prozent", () => {
  const zero = { ...share, value: "0,00 %", share: 0 };
  const unknown = { ...share, value: "offen", share: null };
  for (const [line, own, shown] of [
    [zero, true, true],
    [unknown, true, false],
    [zero, false, false],
  ] as const) {
    const next = wants.map((w) =>
      w === neighbor ? { ...w, rows: rowsOf(line) } : w,
    );
    const result = place(next, {
      ...ground,
      open: [{ ...ground.open[0], line, own }, ground.open[1]],
    });
    assert.equal(result.labels.get("neighbor")?.rows[0]?.line === line, shown);
    assert.ok(!result.figures.some((f) => f.line === line));
  }
});
