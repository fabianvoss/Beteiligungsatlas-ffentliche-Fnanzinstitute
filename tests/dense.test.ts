import { test } from "node:test";
import assert from "node:assert/strict";
import {
  columnCount,
  columns,
  isDense,
  placeFigure,
  rings,
  type Card,
} from "../src/dense.ts";
import type { Box } from "../src/layout.ts";

const meet = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2;

const phone = { width: 393, height: 460 };
const desktop = { width: 1400, height: 520 };

const cards = (count: number, figure = true): Card[] =>
  Array.from({ length: count }, (_, i) => ({
    id: "n" + i,
    name: { width: 90, height: 28 },
    figures: figure && i % 2 ? [{ id: "f" + i, width: 60, height: 18 }] : [],
  }));

test("Ab neun Verbindungen am Handy und fünfzehn am Rechner gilt ein Netz als dicht", () => {
  assert.ok(!isDense(8, phone.width));
  assert.ok(isDense(9, phone.width));
  assert.ok(!isDense(14, desktop.width));
  assert.ok(isDense(15, desktop.width));
});

test("Mit mittelbaren Beteiligungen gilt ein Netz schon ab sieben und elf Verbindungen als dicht", () => {
  assert.ok(!isDense(6, phone.width, true));
  assert.ok(isDense(7, phone.width, true));
  assert.ok(!isDense(10, desktop.width, true));
  assert.ok(isDense(11, desktop.width, true));
});

test("In Spalten überdeckt nichts etwas anderes, alles bleibt im Bild und außerhalb der Mitte", () => {
  for (const [view, count] of [
    [phone, 10],
    [phone, 19],
    [{ width: 360, height: 460 }, 16],
    [desktop, 19],
    [desktop, 47],
    [{ width: 1100, height: 430 }, 47],
  ] as const) {
    const items = cards(count);
    const layout = columnCount(count, view, 40)!;
    const placed = columns(items, view, 40, layout)!;
    assert.ok(placed, `${view.width}: ${count}`);
    const boxes = items.flatMap(({ id, name, figures }) => {
      const at = placed.places.get(id)!;
      return [
        { ...at.symbol, width: 40, height: 40 },
        { ...at.name, ...name },
        ...figures.map((f, i) => ({ ...at.figures[i], ...f })),
      ];
    });
    boxes.forEach((box, i) => {
      assert.ok(Math.abs(box.x) + box.width / 2 <= view.width / 2);
      assert.ok(Math.abs(box.y) + box.height / 2 <= view.height / 2);
      assert.ok(Math.abs(box.x) - box.width / 2 >= placed.corridor - 1e-9);
      for (const other of boxes.slice(i + 1)) assert.ok(!meet(box, other));
    });
  }
});

test("Passen die Namen nicht in Spalten, gibt es keine", () => {
  assert.equal(columnCount(47, phone, 40), undefined);
  const tall = cards(18).map((c) => ({
    ...c,
    name: { width: 90, height: 56 },
  }));
  assert.equal(
    columns(tall, phone, 40, columnCount(18, phone, 40)!),
    undefined,
  );
});

test("Am Handy dürfen sich die Karten einer Spalte berühren, aber nicht überdecken", () => {
  // Nine rows with a name on two lines and a figure, as beside the SGVSH.
  const items = cards(18).map((c) => ({
    ...c,
    figures: [{ id: "f" + c.id, width: 60, height: 18 }],
  }));
  const height = 9 * (28 + 1 + 18);
  const at = (view: typeof phone) =>
    columns(items, view, 40, columnCount(18, view, 40)!);
  const { places } = at({ ...phone, height })!;
  const rows = items
    .filter((_, i) => i % 2 === 0)
    .map(({ id }) => places.get(id)!.symbol.y);
  // Without a gap, from the upper rim to the lower one.
  rows.slice(1).forEach((y, i) => assert.equal(y - rows[i], 47));
  assert.equal(rows[0], 23.5 - height / 2);
  assert.equal(at({ ...phone, height: height - 1 }), undefined);
});

test("Auf Ringen bleiben auch sehr viele Symbole getrennt und im Bild", () => {
  for (const count of [23, 47, 60]) {
    const points = rings(count, phone, 34);
    assert.equal(points.length, count);
    points.forEach((a, i) => {
      assert.ok(Math.abs(a.x) + 17 <= phone.width / 2);
      assert.ok(Math.abs(a.y) + 17 <= phone.height / 2);
      // Clear of the focused institution and its name.
      assert.ok(Math.hypot(a.x, a.y) > 50);
      for (const b of points.slice(i + 1))
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 34, `${count}`);
    });
  }
});

test("Eine Zahl rückt nur dann entlang ihrer Linie, wenn sie etwas überdeckt", () => {
  const from = { x: 0, y: 0 },
    to = { x: 200, y: 0 };
  const size = { width: 50, height: 20 };
  const here = { x: 90, y: 0 };
  assert.deepEqual(placeFigure(here, size, from, to, []), here);
  const symbol = { x: 60, y: 0, width: 40, height: 40 };
  const moved = placeFigure(here, size, from, to, [symbol]);
  assert.equal(moved.y, 0);
  assert.ok(!meet({ ...moved, ...size }, symbol));
});
