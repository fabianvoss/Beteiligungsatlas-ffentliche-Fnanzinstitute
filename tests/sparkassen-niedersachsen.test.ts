import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas, reference, regionalOverview } from "../src/model.ts";
import data from "../data/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import universe from "../data/universe/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };

const chain = [
  ["stadt-norden", "zv-sparkasse-aurich-norden", "Mitgliedschaft"],
  ["landkreis-aurich", "zv-sparkasse-aurich-norden", "Mitgliedschaft"],
  ["zv-sparkasse-aurich-norden", "sparkasse-aurich-norden", "Trägerschaft"],
  ["sparkasse-aurich-norden", "svn", "Mitgliedschaft"],
  ["zv-sparkasse-aurich-norden", "svn", "Mitgliedschaft"],
] as const;

const link = (source: string, target: string) => {
  const found = atlas.graph.relationships.find(
    (r) => r.source === source && r.target === target,
  );
  assert.ok(found, source + " → " + target);
  return atlas.relationship(found.id);
};

test("Von der Stadt Norden führt ein belegter Weg über den Zweckverband zur Sparkasse", () => {
  for (const [source, target, kind] of chain) {
    const r = link(source, target);
    assert.deepEqual(r.kinds, [kind]);
    assert.ok(r.open, "Offene Punkte: " + r.id);
    const proofs = r.roles[0].evidence;
    assert.ok(proofs.length, r.id);
    for (const proof of proofs) {
      assert.ok(proof.location && proof.extract, r.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
  }
  assert.equal(atlas.search("Ostfriesische Sparkasse")[0]?.kind, "Bank");
  assert.equal(
    atlas.search("Sparkassenzweckverband Aurich")[0]?.kind,
    "Verband",
  );
  assert.equal(atlas.profile("stadt-norden").kind, "Kommune");
  assert.deepEqual(
    atlas.profile("sparkasse-aurich-norden").holders.map((r) => r.source),
    ["zv-sparkasse-aurich-norden"],
  );
});

test("Mitgliedschaft, Trägerschaft und Beteiligungsverhältnis im Verband ergeben keine Kapitalquote", () => {
  for (const [source, target] of chain) {
    const r = link(source, target);
    assert.equal(r.bp, null);
    assert.equal(r.cents, null);
    assert.equal(r.quote, undefined);
    assert.equal(r.capitalParticipation, undefined);
  }
  for (const id of ["sparkasse-aurich-norden", "zv-sparkasse-aurich-norden"])
    assert.equal(atlas.profile(id).structure.rows.length, 0);
});

test("Der Widerspruch in den Beteiligungsberichten bleibt sichtbar", () => {
  const norden = link("stadt-norden", "zv-sparkasse-aurich-norden");
  assert.match(norden.open ?? "", /Stadt Emden/);
  assert.equal(
    norden.context.filter((p) => p.extract.includes("Stadt Emden")).length,
    3,
  );
});

test("Rechtsform, Geltung der Verbandsordnung und Änderung der Sparkassensatzung sind belegt", () => {
  const bank = atlas.profile("sparkasse-aurich-norden");
  assert.equal(bank.form?.value, "Anstalt des öffentlichen Rechts");
  assert.ok(bank.form?.evidence.some((p) => p.location.startsWith("§ 3 NSpG")));
  assert.match(
    atlas.profile("zv-sparkasse-aurich-norden").basis?.value ?? "",
    /bis 10\.07\.2026/,
  );
  const satzung = atlas.sources.find((s) => s.id === "spk-aurich-satzung");
  assert.equal(satzung?.published, "2006-11-03");
  assert.equal(satzung?.from, "2006-11-04");
  assert.equal(satzung?.announcement, undefined);
  const traeger = link("zv-sparkasse-aurich-norden", "sparkasse-aurich-norden");
  assert.ok(
    traeger.context.some(
      (p) => p.source === "spk-aurich-satzung-aenderung-2018",
    ),
  );
});

test("Der niedersächsische Bestand ist gegen die benannte Grundgesamtheit als teilweise erfasst ausgewiesen", () => {
  assert.equal(universe.asOf, atlas.asOf);
  const names = universe.entries.map((e) => e.name);
  assert.equal(new Set(names).size, names.length);
  // 36 Zeilen mit Verbandskürzel SVN und die Weser-Elbe Sparkasse (HSGV/SVN)
  assert.equal(universe.entries.length, 37);
  const covered = universe.entries.filter((e) => e.status === "erfasst");
  assert.deepEqual(
    covered.map((e) => e.id),
    [
      "sparkasse-hannover",
      "landessparkasse-oldenburg",
      "sparkasse-hildesheim-goslar-peine",
      "sparkasse-osnabrueck",
      "sparkasse-celle-gifhorn-wolfsburg",
      "kreissparkasse-diepholz",
      "sparkasse-emsland",
      "sparkasse-harburg-buxtehude",
      "weser-elbe-sparkasse",
      "sparkasse-goettingen",
      "sparkasse-rotenburg-osterholz",
      "kreissparkasse-verden",
      "sparkasse-lueneburg",
      "sparkasse-leerwittmund",
      "sparkasse-aurich-norden",
      "sparkasse-schaumburg",
      "sparkasse-uelzen-luechow-dannenberg",
      "sparkasse-hameln-weserbergland",
      "kreissparkasse-nordhorn",
      "kreissparkasse-bersenbrueck",
      "kreissparkasse-stade",
      "sparkasse-nienburg",
      "sparkasse-stade-altes-land",
      "kreissparkasse-walsrode",
      "kreissparkasse-melle",
      "kreissparkasse-northeim",
      "kreissparkasse-soltau",
      "stadtsparkasse-cuxhaven",
      "sparkasse-osterode",
      "sparkasse-wilhelmshaven",
      "sparkasse-emden",
      "sparkasse-scheessel",
      "sparkasse-duderstadt",
      "sparkasse-einbeck",
      "stadtsparkasse-burgdorf",
      "stadtsparkasse-bad-pyrmont",
      "stadtsparkasse-barsinghausen",
    ],
  );
  assert.ok(universe.deviations.some((d) => d.name.includes("Burgdorf")));
  for (const id of universe.sources)
    assert.ok(
      atlas.sources.some((s) => s.id === id),
      id,
    );
  const row = regionalOverview!.regions
    .find((r) => r.id === "ni")!
    .coverage.find((c) => c.group === "Sparkassen und kommunale Träger");
  assert.equal(row?.status, "teilweise erfasst");
  assert.match(row?.universe ?? "", /37/);
  assert.match(row?.universe ?? "", /Harburg-Buxtehude mit Sitz in Hamburg/);
  assert.equal(
    reference.graph.institutions.some((i) => i.id === "stadt-norden"),
    false,
  );
});

test("Niedersachsen erschließt den Referenzfall, und die Einordnung bleibt verständlich und vollständig", () => {
  const ni = regionalOverview!.regions.find((r) => r.id === "ni")!;
  assert.ok(ni.associations.some((a) => a.id === "sparkasse-aurich-norden"));
  assert.match(
    ni.coverage.find((c) => c.group === "Sparkassen und kommunale Träger")!
      .reason,
    /Burgdorf.*01\.01\.2026.*nicht gezielt gesucht/,
  );
  const norden = link("stadt-norden", "zv-sparkasse-aurich-norden");
  assert.equal(norden.associationBp, 1322);
  assert.match(
    norden.associationShare!.evidence[0].extract,
    /Landkreis Aurich 86,78 v\. H\. Stadt Norden 13,22 v\. H\./,
  );
  assert.match(
    norden.open ?? "",
    /^Der Beteiligungsbericht 2026 nennt „Stadt Emden“; laut Verbandsordnung ist die Stadt Norden Mitglied\./,
  );
  assert.doesNotMatch(norden.open ?? "", /Kapitalquote/);
  for (const r of [
    norden,
    link("landkreis-aurich", "zv-sparkasse-aurich-norden"),
    link("zv-sparkasse-aurich-norden", "sparkasse-aurich-norden"),
  ])
    assert.match(r.open ?? "", /ohne Textebene/);
  assert.equal(
    atlas.profile("zv-sparkasse-aurich-norden").short,
    "Zweckverband Aurich-Norden",
  );
});

// Read in the Verbandsordnung or Sparkassensatzung that applied on the Stichtag.
const paket1 = [
  ["kreissparkasse-verden", ["landkreis-verden"], []],
  ["sparkasse-wilhelmshaven", ["stadt-wilhelmshaven"], []],
  ["stadtsparkasse-barsinghausen", ["stadt-barsinghausen"], []],
  [
    "sparkasse-emsland",
    ["zv-sparkasse-emsland"],
    ["landkreis-emsland", "stadt-papenburg"],
  ],
  [
    "sparkasse-leerwittmund",
    ["zv-sparkasse-leerwittmund"],
    ["landkreis-leer", "landkreis-wittmund", "stadt-leer", "stadt-weener"],
  ],
  [
    "sparkasse-scheessel",
    ["zv-sparkasse-scheessel"],
    [
      "gemeinde-bothel",
      "gemeinde-brockel",
      "gemeinde-fintel",
      "gemeinde-helvesiek",
      "gemeinde-hemslingen",
      "gemeinde-lauenbrueck",
      "gemeinde-scheessel",
      "gemeinde-stemmen",
      "gemeinde-vahlde",
      "gemeinde-elsdorf",
      "gemeinde-gyhum",
    ],
  ],
] as const;

const paket2 = [
  ["kreissparkasse-diepholz", ["landkreis-diepholz"], []],
  ["sparkasse-hannover", ["region-hannover"], []],
  [
    "sparkasse-lueneburg",
    ["zv-sparkasse-lueneburg"],
    ["landkreis-lueneburg", "stadt-lueneburg"],
  ],
  [
    "sparkasse-rotenburg-osterholz",
    ["zv-sparkasse-rotenburg-osterholz"],
    ["landkreis-rotenburg", "landkreis-osterholz"],
  ],
  [
    "sparkasse-celle-gifhorn-wolfsburg",
    ["zv-sparkasse-celle-gifhorn-wolfsburg"],
    ["landkreis-gifhorn", "landkreis-celle", "stadt-celle", "stadt-wolfsburg"],
  ],
  [
    "sparkasse-nienburg",
    ["zv-sparkasse-nienburg"],
    [
      "landkreis-nienburg",
      "stadt-nienburg",
      "gemeinde-landesbergen",
      "gemeinde-leese",
      "gemeinde-pennigsehl",
      "gemeinde-raddestorf",
      "stadt-rehburg-loccum",
      "flecken-steyerberg",
      "gemeinde-stolzenau",
      "flecken-wiedensahl",
      "flecken-diepenau",
      "flecken-uchte",
      "gemeinde-warmsen",
    ],
  ],
] as const;

const paket3 = [
  [
    "sparkasse-hildesheim-goslar-peine",
    ["zv-sparkasse-hildesheim-goslar-peine"],
    [
      "landkreis-hildesheim",
      "stadt-hildesheim",
      "landkreis-goslar",
      "stadt-goslar",
      "landkreis-peine",
    ],
  ],
  [
    "sparkasse-goettingen",
    ["zv-sparkasse-goettingen"],
    ["landkreis-goettingen", "stadt-goettingen"],
  ],
  [
    "sparkasse-schaumburg",
    ["zv-sparkasse-schaumburg"],
    [
      "landkreis-schaumburg",
      "stadt-bueckeburg",
      "stadt-obernkirchen",
      "stadt-rinteln",
      "stadt-stadthagen",
    ],
  ],
  ["kreissparkasse-nordhorn", ["landkreis-grafschaft-bentheim"], []],
  ["kreissparkasse-stade", ["landkreis-stade"], []],
  ["kreissparkasse-northeim", ["landkreis-northeim"], []],
  [
    "sparkasse-osterode",
    ["zv-sparkasse-osterode"],
    [
      "landkreis-goettingen",
      "stadt-osterode",
      "stadt-bad-lauterberg",
      "stadt-bad-sachsa",
    ],
  ],
  [
    "sparkasse-duderstadt",
    ["zv-sparkasse-duderstadt"],
    ["landkreis-goettingen", "stadt-duderstadt"],
  ],
] as const;

const paket4 = [
  [
    "landessparkasse-oldenburg",
    ["zv-sparkasse-oldenburg"],
    [
      "stadt-delmenhorst",
      "stadt-oldenburg",
      "landkreis-ammerland",
      "landkreis-cloppenburg",
      "landkreis-friesland",
      "landkreis-oldenburg",
      "landkreis-vechta",
      "landkreis-wesermarsch",
    ],
  ],
  [
    "sparkasse-osnabrueck",
    ["zv-sparkasse-osnabrueck"],
    ["stadt-osnabrueck", "landkreis-osnabrueck"],
  ],
  [
    "sparkasse-uelzen-luechow-dannenberg",
    ["zv-sparkasse-uelzen-luechow-dannenberg"],
    ["landkreis-uelzen", "landkreis-luechow-dannenberg", "stadt-uelzen"],
  ],
  [
    "sparkasse-hameln-weserbergland",
    ["zv-sparkasse-hameln-weserbergland"],
    [
      "landkreis-hameln-pyrmont",
      "stadt-hameln",
      "stadt-hessisch-oldendorf",
      "stadt-bodenwerder",
    ],
  ],
  ["kreissparkasse-bersenbrueck", ["landkreis-osnabrueck"], []],
  ["kreissparkasse-melle", ["landkreis-osnabrueck"], []],
  ["kreissparkasse-walsrode", ["landkreis-heidekreis"], []],
  ["kreissparkasse-soltau", ["landkreis-heidekreis"], []],
] as const;

test("Paket 1 bis 4: Sparkassen mit Sitz, unmittelbaren Trägern und SVN-Mitgliedschaft samt Fundstellen", () => {
  const proven = (source: string, target: string, kind: string) => {
    const r = link(source, target);
    assert.deepEqual(r.kinds, [kind], r.id);
    assert.ok(r.open, "Offene Punkte: " + r.id);
    assert.equal(r.bp, null);
    assert.equal(r.quote, undefined);
    assert.ok(r.roles[0].evidence.length, r.id);
    for (const proof of r.roles[0].evidence) {
      assert.ok(proof.location && proof.extract, r.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
  };
  for (const [bank, holders, members] of [
    ...paket1,
    ...paket2,
    ...paket3,
    ...paket4,
  ]) {
    const profile = atlas.profile(bank);
    assert.ok(profile.seats?.value, "Sitz: " + bank);
    assert.equal(profile.form?.value, "Anstalt des öffentlichen Rechts");
    assert.deepEqual(
      profile.holders.map((r) => r.source),
      [...holders],
    );
    // Die Anteile am Stammkapital des SVN prüft svn-stammkapital.test.ts.
    const membership = link(bank, "svn");
    assert.deepEqual(
      membership.kinds.filter((kind) => kind !== "Kapitalbeteiligung"),
      ["Mitgliedschaft"],
    );
    assert.ok(membership.open, "Offene Punkte: " + membership.id);
    assert.ok(membership.roles[0].evidence.length, membership.id);
    for (const proof of membership.roles[0].evidence) {
      assert.ok(proof.location && proof.extract, membership.id);
      const item = atlas.sources.find((s) => s.id === proof.source);
      assert.ok(item?.url && item.retrieved, proof.source);
    }
    for (const holder of holders) proven(holder, bank, "Trägerschaft");
    for (const member of members) proven(member, holders[0], "Mitgliedschaft");
    assert.ok(
      regionalOverview!.regions
        .find((r) => r.id === "ni")!
        .associations.some((a) => a.id === bank),
      bank,
    );
  }
});

// Die belegte Gesamtzahl der Mitglieder je Zweckverband, aus der Verbandsordnung,
// Satzung oder amtlichen Veröffentlichung.
const memberTotals: Record<string, number> = {
  "zv-sparkasse-aurich-norden": 2,
  "zv-sparkasse-emsland": 2,
  "zv-sparkasse-leerwittmund": 4,
  "zv-sparkasse-scheessel": 11,
  "zv-sparkasse-lueneburg": 2,
  "zv-sparkasse-rotenburg-osterholz": 2,
  "zv-sparkasse-celle-gifhorn-wolfsburg": 4,
  "zv-sparkasse-nienburg": 13,
  "zv-sparkasse-goettingen": 2,
  "zv-sparkasse-duderstadt": 2,
  "zv-sparkasse-osterode": 4,
  "zv-sparkasse-hildesheim-goslar-peine": 5,
  "zv-sparkasse-schaumburg": 5,
  "zv-sparkasse-oldenburg": 8,
  "zv-sparkasse-osnabrueck": 2,
  "zv-sparkasse-uelzen-luechow-dannenberg": 3,
  "zv-sparkasse-hameln-weserbergland": 4,
  "zv-sparkasse-einbeck": 2,
  "zv-sparkasse-stade-altes-land": 8,
  "zv-sparkasse-harburg-buxtehude": 2,
  "zv-weser-elbe-sparkasse": 2,
};

test("Alle 21 Sparkassenzweckverbände führen so viele Mitglieder wie belegt", () => {
  const associations = data.institutions.filter(
    (i) => i.type === "Sparkassenzweckverband",
  );
  assert.deepEqual(
    associations.map((i) => i.id).sort(),
    Object.keys(memberTotals).sort(),
  );
  for (const [id, total] of Object.entries(memberTotals))
    assert.equal(
      data.relationships.filter(
        (r) => r.target === id && r.role.value === "Mitgliedschaft",
      ).length,
      total,
      id,
    );
});

test("Paket 1: Fassungen gelten am Stichtag, spätere Neufassungen werden nicht rückwirkend verwendet", () => {
  const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
  assert.equal(source("zv-leerwittmund-verbandsordnung-2024").to, "2026-07-31");
  assert.equal(source("zv-emsland-verbandsordnung-2024").from, "2024-10-31");
  assert.equal(source("spk-verden-satzung").from, "2024-04-01");
});

test("Paket 2: Fassungen gelten am Stichtag", () => {
  const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
  assert.equal(source("zv-lueneburg-verbandsordnung-2025").from, "2025-12-06");
  assert.equal(source("spk-diepholz-satzung-2023").from, "2024-07-01");
  assert.equal(source("spk-rotenburg-osterholz-satzung").from, "2018-01-01");
});

test("Paket 2: Lüneburg ist aus der Satzung belegt, Nienburg hat ein Bekanntmachungsdatum, aber kein Inkrafttreten", () => {
  const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
  assert.equal(source("spk-lueneburg-satzung-2015").from, "2015-07-17");
  assert.equal(source("spk-nienburg-satzung-2018").published, "2018-07-31");
  assert.equal(source("spk-nienburg-satzung-2018").from, null);
  for (const r of [
    link("sparkasse-lueneburg", "svn"),
    link("zv-sparkasse-lueneburg", "sparkasse-lueneburg"),
  ])
    assert.ok(
      r.roles[0].evidence.some(
        (p) => p.source === "spk-lueneburg-satzung-2015",
      ),
      r.id,
    );
});

test("Paket 3: Neufassungen nach dem Stichtag und ältere Berichte tragen keine Angabe zum Stichtag", () => {
  const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
  assert.equal(source("zv-hgp-verbandsordnung-2025").from, "2026-03-05");
  assert.equal(source("zv-schaumburg-verbandsordnung-2025").from, "2025-12-31");
  assert.equal(source("zv-osterode-verbandsordnung-2025").from, "2025-11-01");
  const hgp = "sparkasse-hildesheim-goslar-peine";
  for (const r of [link("zv-" + hgp, hgp), link(hgp, "svn")])
    assert.ok(
      r.roles[0].evidence.every(
        (p) => p.source !== "spk-hgp-geschaeftsbericht-2024",
      ),
      r.id,
    );
  // Ohne die Verbandsordnung zum Stichtag keine Beteiligungsverhältnisse
  for (const member of ["landkreis-goettingen", "stadt-goettingen"])
    assert.equal(link(member, "zv-sparkasse-goettingen").note, undefined);
});

test("Paket 3: Sitz und Träger stützen sich auf Satzung oder Deckblatt, nicht nur auf die Rangliste", () => {
  const source = (id: string) => atlas.sources.find((s) => s.id === id)!;
  assert.equal(source("ksn-northeim-satzung-2020").from, "2020-10-01");
  assert.equal(source("spk-hgp-satzung-2017").from, "2017-01-01");
  for (const bank of [
    "sparkasse-osterode",
    "kreissparkasse-nordhorn",
    "sparkasse-hildesheim-goslar-peine",
    "kreissparkasse-northeim",
  ])
    assert.ok(
      atlas
        .profile(bank)
        .seats!.evidence.every(
          (p) => p.source !== "dsgv-sparkassenrangliste-2025",
        ),
      bank,
    );
});
