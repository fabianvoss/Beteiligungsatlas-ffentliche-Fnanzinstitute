import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/schleswig-holstein-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-schleswig-holstein-2025-12-31.json" with { type: "json" };

const area = { association: "sgvsh", region: "Schleswig-Holstein" };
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

test("Vom Kreis führt ein belegter Weg über den Zweckverband zur Sparkasse und zum SGVSH", () => {
  for (const [source, target, kind] of [
    ["kreis-ostholstein", "zv-sparkasse-holstein", "Mitgliedschaft"],
    ["zv-sparkasse-holstein", "sparkasse-holstein", "Trägerschaft"],
    ["zv-sparkasse-holstein", "sgvsh", "Mitgliedschaft"],
  ]) {
    const r = link(source, target);
    assert.ok(r.kinds.includes(kind as never), r.id);
    const proofs = r.roles[0].evidence;
    assert.ok(proofs.length, r.id);
    for (const proof of proofs) {
      assert.ok(proof.location && proof.extract, r.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
  }
  assert.equal(link("sparkasse-holstein", "sgvsh").bp, 1613);
});

test("Die Einzelanteile am Stammkapital des SGVSH ergeben 100 %", () => {
  const quotes = atlas.graph.relationships.filter(
    (r) => r.target === "sgvsh" && r.bp !== null,
  );
  assert.equal(quotes.length, 11);
  assert.equal(
    quotes.reduce((total, r) => total + r.bp!, 0),
    10000,
  );
});

test("Am Stammkapital der Sparkasse Südholstein hält der SGVSH einen Anteil", () => {
  assert.equal(
    link("zv-sparkasse-suedholstein", "sparkasse-suedholstein").cents,
    2000000000n,
  );
  assert.equal(link("sgvsh", "sparkasse-suedholstein").cents, 490000000n);
  assert.deepEqual(
    atlas.profile("sparkasse-suedholstein").holders.map((r) => r.source),
    ["zv-sparkasse-suedholstein"],
  );
});

test("Freie Sparkassen zeigen ihre Aktionäre und keinen Träger", () => {
  for (const [id, owners] of [
    [
      "sparkasse-zu-luebeck",
      ["gemeinnuetzige-sparkassenstiftung-luebeck", "haspa-finanzholding"],
    ],
    [
      "bordesholmer-sparkasse",
      ["wirtschaftsverein-bordesholmer-sparkasse", "haspa-finanzholding"],
    ],
  ] as const) {
    assert.deepEqual(atlas.profile(id).holders, []);
    assert.deepEqual(
      atlas
        .profile(id)
        .structure.rows.map((r) => r.source)
        .sort(),
      [...owners].sort(),
    );
  }
  assert.equal(
    link("haspa-finanzholding", "sparkasse-mittelholstein").bp,
    4990,
  );
  assert.match(
    link("wirtschaftsverein-bordesholmer-sparkasse", "bordesholmer-sparkasse")
      .open ?? "",
    /zwei Wirtschaftsvereine/,
  );
});

test("IB.SH und die Kieler Provinzial-Versicherer sind angebunden", () => {
  assert.equal(link("sh", "ibsh").cents, 10000000000n);
  assert.equal(link("sgvsh", "provinzial-holding").bp, 1028);
  for (const id of [
    "provinzial-nord-brandkasse",
    "provinzial-lebensversicherung",
  ]) {
    assert.equal(atlas.profile(id).kind, "Versicherer");
    assert.equal(link("provinzial-holding", id).bp, 10000);
  }
});

test("An der Bürgschaftsbank sind Land, SGVSH und Haspa beteiligt", () => {
  const bank = "buergschaftsbank-schleswig-holstein";
  assert.equal(link("sh", bank).cents, 114900000n);
  assert.equal(link("sgvsh", bank).bp, 2058);
  assert.equal(link("haspa", bank).bp, 718);
  assert.equal(atlas.profile(bank).structure.rows.length, 3);
});

test("Die MBG verbindet IB.SH, Bürgschaftsbank und SGVSH", () => {
  const mbg = "mbg-schleswig-holstein";
  assert.equal(link("ibsh", mbg).bp, 2501);
  assert.equal(link("buergschaftsbank-schleswig-holstein", mbg).bp, 1010);
  assert.equal(link("sgvsh", mbg).bp, null);
});

test("Nachgeordnete Zweckverbände nennen Zahl und Fundstelle ihrer Kommunen", () => {
  for (const [id, count] of [
    ["zv-sparkasse-hennstedt-wesselburen", /53 Gemeinden/],
    ["zv-verbandssparkasse-meldorf", /43 verschiedene Namen/],
  ] as const) {
    const profile = atlas.profile(id);
    assert.match(profile.context[0].location, count);
  }
});

test("Holstein und Südholstein sind an den Hamburger Förderinstituten beteiligt", () => {
  for (const [source, target] of [
    ["sparkasse-holstein", "buergschaftsbank-hamburg"],
    ["sparkasse-suedholstein", "buergschaftsbank-hamburg"],
    ["sparkasse-holstein", "mbg-hamburg"],
  ])
    assert.equal(link(source, target).bp, null, source + " → " + target);
});

test("Ungesicherte Angaben bleiben als offene Punkte sichtbar", () => {
  assert.equal(
    link("stadt-kiel", "zv-foerde-sparkasse").associationShare?.value,
    null,
  );
  assert.match(link("stadt-kiel", "zv-foerde-sparkasse").open ?? "", /offen/);
  for (const id of ["kreis-ploen", "stadt-preetz"]) {
    const r = link(id, "zv-sparkasse-kreis-ploen");
    assert.equal(r.associationShare, undefined);
    assert.match(r.open ?? "", /nur die Haftung/);
  }
});

test("Schleswig-Holstein ist im Länderabgleich und nur im aktuellen Stand erfasst", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "sh");
  assert.ok(
    region?.coverage.some((c) => /11 von 11 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "sparkasse-holstein"),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
