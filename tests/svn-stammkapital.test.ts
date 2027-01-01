import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import nordlbSource from "../data/atlas-2025-12-31.json" with { type: "json" };
import lbsSource from "../data/nordlb-beteiligungen-2025-12-31.json" with { type: "json" };
import svnSource from "../data/sparkassen-niedersachsen-2025-12-31.json" with { type: "json" };
import { atlas, reference } from "../src/model.ts";
import { legacyAtlas } from "./legacy-atlas.ts";
import { add, reduce } from "../src/shares.ts";
import { loadAtlas } from "../src/atlas.ts";
import { snapshotOf, evidence } from "./example.ts";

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

test("Der SVN zeigt im alten Regelstand seine Sparkassen und rechnet heute deren bekannte Halter durch", async () => {
  const legacy = await legacyAtlas();
  const owners = legacy
    .capitalNet("svn")
    .stakes.filter((s) => s.target === "svn");
  assert.deepEqual(
    owners.map((s) => s.source).sort(),
    [...Object.keys(quotes), unquantified].sort(),
  );
  for (const s of owners)
    assert.equal(s.share.total.bp, quotes[s.source] ?? null, s.source);
  assert.deepEqual(legacy.capitalNet("svn").skipped.above, []);
  const net = atlas.capitalNet("svn");
  const holders = net.stakes.filter((s) => s.target === "svn");
  const published = Object.values(quotes).reduce((a, b) => a + b, 0);
  assert.deepEqual(
    add(holders.map((s) => s.share.total.value!)),
    reduce(BigInt(published), 10000n),
  );
  assert.deepEqual(
    net.unknownOwners?.value,
    reduce(BigInt(10000 - published), 10000n),
  );
  assert.ok(
    !holders.some((s) => s.source === unquantified || open.includes(s.source)),
  );
  assert.ok(net.skipped.above.includes("sparkasse-hannover"));
  const hannover = holders.find((s) => s.source === "region-hannover");
  assert.equal(hannover?.share.total.bp, quotes["sparkasse-hannover"]);
  assert.deepEqual(
    hannover?.share.paths.map((p) => p.steps.map((s) => s.id)),
    [["region-hannover-sparkasse-hannover", "sparkasse-hannover-svn"]],
  );
  assert.deepEqual(
    atlas.capitalNet("svn").skipped.below.sort(),
    expectedBelow(atlas, "svn").skipped,
  );
  assert.equal(totals("svn")["svn > nordlb"], 888);
});

/** Independently classify the recorded paths under ADR-0007. The graph supplies
 * edges; neither capitalNet nor capitalShare supplies the expected result. */
function expectedBelow(stock: typeof atlas, origin: string) {
  const { institutions } = stock.graph;
  const relationships = stock.graph.relationships.map((r) =>
    stock.relationship(r.id),
  );
  const outgoing = (id: string) =>
    relationships
      .filter(
        (r) =>
          r.source === id &&
          (r.kinds.includes("Kapitalbeteiligung") ||
            r.associationShare !== undefined ||
            (r.soleHolder &&
              !relationships.some(
                (other) =>
                  other.target === r.target &&
                  other.kinds.includes("Kapitalbeteiligung"),
              ))),
      )
      .map((r) => r.target);
  const regional = (id: string) => {
    const n = institutions.find((n) => n.id === id)!;
    return n.kind === "Verband" && n.type !== "Sparkassenzweckverband";
  };
  function link(id: string) {
    const n = institutions.find((n) => n.id === id)!;
    if (
      (n.kind !== "Gesellschaft" && n.type !== "Sparkassenzweckverband") ||
      !outgoing(id).length
    )
      return false;
    // A company in a circle is an endpoint, not an omitted intermediate.
    const seen = new Set(outgoing(id));
    for (const other of seen) {
      if (other === id) return false;
      outgoing(other).forEach((next) => seen.add(next));
    }
    return true;
  }
  const targets = new Set<string>();
  const skipped = new Set<string>();
  function visit(path: string[]) {
    const last = path.at(-1)!;
    if (path.length > 1) (link(last) ? skipped : targets).add(last);
    // Behind a non-origin Regionalverband, only its own stakes (including
    // those through omitted companies) are visible.
    const regionalIndex = path.findIndex((id, i) => i > 0 && regional(id));
    if (
      regionalIndex >= 0 &&
      path.slice(regionalIndex + 1).some((id) => !link(id))
    )
      return;
    for (const next of outgoing(last))
      if (!path.includes(next)) visit([...path, next]);
  }
  visit([origin]);
  return { targets: [...targets].sort(), skipped: [...skipped].sort() };
}

// A complete small worked example retains the exact inclusion/exclusion
// contract independently of subsequent research in the live data.
const exampleStock = loadAtlas(
  snapshotOf(
    [
      ["Kommune", "Sparkasse", "100"],
      ["Sparkasse", "Verband", "10"],
      ["Verband", "Bank", "50"],
      ["Bank", "Enkel", "100"],
      ["Verband", "Holding", "20"],
      ["Holding", "Versicherer", "50"],
      ["Verband", "Versicherer", "20"],
      ["Sparkasse", "Eigene Tochter", "30"],
    ],
    {
      institution: {
        Kommune: { kind: "Kommune" },
        Sparkasse: { kind: "Bank" },
        Verband: { kind: "Verband" },
        Bank: { kind: "Bank" },
        Versicherer: { kind: "Versicherer" },
      },
      relationships: [
        {
          id: "Verband-Mitgliedschaft",
          source: "Versicherer",
          target: "Mitgliedschaft",
          role: { value: "Mitgliedschaft", evidence },
        },
      ],
    },
  ),
);
const exampleTargets = (id: string) =>
  exampleStock
    .capitalNet(id)
    .stakes.filter((s) => s.source === id)
    .map((s) => s.target)
    .sort();
const exampleHoldings = [
  "Bank",
  "Eigene Tochter",
  "Verband",
  "Versicherer",
].sort();
const targets = (id: string, model = atlas) =>
  model
    .capitalNet(id)
    .stakes.filter((s) => s.source === id)
    .map((s) => s.target)
    .sort();

test("Die Sparkasse Hannover erreicht über den SVN auch die Tochter der NORD/LB", async () => {
  const legacy = await legacyAtlas();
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
    targets("sparkasse-hannover", legacy),
    expectedBelow(legacy, "sparkasse-hannover").targets,
  );
  if (
    existsSync(
      new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
    )
  ) {
    assert.equal(
      atlas.relationship("sparkasse-hannover-neue-leben-pensionskasse").bp,
      null,
    );
  }
  if (
    existsSync(
      new URL("../data/verbundunternehmen-2025-12-31.json", import.meta.url),
    )
  ) {
    assert.equal(
      atlas.capitalShare("sparkasse-hannover", "nsl-leasing-kg").direct.bp,
      5230,
    );
    assert.equal(
      atlas.capitalShare("sparkasse-hannover", "siz-service").total.state,
      "offen",
    );
  }
  assert.deepEqual(exampleTargets("Sparkasse"), exampleHoldings);
  // The value counts every way behind the SVN, also over the NORD/LB.
  // Independent source arithmetic: Sparkasse -> SVN -> LBS and
  // Sparkasse -> SVN -> NORD/LB -> LBS. Keep the NORD/LB amount ratio
  // unrounded until the final sum, not the rounded displayed 8.88 %.
  const spar = svnSource.relationships.find(
    (r) => r.id === "sparkasse-hannover-svn",
  )!.quote!.value!;
  const amount = Number(
    nordlbSource.relationships.find((r) => r.id === "svn-nordlb")!.capital!
      .value,
  );
  const base = Number(
    nordlbSource.institutions.find((i) => i.id === "nordlb")!.capital!.value,
  );
  const lbs = (id: string) =>
    lbsSource.relationships.find((r) => r.id === id + "-lbs-nordwest")!.quote!
      .value!;
  const expected = Math.round(
    (spar / 10000) * (lbs("svn") + (amount / base) * lbs("nordlb")),
  );
  assert.equal(net["sparkasse-hannover > lbs-nordwest"], expected);
  // Two independently worked contributions: 10% * 20% = 2% and
  // 10% * 20% * 50% = 1%. Both paths must count despite the hidden Holding.
  assert.equal(
    exampleStock
      .capitalNet("Sparkasse")
      .stakes.find(
        (r) => r.source === "Sparkasse" && r.target === "Versicherer",
      )?.share.total.bp,
    300,
  );
});

test("Der Landkreis Osnabrück erreicht die NORD/LB-Tochter über drei Sparkassen", async () => {
  const legacy = await legacyAtlas();
  const net = totals("landkreis-osnabrueck");
  // 1,22 % + 1,22 % + die Hälfte von 6,56 %
  assert.equal(net["landkreis-osnabrueck > svn"], 572);
  assert.equal(net["landkreis-osnabrueck > nordlb"], 51);
  const luxembourg = atlas
    .capitalNet("landkreis-osnabrueck")
    .stakes.find((s) => s.target === "nordlb-luxembourg");
  assert.equal(luxembourg?.share.total.bp, 51);
  assert.deepEqual(
    luxembourg?.share.paths.map((p) => p.steps.map((s) => s.id)).sort(),
    [
      [
        "landkreis-osnabrueck-kreissparkasse-bersenbrueck",
        "kreissparkasse-bersenbrueck-svn",
      ],
      ["landkreis-osnabrueck-kreissparkasse-melle", "kreissparkasse-melle-svn"],
      [
        "landkreis-osnabrueck-zv-sparkasse-osnabrueck",
        "zv-sparkasse-osnabrueck-sparkasse-osnabrueck",
        "sparkasse-osnabrueck-svn",
      ],
    ]
      .map((p) => [...p, "svn-nordlb", "nordlb-nordlb-luxembourg"])
      .sort(),
  );
  if (
    existsSync(
      new URL("../data/verbundunternehmen-2025-12-31.json", import.meta.url),
    )
  ) {
    assert.equal(
      atlas.capitalShare("landkreis-osnabrueck", "siz-service").total.state,
      "offen",
    );
  }
  assert.deepEqual(
    targets("landkreis-osnabrueck", legacy),
    expectedBelow(legacy, "landkreis-osnabrueck").targets,
  );
  assert.deepEqual(
    exampleTargets("Kommune"),
    [...exampleHoldings, "Sparkasse"].sort(),
  );
});

test("Profil und Vermögensnetz weisen die Wege hinter dem SVN aus, reine Mitgliedschaften zählen nicht", async () => {
  const legacy = await legacyAtlas();
  const listed = atlas
    .capitalChains("sparkasse-hannover")
    .investments.map((p) => p.id);
  for (const id of ["deutsche-rueck", "nordlb-luxembourg"]) {
    assert.ok(!targets("sparkasse-hannover", legacy).includes(id), id);
    assert.ok(targets("sparkasse-hannover").includes(id), id);
    assert.ok(listed.includes(id), id);
    assert.ok(targets("svn").includes(id), id);
  }
  const holdings = atlas.capitalNet("sparkasse-hannover").stakes;
  for (const [id, bp, via] of [
    [
      "deutsche-rueck",
      5,
      [
        "svn-ostfriesische-brandkasse",
        "ostfriesische-brandkasse-deutsche-rueck",
      ],
    ],
    ["nordlb-luxembourg", 148, ["svn-nordlb", "nordlb-nordlb-luxembourg"]],
  ] as const) {
    const stake = holdings.find((s) => s.target === id);
    // SVN-Stammkapital 16,66 % × 25 % × 1,15 % bzw. × NORD/LB-Kapitalbruch × 100 %.
    assert.equal(stake?.share.total.bp, bp);
    assert.deepEqual(
      stake?.share.paths.map((p) => p.steps.map((s) => s.id)),
      [["sparkasse-hannover-svn", ...via]],
    );
  }
  // PR #163's source package revised the classification of the formerly
  // recorded capital amounts. The 2025 VöV report (p. 50) identifies uncalled
  // nominal capital; SFCR pp. 12–13 records SV Leben 10.06% and Feuersozietät
  // 1.92%. Those are not evidenced economic shares. Do not select the
  // expectation from the actual relation or its note.
  const nominalOnly = existsSync(
    new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
  );
  const voev = link("provinzial-leben-hannover", "voev-rueck");
  assert.deepEqual(voev.kinds, [
    nominalOnly ? "Mitgliedschaft" : "Kapitalbeteiligung",
  ]);
  if (nominalOnly) {
    assert.match(
      link("sv-leben", "voev-rueck").note?.value ?? "",
      /10,06 % nominales, nicht eingefordertes Stammkapital/,
    );
    assert.match(
      link("feuersozietaet-bb", "voev-rueck").note?.value ?? "",
      /1,92 % nominales, nicht eingefordertes Stammkapital/,
    );
    for (const id of [
      "provinzial-leben-hannover",
      "sv-leben",
      "feuersozietaet-bb",
    ]) {
      assert.deepEqual(link(id, "voev-rueck").kinds, ["Mitgliedschaft"], id);
      assert.equal(
        atlas.capitalShare(id, "voev-rueck").direct.state,
        "nicht erfasst",
        id,
      );
    }
  } else {
    assert.equal(voev.capital?.value, 8800000n);
    assert.equal(link("feuersozietaet-bb", "voev-rueck").quote?.value, 192);
  }
  assert.ok(!targets("sparkasse-hannover").includes("voev-rueck"));
  assert.equal(listed.includes("voev-rueck"), !nominalOnly);
  assert.equal(targets("svn").includes("voev-rueck"), !nominalOnly);
  assert.deepEqual(
    exampleTargets("Verband"),
    ["Bank", "Enkel", "Versicherer"].sort(),
  );
  assert.deepEqual(exampleStock.capitalNet("Verband").skipped, {
    above: [],
    below: ["Holding"],
  });
  assert.ok(
    exampleStock
      .capitalChains("Sparkasse")
      .investments.some((p) => p.id === "Enkel"),
  );
  assert.ok(
    !exampleStock
      .capitalChains("Sparkasse")
      .investments.some((p) => p.id === "Mitgliedschaft"),
  );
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
