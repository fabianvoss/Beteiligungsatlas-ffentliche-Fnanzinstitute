import { test } from "node:test";
import assert from "node:assert/strict";
import {
  releasePointState,
  releaseOpeningStar,
  reopenedReleasePoint,
  type ReleasePoint,
} from "./release-point.ts";
test("release point requires measured offscreen state or painted exact identity, including real near name and symbol", () => {
  const point: ReleasePoint = {
    id: "x",
    selected: "x",
    at: { x: 100, y: 200 },
    local: { x: 100, y: 100 },
    screen: { width: 393, height: 550, foot: 0 },
    k: 1.2,
    step: 1,
    kind: "bank",
    tiles: [{ kind: "bank", symbol: true, diameter: 20 }],
    exact: "x",
    rounded: "x",
    name: "Full name",
  };
  assert.equal(releasePointState(point, "x"), "ready");
  assert.equal(reopenedReleasePoint(point, "x", "Full name"), true);
  assert.equal(
    releasePointState({ ...point, local: { x: 100, y: -18 }, tiles: [] }, "x"),
    "outside",
  );
  for (const bad of [
    { ...point, tiles: [] },
    { ...point, tiles: [{ kind: "other", symbol: true, diameter: 20 }] },
    { ...point, exact: "y" },
    { ...point, id: "y" },
    { ...point, selected: "y" },
    { ...point, step: 0.9 },
  ])
    assert.equal(releasePointState(bad, "x"), "invalid");
  assert.equal(
    reopenedReleasePoint({ ...point, name: "Full" }, "x", "Full name"),
    false,
  );
  assert.equal(
    reopenedReleasePoint(
      { ...point, tiles: [{ kind: "bank", symbol: false, diameter: 20 }] },
      "x",
      "Full name",
    ),
    false,
  );
  assert.equal(releasePointState(undefined, "x"), "invalid");
  // In normal motion paint step is frame delta, not the quiet state.
  const normal = { ...point, step: 0.25, rested: true };
  assert.equal(releasePointState(normal, "x", true), "ready");
  assert.equal(releasePointState(normal, "x"), "invalid");
  assert.equal(
    releasePointState({ ...normal, rested: false }, "x", true),
    "invalid",
  );
  assert.equal(
    releasePointState({ ...normal, rested: undefined }, "x", true),
    "invalid",
  );
  assert.equal(
    releasePointState({ ...normal, step: NaN }, "x", true),
    "invalid",
  );
  assert.equal(
    releasePointState({ ...normal, exact: "y" }, "x", true),
    "invalid",
  );
  const unnamed = {
    ...point,
    name: undefined,
    tiles: [{ kind: "bank", symbol: false, diameter: 20 }],
  };
  assert.equal(releaseOpeningStar(unnamed, "x", "Full name"), true);
  assert.equal(
    releaseOpeningStar({ ...unnamed, name: "Wrong" }, "x", "Full name"),
    false,
  );
  assert.equal(
    releaseOpeningStar({ ...unnamed, rounded: "y" }, "x", "Full name"),
    true,
  );
  assert.equal(releasePointState({ ...unnamed, rounded: "y" }, "x"), "visible");
  assert.equal(
    reopenedReleasePoint({ ...point, rounded: "y" }, "x", "Full name"),
    false,
  );
  assert.equal(
    releaseOpeningStar({ ...point, name: undefined }, "x", "Full name"),
    false,
  );
  assert.equal(releaseOpeningStar(undefined, "x", "Full name"), false);
});
