import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/sachsen-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-sachsen-2025-12-31.json" with { type: "json" };
import mecklenburg from "../data/universe/sparkassen-mecklenburg-vorpommern-2025-12-31.json" with { type: "json" };
import sachsenAnhalt from "../data/universe/sparkassen-sachsen-anhalt-2025-12-31.json" with { type: "json" };
import brandenburg from "../data/universe/sparkassen-brandenburg-2025-12-31.json" with { type: "json" };

const area = {
  association: "osv",
  region: "Sachsen",
  elsewhere: [
    ...mecklenburg.entries,
    ...sachsenAnhalt.entries,
    ...brandenburg.entries,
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
      const proofs = atlas.relationship(holder.id).roles[0].evidence;
      assert.ok(proofs.length, holder.id);
      for (const proof of proofs) {
        assert.ok(proof.location && proof.extract, holder.id);
        const item = atlas.sources.find((s) => s.id === proof.source);
        assert.ok(item?.url && item.retrieved, proof.source);
      }
    }
    assert.ok(link(id!, "osv").kinds.includes("Mitgliedschaft"), id);
    assert.ok(
      link(id!, "beteiligungsgesellschaft-sparkassen-sachsen").kinds.includes(
        "Kapitalbeteiligung",
      ),
      id,
    );
  }
});

test("Die Sachsen-Finanzgruppe trägt zwei Sparkassen und gehört drei Kommunalträgern", () => {
  const holders = (id: string) =>
    atlas
      .profile(id)
      .holders.map((r) => r.source)
      .sort();
  for (const id of [
    "ostsaechsische-sparkasse-dresden",
    "sparkasse-mittelsachsen",
  ])
    assert.deepEqual(holders(id), ["sachsen-finanzgruppe"]);
  assert.deepEqual(holders("sachsen-finanzgruppe"), [
    "landkreis-mittelsachsen",
    "stadt-dresden",
    "zv-elbtal-westlausitz",
  ]);
  for (const member of [
    "landkreis-saechsische-schweiz-osterzgebirge",
    "landkreis-bautzen",
    "stadt-hoyerswerda",
  ])
    assert.ok(
      link(member, "zv-elbtal-westlausitz").kinds.includes("Mitgliedschaft"),
    );
  // The shares of 2024 are no quote at the Stichtag.
  assert.equal(link("stadt-dresden", "sachsen-finanzgruppe").bp, null);
});

test("Nur der belegte Ausschüttungsschlüssel im Vogtland ist ein Verbandsanteil", () => {
  assert.equal(
    link("vogtlandkreis", "zv-sparkasse-vogtland").associationBp,
    8000,
  );
  assert.equal(
    link("stadt-plauen", "zv-sparkasse-vogtland").associationBp,
    2000,
  );
  for (const [member, zv] of [
    ["stadt-chemnitz", "zv-sparkasse-chemnitz"],
    ["landkreis-goerlitz", "zv-sparkasse-oberlausitz-niederschlesien"],
    ["landkreis-bautzen", "zv-elbtal-westlausitz"],
  ]) {
    const r = link(member, zv);
    assert.equal(r.associationShare ?? null, null, r.id);
    assert.match(r.open ?? "", /offen/);
  }
});

test("Die Kette der Sparkassen-Versicherung Sachsen führt bis zu den Sparkassen", () => {
  assert.equal(
    link("beteiligungsgesellschaft-sparkassen-sachsen", "sv-holding-dresden")
      .bp,
    5100,
  );
  assert.equal(link("bsoe", "sv-holding-dresden").bp, 4900);
  for (const insurer of [
    "sv-sachsen-allgemeine",
    "sv-sachsen-leben",
    "sv-pojistovna",
  ])
    assert.equal(link("sv-holding-dresden", insurer).bp, 10000);
  assert.equal(link("sv-holding-stuttgart", "bsoe").bp, 5500);
  assert.equal(link("bayern-versicherung-leben", "bsoe").bp, 4500);
  assert.equal(
    link("sparkasse-chemnitz", "beteiligungsgesellschaft-sparkassen-sachsen")
      .bp,
    1130,
  );
});

test("Förderbank, Bürgschaftsbank und MBG zeigen Träger und erfasste Gesellschafter", () => {
  assert.deepEqual(
    atlas.profile("sab").holders.map((r) => r.source),
    ["sn"],
  );
  assert.equal(link("sn", "sab").bp, null);
  assert.equal(link("lbbw", "buergschaftsbank-sachsen").bp, 2796);
  assert.equal(link("lbbw", "mbg-sachsen").bp, 2527);
  for (const [source, target] of [
    ["osv", "buergschaftsbank-sachsen"],
    ["sab", "buergschaftsbank-sachsen"],
    ["sab", "mbg-sachsen"],
    ["buergschaftsbank-sachsen", "mbg-sachsen"],
  ]) {
    const r = link(source, target);
    assert.equal(r.bp, null, r.id);
    assert.ok(r.kinds.includes("Kapitalbeteiligung"), r.id);
  }
  for (const id of ["buergschaftsbank-sachsen", "mbg-sachsen"])
    assert.equal(atlas.profile(id).seats?.value, "Dresden", id);
  assert.equal(link("sv-sachsen-leben", "mbg-sachsen").bp, 493);
});

test("Die SC-Kapitalbeteiligungsgesellschaft verbindet zwei Sparkassen", () => {
  assert.equal(
    link("sparkasse-chemnitz", "sc-kapitalbeteiligungsgesellschaft").bp,
    8024,
  );
  assert.equal(
    link("sparkasse-mittelsachsen", "sc-kapitalbeteiligungsgesellschaft").bp,
    1976,
  );
});

test("Sachsen ist nur im aktuellen Stand und als teilweise erfasst geführt", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "sn");
  assert.ok(
    region?.coverage.some((c) => /12 von 12 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "erzgebirgssparkasse"),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
