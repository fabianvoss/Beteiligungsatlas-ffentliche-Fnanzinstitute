import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import universe from "../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };

const chain = [
  ["stadt-norden", "zv-sparkasse-aurich-norden", "Mitgliedschaft"],
  ["landkreis-aurich", "zv-sparkasse-aurich-norden", "Mitgliedschaft"],
  ["zv-sparkasse-aurich-norden", "sparkasse-aurich-norden", "Trägerschaft"],
  ["sparkasse-aurich-norden", "svn", "Mitgliedschaft"],
  ["zv-sparkasse-aurich-norden", "svn", "Mitgliedschaft"],
] as const;

const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Von der Stadt Norden führt ein belegter Weg über den Zweckverband zur Sparkasse", () => {
  for (const [source, target, kind] of chain) {
    const r = link(source, target);
    assert.deepEqual(r.kinds, [kind]);
    assert.ok(r.open, "Offene Punkte: " + r.id);
    const proofs = r.roles[0].evidence;
    assert.ok(proofs.length, r.id);
    for (const proof of proofs) {
      assert.ok(proof.location && proof.extract, r.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
  }
  assert.equal(atlas.search("Ostfriesische Sparkasse")[0]?.kind, "Bank");
  assert.equal(
    atlas.search("Sparkassenzweckverband Aurich")[0]?.kind,
    "Verband",
  );
  assert.equal(atlas.profile("stadt-norden").kind, "Kommune");
  assert.deepEqual(
    atlas.profile("sparkasse-aurich-norden").holders.map((r) => r.source),
    ["zv-sparkasse-aurich-norden"],
  );
});

test("Mitgliedschaft, Trägerschaft und Beteiligungsverhältnis im Verband ergeben keine Kapitalquote", () => {
  for (const [source, target] of chain) {
    const r = link(source, target);
    assert.equal(r.bp, null);
    assert.equal(r.cents, null);
    assert.equal(r.quote, undefined);
    assert.equal(r.capitalParticipation, undefined);
  }
  for (const id of ["sparkasse-aurich-norden", "zv-sparkasse-aurich-norden"])
    assert.equal(atlas.profile(id).structure.rows.length, 0);
});

test("Der Widerspruch im Beteiligungsbericht bleibt sichtbar und die Rechtsform der Sparkasse offen", () => {
  const norden = link("stadt-norden", "zv-sparkasse-aurich-norden");
  assert.match(norden.open ?? "", /Stadt Emden/);
  assert.ok(norden.context.some((p) => p.extract.includes("Stadt Emden")));
  assert.equal(atlas.profile("sparkasse-aurich-norden").form?.value, null);
});

test("Der niedersächsische Bestand ist gegen die benannte Grundgesamtheit als teilweise erfasst ausgewiesen", () => {
  assert.equal(universe.asOf, atlas.asOf);
  const names = universe.entries.map((e) => e.name);
  assert.equal(new Set(names).size, names.length);
  // 36 Zeilen mit Verbandskürzel SVN und die Weser-Elbe Sparkasse (HSGV/SVN)
  assert.equal(universe.entries.length, 37);
  const covered = universe.entries.filter((e) => e.status === "erfasst");
  assert.deepEqual(
    covered.map((e) => e.id),
    ["sparkasse-aurich-norden"],
  );
  assert.ok(universe.deviations.some((d) => d.name.includes("Burgdorf")));
  for (const id of universe.sources)
    assert.ok(
      atlas.sources.some((s) => s.id === id),
      id,
    );
  const row = regionalOverview!.regions
    .find((r) => r.id === "ni")!
    .coverage.find((c) => c.group === "Sparkassen und kommunale Träger");
  assert.equal(row?.status, "teilweise erfasst");
  assert.match(row?.universe ?? "", /37/);
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "stadt-norden"),
    false,
  );
});
