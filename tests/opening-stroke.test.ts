import assert from "node:assert/strict";
import { test } from "node:test";
import {
  openingStrokeRows,
  summarizeOpeningStroke,
  type StrokeArea,
} from "./opening-stroke.ts";

// Historical native insurer screenshot: SGVHT center ~196.5/388.5,
// SV Holding center measured 192.75/459.09375; the visible blue
// segment was at about 42–55 CSS px, outside the old 30…40.7 scan.
const from = { x: 196.5, y: 388.5, radius: 22 };
const to = { x: 192.75, y: 459.09375, radius: 14 };
const area: StrokeArea = {
  from,
  to,
  disks: [from, to],
  boxes: [{ left: 170, right: 223, top: 417, bottom: 430 }],
  bounds: { left: 0, right: 393, top: 0, bottom: 659 },
};
const blue = [118, 184, 255, 220];
const clear = [0, 0, 0, 0];
const rows = openingStrokeRows(area);
const raster = (pixel: (at: number) => number[]) =>
  rows.map((row) => row.points.map(() => pixel(row.at)));

test("A label-erased short SGVHT stroke is sampled outside the fixed 30px inset", () => {
  const result = summarizeOpeningStroke(
    rows,
    raster((at) => (at >= 42 && at <= 55 ? blue : clear)),
    "#76b8ff",
  );
  assert.ok(result.strength > 20);
  assert.ok(result.longest >= 2.5);
  assert.ok(result.runs.some((run) => run.from > 40.7));
  assert.ok(
    rows.some(
      (row) => row.at >= 30 && row.at <= 40.5 && row.points.length === 0,
    ),
  );
});

test("An absent stroke, a different color or a single crossing do not prove a line", () => {
  const absent = summarizeOpeningStroke(
    rows,
    raster(() => clear),
    "#76b8ff",
  );
  assert.equal(absent.strength, 0);
  assert.equal(absent.longest, 0);
  const hidden = summarizeOpeningStroke(
    rows,
    raster((at) => (at >= 30 && at <= 40.5 ? blue : clear)),
    "#76b8ff",
  );
  assert.equal(hidden.strength, 0);
  const wrong = summarizeOpeningStroke(
    rows,
    raster(() => [109, 230, 188, 255]),
    "#76b8ff",
  );
  assert.equal(wrong.strength, 0);
  const crossing = summarizeOpeningStroke(
    rows,
    raster((at) => (at === 45 ? blue : clear)),
    "#76b8ff",
  );
  assert.ok(crossing.longest < 2.5);
});
