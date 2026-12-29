import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Ground, type Want } from "../src/texts.ts";
import { Lettering } from "../src/lettering.ts";
import { rowsOf, type Line } from "../src/lines.ts";
import { center, crosses, holds, overlaps, square } from "../src/point.ts";
import { plexWidth } from "./plex-widths.ts";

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
