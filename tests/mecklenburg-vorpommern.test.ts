import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };

const area = { association: "szv", region: "Mecklenburg-Vorpommern" };
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Die Grundgesamtheit der acht Sparkassen ist vollständig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 8);
  assert.equal(result.found, 8);
  assert.deepEqual(result.missing, []);
  assert.throws(
    () =>
      loadSparkassenUniverse(
        atlas,
        { ...universe, entries: universe.entries.slice(1) },
        area,
      ),
    /fehlen in der Grundgesamtheit/,
  );
});

test("Von der Stadt führt ein belegter Weg über den Zweckverband zur Sparkasse und zum SZV", () => {
  for (const [source, target, kind] of [
    ["stadt-schwerin", "zv-sparkasse-mecklenburg-schwerin", "Mitgliedschaft"],
    [
      "zv-sparkasse-mecklenburg-schwerin",
      "sparkasse-mecklenburg-schwerin",
      "Trägerschaft",
    ],
    ["sparkasse-mecklenburg-schwerin", "szv", "Mitgliedschaft"],
  ]) {
    const r = link(source, target);
    const role = r.roles.find((x) => x.value === kind);
    assert.ok(role?.evidence.length, r.id);
    for (const proof of role.evidence) {
      assert.ok(proof.location && proof.extract, r.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
  }
});

test("Festgelegte Verbandsanteile sind erfasst, die übrigen bleiben offen", () => {
  const share = (source: string, target: string) =>
    link(source, target).associationShare?.value ?? null;
  for (const [source, target, expected] of [
    [
      "landkreis-ludwigslust-parchim",
      "zv-sparkasse-mecklenburg-schwerin",
      { numerator: 3n, denominator: 5n },
    ],
    [
      "stadt-neubrandenburg",
      "zv-sparkasse-neubrandenburg-demmin",
      { numerator: 3n, denominator: 5n },
    ],
  ] as const)
    assert.deepEqual(share(source, target), { ...expected, fraction: null });
  for (const [source, expected] of [
    ["landkreis-vorpommern-ruegen", 4760],
    ["landkreis-vorpommern-greifswald", 2620],
    ["stadt-greifswald", 1750],
    ["stadt-stralsund", 870],
  ] as const) {
    const value = share(source, "zv-sparkasse-vorpommern");
    assert.ok(value, source);
    assert.equal(
      value.numerator * 10000n,
      value.denominator * BigInt(expected),
      source,
    );
    assert.match(
      link(source, "zv-sparkasse-vorpommern").open ?? "",
      /Entwurfsfassung/,
    );
  }
  for (const [source, target] of [
    ["stadt-rostock", "zv-ostseesparkasse-rostock"],
    ["stadt-wismar", "zv-sparkasse-mecklenburg-nordwest"],
  ]) {
    assert.equal(share(source, target), null);
    assert.match(link(source, target).open ?? "", /offen/);
  }
});

test("Die Anteile an OSV und SZV stehen nur dort, wo sie veröffentlicht sind", () => {
  for (const [target, total, count] of [
    ["szv", 8445, 5],
    // Five from Mecklenburg-Vorpommern, 2,62 % of the Sparkasse MagdeBurg,
    // 0,87 % of the Sparkasse Uckermark, 3,2 % of the Sparkasse Spree-Neiße and
    // three from Sachsen (Chemnitz, Dresden, Mittelsachsen).
    ["osv", 3418, 11],
  ] as const) {
    const quotes = atlas.graph.relationships.filter(
      (r) => r.target === target && r.bp !== null,
    );
    assert.equal(quotes.length, count, target);
    assert.equal(
      quotes.reduce((sum, r) => sum + r.bp!, 0),
      total,
      target,
    );
  }
  for (const target of ["szv", "osv"])
    assert.match(
      link("mueritz-sparkasse", target).open ?? "",
      /nicht gefunden/,
    );
});

test("Der Anteil des SZV an der NORD/LB bleibt unverändert", () => {
  assert.equal(link("szv", "nordlb").cents, 3924404704n);
});

test("Das LFI ist eine Einheit der NORD/LB ohne eigene Kapitalquote", () => {
  const unit = atlas.profile("lfi-mv");
  assert.equal(unit.kind, "Unselbstständige Einheit");
  assert.equal(unit.structure.status, "entfällt");
  assert.deepEqual(unit.structure.rows, []);
  assert.ok(
    link("nordlb", "lfi-mv").kinds.includes("Organisatorische Zuordnung"),
  );
  assert.ok(link("mv", "lfi-mv").kinds.includes("Treuhand"));
});

test("Gesellschafter von Bürgschaftsbank und MBG aus dem Bestand sind angebunden", () => {
  assert.equal(link("nordlb", "mbg-mv").bp, 2600);
  assert.equal(link("ostseesparkasse-rostock", "mbg-mv").bp, 500);
  const holding = "provinzial-nord-brandkasse-beteiligungsgesellschaft";
  assert.equal(link("provinzial-nord-brandkasse", holding).bp, 10000);
  assert.equal(link(holding, "mbg-mv").bp, 500);
  assert.ok(
    link("osv", "buergschaftsbank-mv").kinds.includes("Kapitalbeteiligung"),
  );
  assert.equal(link("osv", "buergschaftsbank-mv").bp, null);
});

test("Mecklenburg-Vorpommern ist im Länderabgleich und nur im aktuellen Stand erfasst", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "mv");
  assert.ok(region?.coverage.some((c) => /8 von 8 Sparkassen/.test(c.reason)));
  assert.equal(
    reference.graph.institutions.some(
      (i) => i.id === "ostseesparkasse-rostock",
    ),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
