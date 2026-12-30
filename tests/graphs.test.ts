import { test } from "node:test";
import assert from "node:assert/strict";
import { graph, grown, stressCount, stressGraph } from "./graphs.ts";

test("Wachstumsgrößen bleiben verschieden und halten die alten Mindestgrößen", () => {
  const base = graph(
    Array.from({ length: 2101 }, (_, i) => `i${i}`),
    [["i0", "i1"]],
  );
  // Previously both stress runs silently repeated the recorded stock.
  assert.equal(grown(base, 1500).institutions.length, 2101);
  assert.equal(grown(base, 2000).institutions.length, 2101);
  for (const [floor, expected] of [
    [1500, 2627],
    [2000, 3152],
  ] as const) {
    const fixture = stressGraph(base, floor);
    assert.equal(fixture.institutions.length, expected);
    assert.equal(
      new Set(fixture.institutions.map(({ id }) => id)).size,
      expected,
    );
    assert.deepEqual(fixture.institutions.slice(0, 2101), base.institutions);
    assert.ok(fixture.relationships.length > base.relationships.length);
  }
  assert.equal(stressCount(500, 1500), 1500);
  assert.equal(stressCount(500, 2000), 2000);
});

test("Wachstumsprüfung verwirft doppelte Institutionsidentitäten", () => {
  const invalid = graph(["same", "same"], []);
  assert.throws(
    () => stressGraph(invalid, 1500),
    /Duplicate stress institution identities/,
  );
});
