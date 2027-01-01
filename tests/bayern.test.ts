import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/bayern-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-bayern-2025-12-31.json" with { type: "json" };
const link = (source: string, target: string) => {
  const r = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(r, source + " → " + target);
  return atlas.relationship(r.id);
};
test("Die 55 bayerischen Sparkassen sind zum Stichtag eindeutig belegt", () => {
  const result = loadSparkassenUniverse(atlas, universe, {
    association: "svb",
    region: "Bayern",
  });
  assert.equal(result.found, 55);
  assert.deepEqual(result.missing, []);
  for (const { id } of universe.entries) {
    const p = atlas.profile(id);
    assert.ok(p.holders.length, id);
    for (const holder of p.holders)
      assert.ok(
        atlas.relationship(holder.id).roles.some((r) => r.evidence.length),
        holder.id,
      );
    assert.ok(link(id, "svb").kinds.includes("Mitgliedschaft"));
    assert.equal(link(id, "svb").bp, null, id);
  }
  assert.ok(universe.entries.some((e) => e.id === "sparkasse-oberpfalz-nord"));
  assert.ok(
    universe.entries.some(
      (e) => e.id === "sparkasse-eschenbach-neustadt-vohenstrauss",
    ),
  );
  assert.equal(
    reference.graph.institutions.some(
      (i) => i.id === "stadtsparkasse-muenchen",
    ),
    false,
  );
});
test("Gewinnschlüssel sind exakt und offene Anteile bleiben offen", () => {
  const shares = data.relationships.filter(
    (r) => "associationShare" in r && r.associationShare?.value != null,
  );
  assert.equal(shares.length, 203);
  const fuerth = link("markt-ammerndorf", "zv-sparkasse-fuerth");
  assert.equal(fuerth.associationShare?.value?.fraction, "851/100000");
  assert.equal(
    link("stadt-pfaffenhofen-a-d-ilm", "zv-sparkasse-pfaffenhofen")
      .associationShare?.value?.numerator,
    2n,
  );
  assert.equal(
    link("landkreis-erding", "zv-sparkasse-erding-dorfen").associationShare
      ?.value ?? null,
    null,
  );
});
test("Förderinstitute und BayernLB: belegte direkte Wege", () => {
  assert.deepEqual(
    atlas.profile("lfa-foerderbank-bayern").holders.map((r) => r.source),
    ["by"],
  );
  assert.ok(
    link("bayernlb", "bayernlabo").kinds.includes("Organisatorische Zuordnung"),
  );
  assert.equal(link("bayernlb", "dkb").bp, 10000);
  assert.equal(link("dkb", "qards").bp, 2610);
  assert.equal(link("svb", "kgg-handwerk-bayern").bp, 1000);
});
test("VKB: unmittelbare und zugerechnete Beziehungen bleiben getrennt", () => {
  assert.equal(atlas.profile("vkb").capital?.value, 145489815900n);
  assert.equal(link("vkb", "consal").bp, 7140);
  assert.equal(link("vkb", "consal").combined?.value, "ungeklärt");
  assert.equal(link("stadtsparkasse-muenchen", "vbg").bp, null);
  assert.equal(link("consal", "union-krankenversicherung").bp, 9000);
  assert.equal(
    link("bayerische-beamtenkrankenkasse", "union-krankenversicherung").bp,
    1000,
  );
  assert.equal(link("bayern-versicherung-leben", "baybg").bp, 680);
  assert.equal(link("vkb-rechtsschutz-service", "oerag").bp, 2510);
  assert.equal(link("sparkasse-kulmbach-kronach", "vbg").bp, 119);
  assert.equal(link("sparkasse-koblenz", "vbg").bp, 70);
  assert.equal(link("sparkasse-regensburg", "vbg").bp, null);
  assert.equal(
    atlas.graph.relationships.filter((r) => r.target === "vbg").length,
    81,
  );
});
