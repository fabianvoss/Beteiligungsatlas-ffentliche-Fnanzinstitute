import { test } from "node:test";
import assert from "node:assert/strict";
import { placeTexts, type Want } from "../src/texts.ts";
import type { Measure } from "../src/open-sky.ts";

const measure: Measure = {
  block: (id, rows = []) => ({
    lines: [id],
    rows,
    width: 40,
    height: 14 + rows.length * 13,
  }),
  row: () => 40,
};
const want = (id: string, x: number, more: Partial<Want> = {}): Want => ({
  id,
  x,
  y: 200,
  size: 34,
  alpha: 1,
  degree: 1,
  name: false,
  rows: [],
  sides: [2, 0, 1, 3],
  ...more,
});
const symbolsOf = (wants: Want[]) =>
  placeTexts(
    wants,
    {
      screen: { width: 1264, height: 418, foot: 0, narrow: false },
      zoom: 5,
      sparse: false,
      open: [],
      net: { way: false, figures: false },
    },
    { sides: new Map(), slots: new Map() },
    measure,
  ).symbols;

test("Ein heller Stern darf neben einem schwächeren, aber nicht neben einem gleich hellen Stern zum Zeichen werden", () => {
  const wants = (alpha: number) => [
    want("focus", 100, { role: "chosen", size: 48 }),
    want("bright", 300),
    want("dim", 310, { alpha, size: 0 }),
  ];
  assert.deepEqual([...symbolsOf(wants(0.3))], ["focus", "bright"]);
  assert.deepEqual([...symbolsOf(wants(1))], ["focus"]);
});

test("Ein naher Nachbar ohne Zeichen blockiert die gewählte Institution nicht; das Zeichen hat Vorrang", () => {
  const wants = [
    want("focus", 300, { role: "chosen", size: 48 }),
    want("neighbor", 330, { role: "neighbor" }),
  ];
  assert.deepEqual([...symbolsOf(wants)], ["focus"]);
});

test("Auch ein Zeichen unmittelbar jenseits der Zellgrenze zählt beim Nachbarabstand", () => {
  const wants = [
    want("focus", 101, { role: "chosen", size: 48 }),
    want("neighbor", 99, { role: "neighbor" }),
  ];
  assert.deepEqual([...symbolsOf(wants)], ["focus"]);
  const stars = [
    want("focus", 200, { role: "chosen", size: 48 }),
    want("bright", 99),
    want("other", 101, { size: 0 }),
  ];
  assert.deepEqual([...symbolsOf(stars)], ["focus"]);
});
