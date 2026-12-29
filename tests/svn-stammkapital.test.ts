import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference } from "../src/model.ts";

/** Anteil am Stammkapital des SVN zum 31.12.2025 in Basispunkten. */
const quotes: Record<string, number> = {
  "sparkasse-hannover": 1666,
  "sparkasse-osnabrueck": 656,
  "sparkasse-celle-gifhorn-wolfsburg": 559,
  "kreissparkasse-diepholz": 372,
  "sparkasse-goettingen": 354,
  "sparkasse-harburg-buxtehude": 311,
  "sparkasse-rotenburg-osterholz": 288,
  "sparkasse-hameln-weserbergland": 277,
  "sparkasse-emsland": 258,
  "sparkasse-nienburg": 221,
  "kreissparkasse-verden": 214,
  "weser-elbe-sparkasse": 181,
  "kreissparkasse-nordhorn": 156,
  "sparkasse-stade-altes-land": 143,
  "kreissparkasse-northeim": 139,
  "sparkasse-osterode": 138,
  "kreissparkasse-bersenbrueck": 122,
  "kreissparkasse-melle": 122,
  "kreissparkasse-stade": 111,
  "kreissparkasse-walsrode": 110,
  "sparkasse-einbeck": 58,
  "stadtsparkasse-bad-pyrmont": 55,
  "stadtsparkasse-burgdorf": 38,
  "stadtsparkasse-barsinghausen": 35,
};
/** Beteiligung zum Stichtag belegt, Höhe offen. */
const unquantified = "landessparkasse-oldenburg";
const open = [
  "sparkasse-hildesheim-goslar-peine",
  "sparkasse-duderstadt",
  "sparkasse-lueneburg",
  "sparkasse-leerwittmund",
  "sparkasse-aurich-norden",
  "sparkasse-schaumburg",
  "sparkasse-uelzen-luechow-dannenberg",
  "kreissparkasse-soltau",
  "stadtsparkasse-cuxhaven",
  "sparkasse-wilhelmshaven",
  "sparkasse-emden",
  "sparkasse-scheessel",
];
const link = (source: string, target: string) => {
  const r = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(r, source + " → " + target);
  return atlas.relationship(r.id);
};
const totals = (id: string) =>
  Object.fromEntries(
    atlas
      .capitalNet(id)
      .stakes.map((s) => [
        s.source + " > " + s.target,
        s.share.total.bp ?? s.share.total.state,
      ]),
  );

test("Die veröffentlichten Anteile stehen als Kapitalquote neben der Mitgliedschaft", () => {
  assert.equal(Object.keys(quotes).length + 1 + open.length, 37);
  for (const [bank, bp] of Object.entries(quotes)) {
    const r = link(bank, "svn");
    assert.equal(r.bp, bp, bank);
    assert.equal(r.quotePrecision, 1, bank);
    assert.equal(r.associationShare, undefined, bank);
    assert.deepEqual(r.kinds, ["Mitgliedschaft", "Kapitalbeteiligung"]);
    const [proof, ...more] = r.quote!.evidence;
    assert.equal(more.length, 0, bank);
    assert.match(proof.location, /PDF-S\. \d+/, bank);
    assert.match(proof.extract, /am Stammkapital/, bank);
    assert.ok(
      proof.extract.includes(
        String(Math.floor(bp / 100)) +
          (bank === "sparkasse-rotenburg-osterholz" ? "." : ",") +
          String(bp % 100).padStart(2, "0"),
      ),
      bank,
    );
    const source = atlas.sources.find((s) => s.id === proof.source)!;
    assert.match(source.title, /2025/, bank);
  }
});

test("Ohne veröffentlichte Zahl zum Stichtag bleibt der Anteil offen", () => {
  const known = link(unquantified, "svn");
  assert.deepEqual(known.kinds, ["Mitgliedschaft", "Kapitalbeteiligung"]);
  assert.equal(known.bp, null);
  for (const bank of open) {
    const r = link(bank, "svn");
    assert.deepEqual(r.kinds, ["Mitgliedschaft"], bank);
    assert.equal(r.bp, null, bank);
    assert.match(r.open!, /zum 31\.12\.2025 ist offen/, bank);
  }
  // Ältere Werte stehen als Hinweis da und zählen nicht.
  for (const [bank, value] of [
    [unquantified, "8,08"],
    ["sparkasse-hildesheim-goslar-peine", "8,87"],
    ["sparkasse-duderstadt", "0,61"],
  ])
    assert.ok(link(bank, "svn").note?.value?.includes(value), bank);
  assert.equal(
    link("sparkasse-hildesheim-goslar-peine", "svn").note?.evidence[0].asOf,
    "2023-12-31",
  );
});

test("Der SVN zeigt die erfasste Verteilung, der Rest bleibt offen", () => {
  const { structure } = atlas.profile("svn");
  assert.equal(structure.status, "teilweise");
  assert.equal(structure.complete, false);
  assert.equal(structure.quoteTotal, null);
  assert.equal(structure.rows.length, 25);
  assert.equal(
    structure.rows.reduce((sum, r) => sum + (r.bp ?? 0), 0),
    6584,
  );
  assert.equal(reference.profile("svn").structure.status, "entfällt");
});

test("Beim SVN stehen seine Sparkassen, nicht deren Kommunen", () => {
  const owners = atlas
    .capitalNet("svn")
    .stakes.filter((s) => s.target === "svn");
  assert.deepEqual(
    owners.map((s) => s.source).sort(),
    [...Object.keys(quotes), unquantified].sort(),
  );
  for (const s of owners)
    assert.equal(s.share.total.bp, quotes[s.source] ?? null, s.source);
  assert.deepEqual(atlas.capitalNet("svn").skipped, {
    above: [],
    below: [
      "siz",
      "consal",
      "deutsche-assistance-service",
      "assistance-partner",
    ],
  });
  assert.equal(totals("svn")["svn > nordlb"], 888);
});

/** Where the SVN itself holds capital, the only places the net shows behind it. */
const holdings = [
  "lbs-nordwest",
  "nordlb",
  "oevb-leben",
  "oevb-sach",
  "oldenburgische-landesbrandkasse",
  "ostfriesische-brandkasse",
  "provinzial-leben-hannover",
  "siz-service", // über SIZ, dessen Anteil offen bleibt
];
const targets = (id: string) =>
  atlas
    .capitalNet(id)
    .stakes.filter((s) => s.source === id)
    .map((s) => s.target)
    .sort();

test("Eine Sparkasse erreicht über den SVN nur dessen eigene Beteiligungen", () => {
  const net = totals("sparkasse-hannover");
  assert.equal(net["region-hannover > sparkasse-hannover"], 10000);
  assert.equal(net["sparkasse-hannover > svn"], 1666);
  assert.equal(net["sparkasse-hannover > nordlb"], 148);
  assert.equal(net["sparkasse-hannover > provinzial-leben-hannover"], 167);
  assert.equal(
    net["sparkasse-hannover > oldenburgische-landesbrandkasse"],
    167,
  );
  assert.equal(net["sparkasse-hannover > ostfriesische-brandkasse"], 417);
  assert.deepEqual(
    targets("sparkasse-hannover"),
    [...holdings, "svn", "neue-leben-pensionskasse", "nsl-leasing-kg"].sort(),
  );
  assert.equal(
    atlas.relationship("sparkasse-hannover-neue-leben-pensionskasse").bp,
    null,
  );
  // Die neuen eigenen bzw. mittelbaren Beteiligungen haben getrennte Nachweise.
  assert.equal(
    atlas.capitalShare("sparkasse-hannover", "nsl-leasing-kg").direct.bp,
    5230,
  );
  assert.equal(
    atlas.capitalShare("sparkasse-hannover", "siz-service").total.state,
    "offen",
  );
  // The value counts every way behind the SVN, also over the NORD/LB.
  assert.equal(
    net["sparkasse-hannover > lbs-nordwest"],
    atlas.capitalShare("sparkasse-hannover", "lbs-nordwest").total.bp,
  );
});

test("Eine Kommune erreicht sie über ihre Sparkassen", () => {
  const net = totals("landkreis-osnabrueck");
  // 1,22 % + 1,22 % + die Hälfte von 6,56 %
  assert.equal(net["landkreis-osnabrueck > svn"], 572);
  assert.equal(net["landkreis-osnabrueck > nordlb"], 51);
  assert.equal(
    atlas.capitalShare("landkreis-osnabrueck", "siz-service").total.state,
    "offen",
  );
  assert.deepEqual(
    targets("landkreis-osnabrueck"),
    [
      ...holdings,
      "svn",
      "kreissparkasse-bersenbrueck",
      "kreissparkasse-melle",
      "sparkasse-osnabrueck",
    ].sort(),
  );
});

test("Was das Netz hinter dem SVN auslässt, nennen Profil und Berechnung", () => {
  const listed = atlas
    .capitalChains("sparkasse-hannover")
    .investments.map((p) => p.id);
  for (const id of ["deutsche-rueck", "nordlb-luxembourg"]) {
    assert.ok(!targets("sparkasse-hannover").includes(id), id);
    assert.ok(listed.includes(id), id);
  }
  // Nominale Haftung bei der VöV Rück erzeugt keine mittelbare Kapitalbeteiligung.
  assert.ok(!listed.includes("voev-rueck"));
  assert.ok(!targets("svn").includes("voev-rueck"));
});

test("Von der Kommune über Zweckverband, Sparkasse und SVN bis zur NORD/LB", () => {
  const share = atlas.capitalShare("landkreis-emsland", "nordlb");
  assert.equal(share.total.state, "berechnet");
  assert.equal(share.total.bp, 20);
  assert.equal(share.total.exact, false);
  assert.deepEqual(share.open, []);
  assert.equal(share.paths.length, 1);
  assert.deepEqual(
    share.paths[0].steps.map((s) => [
      s.source,
      s.target,
      s.basis,
      s.share.bp,
      s.input,
    ]),
    [
      [
        "landkreis-emsland",
        "zv-sparkasse-emsland",
        "Verbandsanteil",
        8800,
        "festgelegt",
      ],
      [
        "zv-sparkasse-emsland",
        "sparkasse-emsland",
        "Alleinige Trägerschaft",
        10000,
        "festgelegt",
      ],
      [
        "sparkasse-emsland",
        "svn",
        "Kapitalquote",
        258,
        "veröffentlichte Quote",
      ],
      ["svn", "nordlb", "Kapitalquote", 888, "Betrag"],
    ],
  );
});
