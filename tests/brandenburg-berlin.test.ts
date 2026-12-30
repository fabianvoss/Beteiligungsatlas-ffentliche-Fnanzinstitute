import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/brandenburg-berlin-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-brandenburg-2025-12-31.json" with { type: "json" };
import mecklenburg from "../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import sachsenAnhalt from "../data/universe/sparkassen-sachsen-anhalt-2025-12-31.json" with { type: "json" };
import sachsen from "../data/universe/sparkassen-sachsen-2025-12-31.json" with { type: "json" };
// Select the relevant researched source package, independently of the model under test.
const versichererLbs = existsSync(
  new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
);

const area = {
  association: "osv",
  region: "Brandenburg",
  elsewhere: [
    ...mecklenburg.entries,
    ...sachsenAnhalt.entries,
    ...sachsen.entries,
  ].flatMap((e) => e.id ?? []),
};
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Die Grundgesamtheit der elf Sparkassen ist vollständig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 11);
  assert.equal(result.found, 11);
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

test("Jede Sparkasse hat einen belegten Weg vom Träger bis zur Fundstelle", () => {
  for (const { id } of universe.entries) {
    const holders = atlas.profile(id!).holders;
    assert.ok(holders.length, id);
    for (const holder of holders) {
      const r = atlas.relationship(holder.id);
      const proofs = r.roles[0].evidence;
      assert.ok(proofs.length, r.id);
      for (const proof of proofs) {
        assert.ok(proof.location && proof.extract, r.id);
        const item = atlas.sources.find((s) => s.id === proof.source);
        assert.ok(item?.url && item.retrieved, proof.source);
      }
    }
    assert.ok(link(id!, "osv").kinds.includes("Mitgliedschaft"), id);
  }
});

test("Drei Zweckverbände tragen Sparkassen, ohne festen Anteil", () => {
  for (const [association, sparkasse, members] of [
    ["zv-mbs", "mbs", 7],
    ["zv-sparkasse-oder-spree", "sparkasse-oder-spree", 2],
    ["zv-sparkasse-spree-neisse", "sparkasse-spree-neisse", 2],
  ] as const) {
    assert.ok(link(association, sparkasse).kinds.includes("Trägerschaft"));
    const found = atlas.graph.relationships.filter(
      (r) => r.target === association,
    );
    assert.equal(found.length, members, association);
    for (const { id } of found) {
      const r = atlas.relationship(id);
      assert.equal(r.associationShare?.value, null, id);
      assert.ok(r.open, id);
    }
  }
});

test("Anteile am OSV stehen nur mit Werten zum Stichtag im Netz", () => {
  assert.equal(link("sparkasse-uckermark", "osv").bp, 87);
  const older = link("sparkasse-niederlausitz", "osv");
  assert.equal(older.bp, null);
  assert.equal(older.note?.evidence[0].asOf, "2024-12-31");
  assert.equal(
    link("sparkasse-niederlausitz", "bg-sparkassen-brandenburg").bp,
    1598,
  );
  assert.equal(
    link("sparkasse-uckermark", "bg-sparkassen-brandenburg").bp,
    400,
  );
  assert.equal(link("sparkasse-spree-neisse", "osv").bp, 320);
  assert.equal(
    link("sparkasse-spree-neisse", "bg-sparkassen-brandenburg").bp,
    1030,
  );
});

test("Die Förderbanken führen zu ihren Ländern", () => {
  assert.equal(link("bb", "ilb").bp, 5000);
  assert.equal(link("nrw-bank", "ilb").bp, 5000);
  assert.ok(link("nw", "nrw-bank").kinds.includes("Trägerschaft"));
  assert.ok(link("ibb-uv", "ibb").kinds.includes("Trägerschaft"));
  assert.ok(link("be", "ibb-uv").kinds.includes("Trägerschaft"));
});

test("Feuersozietät, neue leben und die Gesellschafterlisten sind verknüpft", () => {
  assert.equal(link("vkb", "feuersozietaet-bb").bp, 10000);
  assert.equal(link("mbs", "neue-leben-holding").bp, 150);
  for (const [source, target, bp] of [
    ["bsk1818", "buergschaftsbank-brandenburg", 76],
    ["bg-sparkassen-brandenburg", "buergschaftsbank-brandenburg", null],
    ["bsk1818", "buergschaftsbank-berlin", 2403],
    ["bsk1818", "mbg-berlin-brandenburg", 1556],
    ["bsk1818", "deutsche-factoring-bank", 1200],
    ["bg-sparkassen-brandenburg", "mbg-berlin-brandenburg", null],
    ["feuersozietaet-bb", "mbg-berlin-brandenburg", 89],
  ] as const) {
    const r = link(source, target);
    assert.equal(r.bp, bp, r.id);
    assert.ok(r.kinds.includes("Kapitalbeteiligung"), r.id);
  }
  if (versichererLbs) {
    // VöV SFCR 2025, PDF-S.13 and GB 2025, PDF-S.50:
    // nominal, uncalled capital is not a proven surplus/liquidation share.
    for (const id of ["feuersozietaet-bb", "vkb"]) {
      const r = link(id, "voev-rueck");
      assert.deepEqual(r.kinds, ["Mitgliedschaft"], r.id);
      assert.equal(r.bp, null, r.id);
      assert.equal(r.combined, undefined, r.id);
      assert.match(r.note?.value ?? "", /nicht eingefordertes Stammkapital/);
    }
    assert.match(
      link("feuersozietaet-bb", "voev-rueck").note?.value ?? "",
      /1,92 % nominales/,
    );
    assert.match(
      link("vkb", "voev-rueck").note?.value ?? "",
      /0,25 % unmittelbar; 17,82 % für die Gruppe/,
    );
  } else {
    for (const [id, bp] of [
      ["feuersozietaet-bb", 192],
      ["vkb", 1782],
    ] as const) {
      const r = link(id, "voev-rueck");
      assert.equal(r.bp, bp, r.id);
      assert.ok(r.kinds.includes("Kapitalbeteiligung"), r.id);
    }
    assert.equal(
      link("vkb", "voev-rueck").combined?.value,
      "zugerechnete Anteile",
    );
  }
});

test("Brandenburg ist nur im aktuellen Stand und als teilweise erfasst geführt", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "bb");
  assert.ok(
    region?.coverage.some((c) => /11 von 11 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "mbs"),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
