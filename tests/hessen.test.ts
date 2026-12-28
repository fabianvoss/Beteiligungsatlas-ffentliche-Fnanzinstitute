import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import { loadSparkassenUniverse } from "../src/sparkassen.ts";
import data from "../data/hessen-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-hessen-2025-12-31.json" with { type: "json" };
import thueringen from "../data/universe/sparkassen-thueringen-2025-12-31.json" with { type: "json" };

const area = {
  association: "sgvht",
  region: "Hessen",
  elsewhere: thueringen.entries.map(({ id }) => id),
};
const ids = universe.entries.map(({ id }) => id);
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
const quoted = (target: string) =>
  Object.fromEntries(
    ids.flatMap((id) => {
      const r = atlas.graph.relationships.find(
        (x) => x.source === id && x.target === target,
      );
      return r?.bp ? [[id, r.bp]] : [];
    }),
  );

test("Die Grundgesamtheit der 31 Sparkassen ist vollständig abgeglichen", () => {
  const result = loadSparkassenUniverse(atlas, universe, area);
  assert.equal(result.expected, 31);
  assert.equal(result.found, 31);
  assert.deepEqual(result.missing, []);
  // The SGVHT has members in two Länder: together they are all its Sparkassen.
  assert.throws(
    () => loadSparkassenUniverse(atlas, universe, { ...area, elsewhere: [] }),
    /fehlen in der Grundgesamtheit/,
  );
});

test("Jede Sparkasse hat einen belegten Träger und einen Sitz", () => {
  for (const id of ids) {
    const holders = atlas.profile(id).holders;
    assert.ok(holders.length, id);
    for (const { id: relation } of holders)
      for (const proof of atlas.relationship(relation).roles[0].evidence)
        assert.ok(proof.location && proof.extract, relation);
    const record = data.institutions.find((i) => i.id === id);
    assert.ok(record?.seats?.evidence.length, id);
  }
});

test("Die Frankfurter Sparkasse gehört der Helaba, die Naspa einem Zweckverband", () => {
  assert.deepEqual(holdersOf("frankfurter-sparkasse"), ["helaba"]);
  const owner = link("helaba", "frankfurter-sparkasse");
  assert.equal(owner.bp, 10000);
  assert.ok(owner.kinds.includes("Kapitalbeteiligung"));
  assert.deepEqual(holdersOf("nassauische-sparkasse"), ["zv-nassau"]);
  assert.equal(
    atlas.graph.relationships.filter((r) => r.target === "zv-nassau").length,
    8,
  );
});

test("Darmstadt und Dieburg haben 2025 denselben Träger, sind aber zwei Sparkassen", () => {
  for (const id of ["sparkasse-darmstadt", "sparkasse-dieburg"])
    assert.deepEqual(holdersOf(id), ["zv-darmstadt-dieburg"]);
});

test("Verbandsanteile stehen nur, wo der Schlüssel Überschuss oder Vermögen verteilt", () => {
  const shares = data.relationships.filter(
    (r) => "associationShare" in r && r.associationShare,
  );
  assert.equal(
    shares.filter((r) => r.target === "zv-marburg-biedenkopf").length,
    6,
  );
  assert.equal(shares.length, 6);
  const marburg = link("landkreis-marburg-biedenkopf", "zv-marburg-biedenkopf")
    .associationShare?.value;
  assert.equal(
    Number(marburg!.numerator) / Number(marburg!.denominator),
    0.708,
  );
  // Voting rights and liability alone are no share.
  for (const [member, zv] of [
    ["stadt-wiesbaden", "zv-nassau"],
    ["stadt-kassel", "zv-kassel"],
    ["lahn-dill-kreis", "zv-dillenburg"],
    ["landkreis-darmstadt-dieburg", "zv-darmstadt-dieburg"],
    // Named only in one member's report, without the statutes.
    ["stadt-neu-isenburg", "zv-langen-seligenstadt"],
    ["landkreis-offenbach", "zv-langen-seligenstadt"],
  ]) {
    const r = link(member, zv);
    assert.ok(r.kinds.includes("Mitgliedschaft"), r.id);
    assert.equal(r.associationShare, undefined, r.id);
    assert.ok(r.open, r.id);
  }
});

test("Die HTSD hält Anteile am Marktservice, ihre Quote bleibt im Konflikt offen", () => {
  const stake = link("htsd", "sparkassen-marktservice");
  assert.ok(stake.kinds.includes("Kapitalbeteiligung"));
  assert.equal(stake.bp, null);
  assert.ok(stake.quote?.conflict);
  // The scheme of January 2026 is no proof for the Stichtag: no line, only a
  // pending entry in the profile with the scheme as context.
  const owner = atlas.relationship("sgvht-htsd");
  assert.deepEqual(owner.kinds, []);
  assert.equal(owner.bp, null);
  assert.match(owner.open ?? "", /nicht belegt/);
  assert.deepEqual(
    atlas.profile("htsd").pending.map((r) => r.id),
    ["sgvht-htsd"],
  );
});

test("Sieben Sparkassen nennen ihren Anteil an SGVHT und HTSB zum Stichtag", () => {
  assert.deepEqual(quoted("sgvht"), {
    "frankfurter-sparkasse": 1554,
    "nassauische-sparkasse": 1040,
    "sparkasse-hanau": 304,
    "staedtische-sparkasse-offenbach": 158,
    "kreissparkasse-limburg": 117,
    "kreissparkasse-weilburg": 90,
    "sparkasse-gruenberg": 28,
  });
  assert.deepEqual(quoted("htsb"), {
    "frankfurter-sparkasse": 1549,
    "nassauische-sparkasse": 1040,
    "sparkasse-hanau": 302,
    "staedtische-sparkasse-offenbach": 161,
    "kreissparkasse-limburg": 116,
    "kreissparkasse-weilburg": 90,
    "sparkasse-gruenberg": 26,
  });
});

test("WIBank und LBS sind Teile der Helaba ohne eigenes Kapital", () => {
  for (const id of ["wibank", "lbs-hessen-thueringen"]) {
    assert.equal(atlas.profile(id).kind, "Unselbstständige Einheit");
    assert.ok(link("helaba", id).kinds.includes("Organisatorische Zuordnung"));
    assert.equal(atlas.profile(id).structure.rows.length, 0);
  }
  assert.equal(link("helaba", "buergschaftsbank-hessen").bp, 2103);
  assert.equal(link("helaba", "mbg-hessen").bp, 3252);
});

test("Banktöchter der Helaba: Quote der Holding belegt, die Stufe darunter offen", () => {
  assert.equal(link("helaba", "fbg-holding").bp, 10000);
  for (const id of ["fbg-deutschland", "fbg-schweiz"]) {
    const r = link("fbg-holding", id);
    assert.equal(r.bp, null, id);
    assert.match(r.open ?? "", /nicht belegt/);
  }
});

test("S-International Mittelhessen und Marktservice verbinden Sparkassen", () => {
  assert.equal(
    atlas.profile("s-international-mittelhessen").structure.rows.length,
    10,
  );
  assert.equal(link("helaba", "sparkassen-marktservice").bp, 4000);
  assert.equal(link("sparkasse-darmstadt", "sparkassen-marktservice").bp, 1000);
  // The Land swaps two rows; the holder itself and the Helaba agree on 10 %.
  const owned = link("frankfurter-sparkasse", "sparkassen-marktservice");
  assert.equal(owned.bp, 1000);
  assert.match(
    owned.note?.value ?? "",
    /Beteiligungsbericht 2025 des Landes Hessen/,
  );
});

test("Den Anteil an der neue leben Pensionskasse hält die Frankfurter Sparkasse, nicht die Helaba", () => {
  assert.equal(
    atlas.graph.relationships.some(
      (r) => r.source === "helaba" && r.target === "neue-leben-pensionskasse",
    ),
    false,
  );
  assert.equal(
    link("frankfurter-sparkasse", "neue-leben-pensionskasse").bp,
    320,
  );
  assert.equal(
    link("nassauische-sparkasse", "neue-leben-pensionskasse").bp,
    470,
  );
});

test("Hessen ist nur im aktuellen Stand und als teilweise erfasst geführt", () => {
  const region = regionalOverview?.regions.find((r) => r.id === "he");
  assert.ok(
    region?.coverage.some((c) => /31 von 31 Sparkassen/.test(c.reason)),
  );
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "nassauische-sparkasse"),
    false,
  );
  assert.ok(data.sources.every((s) => s.retrieved <= data.updated));
});
