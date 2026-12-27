import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import universe from "../data/universe/sparkassen-saarland-2025-12-31.json" with { type: "json" };

const area = { association: "svsaar", region: "Saarland" };
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Sechs Sparkassen: Grundgesamtheit, unmittelbare Träger und Mitgliedschaft", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 6);
  assert.equal(result.found, 6);
  assert.deepEqual(result.missing, []);
  for (const { id } of universe.entries) {
    const holders = atlas.profile(id!).holders;
    assert.equal(holders.length, 1, id);
    assert.ok(atlas.relationship(holders[0].id).roles[0].evidence.length);
    assert.ok(link(id!, "svsaar").kinds.includes("Mitgliedschaft"));
    assert.ok(link(id!, "svsaar").kinds.includes("Kapitalbeteiligung"));
    assert.equal(link(id!, "svsaar").bp, null);
  }
});

test("Zwei Sparkassenzweckverbände haben insgesamt fünf Mitglieder ohne belegte Anteile", () => {
  for (const [member, zv] of [
    ["regionalverband-saarbruecken", "zv-sparkasse-saarbruecken"],
    ["stadt-saarbruecken", "zv-sparkasse-saarbruecken"],
    ["stadt-voelklingen", "zv-sparkasse-saarbruecken"],
    ["landkreis-neunkirchen", "zv-sparkasse-neunkirchen"],
    ["stadt-neunkirchen", "zv-sparkasse-neunkirchen"],
  ]) {
    const r = link(member, zv);
    assert.ok(r.kinds.includes("Mitgliedschaft"));
    assert.equal(r.associationShare, undefined);
  }
  assert.equal(
    atlas.profile("sparkasse-saarbruecken").holders[0].source,
    "zv-sparkasse-saarbruecken",
  );
  assert.equal(
    atlas.profile("sparkasse-neunkirchen").holders[0].source,
    "zv-sparkasse-neunkirchen",
  );
});

test("Förderbank SIKB und Feuerversicherung sind eingebunden, LBS ist keine eigene Gesellschaft", () => {
  assert.equal(link("sl", "sikb").bp, 6700);
  assert.equal(link("saarlb", "sikb").bp, 1300);
  assert.equal(link("vkb", "saarland-feuerversicherung").bp, 10000);
  assert.ok(
    link("saarlb", "lbs-saar").kinds.includes("Organisatorische Zuordnung"),
  );
  assert.equal(atlas.profile("lbs-saar").kind, "Unselbstständige Einheit");
  assert.ok(
    regionalOverview?.regions
      .find((r) => r.id === "sl")
      ?.coverage.some((c) => /6 von 6 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "sparkasse-saarbruecken"),
    false,
  );
});
