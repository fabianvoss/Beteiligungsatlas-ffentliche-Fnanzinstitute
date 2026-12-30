import { test } from "node:test";
import { deepStrictEqual, equal, throws } from "node:assert/strict";
import {
  matchesNet,
  matchesSteps,
  returnVisits,
} from "./representative-identity.ts";
import {
  verifyManifest,
  manifestSeal,
  sealVerifiedManifest,
} from "./representative-seal.ts";

const steps = [
  { id: "r1", from: "a", to: "b" },
  { id: "r2", from: "b", to: "c" },
];
test("ordered step identity rejects reversed order, endpoints, id and missing/extra steps", () => {
  equal(matchesSteps(steps, steps), true);
  for (const changed of [
    steps.toReversed(),
    [{ ...steps[0], id: "r3" }, steps[1]],
    [{ ...steps[0], from: "b", to: "a" }, steps[1]],
    steps.slice(1),
    [...steps, steps[1]],
  ])
    equal(matchesSteps(changed, steps), false);
});
test("net identity compares sorted complete line and member multisets", () => {
  const expected = { lineIds: ["r1", "r2"], memberIds: ["a", "b", "c"] };
  equal(matchesNet(["r2", "r1"], ["c", "a", "b"], expected), true);
  equal(matchesNet(["r1", "r1"], ["a", "b", "c"], expected), false);
  equal(matchesNet(["r1", "r2"], ["a", "d", "c"], expected), false);
});
test("manifest validation is deep and the sealed bytes cannot change", () => {
  const expected = {
    digest: "sha",
    routes: [{ steps }],
    missing: [],
    unknown: [{ focus: ["a"] }],
  };
  const text = JSON.stringify(expected);
  deepStrictEqual(verifyManifest(text, expected), expected);
  for (const altered of [
    { ...expected, routes: [{ steps: steps.toReversed() }] },
    { ...expected, missing: ["a"] },
    { ...expected, unknown: [] },
  ])
    throws(() => verifyManifest(JSON.stringify(altered), expected));
  equal(manifestSeal(text) === manifestSeal(text + " "), false);
});

test("return visits always open a distinct intervening focus, including a singleton", () => {
  deepStrictEqual(returnVisits(["d"], ["a", "b", "c", "d"], false), [
    { focus: "d", other: "a" },
  ]);
  deepStrictEqual(
    returnVisits(["a", "b", "c", "d"], ["a", "b", "c", "d"], false),
    [
      { focus: "a", other: "b" },
      { focus: "b", other: "c" },
      { focus: "c", other: "d" },
      { focus: "d", other: "a" },
    ],
  );
});
test("SVB to SVBW to SVN history survives candidate insertions", () => {
  for (const ids of [
    ["svb", "svbw", "svn"],
    ["a", "svb", "svb-extra", "svbw", "svbw-extra", "svn"],
  ]) {
    deepStrictEqual(returnVisits(ids, ids, true).slice(0, 3), [
      { focus: "svb", other: "svbw" },
      { focus: "svbw", other: "svn" },
      { focus: "svn", other: "svb" },
    ]);
  }
});

test("only the exact verified bytes are sealed, not a later replaced file", () => {
  const expected = { steps };
  const before = Buffer.from(JSON.stringify(expected));
  const after = Buffer.from(JSON.stringify({ steps: steps.toReversed() }));
  const seal = sealVerifiedManifest(before, expected);
  equal(seal, manifestSeal(before));
  equal(seal === manifestSeal(after), false);
  throws(() => sealVerifiedManifest(after, expected));
});
