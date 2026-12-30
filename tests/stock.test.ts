import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { example, evidence, snapshotOf } from "./example.ts";
import {
  assetExpectation,
  assetStakeValue,
  calculatedLineCount,
  indirectShareLabels,
} from "./stock.ts";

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

test("Das Profil unterscheidet unmittelbare und mittelbare Beteiligungen", () => {
  const net = loadAtlas(example);
  assert.deepEqual(indirectShareLabels(net, "Bank A"), ["Land"]);
  assert.deepEqual(indirectShareLabels(net, "Land"), ["Bank A", "Bank B"]);
  assert.deepEqual(indirectShareLabels(net, "Holding"), []);
});

test("Der erwartete Anteil gehört zur richtigen Beteiligungsrichtung", () => {
  const net = loadAtlas(example);
  assert.equal(assetStakeValue(net, "Land", "Bank A"), "100 %");
  assert.equal(assetStakeValue(net, "Bank A", "Land"), undefined);
});

test("Die Zahl der Linien schließt die Trägerschaft ohne bekannte Quote ein", () => {
  const net = loadAtlas(
    snapshotOf([["Land", "Bank A", "100"]], {
      relationships: [
        {
          id: "Verband-Bank A",
          source: "Verband",
          target: "Bank A",
          role: { value: "Trägerschaft", evidence },
        },
      ],
    }),
  );
  assert.equal(calculatedLineCount(net, "Bank A", "Vermögen"), 2);
  assert.equal(calculatedLineCount(net, "Bank A", "Einfluss"), 2);
});

test("Eine bloße Mitgliedschaft ergibt keine mittelbare Kapitalbeteiligung", () => {
  const net = loadAtlas(
    snapshotOf([["Land", "Holding", "100"]], {
      relationships: [
        {
          id: "Holding-Verband",
          source: "Holding",
          target: "Verband",
          role: { value: "Mitgliedschaft", evidence },
        },
      ],
    }),
  );
  assert.deepEqual(indirectShareLabels(net, "Land"), []);
  assert.equal(assetStakeValue(net, "Land", "Verband"), undefined);
});
