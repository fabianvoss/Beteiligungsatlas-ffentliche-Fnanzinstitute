import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import { atlas, reference } from "../src/model.ts";

const trust = (source: string, target: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Treuhand", evidence },
});
type Net = ReturnType<typeof atlas.capitalNet>;
const totals = (list: Net["stakes"]) =>
  Object.fromEntries(
    list.map((s) => [
      s.source + " > " + s.target,
      s.share.total.bp ?? s.share.total.state,
    ]),
  );

test("Das Netz um eine Institution enthält beide Richtungen samt Zwischengesellschaften mit dem Gesamtanteil", () => {
  const net = loadAtlas(
    snapshotOf([
      ["A", "B", "50/100"],
      ["A", "C", "10/100"],
      ["B", "C", "40/100"],
      ["C", "D", "50/100"],
      ["X", "Y", "10/100"],
    ]),
  ).capitalNet("C");
  assert.deepEqual(totals(net.stakes), {
    "A > C": 3000,
    "B > C": 4000,
    "C > D": 5000,
  });
  assert.deepEqual(net.steps.map((s) => s.id).sort(), [
    "A-B",
    "A-C",
    "B-C",
    "C-D",
  ]);
  assert.equal(net.differs, true);
});

test("Ohne mittelbare Beteiligung und Treuhand unterscheidet sich das Netz nicht von den erfassten Quoten", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf([
      ["A", "B", "50/100"],
      ["C", "B", "10/100"],
    ]),
  );
  assert.equal(capitalNet("B").differs, false);
  assert.equal(reference.capitalNet("nordlb").differs, false);
  // A member without a recorded Verbandsanteil.
  assert.deepEqual(atlas.capitalNet("ksk-kusel").stakes, []);
  assert.equal(atlas.capitalNet("ksk-kusel").differs, false);
});

test("Ein treuhänderisch gehaltener Anteil steht beim Treugeber neben dem eigenen Kapital", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Geber", "Ziel", "10/100"],
        ["Hand", "Ziel", "30/100"],
        ["Ziel", "Tochter", "50/100"],
      ],
      { relationships: [trust("Geber", "Hand")] },
    ),
  );
  const giver = capitalNet("Geber");
  assert.deepEqual(totals(giver.stakes), {
    "Geber > Ziel": 1000,
    "Geber > Tochter": 500,
  });
  const entrusted = (net: Net) =>
    net.trusts.map((t) => [t.source, t.trustee, t.target, t.share.total.bp]);
  assert.deepEqual(entrusted(giver), [
    ["Geber", "Hand", "Ziel", 3000],
    ["Geber", "Hand", "Tochter", 1500],
  ]);
  assert.deepEqual(entrusted(capitalNet("Ziel")), [
    ["Geber", "Hand", "Ziel", 3000],
  ]);
  assert.deepEqual(entrusted(capitalNet("Hand")), []);
});

test("DSGV e.V. ist an der Helaba nur über seine Treuhänderin beteiligt", () => {
  for (const id of ["dsgv-ev", "helaba"]) {
    const net = atlas.capitalNet(id);
    // Über FIDES Delta ist der DSGV e.V. auch Treugeber bei der NORD/LB.
    assert.deepEqual(
      net.trusts
        .filter((t) => t.target === "helaba")
        .map((t) => [t.source, t.trustee, t.share.total.bp]),
      [["dsgv-ev", "beta", 411]],
    );
    assert.ok(
      net.stakes.every(
        (s) => !(s.source === "dsgv-ev" && s.target === "helaba"),
      ),
    );
    assert.equal(net.differs, true);
  }
});
