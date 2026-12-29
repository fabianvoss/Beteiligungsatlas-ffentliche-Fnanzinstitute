import { test } from "node:test";
import assert from "node:assert/strict";
import { gap } from "../src/point.ts";
import { symbolFull } from "../src/sizes.ts";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import type { Measure } from "../src/open-sky.ts";

const measure: Measure = {
  block: (id, rows = []) => ({
    lines: [id],
    rows,
    width: id.length * 7 + 4,
    height: 14 + rows.length * 13,
  }),
  row: () => 40,
};
const memory = { sides: new Map(), slots: new Map() };
const wants: Want[] = [
  [143, 196],
  [198, 118],
  [200, 145],
  [177, 191],
  [168, 128],
].map(([x, y], i) => ({
  id: "n" + i,
  x,
  y,
  degree: i === 0 ? 8 : 1,
  alpha: 1,
  name: true,
  size: i === 0 ? 40 : 28,
  rows: [],
  sides: [2, 0, 1, 3, 4, 5, 6, 7],
  role: i === 0 ? "chosen" : "neighbor",
}));
const sky = wants.map((w, i): Want => ({
  ...w,
  role: undefined,
  size: [5, 39, 39, 27, 35][i],
}));
function sizes(part: number) {
  const ground: Ground = {
    screen: { width: 393, height: 566, foot: 0, narrow: true },
    zoom: 2,
    sparse: false,
    open: [],
    net: { way: false, figures: false },
    unfolding: { sky, part },
  };
  return placeTexts(wants, ground, memory, measure).unfoldingSizes!;
}

test("Vollständige Zeichen geben einander auf halbem Weg vom Himmel ins Netz Raum", () => {
  for (const part of [0.1, 0.3, 0.55, 0.8, 0.99]) {
    const placed = sizes(part);
    for (const [i, a] of wants.entries()) {
      const first = placed.get(a.id)!;
      if (first < symbolFull) continue;
      for (const b of wants.slice(i + 1)) {
        const second = placed.get(b.id)!;
        if (second < symbolFull) continue;
        assert.ok(
          first + second <= 2 * gap(a, b) + 1e-8,
          `${a.id} on ${b.id} at ${part}`,
        );
      }
    }
  }
  // The concrete close pair must remain two full symbols, neither hidden.
  const part = sizes(0.55);
  assert.ok(part.get("n1")! >= symbolFull);
  assert.ok(part.get("n4")! >= symbolFull);
});

test("Ein noch kleiner Stern behält seine interpolierte Größe im Übergang", () => {
  const early = sizes(0.1);
  assert.equal(early.get("n0"), 8.5);
  const late = sizes(0.8);
  assert.ok(Math.abs(late.get("n2")! - 7.8) < 1e-8);
});
