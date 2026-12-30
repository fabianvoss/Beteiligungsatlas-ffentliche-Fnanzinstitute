import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import universe from "../data/universe/sparkassen-bremen-hamburg-2025-12-31.json" with { type: "json" };
// Select the relevant researched source package, independently of the model under test.
const versichererLbs = existsSync(
  new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
);
const verbundunternehmen = existsSync(
  new URL("../data/verbundunternehmen-2025-12-31.json", import.meta.url),
);

const incoming = (id: string) =>
  atlas.graph.relationships.filter((r) => r.target === id);
const holders = (id: string) =>
  incoming(id)
    .map((r) => [r.source, r.bp])
    .sort();

/** The last step of a path, down to the sentence in the source. */
function proof(id: string) {
  const relationship = atlas.relationship(id)!;
  const evidence = relationship.quote?.evidence.length
    ? relationship.quote.evidence
    : relationship.roles[0].evidence;
  const source = atlas.sources.find((s) => s.id === evidence[0].source);
  assert.ok(source, id);
  assert.match(source.url, /^https:/);
  return evidence[0];
}

test("Alle Sparkassen mit Sitz in Hamburg und Bremen stehen im Netz", () => {
  assert.equal(universe.entries.length, 4);
  for (const entry of universe.entries) {
    assert.equal(entry.status, "erfasst", entry.name);
    assert.ok(incoming(entry.id).length, entry.name);
    assert.ok(
      atlas.graph.relationships.some(
        (r) => r.source === entry.id && ["hsgv", "svn"].includes(r.target),
      ),
      "Verband: " + entry.name,
    );
  }
});

test("Hamburg: Die Eigentümerkette der Haspa endet bei der Finanzholding", () => {
  assert.deepEqual(holders("haspa"), [["haspa-finanzholding", 10000]]);
  assert.deepEqual(holders("haspa-finanzholding"), []);
  assert.match(proof("haspa-finanzholding-haspa").extract, /100 Prozent/);
});

test("Die Finanzholding der Haspa hält Anteile an drei Sparkassen in Schleswig-Holstein", () => {
  // Schleswig-Holstein records the other owners beside the HASPA Finanzholding.
  assert.deepEqual(holders("sparkasse-mittelholstein"), [
    ["haspa-finanzholding", 4990],
    ["stadt-buedelsdorf", 510],
    ["stadt-rendsburg", 120],
    ["stadtwerke-rendsburg", 10],
    ["stiftung-spar-und-leih-kasse-rendsburg", 1490],
    ["zv-sparkasse-hennstedt-wesselburen", 2030],
    ["zv-sparkasse-mittelholstein", 170],
  ]);
  assert.deepEqual(holders("sparkasse-zu-luebeck"), [
    ["gemeinnuetzige-sparkassenstiftung-luebeck", 7400],
    ["haspa-finanzholding", 2600],
  ]);
  assert.deepEqual(holders("bordesholmer-sparkasse"), [
    ["haspa-finanzholding", 1500],
    ["wirtschaftsverein-bordesholmer-sparkasse", 8500],
  ]);
});

test("Bremen: Vom Träger führt ein Weg zur Sparkasse und zur Fundstelle", () => {
  assert.deepEqual(holders("sparkasse-bremen"), [
    ["finanzholding-sparkasse-bremen", 10000],
  ]);
  assert.deepEqual(holders("finanzholding-sparkasse-bremen"), [
    ["stadtgemeinde-bremen", null],
  ]);
  assert.match(
    proof("stadtgemeinde-bremen-finanzholding-sparkasse-bremen").extract,
    /Stadtgemeinde Bremen/,
  );
});

test("Die Förderbanken haben Rechtsform und Träger", () => {
  assert.deepEqual(holders("ifb-hamburg"), [["hh", 10000]]);
  assert.match(proof("hh-ifb-hamburg").extract, /Anstaltsträgerin/);
  assert.deepEqual(holders("bremer-aufbau-bank"), [["wfb-bremen", 10000]]);
  assert.deepEqual(holders("wfb-bremen"), [
    ["hb", 9227],
    ["stadt-bremerhaven", 78],
    ["stadtgemeinde-bremen", 695],
  ]);
  for (const id of ["ifb-hamburg", "bremer-aufbau-bank"])
    assert.ok(atlas.profile(id).form?.value, id);
});

test("Die HSGV-Anteile sind nur für die freien Sparkassen veröffentlicht", () => {
  assert.deepEqual(holders("hsgv"), [
    ["finanzholding-sparkasse-bremen", null],
    ["haspa", 7487],
    ["haspa-finanzholding", null],
    ["sparkasse-bremen", 2060],
    ["weser-elbe-sparkasse", null],
    ["zv-weser-elbe-sparkasse", null],
  ]);
});

test("Die Hamburger Feuerkasse führt zum Provinzial Konzern", () => {
  assert.deepEqual(holders("hamburger-feuerkasse"), [
    ["provinzial-versicherung", 10000],
  ]);
  assert.deepEqual(holders("provinzial-versicherung"), [
    ["provinzial-holding", 10000],
  ]);
});

test("Freie Sparkassen verbinden sich über gemeinsame Gesellschaften", () => {
  assert.deepEqual(holders("neue-leben-holding"), [
    ["haspa-finanzholding", 2320],
    // SFCR 2025 PDF-S.6: 67.5% less one share; no exact bp.
    ...(versichererLbs ? [["hdi-deutschland-bancassurance", null]] : []),
    // Outside the two cities, recorded with Brandenburg.
    ["mbs", 150],
    ["sparkasse-bremen", 780],
  ]);
  assert.deepEqual(holders("neue-leben-pensionskasse"), [
    // Outside the two cities, recorded with Hessen.
    ["frankfurter-sparkasse", 320],
    // Pensionskasse GB 2025 PDF-S.4; KSK Köln GB 2025 PDF-S.73.
    ...(versichererLbs
      ? [
          ["haspa", null],
          ["kreissparkasse-koeln", 637],
        ]
      : []),
    ["nassauische-sparkasse", 470],
    ["neue-leben-holding", 4900],
    ["sparkasse-bremen", 800],
    ...(versichererLbs
      ? [
          ["sparkasse-hannover", null],
          ["stadtsparkasse-duesseldorf", null],
        ]
      : []),
  ]);
  assert.deepEqual(holders("deutsche-factoring-bank"), [
    // Outside the two cities, recorded with Berlin.
    ["bsk1818", 1200],
    // DFB GB 2025, PDF-S.3: general partner and 53% limited partner.
    ...(verbundunternehmen
      ? [
          ["deutsche-factoring-gmbh", null],
          ["deutsche-leasing-kg", 5300],
        ]
      : []),
    ["freie-sparkassen-beteiligungsgesellschaft", 3500],
  ]);
  if (verbundunternehmen) {
    assert.deepEqual(
      atlas.relationship("deutsche-factoring-gmbh-deutsche-factoring-bank")
        .kinds,
      ["Komplementärstellung"],
    );
  }
  if (versichererLbs) {
    assert.match(
      atlas.relationship("hdi-deutschland-bancassurance-neue-leben-holding")
        .open ?? "",
      /67,5 % abzüglich genau einer Aktie/,
    );
  }
  assert.deepEqual(holders("mbg-hamburg"), [
    ["haspa", null],
    ["sparkasse-harburg-buxtehude", null],
    ["sparkasse-holstein", null],
  ]);
});
