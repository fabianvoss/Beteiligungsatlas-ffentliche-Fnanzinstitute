import { test } from "node:test";
import assert from "node:assert/strict";
import { regainProbes } from "./regain-probes.ts";

const first = { x: 9, y: 18 },
  middle = { x: 18, y: 18 },
  last = { x: 27, y: 18 },
  center = { x: 13.5, y: 13.5 };
const unnecessary = () => {
  throw new Error("An existing raster hit must not be changed");
};

test("Die ersten und letzten Rastertreffer bleiben unverändert", () => {
  assert.deepEqual(
    regainProbes([first, middle, last], "A", unnecessary, unnecessary),
    [first, last],
  );
  assert.deepEqual(regainProbes([first], "A", unnecessary, unnecessary), [
    first,
  ]);
});

test("Zwischen Rasterpunkten zählt der Mittelpunkt nur, wenn er die Institution trifft", () => {
  let tapped: unknown;
  assert.deepEqual(
    regainProbes(
      [],
      "A",
      () => center,
      (at) => {
        tapped = at;
        return { institution: "A" };
      },
    ),
    [center],
  );
  assert.equal(tapped, center);
  assert.deepEqual(
    regainProbes(
      [],
      "A",
      () => center,
      () => ({ institution: "B" }),
    ),
    [],
  );
  assert.deepEqual(
    regainProbes(
      [],
      "A",
      () => center,
      () => undefined,
    ),
    [],
  );
  assert.deepEqual(
    regainProbes([], "A", () => undefined, unnecessary),
    [],
  );
});
