import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";
import data from "../data/versicherer-lbs-2025-12-31.json" with { type: "json" };

const incoming = (target: string) =>
  atlas.graph.relationships.filter((r) => r.target === target);
const r = (source: string, target: string) => {
  const edges = incoming(target).filter((e) => e.source === source);
  assert.equal(edges.length, 1, source + " → " + target);
  return atlas.relationship(edges[0].id);
};
const capital = (id: string) => atlas.profile(id).capital?.value;
const roster = (target: string) =>
  Object.fromEntries(incoming(target).map((e) => [e.source, e.bp]));

test("Bundesabgleich: alle neuen Institutionen eindeutig, acht VöV-Gruppen und fünf LBS", () => {
  const ids = atlas.graph.institutions.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  const pairs = atlas.graph.relationships.map(
    (e) => e.source + " → " + e.target,
  );
  assert.equal(new Set(pairs).size, pairs.length);
  assert.equal(data.institutions.length, 30);
  assert.equal(data.relationships.length, 77);
  for (const i of data.institutions) {
    assert.equal(ids.filter((id) => id === i.id).length, 1, i.id);
    assert.ok(
      !reference.graph.institutions.some((old) => old.id === i.id),
      i.id,
    );
  }
  for (const id of [
    "bgv",
    "vkb",
    "provinzial-holding",
    "sv-holding-stuttgart",
    "landschaftliche-brandkasse-hannover",
    "sv-holding-dresden",
    "oevb-sach",
    "ostfriesische-brandkasse",
  ])
    assert.ok(ids.includes(id), id);
  for (const id of [
    "lbs-nordwest",
    "lbs-sued",
    "lbs-nordost",
    "lbs-saar",
    "lbs-hessen-thueringen",
  ])
    assert.ok(ids.includes(id), id);
  for (const id of [
    "provinzial-holding",
    "sv-holding-stuttgart",
    "bgv-versicherung",
    "badische-rechtsschutzversicherung",
    "andsafe",
    "gvv-kommunalversicherung",
    "gvv-direktversicherung",
    "sv-rueckversicherung",
    "neue-leben-leben",
    "neue-leben-unfall",
    "sparkassen-pensionskasse",
  ])
    assert.equal(atlas.profile(id).kind, "Versicherer", id);
  for (const id of ["provinzial-next", "consal", "s-pensionsmanagement"])
    assert.equal(atlas.profile(id).kind, "Gesellschaft", id);
});

test("LBS NordOst, NordWest und Süd: unmittelbare Beträge und Träger getrennt", () => {
  assert.deepEqual(roster("lbs-nordost"), {
    osv: 6650,
    sgvsh: 1930,
    "haspa-finanzholding": 1420,
  });
  assert.equal(capital("lbs-nordost"), 5129395000n);
  assert.deepEqual(roster("lbs-nordwest"), {
    rsgv: 3360,
    svwl: 3360,
    svn: 1443,
    nordlb: 1443,
    bsk1818: 394,
  });
  assert.equal(
    incoming("lbs-nordwest").reduce(
      (sum, e) => sum + (atlas.relationship(e.id).cents ?? 0n),
      0n,
    ),
    52083333200n,
  );
  assert.equal(r("rsgv", "lbs-nordwest").cents, 17500000000n);
  assert.equal(r("svn", "lbs-nordwest").cents, 7516666600n);
  assert.equal(r("bsk1818", "lbs-nordwest").cents, 2050000000n);
  assert.equal(capital("lbs-sued"), 50000000000n);
  assert.equal(r("svbw", "lbs-sued").cents, 25593750000n);
  assert.equal(
    r("lbs-beteiligungsgesellschaft", "lbs-sued").cents,
    20750000000n,
  );
  assert.equal(r("svrp", "lbs-sued").cents, 3656250000n);
  assert.deepEqual(r("svb", "lbs-sued").kinds, ["Trägerschaft"]);
  assert.equal(r("svb", "lbs-sued").bp, null);
  assert.equal(
    r("sparkasse-mittelfranken-sued", "lbs-beteiligungsgesellschaft").bp,
    null,
  );
  assert.deepEqual(r("helaba", "lbs-hessen-thueringen").kinds, [
    "Organisatorische Zuordnung",
  ]);
  assert.deepEqual(r("saarlb", "lbs-saar").kinds, [
    "Organisatorische Zuordnung",
  ]);
});

test("ÖRAG alle sieben direkte Aktionäre, Provinzial aktive Holding und neue Zwischenstufe", () => {
  assert.deepEqual(roster("oerag"), {
    "oesa-feuer": 50,
    "ostfriesische-brandkasse": 50,
    "sv-leben": 1700,
    "vkb-rechtsschutz-service": 2510,
    "provinzial-next": 5560,
    "gvv-kommunalversicherung": 80,
    "sv-sachsen-allgemeine": 50,
  });
  assert.equal(capital("oerag"), 644220000n);
  assert.deepEqual(roster("deutsche-assistance-versicherung"), {
    oerag: 10000,
  });
  assert.deepEqual(roster("provinzial-holding"), {
    sgvsh: 1028,
    "provinzial-rheinland-holding": 4450,
    "westfaelisch-lippische-vermoegensverwaltung": 2302,
    svwl: 2220,
  });
  assert.equal(capital("provinzial-holding"), 28828828800n);
  assert.equal(
    r("westfaelisch-lippische-vermoegensverwaltung", "provinzial-holding")
      .cents,
    6636521700n,
  );
  for (const id of [
    "andsafe",
    "sparkassen-direktversicherung",
    "protect-versicherung",
  ])
    assert.deepEqual(roster(id), { "provinzial-next": 10000 });
  assert.equal(
    r("provinzial-versicherung", "lippische-landesbrandversicherung").bp,
    8990,
  );
  assert.equal(
    r("provinzial-holding", "lippische-landesbrandversicherung").bp,
    1010,
  );
  assert.equal(r("vkb", "consal").combined?.value, "ungeklärt");
  assert.equal(r("provinzial-holding", "consal").combined, undefined);
});

test("VöV Haftung ist keine Kapitalquote; Deutsche Rück hat belegten Teilbestand", () => {
  const members = incoming("voev-rueck");
  assert.equal(members.length, 28);
  for (const e of members) {
    assert.deepEqual(e.kinds, ["Mitgliedschaft"], e.id);
    assert.equal(e.bp, null, e.id);
    assert.equal(atlas.relationship(e.id).cents, null, e.id);
  }
  assert.equal(capital("voev-rueck"), undefined);
  assert.equal(capital("deutsche-rueck"), 2500000000n);
  assert.equal(
    incoming("deutsche-rueck").reduce((s, e) => s + (e.bp ?? 0), 0),
    9635,
  );
  assert.deepEqual(roster("deutsche-rueck-schweiz"), {
    "deutsche-rueck": 7125,
    "vhv-holding": 2375,
    "oberoesterreichische-versicherung": 500,
  });
});

test("VBG-Quoten nur am Stichtag, alle 81 direkte Sparkassenhalter", () => {
  const owners = incoming("vbg");
  assert.equal(owners.length, 81);
  assert.equal(owners.filter((e) => e.bp !== null).length, 19);
  assert.equal(
    owners.reduce((s, e) => s + (e.bp ?? 0), 0),
    1633,
  );
  assert.equal(r("stadtsparkasse-muenchen", "vbg").bp, null);
  assert.deepEqual(
    r("stadtsparkasse-muenchen", "vbg")
      .context.filter((e) => e.extract.includes("7,79"))
      .map((e) => e.asOf)
      .sort(),
    ["2025-06-30", "2026-06-30"],
  );
  assert.match(
    r("sparkasse-mittelfranken-sued", "vbg")
      .context.map((e) => e.extract)
      .join(" "),
    /2,261/,
  );
  assert.match(
    r("sparkasse-regensburg", "vbg")
      .context.map((e) => e.extract)
      .join(" "),
    /2,019/,
  );
});

test("Versicherer und Altersversorgung: unmittelbare Ketten, keine Gruppenrestanteile", () => {
  assert.equal(r("bgv", "bgv-versicherung").bp, 9970);
  assert.equal(r("bgv", "badische-rechtsschutzversicherung").bp, 10000);
  assert.equal(r("stadt-karlsruhe", "bgv").cents, 3235000n);
  assert.equal(
    r("gvv-kommunalversicherung", "gvv-direktversicherung").bp,
    10000,
  );
  assert.equal(r("sv-holding-stuttgart", "sv-rueckversicherung").bp, 10000);
  assert.equal(r("sv-leben", "sv-kapitalanlage-beteiligung").bp, 10000);
  assert.equal(r("neue-leben-holding", "neue-leben-leben").bp, 10000);
  assert.equal(r("neue-leben-holding", "neue-leben-unfall").bp, 10000);
  assert.equal(
    r("hdi-deutschland-bancassurance", "neue-leben-holding").bp,
    null,
  );
  assert.equal(incoming("neue-leben-pensionskasse").length, 8);
  assert.equal(capital("neue-leben-pensionskasse"), 1425000000n);
  assert.deepEqual(roster("sparkassen-pensionskasse"), {
    "s-pensionsmanagement": 10000,
  });
  assert.deepEqual(roster("s-pensionsmanagement"), {
    "bav-beteiligung-oeffentliche-versicherer": 5000,
    dekabank: 5000,
  });
  assert.deepEqual(roster("bav-beteiligung-oeffentliche-versicherer"), {
    "provinzial-holding": 2780,
    "provinzial-lebensversicherung": 760,
    "sv-kapitalanlage-beteiligung": 1920,
    "sv-sachsen-leben": 260,
    "feuersozietaet-bb": 80,
  });
});
