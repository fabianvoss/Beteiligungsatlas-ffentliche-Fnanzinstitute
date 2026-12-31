import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/rheinland-pfalz-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-rheinland-pfalz-2025-12-31.json" with { type: "json" };
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};
test("Die 20 Sparkassen Rheinland-Pfalz sind eindeutig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, {
    association: "svrp",
    region: "Rheinland-Pfalz",
  });
  assert.equal(result.expected, 20);
  assert.equal(result.found, 20);
  assert.deepEqual(result.missing, []);
  for (const { id } of universe.entries) {
    const profile = atlas.profile(id);
    assert.ok(profile.holders.length, id);
    for (const holder of profile.holders) {
      const evidence = atlas
        .relationship(holder.id)
        .roles.flatMap((r) => r.evidence);
      assert.ok(
        evidence.some((e) => e.location && e.extract),
        holder.id,
      );
    }
    assert.ok(link(id, "svrp").kinds.includes("Mitgliedschaft"));
  }
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "sparkasse-koblenz"),
    false,
  );
});
test("Acht belegte SVRP-Kapitalquoten und zwölf offene Werte bleiben getrennt", () => {
  const known = Object.fromEntries(
    universe.entries.flatMap(({ id }) => {
      const r = link(id, "svrp");
      return r.bp === null ? [] : [[id, r.bp]];
    }),
  );
  assert.deepEqual(known, {
    "kreissparkasse-bitburg-pruem": 232,
    "ksk-kusel": 286,
    "kreissparkasse-mayen": 290,
    "rheinhessen-sparkasse": 1000,
    "sparkasse-koblenz": 730,
    "sparkasse-rhein-haardt": 660,
    "sparkasse-suedwestpfalz": 470,
    "sparkasse-trier": 662,
  });
  assert.equal(link("kreissparkasse-ahrweiler", "svrp").bp, null);
});
test("Zweckverbandsanteile sind belegt oder offen, Rundung bleibt erhalten", () => {
  const shares = data.relationships.filter(
    (r) => "associationShare" in r && r.associationShare,
  );
  assert.equal(shares.length, 27);
  const rheinhessen = shares.filter(
    (r) => r.target === "zv-rheinhessen-sparkasse",
  );
  assert.equal(rheinhessen.length, 5);
  assert.ok(rheinhessen.every((r) => "roundedShare" in r && r.roundedShare));
  for (const [member, zv] of [
    ["stadt-neuwied", "zv-sparkasse-neuwied"],
    ["stadt-speyer", "zv-sparkasse-vorderpfalz"],
  ]) {
    const r = link(member!, zv!);
    assert.equal(r.associationShare, undefined);
    assert.ok(r.open);
  }
});
test("Förderinstitute und gemeinsame Unternehmen: unmittelbare belegte Quoten", () => {
  assert.deepEqual(
    atlas.profile("isb-rheinland-pfalz").holders.map((r) => r.source),
    ["rp"],
  );
  for (const [source, target, bp] of [
    ["isb-rheinland-pfalz", "buergschaftsbank-rheinland-pfalz", 3637],
    ["svrp", "buergschaftsbank-rheinland-pfalz", 2126],
    ["mbg-rheinland-pfalz", "buergschaftsbank-rheinland-pfalz", 156],
    ["isb-rheinland-pfalz", "mbg-rheinland-pfalz", 2941],
    ["isb-rheinland-pfalz", "fib-rheinland-pfalz", 5000],
    ["sparkasse-koblenz", "vc-mittelrhein", 2100],
    ["kreissparkasse-mayen", "vc-mittelrhein", 650],
    ["sparkasse-rhein-haardt", "vc-vorderpfalz", 990],
  ] as const)
    assert.equal(link(source, target).bp, bp);
  assert.equal(link("svrp", "s-ifg").bp, null);
  assert.equal(
    link("tbg-technologie-beteiligung", "fib-rheinland-pfalz").bp,
    null,
  );
  assert.equal(
    atlas.graph.relationships.some(
      (r) =>
        r.source === "sparkasse-trier" &&
        r.target === "sparkasse-trier-beteiligungsgesellschaft" &&
        r.bp === 10000,
    ),
    false,
  );
});
