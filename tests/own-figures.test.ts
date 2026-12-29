import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import { Lettering } from "../src/lettering.ts";
import { rowsOf, type Line } from "../src/lines.ts";
import { center, crosses, holds, overlaps, square } from "../src/point.ts";
import { plexWidth } from "./plex-widths.ts";
import { hit, type Tappable } from "../src/touch.ts";
import { graph } from "./graphs.ts";

const ownWant = (
  id: string,
  x: number,
  y: number,
  more: Partial<Want> = {},
): Want => ({
  id,
  x,
  y,
  degree: 1,
  alpha: 1,
  name: true,
  size: 28,
  rows: [],
  sides: [2],
  role: "neighbor",
  ...more,
});
const share: Line = {
  id: "share",
  source: "focus",
  target: "neighbor",
  kind: "Kapitalbeteiligung",
  style: "recorded",
  value: "90,00 %",
  name: "share",
  share: 90,
};
const measure = new Lettering(
  (id) => (id === "neighbor" ? "Provinzial Leben Hannover" : id),
  plexWidth,
);
const nowhere = {
  sides: new Map<string, number>(),
  slots: new Map<string, number>(),
};
const screen = { width: 393, height: 200, foot: 28, narrow: true };
function textFor(wants: Want[], open: Ground["open"]) {
  return placeTexts(
    wants,
    {
      screen,
      zoom: 2,
      sparse: false,
      open,
      net: { way: false, figures: false },
    },
    nowhere,
    measure,
  );
}

test("Eine eigene belegte Quote bleibt auf ihrer Linie sichtbar, wenn der Name keinen Platz findet", () => {
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136, { rows: rowsOf(share) }),
  ];
  const open = [{ line: share, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.equal(placed.labels.has("neighbor"), false);
  assert.ok(placed.symbols.has("neighbor"));
  const figure = placed.figures.find((f) => f.line === share);
  assert.ok(figure, "Die vorhandene Quote muss sichtbar sein");
  assert.equal(figure.text, "90,00 %");
  assert.ok(crosses(open[0].from, open[0].to, figure));
  for (const w of wants) assert.ok(!holds(figure, w));
  for (const label of placed.labels.values())
    assert.ok(!overlaps(label, figure));
});

test("Eine Quote unter dem Nachbarn wird nicht auf der Linie verdoppelt", () => {
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 65, 50, { rows: rowsOf(share) }),
  ];
  const open = [{ line: share, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.ok(
    placed.labels.get("neighbor")?.rows.some((row) => row.line === share),
  );
  assert.ok(!placed.figures.some((f) => f.line === share));
});

test("Die Ersatzzahl verdrängt keine Namen, verdeckt keinen eigenen Stern und kreuzt keine fremde Linie", () => {
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136, { rows: rowsOf(share) }),
    ownWant("point", 152.5, 118, { name: false, size: 0 }),
  ];
  const other: Line = {
    ...share,
    id: "foreign",
    source: "other1",
    target: "other2",
  };
  const open = [
    { line: share, own: true, from: wants[0], to: wants[1] },
    { line: other, own: false, from: { x: 125, y: 0 }, to: { x: 125, y: 200 } },
  ];
  const prior = textFor(wants, []);
  const placed = textFor(wants, open);
  assert.deepEqual(placed.labels, prior.labels);
  assert.deepEqual(placed.symbols, prior.symbols);
  const figure = placed.figures.find((f) => f.line === share);
  assert.ok(figure, "Die Zahl kann weiter auf derselben Linie stehen");
  assert.ok(!crosses(open[1].from, open[1].to, figure));
  for (const w of wants) assert.ok(!overlaps(figure, square(w, 9)));
  assert.ok(!holds(figure, wants[2]));
  const items = wants.map((w) => ({ ...w, clear: 1, rank: 0 }));
  const frame: Tappable = {
    screen,
    institutions: new Map(
      graph(
        wants.map((w) => w.id),
        [],
      ).institutions.map((i) => [i.id, i]),
    ),
    shown: { recorded: [share, other], own: [share] },
    lanes: new Map(),
    camera: { x: 0, y: 0, k: 2 },
    away: false,
    active: false,
    morph: 1,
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
    sky: { fit: 1, degree: () => 1 },
  };
  assert.equal((hit(frame, center(figure)) as { line: Line }).line, share);
  for (const w of wants) assert.deepEqual(hit(frame, w), { institution: w.id });
});

test("Ohne eindeutigen Platz bleibt die Linie unbeschriftet", () => {
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136, { rows: rowsOf(share) }),
  ];
  const other: Line = {
    ...share,
    id: "foreign",
    source: "other1",
    target: "other2",
  };
  const open = [
    { line: share, own: true, from: wants[0], to: wants[1] },
    { line: other, own: false, from: wants[0], to: wants[1] },
  ];
  const placed = textFor(wants, open);
  assert.ok(!placed.labels.has("neighbor"));
  assert.ok(!placed.figures.some((f) => f.line === share));
  assert.ok(placed.symbols.has("neighbor"));
});

test("Eine eigene Linie ohne angeforderte Zeile erhält keine Ersatzzahl", () => {
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136),
  ];
  const open = [{ line: share, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.ok(placed.symbols.has("neighbor"));
  assert.ok(!placed.figures.some((f) => f.line === share));
});

test("Offene Trägerschaft ohne Namen bleibt als Linie erreichbar, ohne neue Ersatzzahl", () => {
  const unknown: Line = {
    ...share,
    kind: "Trägerschaft",
    value: "offen",
    share: null,
  };
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136, { rows: rowsOf(unknown) }),
  ];
  const open = [{ line: unknown, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.ok(!placed.labels.has("neighbor"));
  assert.ok(placed.symbols.has("neighbor"));
  assert.ok(!placed.figures.some((f) => f.line === unknown));
});

test("Eine offene bereits platzierte Nachbarzeile bleibt sichtbar", () => {
  const unknown: Line = {
    ...share,
    kind: "Trägerschaft",
    value: "offen",
    share: null,
  };
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 65, 50, { rows: rowsOf(unknown) }),
  ];
  const open = [{ line: unknown, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.ok(
    placed.labels.get("neighbor")?.rows.some((r) => r.line === unknown),
  );
  assert.ok(!placed.figures.some((f) => f.line === unknown));
});

test("Auch eine nachgewiesene Quote null Prozent kann auf ihrer Linie stehen", () => {
  const zero: Line = { ...share, value: "0,00 %", share: 0 };
  const wants = [
    ownWant("focus", 260, 100, { role: "chosen", size: 40 }),
    ownWant("neighbor", 45, 136, { rows: rowsOf(zero) }),
  ];
  const open = [{ line: zero, own: true, from: wants[0], to: wants[1] }];
  const placed = textFor(wants, open);
  assert.ok(!placed.labels.has("neighbor"));
  assert.equal(placed.figures.find((f) => f.line === zero)?.text, "0,00 %");
});
