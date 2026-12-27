import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import universe from "../data/universe/sparkassen-saarland-2025-12-31.json" with { type: "json" };

const area = { association: "svsaar", region: "Saarland" };
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Sechs Sparkassen: Grundgesamtheit, unmittelbare Träger und Mitgliedschaft", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 6);
  assert.equal(result.found, 6);
  assert.deepEqual(result.missing, []);
  for (const { id } of universe.entries) {
    const holders = atlas.profile(id!).holders;
    assert.equal(holders.length, 1, id);
    assert.ok(atlas.relationship(holders[0].id).roles[0].evidence.length);
    assert.ok(link(id!, "svsaar").kinds.includes("Mitgliedschaft"));
    assert.ok(link(id!, "svsaar").kinds.includes("Kapitalbeteiligung"));
    assert.equal(link(id!, "svsaar").bp, null);
  }
});

test("Zwei Sparkassenzweckverbände haben fünf belegte Verbandsanteile", () => {
  for (const [member, zv, numerator, denominator] of [
    ["regionalverband-saarbruecken", "zv-sparkasse-saarbruecken", 187n, 400n],
    ["stadt-saarbruecken", "zv-sparkasse-saarbruecken", 187n, 400n],
    ["stadt-voelklingen", "zv-sparkasse-saarbruecken", 13n, 200n],
    ["landkreis-neunkirchen", "zv-sparkasse-neunkirchen", 2n, 3n],
    ["stadt-neunkirchen", "zv-sparkasse-neunkirchen", 1n, 3n],
  ] as const) {
    const r = link(member, zv);
    assert.ok(r.kinds.includes("Mitgliedschaft"));
    assert.equal(r.associationShare?.value?.numerator, numerator);
    assert.equal(r.associationShare?.value?.denominator, denominator);
  }
  assert.equal(
    atlas.profile("sparkasse-saarbruecken").holders[0].source,
    "zv-sparkasse-saarbruecken",
  );
  assert.equal(
    atlas.profile("sparkasse-neunkirchen").holders[0].source,
    "zv-sparkasse-neunkirchen",
  );
});

test("Förderbank SIKB und Feuerversicherung sind eingebunden, LBS ist keine eigene Gesellschaft", () => {
  assert.equal(link("sl", "sikb").bp, 6700);
  assert.equal(link("saarlb", "sikb").bp, 1300);
  assert.equal(link("vkb", "saarland-feuerversicherung").bp, 10000);
  assert.ok(
    link("saarlb", "lbs-saar").kinds.includes("Organisatorische Zuordnung"),
  );
  assert.equal(atlas.profile("lbs-saar").kind, "Unselbstständige Einheit");
  assert.ok(
    regionalOverview?.regions
      .find((r) => r.id === "sl")
      ?.coverage.some((c) => /6 von 6 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "sparkasse-saarbruecken"),
    false,
  );
});

test("Saarländische Sparkassen und Verband halten Anteile an VBG/VKB", () => {
  assert.equal(link("svsaar", "vkb").bp, 28);
  assert.equal(link("vbg", "vkb").bp, 8392);
  assert.equal(link("sparkasse-neunkirchen", "vbg").bp, 17);
  assert.equal(link("kreissparkasse-saarlouis", "vbg").bp, 41);
  assert.equal(link("kreissparkasse-saarpfalz", "vbg").bp, 26);
  assert.ok(
    link("sparkasse-saarbruecken", "vbg").kinds.includes("Kapitalbeteiligung"),
  );
  assert.equal(link("sparkasse-saarbruecken", "vbg").bp, null);
  assert.equal(atlas.profile("vkb").structure.rows.length, 4);
});

test("Gemeinsame Fördergesellschaften stehen mit belegten und offenen Kapitalanteilen im Netz", () => {
  assert.equal(link("sikb", "sparkassen-sikb-beteiligung").bp, 4000);
  assert.equal(
    atlas.profile("sparkassen-sikb-beteiligung").structure.rows.length,
    9,
  );
  assert.equal(link("saarlb", "kbg-saarland").bp, 3300);
  assert.ok(
    link("svsaar", "buergschaftsbank-saarland").kinds.includes(
      "Kapitalbeteiligung",
    ),
  );
  assert.ok(
    link("sikb", "buergschaftsbank-saarland").kinds.includes(
      "Kapitalbeteiligung",
    ),
  );
});

test("Gemeinsame S-International Saar Pfalz und SWG: nur belegte Stichtagsquoten", () => {
  assert.equal(link("saarlb", "s-international-saar-pfalz").bp, 3400);
  assert.equal(link("helaba", "s-international-saar-pfalz").bp, 819);
  assert.equal(link("ksk-kusel", "s-international-saar-pfalz").bp, 447);
  assert.equal(
    link("sparkasse-saarbruecken", "s-international-saar-pfalz").bp,
    null,
  );
  assert.equal(link("saarlb", "swg-saarland").bp, 3000);
  assert.equal(
    atlas.graph.relationships.some(
      (r) =>
        r.source === "sparkasse-saarbruecken" && r.target === "swg-saarland",
    ),
    false,
  );
});

test("qards: gemeinsame Verbundbeziehungen, keine undatierte Quote", () => {
  for (const id of ["sparkassenfoerderungsgesellschaft-saar", "sgvsh", "osv"]) {
    const r = link(id, "qards");
    assert.ok(r.kinds.includes("Kapitalbeteiligung"));
    assert.equal(r.bp, null);
  }
  assert.equal(
    atlas.graph.relationships.some(
      (r) =>
        r.source === "svsaar" &&
        r.target === "sparkassenfoerderungsgesellschaft-saar",
    ),
    false,
  );
  assert.ok(link("svb", "vkb").kinds.includes("Trägerschaft"));
});
