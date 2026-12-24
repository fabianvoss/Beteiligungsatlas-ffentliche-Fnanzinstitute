import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/sachsen-anhalt-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-sachsen-anhalt-2025-12-31.json" with { type: "json" };
import brandenburg from "../data/universe/sparkassen-brandenburg-2025-12-31.json" with { type: "json" };
import mecklenburg from "../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import sachsen from "../data/universe/sparkassen-sachsen-2025-12-31.json" with { type: "json" };

const area = {
  association: "osv",
  region: "Sachsen-Anhalt",
  elsewhere: [
    ...mecklenburg.entries,
    ...brandenburg.entries,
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

test("Die Grundgesamtheit der zwölf Sparkassen ist vollständig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 12);
  assert.equal(result.found, 12);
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

test("Zwei Träger und ein Zweckverband sind unterschieden", () => {
  assert.deepEqual(
    atlas
      .profile("saalesparkasse")
      .holders.map((r) => r.source)
      .sort(),
    ["saalekreis", "stadt-halle"],
  );
  for (const member of ["stadt-magdeburg", "landkreis-jerichower-land"]) {
    const r = link(member, "zv-sparkasse-magdeburg");
    assert.ok(r.kinds.includes("Mitgliedschaft"), r.id);
    assert.equal(r.associationShare?.value, null);
    assert.match(r.open ?? "", /offen/);
  }
  assert.ok(
    link("zv-sparkasse-magdeburg", "sparkasse-magdeburg").kinds.includes(
      "Trägerschaft",
    ),
  );
});

test("Verbandsanteile stehen nur mit Werten zum Stichtag im Netz", () => {
  assert.equal(link("sparkasse-magdeburg", "sbv").bp, 1268);
  assert.equal(link("sparkasse-magdeburg", "osv").bp, 262);
  assert.equal(link("saalesparkasse", "osv").bp, null);
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "saalesparkasse" && r.target === "sbv",
    ),
    false,
  );
  assert.ok(link("sbv", "nordlb").cents);
});

test("Die Investitionsbank ist seit März 2023 eigenständig, die frühere Einheit bleibt abrufbar", () => {
  const ib = atlas.profile("ib-sachsen-anhalt");
  assert.equal(ib.form?.value, "Anstalt des öffentlichen Rechts");
  assert.deepEqual(
    ib.holders.map((r) => r.source),
    ["st"],
  );
  // No relationship of the former unit applies at the Stichtag.
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "nordlb" && r.target === ib.id,
    ),
    false,
  );
  const before = ib.context.find((e) => e.to);
  const after = ib.context.find((e) => e.from);
  assert.equal(before?.to, "2023-02-28");
  assert.equal(after?.from, "2023-03-01");
  assert.ok(before?.extract.includes("teilrechtsfähige Anstalt"));
  assert.ok(ib.aliases.some((a) => a.includes("Anstalt der Norddeutschen")));
});

test("Bürgschaftsbank und MBG zeigen die erfassten Gesellschafter ohne veraltete Quote", () => {
  for (const [source, target] of [
    ["osv", "buergschaftsbank-sachsen-anhalt"],
    ["oesa-feuer", "buergschaftsbank-sachsen-anhalt"],
    ["nordlb", "mbg-sachsen-anhalt"],
    ["oesa-feuer", "mbg-sachsen-anhalt"],
  ]) {
    const r = link(source, target);
    assert.equal(r.bp, null, r.id);
    assert.ok(r.kinds.includes("Kapitalbeteiligung"), r.id);
  }
});

test("Sachsen-Anhalt ist nur im aktuellen Stand und als teilweise erfasst geführt", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "st");
  assert.ok(
    region?.coverage.some((c) => /12 von 12 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "saalesparkasse"),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
