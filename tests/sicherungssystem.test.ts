import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";

const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
const relationship = (from: string, to: string) =>
  atlas.graph.relationships.find((r) => r.source === from && r.target === to)!;
const settlors = (id: string, kind: string) =>
  atlas.graph.relationships
    .filter((r) => r.target === id && r.kind === kind)
    .map((r) => r.source)
    .sort();
const fides = ["alpha", "beta", "gamma", "delta"];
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

test("Vom Sicherungssystem führt der Weg über die Fonds und die FIDES-Gesellschaften bis Helaba und NORD/LB, mit Fundstelle", () => {
  for (const [fund, trustee, bank, share] of [
    ["sparkassenstuetzungsfonds", "alpha", "helaba", 411],
    ["sicherungsreserve", "beta", "helaba", 411],
    ["sparkassenstuetzungsfonds", "gamma", "nordlb", 1189],
    ["sicherungsreserve", "delta", "nordlb", 1189],
  ] as const) {
    assert.equal(atlas.profile(fund).kind, "Unselbstständige Einheit");
    const steps = [
      relationship("sicherungssystem", fund),
      relationship(fund, trustee),
      relationship(trustee, bank),
    ];
    assert.deepEqual(
      steps.map((r) => r.kinds[0]),
      ["Organisatorische Zuordnung", "Treuhand", "Trägerschaft"],
    );
    assert.equal(steps[2].bp, share);
    for (const r of steps.slice(0, 2)) {
      const { roles, note } = atlas.relationship(r.id);
      assert.ok(note);
      for (const proof of roles[0].evidence) {
        assert.ok(proof.location && proof.extract);
        assert.ok(source(proof.source).url.startsWith("https://"));
      }
    }
  }
  const carrier = relationship("dsgv-ev", "sicherungssystem");
  assert.equal(carrier.kind, "Organisatorische Zuordnung");
  const proof = atlas.relationship(carrier.id).roles[0].evidence[0];
  assert.equal(proof.location, "§ 1 Abs. 1, S. 10");
  assert.match(proof.extract, /ist Rechtsträger/);
});

test("Jeder der elf Regionalverbände führt seinen eigenen Fonds, die Treuhand beginnt am Fonds", () => {
  assert.deepEqual(
    settlors("sparkassenstuetzungsfonds", "Organisatorische Zuordnung"),
    [...associations, "sicherungssystem"].sort(),
  );
  for (const a of associations) {
    const { note } = atlas.relationship(
      relationship(a, "sparkassenstuetzungsfonds").id,
    );
    assert.match(note!.value!, /eigenen Sparkassen-Teilfonds mit zwei/);
  }
  assert.match(
    atlas.profile("sparkassenstuetzungsfonds").function!.value!,
    /kein gemeinsamer Fonds/,
  );
  for (const [trustee, fund, settlor] of [
    ["alpha", "sparkassenstuetzungsfonds", /Regionalverbände/],
    ["gamma", "sparkassenstuetzungsfonds", /Regionalverbände/],
    ["beta", "sicherungsreserve", /DSGV e\.V\./],
    ["delta", "sicherungsreserve", /DSGV e\.V\./],
  ] as const) {
    assert.deepEqual(settlors(trustee, "Treuhand"), [fund]);
    const { note } = atlas.relationship(relationship(fund, trustee).id);
    assert.match(note!.value!, settlor);
  }
});

test("Die Fonds ändern keine Kapitalquote und schaffen keine eigene", () => {
  assert.equal(relationship("alpha", "helaba").bp, 411);
  assert.equal(relationship("gamma", "nordlb").bp, 1189);
  assert.equal(relationship("svn", "nordlb").bp, 888);
  assert.equal(atlas.capitalNet("dsgv-ev").stakes.length, 0);
  for (const id of fides) assert.ok(!relationship("dsgv-ev", id));
});

test("Alle vier FIDES-Gesellschaften stehen mit dem DSGV e.V. als Anteilseigner im Profil", () => {
  for (const id of fides) {
    const { function: role } = atlas.profile(id);
    assert.match(role!.value!, /DSGV e\.V\./);
    assert.ok(role!.evidence.some((e) => e.source === "dsgv-ja-2025"));
  }
});
