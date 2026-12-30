import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { example } from "./example.ts";
import { assetExpectation } from "./stock.ts";

test("Die bekannte Kette ergibt genau Land mit 100 Prozent", () => {
  const fixture = structuredClone(example);
  const expected = assetExpectation(loadAtlas(fixture), "Bank A");
  // Land holds the holding outright, plus one quarter of Bank A directly.
  assert.deepEqual(expected.stakeValues, ["100 %"]);
  assert.deepEqual(expected.members.sort(), ["Bank A", "Land"]);
  assert.equal(expected.owners, 1);
  assert.equal(expected.figures, 1);
  assert.equal(expected.lines, 1);
  assert.equal(expected.without, "Ohne Holding.");
});
