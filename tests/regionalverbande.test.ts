import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import universe from "../data/universe/landesbanken-regionalverbaende-2025-12-31.json" with { type: "json" };

test("Die ehemalige Landesbank Berlin behält nach der Umfirmierung ihre Identität und ihr Grundkapital", () => {
  assert.equal(atlas.search("Landesbank Berlin AG")[0]?.id, "bsk1818");
  assert.equal(atlas.search("Sparkassenverband Berlin")[0]?.id, "bsk1818");
  const profile = atlas.profile("bsk1818");
  assert.equal(profile.name, "BSK 1818 AG");
  assert.equal(profile.structure.basisLabel, "Grundkapital");
  assert.equal(profile.structure.total, 120000000000n);
  assert.equal(profile.structure.rows.length, 1);
  assert.equal(profile.structure.rows[0].source, "bsk1818-holding");
  assert.equal(profile.structure.rows[0].bp, 10000);
  assert.ok(
    profile.structure.rows[0].capital?.evidence.some((proof) =>
      proof.location.includes("Konzernverbund"),
    ),
  );
  assert.equal(
    atlas.profile("berliner-sparkasse").holders[0]?.source,
    "bsk1818",
  );
});

test("Die BSK-Holding hat einen belegten Alleingesellschafter bei offenem Kapitalbetrag", () => {
  const { rows, base, total } = atlas.profile("bsk1818-holding").structure;
  assert.equal(base, null);
  assert.equal(total, null);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, "seg");
  assert.equal(rows[0].bp, 10000);
  assert.equal(rows[0].cents, null);
  assert.ok(
    rows[0].quote?.evidence.some((proof) =>
      proof.location.includes("C.1 Rahmenbedingungen"),
    ),
  );
  assert.match(rows[0].open ?? "", /nicht beziffert/);
});

test("Die benannte Grundgesamtheit ist zum Stichtag ohne doppelte Verbandsidentitäten auffindbar", () => {
  const [banks, associations] = universe.groups;
  assert.equal(universe.asOf, atlas.asOf);
  assert.equal(universe.checked, "2026-12-21");
  assert.equal(banks.entries.length, 5);
  assert.equal(associations.entries.length, 12);
  assert.deepEqual(banks.missing, []);
  assert.deepEqual(associations.missing, []);
  const berlin = banks.boundaries.find((entry) => entry.id === "bsk1818");
  assert.equal(berlin?.status, "erfasst");
  assert.ok(
    banks.boundaries.some(
      (entry) =>
        entry.name.includes("DekaBank") &&
        entry.status === "abgegrenzt" &&
        entry.reason,
    ),
  );
  assert.ok(
    associations.boundaries.some(
      (entry) =>
        entry.id === "bsk1818" &&
        entry.reason.includes("kein eigener Rechtsträger"),
    ),
  );
  for (const group of universe.groups) {
    assert.equal(
      new Set(group.entries.map((entry) => entry.id)).size,
      group.entries.length,
    );
    for (const source of group.sources)
      assert.ok(atlas.sources.some((item) => item.id === source));
    for (const { id, status } of group.entries) {
      assert.equal(status, "erfasst");
      assert.equal(
        atlas.graph.institutions.filter((item) => item.id === id).length,
        1,
      );
    }
  }
  for (const { id } of associations.entries) {
    const membership = atlas
      .profile(id)
      .institutionalConnections.find(
        (edge) =>
          edge.target === "dsgv-ev" && edge.role?.value === "Mitgliedschaft",
      );
    assert.ok(membership, id);
    assert.equal(membership.bp, null);
    assert.match(membership.note?.value ?? "", /Regionalverbandsfunktion für/);
    assert.ok(
      membership.role?.evidence.every(
        (proof) =>
          proof.location &&
          atlas.sources.some((source) => source.id === proof.source),
      ),
    );
  }
  assert.equal(
    atlas.search("Hanseatischer Sparkassen- und Giroverband")[0].id,
    "hsgv",
  );
  assert.equal(atlas.profile("hsgv").seats?.value, "Hamburg");
  assert.equal(atlas.profile("svrp").seats?.value, "Mainz");
  assert.equal(atlas.profile("sgvsh").seats?.value, "Kiel");
  assert.equal(
    atlas.graph.institutions.filter((i) => i.id === "bsk1818").length,
    1,
  );
});

test("Die Komplementärstellung der Regionalverbandsgesellschaft ist als eigenständige Beziehung belegt", () => {
  const link = atlas.relationship("regionalverbandsgesellschaft-seg");
  assert.equal(link.kind, "Komplementärstellung");
  assert.equal(link.source, "regionalverbandsgesellschaft");
  assert.equal(link.target, "seg");
  assert.equal(link.bp, null);
  assert.ok(
    link.role?.evidence.some((proof) =>
      proof.location.includes("Konzernverbund"),
    ),
  );
});

test("Die beiden Aktiengesellschaften haben Grundkapital; die Berliner Rollen und HSGV-Beteiligung sind einzeln belegt", () => {
  for (const id of ["bsk1818-holding", "lbbw-berlin-beteiligungs-ag"]) {
    const p = atlas.profile(id);
    assert.equal(p.structure.basisLabel, "Grundkapital");
    assert.ok(p.capitalBasis?.evidence.length);
  }
  const berlin = atlas.relationship("bsk1818-berliner-sparkasse");
  assert.deepEqual(berlin.kinds, [
    "Trägerschaft",
    "Organisatorische Zuordnung",
  ]);
  assert.equal(berlin.roles[1].evidence[0].source, "bsk-satzung");
  const hsgv = atlas
    .profile("hsgv")
    .investments.find((r) => r.target === "regionalverbandsgesellschaft");
  assert.equal(hsgv?.kind, "Kapitalbeteiligung");
  assert.equal(hsgv?.bp, null);
  assert.ok(
    hsgv?.capitalParticipation?.evidence.some((e) => e.asOf === atlas.asOf),
  );
  for (const { id } of universe.groups[1].entries) {
    const coverage = atlas.coverage.filter((c) => c.institutions?.includes(id));
    assert.ok(
      coverage.some(
        (c) =>
          c.relationship === "Institutionen und Zuständigkeit" &&
          c.status === "geprüft",
      ),
      id,
    );
    assert.ok(
      coverage.some(
        (c) =>
          c.relationship === "Mitgliedschaft im DSGV e.V." &&
          c.status === "geprüft",
      ),
      id,
    );
    assert.ok(
      coverage.some(
        (c) =>
          c.relationship ===
            "Mitgliedssparkassen und weitere Kapitalbeteiligungen" &&
          c.status === "teilweise erfasst",
      ),
      id,
    );
  }
});
