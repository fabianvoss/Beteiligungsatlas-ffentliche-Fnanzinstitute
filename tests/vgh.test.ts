import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";

const vgh = [
  "landschaftliche-brandkasse-hannover",
  "provinzial-leben-hannover",
  "provinzial-kranken-hannover",
  "provinzial-pensionskasse-hannover",
];
const lbk = vgh[0];
const landschaften = [
  "calenberg-grubenhagensche-landschaft",
  "emslaendische-landschaft",
  "hildesheimsche-landschaft",
  "hoya-diepholzsche-landschaft",
  "landschaft-bremen-verden",
  "lueneburgische-landschaft",
  "osnabrueckische-landschaft",
];

test("Die Marke VGH führt zu vier getrennten Rechtsträgern", () => {
  for (const term of ["VGH", "VGH Versicherungen"]) {
    const found = atlas.search(term).slice(0, 4);
    assert.deepEqual(found.map((i) => i.id).sort(), [...vgh].sort(), term);
  }
  assert.equal(atlas.search("ÖVB")[0]?.id, lbk);
});

test("Träger der Brandkasse sind sieben Landschaften ohne Quote", () => {
  const { holders, structure } = atlas.profile(lbk);
  assert.deepEqual(holders.map((r) => r.source).sort(), landschaften);
  assert.ok(holders.every((r) => r.bp === null && !r.soleHolder));
  assert.equal(structure.rows.length, 0);
});

test("Ein Verbindungspfad führt bis zur Quelle", () => {
  // Brandkasse 60 % an der Holding, die die Provinzial Kranken ganz hält.
  const share = atlas.capitalShare(lbk, "provinzial-kranken-hannover");
  assert.equal(share.direct.state, "nicht erfasst");
  assert.equal(share.total.bp, 6000);
  const [path] = share.paths;
  assert.deepEqual(
    path.steps.map((s) => [s.source, s.target, s.share.bp]),
    [
      [lbk, "ao-beteiligungsgesellschaft", 6000],
      ["ao-beteiligungsgesellschaft", "provinzial-kranken-hannover", 10000],
    ],
  );
  const proof = atlas.relationship(path.steps[1].id).quote!.evidence[0];
  assert.match(proof.extract, /hundertprozentige Töchter/);
  const source = atlas.sources.find((s) => s.id === proof.source);
  assert.match(source!.url, /^https:\/\/www\.vgh\.de\/.*VGH-PK-GB-2025/);
});

test("Die Trägerkapitalanteile der öffentlich-rechtlichen Versicherer sind Kapitalquoten", () => {
  const rows = (id: string) =>
    atlas
      .profile(id)
      .structure.rows.map((r) => [r.source, r.bp])
      .sort();
  assert.deepEqual(rows("provinzial-leben-hannover"), [
    [lbk, 9000],
    ["svn", 1000],
  ]);
  assert.deepEqual(rows("oldenburgische-landesbrandkasse"), [
    [lbk, 8000],
    ["ni", 1000],
    ["svn", 1000],
  ]);
  assert.deepEqual(rows("oeffentliche-leben-oldenburg"), [
    ["ni", 1000],
    ["oldenburgische-landesbrandkasse", 9000],
  ]);
  assert.deepEqual(rows("ostfriesische-brandkasse"), [
    [lbk, 2500],
    ["ostfriesische-landschaft", 5000],
    ["svn", 2500],
  ]);
});

test("Durchgerechnete Konzernquoten stehen nicht als unmittelbare Anteile im Bestand", () => {
  const direct = (target: string) =>
    atlas.graph.relationships.some(
      (r) => r.source === lbk && r.target === target,
    );
  for (const target of [
    "provinzial-kranken-hannover",
    "alte-oldenburger-kranken",
    "oeffentliche-leben-oldenburg",
    "deutsche-rueck",
  ])
    assert.equal(direct(target), false, target);
  assert.equal(
    atlas.capitalShare(lbk, "oeffentliche-leben-oldenburg").total.bp,
    7200,
  );
});

test("Die Deutsche Rück verbindet Brandkasse und Ostfriesische Brandkasse", () => {
  assert.deepEqual(
    atlas
      .profile("deutsche-rueck")
      .structure.rows.map((r) => [r.source, r.bp])
      .sort(),
    [
      ["bayerischer-versicherungsverband", 2510],
      ["bgv", 250],
      ["norddeutsche-gesellschaft-vermoegensanlagen", 2000],
      ["ostfriesische-brandkasse", 115],
      ["provinzial-holding", 2510],
      // Geschäftsbericht 2025 of the SV Holding, shares held by its subsidiary.
      ["sv-gebaeude", 2000],
      ["sv-sachsen-allgemeine", 250],
    ],
  );
});

test("Die ÖRAG verbindet ÖSA Feuer und Ostfriesische Brandkasse", () => {
  assert.deepEqual(
    atlas
      .profile("oerag")
      .structure.rows.map((r) => [r.source, r.bp])
      .sort(),
    [
      ["gvv-kommunalversicherung", 80],
      ["oesa-feuer", 50],
      ["ostfriesische-brandkasse", 50],
      ["provinzial-next", 5560],
      // Geschäftsbericht 2025 of the SV Holding, shares held by its subsidiary.
      ["sv-leben", 1700],
      ["sv-sachsen-allgemeine", 50],
      ["vkb-rechtsschutz-service", 2510],
    ],
  );
});

test("VöV Rück: nicht eingefordertes Stammkapital belegt Haftung, keine Vermögensquote", () => {
  const rows = atlas.profile("voev-rueck").structure.rows;
  assert.equal(rows.length, 0);
  const r = atlas.relationship("oldenburgische-landesbrandkasse-voev-rueck");
  assert.deepEqual(r.kinds, ["Mitgliedschaft"]);
  assert.match(r.note?.value ?? "", /331.760 EUR/);
  assert.equal(r.cents, null);
  assert.equal(
    atlas.capitalShare("oldenburgische-landesbrandkasse", "voev-rueck").direct
      .bp,
    null,
  );
});

test("Die Oldenburger Anteile stützen sich auf die am Stichtag geltende Satzung", () => {
  assert.ok(!atlas.sources.some((s) => s.id === "oevo-satzungen-2022"));
  const [, proof] = atlas.relationship(
    "oldenburgische-landesbrandkasse-oeffentliche-leben-oldenburg",
  ).quote!.evidence;
  assert.equal(proof.source, "oevo-satzungen-2022-05");
});
