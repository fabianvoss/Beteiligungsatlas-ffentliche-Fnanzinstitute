import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { example, snapshotOf } from "./example.ts";
import {
  assetExpectation,
  assetWay,
  omitted,
  sampleWayIds,
  waySurvey,
  calculatedLineCount,
  indirectShareLabels,
} from "./stock.ts";
import { graph, grown, stressCount } from "./graphs.ts";

test("Der Prüfdatenbestand wächst auch jenseits der alten Obergrenzen", () => {
  for (const size of [1093, 1500, 2197]) {
    const base = graph(
      Array.from({ length: size }, (_, i) => String(i)),
      [],
    );
    const small = stressCount(size, 1500),
      large = stressCount(size, 2000);
    assert.ok(small > size && large > small);
    assert.equal(grown(base, small).institutions.length, small);
    assert.equal(grown(base, large).institutions.length, large);
    // Mutant: a fixed-size stress case has silently stopped growing.
    if (size === 2197)
      assert.notEqual(grown(base, 1500).institutions.length, small);
  }
});
test("Die ausgelassenen Glieder werden genau und nicht mit festem Zähler bezeichnet", () => {
  assert.equal(omitted([]), "");
  assert.equal(omitted(["A"]), "Ohne A.");
  assert.equal(omitted(["A", "B"]), "Ohne A und B.");
  assert.equal(omitted(["A", "B", "C"]), "Ohne A und 2 weitere.");
  assert.equal(
    omitted(["A".repeat(46), "B"]),
    "Ohne " + "A".repeat(46) + " und eine weitere.",
  );
  assert.notEqual(omitted(["A", "B", "C", "D"]), "Ohne A und 2 weitere.");
});
test("Die Sollwerte für das Netz stammen aus einer bekannten Beteiligungskette", () => {
  const net = loadAtlas(example);
  const expected = assetExpectation(net, "Bank A");
  assert.deepEqual(expected.stakeValues, ["100 %"]);
  assert.deepEqual(expected.members.sort(), ["Bank A", "Land"]);
  assert.equal(expected.owners, 1);
  assert.equal(expected.figures, 1);
  assert.equal(expected.lines, 1);
  assert.equal(expected.without, "Ohne Holding.");
  // A missing relationship or retained intermediate must fail the exact oracle.
  assert.notDeepEqual(expected.members.sort(), ["Bank A", "Holding", "Land"]);
  assert.notEqual(expected.lines, 0);
});
test("Ein ersetzter Weg muss mindestens die gleiche Zahl verschiedener Stationen haben", () => {
  const net = loadAtlas(
    snapshotOf([
      ["Land", "Holding A", "1/1"],
      ["Holding A", "Holding B", "1/1"],
      ["Holding B", "Ziel", "1/1"],
      ["Land", "Kurzes Ziel", "1/1"],
    ]),
  );
  assert.deepEqual(assetWay(net, "Land", "Kurzes Ziel", 4), {
    target: "Ziel",
    members: 4,
  });
  assert.throws(() => assetWay(net, "Land", "Kurzes Ziel", 5));
});

test("Die zusätzlichen Weg-Stichproben lassen keinen ursprünglichen Fall weg", () => {
  const eligible = [1, 2, 6, 8, 12, 14, 18, 19, 20, 24].map((index) => ({
    id: String(index),
    index,
  }));
  const parts = sampleWayIds(eligible, 6, 3, 3);
  const all = parts.flatMap((part) => part.ids);
  assert.deepEqual(all.sort(), ["1", "6", "8", "12", "18", "24"].sort());
  assert.equal(new Set(all).size, all.length);
  assert.ok(parts.every((part) => part.ids.length <= 3));
});

test("Die Weg-Stichprobe rechnet jede Ansicht je Institution nur einmal und behält skalare Sollwerte", () => {
  const model = loadAtlas(example);
  let assets = 0,
    influence = 0;
  const survey = waySurvey({
    assetsNet: (id) => {
      assets++;
      return model.assetsNet(id);
    },
    influenceNet: (id) => {
      influence++;
      return model.influenceNet(id);
    },
  });
  assert.deepEqual(survey("Bank A"), {
    canSwitch: true,
    assets: 1,
    influence: 1,
  });
  assert.deepEqual(survey("Bank A"), {
    canSwitch: true,
    assets: 1,
    influence: 1,
  });
  assert.equal(assets, 1);
  assert.equal(influence, 1);
  survey("Verband");
  assert.equal(assets, 2);
  assert.equal(influence, 2);
  assert.deepEqual(survey("Bank A"), {
    canSwitch: true,
    assets: 1,
    influence: 1,
  });
  assert.equal(assets, 2);
  assert.equal(influence, 2);
});

test("Die Zahl der Linien schließt auch einen Träger ohne offene Quote ein", () => {
  const net = loadAtlas(example);
  const a = net.assetsNet("Bank A");
  const i = net.influenceNet("Bank A");
  // A closed supported line still has an accessible button, without a figure.
  const closed = {
    id: "closed",
    source: "Verband",
    target: "Bank A",
    open: false,
  };
  const views = {
    assetsNet: () => ({ ...a, supported: [closed] }),
    influenceNet: () => ({
      ...i,
      supported: [closed, { ...closed, id: "second" }],
    }),
  };
  assert.equal(calculatedLineCount(views, "Bank A", "Vermögen"), 2);
  assert.equal(calculatedLineCount(views, "Bank A", "Einfluss"), 3);
});

test("Das Profil nennt jede mittelbare Beteiligung einschließlich beider Richtungen", () => {
  const net = loadAtlas(example);
  const chains = {
    capitalChains: () => ({
      holders: [
        { id: "Land", indirect: true },
        { id: "Holding", indirect: false },
      ],
      investments: [
        { id: "Land", indirect: true },
        { id: "Bank B", indirect: true },
      ],
    }),
    profile: net.profile,
  };
  assert.deepEqual(indirectShareLabels(chains, "Bank A"), [
    "Bank B",
    "Land",
    "Land",
  ]);
});
