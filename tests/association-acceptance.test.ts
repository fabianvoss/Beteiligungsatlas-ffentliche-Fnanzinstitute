import assert from "node:assert/strict";
import { test } from "node:test";
import { atlas } from "../src/model.ts";
import {
  associationWayRisks,
  originalWaySteps,
} from "./association-way-risks.ts";

for (const risk of Object.values(associationWayRisks)) {
  const [source, target] = risk.original;
  test(`Vermögen endet an unbezifferter Mitgliedschaft: ${source} → ${target}`, () => {
    const membership = atlas.relationship(risk.membership);
    assert.ok(membership.kinds.includes("Mitgliedschaft"));
    assert.equal(membership.bp, null);
    assert.equal(membership.associationBp, null);
    const capital = atlas.capitalShare(source, target);
    assert.equal(capital.known.bp, null);
    assert.equal(capital.total.state, "offen");
    assert.equal(capital.paths.length, risk.paths);
    assert.equal(originalWaySteps(atlas, source, target).length, risk.lines);
    for (const path of capital.paths) {
      assert.equal(path.share.state, "offen");
      const step = path.steps.find((step) => step.id === risk.membership);
      assert.equal(step?.share.state, "offen");
    }
    for (const focus of [source, target]) {
      const view = atlas.assetsNet(focus);
      assert.ok(
        ![...view.stakes, ...view.supported].some(
          (line) => line.source === source && line.target === target,
        ),
        focus,
      );
    }
  });
}

// Calculated separately from the six documented chains, in basis points.
for (const { source, target, via, basisPoints } of [
  {
    source: "nassauische-sparkasse",
    target: "helaba",
    via: ["nassauische-sparkasse-sgvht", "sgvht-helaba"],
    basisPoints: 564,
  },
  {
    source: "sparkasse-hanau",
    target: "helaba",
    via: ["sparkasse-hanau-sgvht", "sgvht-helaba"],
    basisPoints: 165,
  },
  {
    source: "region-hannover",
    target: "nordlb",
    via: [
      "region-hannover-sparkasse-hannover",
      "sparkasse-hannover-svn",
      "svn-nordlb",
    ],
    basisPoints: 148,
  },
  {
    source: "sparkasse-celle-gifhorn-wolfsburg",
    target: "nordlb",
    via: ["sparkasse-celle-gifhorn-wolfsburg-svn", "svn-nordlb"],
    basisPoints: 50,
  },
  {
    source: "bw",
    target: "lbbw",
    via: [
      "bw-lbank",
      "lbank-landesbeteiligungen-bw",
      "landesbeteiligungen-bw-lbbw",
    ],
    basisPoints: 189,
  },
  {
    source: "stuttgart",
    target: "bwk",
    via: ["stuttgart-lbbw", "lbbw-bwk"],
    basisPoints: 757,
  },
]) {
  test(`Handrechnung für den Teilpfad ${source} → ${target}: ${basisPoints} Basispunkte`, () => {
    const paths = atlas.capitalShare(source, target).paths;
    const matching = paths.filter((path) => {
      const ids = path.steps.map((step) => step.id);
      return ids.length === via.length && ids.every((id, i) => id === via[i]);
    });
    assert.equal(matching.length, 1);
    assert.equal(matching[0].share.bp, basisPoints);
  });
}
