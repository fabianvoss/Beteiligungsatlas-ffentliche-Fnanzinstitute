import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/baden-wuerttemberg-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-baden-wuerttemberg-2025-12-31.json" with { type: "json" };

const link = (source: string, target: string) => {
  const r = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(r, source + " → " + target);
  return atlas.relationship(r.id);
};
const svb = (n: number) => "svb-versicherungsbeteiligung-nr-" + n;

test("Alle 50 Sparkassen mit unmittelbaren Trägern und Verbandsmitgliedschaft", () => {
  assert.equal(
    loadSparkassenUniverse(atlas, universe, {
      association: "svbw",
      region: "Baden-Württemberg",
    }).found,
    50,
  );
  for (const { id } of universe.entries) {
    const profile = atlas.profile(id);
    assert.ok(profile.holders.length, id);
    for (const holder of profile.holders) {
      assert.ok(
        atlas.relationship(holder.id).roles.some((r) => r.evidence.length),
        holder.id,
      );
      assert.ok(
        link(holder.source, "svbw").kinds.includes("Mitgliedschaft"),
        holder.source,
      );
    }
    assert.ok(link(id, "svbw").kinds.includes("Mitgliedschaft"));
  }
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "sparkasse-ulm"),
    false,
  );
  assert.equal(atlas.profile("svbw").structure.status, "teilweise");
  assert.equal(
    link("stadt-ulm", "zv-sparkasse-ulm").associationShare?.value?.numerator,
    1n,
  );
  assert.equal(
    link("alb-donau-kreis", "zv-sparkasse-ulm").associationShare?.value
      ?.denominator,
    2n,
  );
});

test("Individuelle SVBW-Anteile sind keine unmittelbaren LBBW-Quoten", () => {
  assert.equal(
    data.relationships.filter((r) => r.target === "svbw" && "quote" in r)
      .length,
    34,
  );
  assert.equal(link("sparkasse-pforzheim-calw", "svbw").bp, 655);
  assert.equal(link("kreissparkasse-heilbronn", "svbw").bp, 440);
  assert.equal(link("sparkasse-ulm", "svbw").bp, null);
  for (const { id } of universe.entries)
    assert.equal(
      atlas.graph.relationships.some(
        (r) =>
          r.source === id &&
          r.target === "lbbw" &&
          atlas.relationship(r.id).bp !== null,
      ),
      false,
      id,
    );
});

test("SBBW: sieben formelle Nominalbeträge ergeben exakt das Stammkapital", () => {
  const p = atlas.profile("sv-bw-beteiligungen");
  assert.equal(p.capital?.value, 3409070000n);
  const owners = data.relationships.filter(
    (r) => r.target === "sv-bw-beteiligungen",
  );
  assert.equal(owners.length, 7);
  assert.deepEqual(
    owners.map((r) => [
      r.source,
      "capital" in r ? r.capital?.value : undefined,
    ]),
    [
      ["svbw", "2560000"],
      [svb(1), "766480000"],
      [svb(2), "767750000"],
      [svb(3), "569850000"],
      [svb(4), "453490000"],
      [svb(5), "425120000"],
      [svb(6), "423820000"],
    ],
  );
  assert.equal(link("sv-bw-beteiligungen", "sv-holding-stuttgart").bp, 6330);
  assert.equal(
    data.relationships.filter(
      (r) =>
        (r.target.startsWith("svb-versicherungsbeteiligung") ||
          r.target === "sv-bw-beteiligungen") &&
        "capital" in r,
    ).length,
    61,
  );
});
test("SVB: direkte Bankpositionen und Zwischenstufen, Nr. 9 ohne Restschluss", () => {
  const positions = data.relationships.filter(
    (r) =>
      universe.entries.some((e) => e.id === r.source) &&
      r.target.startsWith("svb-versicherungsbeteiligung"),
  );
  assert.equal(positions.length, 56);
  assert.equal(new Set(positions.map((r) => r.source)).size, 50);
  assert.equal(positions.filter((r) => "capital" in r).length, 50);
  assert.equal(
    positions.filter((r) => "capital" in r && "quote" in r).length,
    34,
  );
  assert.deepEqual(
    [7, 8, 9].map((n) => [
      n,
      data.relationships.find((r) => r.source === svb(n) && r.target === svb(6))
        ?.capital?.value,
    ]),
    [
      [7, "117200000"],
      [8, "195640000"],
      [9, "110980000"],
    ],
  );
  assert.equal(
    data.relationships.find((r) => r.source === svb(10) && r.target === svb(4))
      ?.capital?.value,
    "54490000",
  );
  assert.equal(positions.filter((r) => r.target === svb(9)).length, 6);
  assert.equal(
    positions.some(
      (r) => r.target === svb(9) && r.source === "sparkasse-schwarzwald-baar",
    ),
    false,
  );
  assert.equal(atlas.profile(svb(9)).capital?.value ?? null, null);
});
test("Versicherer: positive kleine Aktienbrüche bleiben numerisch offen", () => {
  for (const [source, target, fraction] of [
    ["svbw", "sv-leben", "2/26.771"],
    ["sgvht", "sv-leben", "1/26.771"],
    ["svbw", "sv-gebaeude", "2/9.502.641"],
    ["sgvht", "sv-gebaeude", "1/9.502.641"],
  ]) {
    const r = link(source, target);
    assert.equal(r.bp, null);
    assert.ok(r.note?.value?.includes(fraction));
  }
  assert.equal(link("sv-holding-stuttgart", "sv-leben").bp, 9999);
  assert.ok(
    link("sv-holding-stuttgart", "sv-leben").note?.value?.includes(
      "26.768/26.771",
    ),
  );
  assert.equal(link("sv-holding-stuttgart", "sv-gebaeude").bp, null);
  assert.ok(
    link("sv-holding-stuttgart", "sv-gebaeude").note?.value?.includes(
      "9.502.638/9.502.641",
    ),
  );
});
test("Förderinstitute und MMV Bank: nur belegte direkte Anteile", () => {
  assert.equal(link("lbbw", "mmv-bank").bp, 10000);
  assert.equal(link("lbank", "mbg-baden-wuerttemberg").bp, 2680);
  assert.equal(link("lbbw", "mbg-baden-wuerttemberg").bp, 994);
  assert.equal(
    link("buergschaftsbank-baden-wuerttemberg", "mbg-baden-wuerttemberg").bp,
    null,
  );
  assert.equal(
    link(
      "kgg-handwerk-baden-wuerttemberg",
      "buergschaftsbank-baden-wuerttemberg",
    ).bp,
    null,
  );
});
