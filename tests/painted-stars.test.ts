import { test } from "node:test";
import assert from "node:assert/strict";
import { anchor, paintedCenter } from "./painted-stars.ts";

const box = {
  x: 10,
  y: 20,
  width: 100,
  height: 100,
  pixelsWide: 200,
  pixelsHigh: 200,
};
const drawn = [{ x: 40, y: 60, scaleX: 2, scaleY: 2 }];
test("Look only counts with independent paint, normalized to the CSS rectangle", () => {
  assert.deepEqual(paintedCenter({ x: 20, y: 30 }, drawn, box), {
    x: 30,
    y: 50,
  });
  assert.equal(paintedCenter({ x: 20, y: 30 }, [], box), undefined);
  assert.equal(paintedCenter({ x: 21, y: 30 }, drawn, box), undefined);
  assert.equal(
    paintedCenter({ x: 110, y: 30 }, [{ ...drawn[0], x: 220 }], box),
    undefined,
  );
});

test("An absent or wrong name never becomes a center gesture", () => {
  const painted = new Map([["Brandkasse Hannover", { x: 30, y: 50 }]]);
  assert.deepEqual(anchor(painted, "Brandkasse Hannover"), { x: 30, y: 50 });
  assert.throws(
    () => anchor(painted, "SVN"),
    /Required painted anchor missing: SVN/,
  );
});
