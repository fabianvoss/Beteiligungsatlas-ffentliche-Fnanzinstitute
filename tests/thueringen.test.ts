import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/thueringen-2025-12-31.json" with { type: "json" };
import sachsen from "../data/sachsen-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-thueringen-2025-12-31.json" with { type: "json" };
import hessen from "../data/universe/sparkassen-hessen-2025-12-31.json" with { type: "json" };
// Select the relevant researched source package, independently of the model under test.
const badenWuerttemberg = existsSync(
  new URL("../data/baden-wuerttemberg-2025-12-31.json", import.meta.url),
);
const versichererLbs = existsSync(
  new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
);

const ownersOf = (id: string) =>
  atlas
    .profile(id)
    .structure.rows.map((r) => r.source)
    .sort();

const area = {
  association: "sgvht",
  region: "Thüringen",
  elsewhere: hessen.entries.map(({ id }) => id),
};
const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};
const holdersOf = (id: string) =>
  atlas
    .profile(id)
    .holders.map((r) => r.source)
    .sort();

test("Die Grundgesamtheit der 16 Sparkassen ist vollständig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 16);
  assert.equal(result.found, 16);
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
    assert.ok(link(id!, "sgvht").kinds.includes("Mitgliedschaft"), id);
  }
});

test("Zweckverbände und zwei unmittelbare Träger sind unterschieden", () => {
  assert.deepEqual(holdersOf("sparkasse-mittelthueringen"), [
    "zv-sparkasse-mittelthueringen",
  ]);
  assert.deepEqual(holdersOf("sparkasse-gera-greiz"), [
    "landkreis-greiz",
    "stadt-gera",
  ]);
  // The Satzung of the Zweckverband is missing, liability alone is no share.
  for (const member of ["landkreis-schmalkalden-meiningen", "stadt-suhl"]) {
    const r = link(member, "zv-sparkasse-rhoen-rennsteig");
    assert.ok(r.kinds.includes("Mitgliedschaft"), r.id);
    assert.equal(r.associationShare, undefined, r.id);
    assert.match(r.open ?? "", /nicht belegt/);
  }
});

test("Anteile am SGVHT stehen nur, wo sie zum Stichtag belegt sind", () => {
  assert.equal(link("sparkasse-mittelthueringen", "sgvht").bp, 259);
  // Jahresabschluss 2025; the former 0,71 came from the report for 2022.
  assert.equal(link("kreissparkasse-gotha", "sgvht").bp, 79);
  assert.equal(link("sparkasse-gera-greiz", "sgvht").bp, 176);
  assert.equal(link("kreissparkasse-hildburghausen", "sgvht").bp, 29);
  // The list of SGVHT shares is closed: every other Sparkasse stays open.
  assert.deepEqual(
    universe.entries
      .filter(({ id }) => link(id!, "sgvht").bp !== null)
      .map(({ id }) => id)
      .sort(),
    [
      "kreissparkasse-gotha",
      "kreissparkasse-hildburghausen",
      "sparkasse-gera-greiz",
      "sparkasse-mittelthueringen",
      "sparkasse-sonneberg",
      "sparkasse-unstrut-hainich",
    ],
  );
});

test("Fünf Thüringer Sparkassen halten Anteile an der HTSB, die Helaba nur mittelbar", () => {
  assert.equal(link("sparkasse-mittelthueringen", "htsb").bp, 138);
  assert.equal(link("sparkasse-gera-greiz", "htsb").bp, 209);
  const thueringen = new Set(universe.entries.map(({ id }) => id));
  assert.equal(ownersOf("htsb").filter((id) => thueringen.has(id)).length, 5);
  assert.ok(!ownersOf("htsb").includes("helaba"));
});

test("Aufbaubank, Bürgschaftsbank, MBG und SV Versicherung hängen im Netz", () => {
  assert.deepEqual(holdersOf("thueringer-aufbaubank"), ["th"]);
  assert.ok(link("th", "thueringer-aufbaubank").cents);
  for (const source of ["helaba", "thueringer-aufbaubank"]) {
    link(source, "buergschaftsbank-thueringen");
    link(source, "mbg-thueringen");
  }
  assert.equal(
    link("thueringer-aufbaubank", "buergschaftsbank-thueringen").bp,
    790,
  );
  assert.equal(link("thueringer-aufbaubank", "mbg-thueringen").bp, 520);
  assert.equal(link("helaba", "buergschaftsbank-thueringen").bp, 3150);
  assert.equal(link("helaba", "mbg-thueringen").bp, 3856);
  // The Land Hessen report 2025 names the SV Leben share on the whole capital.
  assert.equal(link("sv-leben", "mbg-thueringen").bp, 411);
  // The Aufbaubank states its share on the capital without own shares.
  assert.match(
    link("thueringer-aufbaubank", "mbg-thueringen").note?.value ?? "",
    /Nettokapital/,
  );
  // No source read names this share.
  const unnamed = link("buergschaftsbank-thueringen", "mbg-thueringen");
  assert.equal(unnamed.bp, null);
  assert.match(unnamed.open ?? "", /in keiner gelesenen Unterlage/);
  assert.equal(link("sgvht", "sv-holding-stuttgart").bp, 3303);
  const building = link("sv-holding-stuttgart", "sv-gebaeude");
  assert.ok(building.kinds.includes("Kapitalbeteiligung"));
  if (badenWuerttemberg) {
    // SV Gebäude GB 2025 PDF-S.61 vs SV Holding GB 2025 PDF-S.57:
    // 9.502.638/9.502.641 shares contradict both printed percentages.
    assert.equal(building.bp, null);
    assert.match(building.note?.value ?? "", /9\.502\.638\/9\.502\.641 Aktien/);
    assert.match(building.open ?? "", /Keine Rundung auf 100 %/);
  } else {
    assert.equal(building.bp, 9999);
  }
  // One company, one record: it lives in the Sachsen file.
  const holding = sachsen.institutions.find(
    (i) => i.id === "sv-holding-stuttgart",
  );
  assert.equal(holding?.structure, "vollständig");
  assert.equal(
    data.institutions.some((i) => i.id.startsWith("sv-holding")),
    false,
  );
});

test("Consal und Private Equity Thüringen verbinden untersuchte Institute", () => {
  assert.deepEqual(ownersOf("consal"), [
    ...(versichererLbs ? ["bgv"] : []), // BGV GB 2025 PDF-S.35: 0.5%.
    "ostfriesische-brandkasse",
    "provinzial-holding",
    "sv-leben",
    "sv-sachsen-allgemeine",
    "vkb",
  ]);
  assert.equal(link("sv-leben", "consal").bp, 1118);
  if (versichererLbs) assert.equal(link("bgv", "consal").bp, 50);
  assert.deepEqual(ownersOf("private-equity-thueringen"), [
    "helaba",
    "sv-leben",
    "thueringer-aufbaubank",
  ]);
});

test("Thüringen ist nur im aktuellen Stand und als teilweise erfasst geführt", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "th");
  assert.ok(
    region?.coverage.some((c) => /16 von 16 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some(
      (i) => i.id === "sparkasse-mittelthueringen",
    ),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
