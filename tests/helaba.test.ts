import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { composeSnapshot, loadAtlas } from "../src/atlas.ts";
import base from "../data/atlas-2025-12-31.json" with { type: "json" };
import helaba from "../data/helaba-2025-12-31.json" with { type: "json" };

test("Helaba, 31.12.2025: dieselbe Bank mit sieben Trägern gemäß Satzung und 773.957.639,68 Euro Stammkapital", () => {
  assert.equal(atlas.asOf, "2025-12-31");
  const profile = atlas.profile("helaba");
  assert.equal(atlas.search("Helaba")[0].id, profile.id);
  assert.equal(
    atlas.search("Landesbank Hessen-Thüringen Girozentrale")[0].id,
    profile.id,
  );
  assert.equal(
    atlas.graph.institutions.filter((i) => i.id === profile.id).length,
    1,
  );
  assert.deepEqual(profile.holders.map((r) => r.source).sort(), [
    "alpha",
    "beta",
    "he",
    "rsgv",
    "sgvht",
    "svwl",
    "th",
  ]);
  assert.deepEqual(
    Object.fromEntries(profile.structure.rows.map((r) => [r.source, r.cents])),
    {
      he: 23276776011n,
      sgvht: 38697881984n,
      alpha: 3177870069n,
      beta: 3177870069n,
      rsgv: 3177870069n,
      svwl: 3177870069n,
      th: 2709625697n,
    },
  );
  assert.equal(profile.structure.base, 77395763968n);
  assert.equal(profile.structure.total, profile.structure.base);
  assert.equal(profile.structure.complete, true);
  for (const holder of profile.holders) {
    const relationship = atlas
      .profile(holder.source)
      .investments.find((r) => r.target === profile.id);
    assert.equal(relationship?.id, holder.id);
    assert.ok(holder.role?.evidence.length);
    assert.ok(relationship?.capital?.evidence.length);
  }
});

test("Die FIDES Alpha und Beta bleiben unmittelbare Träger, die belegte Treuhand erzeugt keine weitere Kapitalquote", () => {
  const { holders } = atlas.profile("helaba");
  const alpha = holders.find((r) => r.source === "alpha");
  const beta = holders.find((r) => r.source === "beta");
  assert.match(alpha?.note?.value ?? "", /Sparkassen-Regionalverbände/);
  assert.match(beta?.note?.value ?? "", /DSGV e.V./);
  assert.match(alpha?.open ?? "", /einzelne wirtschaftliche Zuordnungen/);
  assert.ok(!holders.some((r) => r.source === "dsgv-ev"));
  const treuhand = atlas.relationship("sicherungsreserve-beta-treuhand");
  assert.equal(treuhand.kind, "Treuhand");
  // The DSGV is the legal settlor as carrier of the fund that the line starts at.
  assert.equal(treuhand.source, "sicherungsreserve");
  assert.match(treuhand.note?.value ?? "", /DSGV e\.V\./);
  assert.equal(treuhand.target, "beta");
  assert.ok(treuhand.role?.evidence.length);
  assert.match(treuhand.open ?? "", /Weisungsrechte/);
  assert.equal(treuhand.bp, null);
  assert.equal(treuhand.cents, null);
});

test("Eine offene Kapitalquote lässt die belegte Trägerschaft an der Helaba bestehen", () => {
  const incomplete = structuredClone(helaba);
  const relationship = incomplete.relationships.find(
    (r) => r.id === "th-helaba",
  )!;
  relationship.capital!.evidence = [];
  const atlas = loadAtlas(composeSnapshot(base, incomplete));
  const { holders, structure } = atlas.profile("helaba");
  assert.ok(holders.some((r) => r.source === "th"));
  assert.equal(structure.rows.find((r) => r.source === "th")?.bp, null);
  assert.equal(structure.complete, false);
  assert.equal(structure.total, null);
});
