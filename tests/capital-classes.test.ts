import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";

const classes = [
  { id: "I", name: "Stammkapital I", capital: { value: "2500", evidence } },
  { id: "II", name: "Stammkapital II", capital: { value: "7500", evidence } },
];
const member = (source: string, first: string, second: string) => ({
  id: `${source}-V`,
  source,
  target: "V",
  role: { value: "Mitgliedschaft", evidence },
  classShares: [
    { id: "I", share: { value: first, evidence } },
    { id: "II", share: { value: second, evidence } },
  ],
});

test("Am Verband selbst zählt das nach Stammkapital gewichtete Klassenrecht", () => {
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { V: { kind: "Verband", capitalClasses: classes } },
      relationships: [member("A", "2.1", "2.7")],
    }),
  );
  const result = atlas.capitalShare("A", "V");
  assert.deepEqual(result.total.value, { numerator: 51n, denominator: 2000n });
  assert.equal(result.total.exact, false);
  assert.deepEqual(
    result.paths[0].steps[0].classes?.map(({ name }) => name),
    ["Stammkapital I", "Stammkapital II"],
  );
});
