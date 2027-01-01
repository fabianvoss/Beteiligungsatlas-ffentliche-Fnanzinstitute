import { test } from "node:test";
import assert from "node:assert/strict";
import { isolatedSkyComparison, qualifiedSkyHub } from "./sky-hub-proof.ts";
test("sky hub: only actual all-slot shortage, ranked paint, exact hits and near qualify", () => {
  const rank = (id: string, degree: number, diameter: number) => ({
    id,
    degree,
    marks: [{ symbol: false, diameter }],
    hit: { institution: id },
    rounded: { institution: id },
  });
  const leaders = [rank("a", 80, 24), rank("b", 60, 23), rank("c", 50, 22)];
  const ranks = leaders.map(({ id, degree }) => ({ id, degree }));
  const home = {
    ...leaders[1],
    zoom: 1,
    active: false,
    morph: 0,
    visible: true,
    rgba: [255, 255, 255, 255],
    leaders,
    slots: Array.from({ length: 8 }, (_, side) => ({
      room: { side },
      edge: false,
      hubs: [{ id: "protected" }],
      labels: [] as { id: string; degree: number; painted: boolean }[],
    })),
  };
  const check = (
    h: Parameters<typeof qualifiedSkyHub>[0],
    near = ["b"],
    pixel = [255, 255, 255, 255],
    same = true,
  ) => qualifiedSkyHub(h, ranks, near, pixel, same);
  assert.ok(check(home));
  const crowdedLeader = { ...leaders[0], rounded: { institution: "other" } };
  const fromLabel = (institution: string) =>
    check({
      ...home,
      leaders: [
        { ...crowdedLeader, paintedNameHit: { institution } },
        ...leaders.slice(1),
      ],
    });
  assert.equal(
    check({ ...home, leaders: [crowdedLeader, ...leaders.slice(1)] }),
    false,
  );
  assert.equal(fromLabel("other"), false);
  assert.equal(fromLabel("a"), true);
  assert.ok(
    check({
      ...home,
      slots: home.slots.map((s) => ({
        ...s,
        hubs: [],
        labels: [{ id: "a", degree: 80, painted: true }],
      })),
    }),
  );
  for (const h of [
    { ...home, label: {} },
    { ...home, marks: [] },
    { ...home, rounded: { institution: "other" } },
    { ...home, visible: false },
    { ...home, zoom: 1.2 },
    { ...home, active: true },
    { ...home, leaders: [leaders[0], rank("b", 60, 1), leaders[2]] },
    { ...home, leaders: [leaders[0], leaders[2], leaders[1]] },
    { ...home, slots: home.slots.slice(0, 7) },
    {
      ...home,
      slots: home.slots.map((s, i) => (i === 0 ? { ...s, hubs: [] } : s)),
    },
    {
      ...home,
      slots: home.slots.map((s) => ({
        ...s,
        hubs: [],
        labels: [{ id: "c", degree: 50, painted: true }],
      })),
    },
    {
      ...home,
      slots: home.slots.map((s) => ({
        ...s,
        hubs: [],
        labels: [{ id: "a", degree: 80, painted: false }],
      })),
    },
  ])
    assert.equal(check(h), false);
  assert.equal(check(home, []), false);
  assert.equal(check(home, ["b"], [0, 0, 0, 0]), false);
  assert.equal(check(home, ["b"], [255, 255, 255, 255], false), false);
});

test("isolated comparison prefers old degree six, never substitutes a dimmed singleton or crowded star", () => {
  const star = (degree: number, apart = 30, x = 100, y = 100) => ({
    degree,
    apart,
    x,
    y,
  });
  const old = star(6),
    smaller = star(2, 40);
  assert.equal(
    isolatedSkyComparison([smaller, old], 100, 375, 699, true).chosen,
    old,
  );
  assert.equal(
    isolatedSkyComparison([smaller], 100, 375, 699, true).chosen,
    smaller,
  );
  assert.equal(
    isolatedSkyComparison([smaller], 100, 375, 699, true).old,
    undefined,
  );
  assert.equal(
    isolatedSkyComparison([smaller], 100, 375, 699, false).chosen,
    undefined,
  );
  assert.equal(
    isolatedSkyComparison(
      [star(1), star(8, 28), star(4, 30, 14), star(60)],
      100,
      375,
      699,
      true,
    ).chosen,
    undefined,
  );
});

test("brightness fixture preserves the old rank and finds a comparable area before reading pixels", () => {
  const star = (degree: number, x = 100) => ({ degree, apart: 30, x, y: 100 });
  const capped = star(51),
    moderate = star(14),
    lower = star(2);
  const choose = (
    stars: ReturnType<typeof star>[],
    largest: number,
    fallback = true,
  ) => isolatedSkyComparison(stars, largest, 1264, 418, fallback);
  assert.equal(choose([capped, moderate, lower], 511).chosen, capped);
  assert.equal(choose([capped, moderate, lower], 511).contrast, moderate);
  assert.equal(choose([moderate, lower], 511).contrast, moderate);
  assert.equal(choose([capped], 511).contrast, undefined);
  assert.equal(choose([capped, lower], 511, false).contrast, undefined);
  assert.equal(choose([capped, lower], 511).contrast, lower);
  assert.equal(choose([star(1)], 511).contrast, undefined);
  assert.equal(choose([star(14, 9)], 511).contrast, undefined);
});
