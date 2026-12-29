import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Want, type Ground } from "../src/texts.ts";
import { Lettering } from "../src/lettering.ts";
import { plexWidth } from "./plex-widths.ts";
import { crosses, overlaps, square } from "../src/point.ts";
const names = new Map([
  [
    "long",
    "Zweckverband Vereinigte Sparkassen Eschenbach i.d.OPf. Neustadt a.d.Waldnaab Vohenstrauß",
  ],
  ["left", "Nachbar links"],
  ["right", "Nachbar rechts"],
  ["up", "Nachbar oben"],
  ["diagonalL", "Nachbar eins"],
  ["diagonalR", "Nachbar zwei"],
]);
const measure = new Lettering(
  (id) => names.get(id)!.replace(/(zweck)(verband)/gi, "$1\u00ad$2"),
  plexWidth,
);
const make = (
  id: string,
  x: number,
  y: number,
  degree = 9,
  promised = 2,
): Want => ({
  id,
  x,
  y,
  degree,
  alpha: 1,
  size: 34,
  name: true,
  rows: [],
  promised,
  sides: [promised, 0, 1, 2, 3, 4, 5, 6, 7],
});
const wants = [
  make("left", 155, 430, 10, 1),
  make("right", 270, 430, 10, 0),
  make("up", 210, 370, 10, 3),
  make("diagonalL", 120, 350, 10, 1),
  make("diagonalR", 290, 350, 10, 0),
  make("long", 210, 453),
];
const ground: Ground = {
  screen: { width: 393, height: 566, narrow: true, foot: 0 },
  zoom: 50,
  nearSky: true,
  sparse: false,
  open: [],
};
const place = (w: Want[], g: Ground = ground) =>
  placeTexts(w, g, { sides: new Map(), slots: new Map() }, measure);
test("Ein am Rand zu hoher Himmelsname findet einen breiteren, freien Platz", () => {
  const before = place(
    wants.map((w) => (w.id === "long" ? { ...w, name: false } : w)),
  );
  const after = place(wants);
  const label = after.labels.get("long");
  assert.ok(label);
  assert.equal(
    label.lines.join(" ").replaceAll("-", "").replaceAll(" ", ""),
    names.get("long")!.replaceAll(" ", ""),
  );
  assert.ok(label.bottom < 566);
  assert.ok(label.lines.length < measure.block("long").lines.length);
  assert.deepEqual(after.symbols, before.symbols);
  assert.deepEqual(after.shrunk, before.shrunk);
  for (const [id, other] of before.labels) {
    assert.deepEqual(after.labels.get(id), other);
    assert.ok(!overlaps(label, other));
  }
  assert.deepEqual(after.figures, before.figures);
  for (const w of wants.filter((w) => w.id !== "long"))
    assert.ok(!overlaps(label, square(w, 9)));
  // The next ordinary frame must still try the promised side, not this local rescue.
  assert.equal(after.memory.sides.get("long"), before.memory.sides.get("long"));
});
test("Ein Ersatzname verdeckt weder eine Zahl noch eine fremde Linie", () => {
  const step = {
    line: {
      id: "foreign",
      source: "outside-a",
      target: "outside-b",
      kind: "Kapitalbeteiligung" as const,
      style: "recorded" as const,
      value: "20 %",
      name: "Fremde Verbindung",
      share: 20,
    },
    own: true,
    from: { x: -100, y: 510 },
    to: { x: 500, y: 510 },
  };
  const quote = {
    ...step,
    line: { ...step.line, id: "quote" },
    from: { x: 70, y: 315 },
    to: { x: 350, y: 315 },
  };
  const g = { ...ground, open: [step, quote] };
  const before = place(
      wants.map((w) => (w.id === "long" ? { ...w, name: false } : w)),
      g,
    ),
    after = place(wants, g);
  const label = after.labels.get("long");
  assert.ok(!label || !crosses(step.from, step.to, label));
  assert.ok(before.figures.some(({ line }) => line.id === "quote"));
  assert.deepEqual(after.figures, before.figures);
  assert.deepEqual(after.symbols, before.symbols);
  for (const [id, old] of before.labels)
    assert.deepEqual(after.labels.get(id), old);
});

test("Vor der zugesicherten Nähe bleibt der Ersatz aus", () => {
  const early = { ...ground, nearSky: false };
  const before = place(
    wants.map((w) => (w.id === "long" ? { ...w, name: false } : w)),
    early,
  );
  const after = place(wants, early);
  assert.deepEqual(after, before);
});
