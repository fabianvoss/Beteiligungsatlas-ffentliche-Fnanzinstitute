import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";

const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
const relationship = (from: string, to: string) =>
  atlas.graph.relationships.find((r) => r.source === from && r.target === to)!;
/** The Sparkassen- und Giroverbände that carry a Sparkassenstützungsfonds. */
const associations = [
  "hsgv",
  "osv",
  "rsgv",
  "sgvht",
  "sgvsh",
  "svb",
  "svbw",
  "svn",
  "svrp",
  "svsaar",
  "svwl",
];

test("Vom Sicherungssystem führt der Weg über den DSGV e.V. und FIDES Delta zur NORD/LB und zur Fundstelle", () => {
  const unit = atlas.profile("sicherungssystem");
  assert.equal(unit.kind, "Unselbstständige Einheit");

  const carrier = relationship("dsgv-ev", "sicherungssystem");
  assert.equal(carrier.kind, "Organisatorische Zuordnung");
  const proof = atlas.relationship(carrier.id).roles[0].evidence[0];
  assert.equal(proof.location, "§ 1 Abs. 1, S. 10");
  assert.match(proof.extract, /ist Rechtsträger/);
  assert.match(source(proof.source).url, /^https:\/\/www\.dsgv\.de\//);

  assert.equal(relationship("dsgv-ev", "delta").kind, "Treuhand");
  assert.equal(relationship("delta", "nordlb").bp, 1189);
  assert.equal(relationship("dsgv-ev", "beta").kind, "Treuhand");
  assert.equal(relationship("beta", "helaba").bp, 411);
});

test("Für Alpha und Gamma sind die elf Regionalverbände Treugeber, ohne eigene Quote", () => {
  for (const [trustee, bank] of [
    ["alpha", "helaba"],
    ["gamma", "nordlb"],
  ]) {
    const settlors = atlas.graph.relationships.filter(
      (r) => r.target === trustee,
    );
    assert.deepEqual(settlors.map((r) => r.source).sort(), associations);
    for (const r of settlors) {
      assert.equal(r.kind, "Treuhand");
      assert.equal(r.bp, null);
      const { roles, open } = atlas.relationship(r.id);
      // The trust and the fund that the Verband carries are proven separately.
      assert.ok(roles[0].evidence.length >= 2);
      assert.match(open!, /nennen die Regionalverbände gemeinsam/);
    }
    assert.ok(relationship(trustee, bank).bp);
  }
});

test("Die Treuhand ändert keine Kapitalquote und schafft keine eigene", () => {
  assert.equal(relationship("alpha", "helaba").bp, 411);
  assert.equal(relationship("gamma", "nordlb").bp, 1189);
  assert.equal(relationship("svn", "nordlb").bp, 888);
  for (const settlor of ["dsgv-ev", ...associations])
    for (const trustee of ["alpha", "beta", "gamma", "delta"]) {
      const edge = relationship(settlor, trustee);
      if (edge) assert.ok(!edge.kinds.includes("Kapitalbeteiligung"));
    }
  assert.equal(atlas.capitalNet("dsgv-ev").stakes.length, 0);
});

test("Alle vier FIDES-Gesellschaften stehen mit dem DSGV e.V. als Anteilseigner im Profil", () => {
  for (const id of ["alpha", "beta", "gamma", "delta"]) {
    const { function: role } = atlas.profile(id);
    assert.match(role!.value!, /DSGV e\.V\./);
    assert.ok(role!.evidence.some((e) => e.source === "dsgv-ja-2025"));
  }
});
