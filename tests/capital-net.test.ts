import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { legacyAtlas } from "./legacy-atlas.ts";
import { add, greater, reduce, whole } from "../src/shares.ts";
import { evidence, snapshotOf } from "./example.ts";
import { atlas, reference } from "../src/model.ts";
// Select the relevant researched source package, independently of the model under test.
const rheinlandPfalz = existsSync(
  new URL("../data/rheinland-pfalz-2025-12-31.json", import.meta.url),
);
const bayern = existsSync(
  new URL("../data/bayern-2025-12-31.json", import.meta.url),
);
const badenWuerttemberg = existsSync(
  new URL("../data/baden-wuerttemberg-2025-12-31.json", import.meta.url),
);
const versichererLbs = existsSync(
  new URL("../data/versicherer-lbs-2025-12-31.json", import.meta.url),
);
const verbundunternehmen = existsSync(
  new URL("../data/verbundunternehmen-2025-12-31.json", import.meta.url),
);

const trust = (source: string, target: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Treuhand", evidence },
});
type Net = ReturnType<typeof atlas.capitalNet>;
const totals = ({ stakes }: Net) =>
  Object.fromEntries(
    stakes.map((s) => [
      s.source + " > " + s.target,
      s.share.total.bp ?? s.share.total.state,
    ]),
  );

const full = { structure: "vollständig" };

test("Das Netz um eine Institution endet bei den Eigentümern am Ende der Kette und bei den erreichten Beteiligungen", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["A", "Holding", "50/100"],
        ["B", "Holding", "50/100"],
        ["A", "Ziel", "10/100"],
        ["Holding", "Ziel", "90/100"],
        ["Ziel", "Zwischen", "50/100"],
        ["Zwischen", "Enkel", "50/100"],
        ["X", "Y", "10/100"],
      ],
      { structure: { Holding: "vollständig", Ziel: "vollständig" } },
    ),
  );
  const net = capitalNet("Ziel");
  assert.deepEqual(totals(net), {
    "A > Ziel": 5500,
    "B > Ziel": 4500,
    "Ziel > Enkel": 2500,
  });
  assert.deepEqual(net.skipped, { above: ["Holding"], below: ["Zwischen"] });
  // The way over the hidden company stays part of the calculation.
  assert.deepEqual(
    net.stakes.map((s) => [s.source, s.indirect, s.share.paths.length]),
    [
      ["A", true, 2],
      ["B", true, 1],
      ["Ziel", true, 1],
    ],
  );
});

test("Ohne Zwischenglied bleibt der Anteil unmittelbar, Kusels belegte Wege über den SVRP reichen bis andsafe", async () => {
  const { capitalNet, assetsNet } = loadAtlas(
    snapshotOf([
      ["A", "B", "50/100"],
      ["C", "B", "10/100"],
      ["D", "E", "447/10000"],
    ]),
  );
  const none = { above: [], below: [] };
  assert.deepEqual(capitalNet("B").skipped, none);
  assert.deepEqual(reference.capitalNet("nordlb").skipped, none);
  // A standalone direct holding has no through-chain regardless of stock.
  const direct = capitalNet("D");
  assert.deepEqual(totals(direct), { "D > E": 447 });
  assert.deepEqual(direct.skipped, none);
  assert.deepEqual(assetsNet("D").supported, []);
  assert.equal(direct.differs, false);
  const kusel = (await legacyAtlas()).capitalNet("ksk-kusel");
  assert.deepEqual(atlas.assetsNet("ksk-kusel").supported, []);
  // #33: Kusel GB 2025 PDF-S.15, SVRP Satzung §6 Abs.2, and the
  // SVRP's recorded holdings (286 bp × 158 bp VKB, 367 bp SVH).
  // #34: direct 28 bp VBG × 8392 bp VKB joins the SVRP path.
  // #134: conflicting SV Gebäude share leaves its path open.
  // #26: the reinsurance holding now stands; new Provinzial and LBS
  // paths, including 286 × 3333 × 4450 / 10⁸ = 42 bp.
  // #28: services reached via SIZ, ÖRAG, DAV and Pensionsmanagement.
  const expected: Record<string, number | string> = {
    "ksk-kusel > s-international-saar-pfalz": 447,
  };
  if (rheinlandPfalz) {
    const downstream: Record<string, number | string> = {
      svrp: 286,
      vkb: bayern ? 28 : 5,
      "buergschaftsbank-rheinland-pfalz": "offen",
      "s-ifg": "offen",
      "sv-sachsen-allgemeine": bayern ? 7 : 3,
      "sv-sachsen-leben": bayern ? 7 : 3,
      "sv-pojistovna": bayern ? 7 : 3,
      ...(versichererLbs
        ? {
            "sv-holding-stuttgart": 10,
            "lbs-sued": 21,
            "provinzial-holding": 42,
          }
        : {
            "sv-gebaeude": badenWuerttemberg ? "offen" : 10,
            "sv-leben": 10,
          }),
      ...(bayern
        ? {
            "saarland-feuerversicherung": 28,
            "feuersozietaet-bb": 28,
            ...(!versichererLbs ? { "voev-rueck": "offen" } : {}),
            "bayerischer-versicherungsverband": 28,
            "vkb-konzern-rueck": 28,
            "bayerische-landesbrandversicherung": 28,
            bavariadirekt: 28,
            "bayern-versicherung-leben": 21,
            "vkb-pensionskasse": "offen",
            "bayerische-beamtenkrankenkasse": versichererLbs ? "offen" : 21,
            "union-krankenversicherung": versichererLbs ? "offen" : 21,
            "union-reiseversicherung": versichererLbs ? "offen" : 21,
            "mbg-berlin-brandenburg": 0,
            "deutsche-rueck": badenWuerttemberg ? "offen" : 9,
            oerag: versichererLbs ? 32 : 9,
            "bgg-bayern": "offen",
            "mbg-sachsen": 0,
          }
        : {}),
      ...(versichererLbs
        ? {
            "deutsche-rueck-schweiz": "offen",
            "deutsche-assistance-versicherung": 32,
            "sparkassen-pensionskasse": 9,
          }
        : {}),
      ...(verbundunternehmen
        ? {
            "siz-service": "offen",
            "oev-online-dienste": "offen",
            oevx: "offen",
            idf: "offen",
            "s-vm": "offen",
            "sparkassen-pensionsfonds": "offen",
            "s-markt-mehrwert": 16,
            "s-markt-mehrwert-geschaeftsfuehrung": 16,
            "da-shared-service": 32,
            "cyco-cyber-competence": 21,
            "reha-assist": 23,
            "assistance-partner-verwaltung": 4,
          }
        : {}),
    };
    expected["landkreis-kusel > ksk-kusel"] = 10000;
    for (const [id, bp] of Object.entries(downstream))
      expected["ksk-kusel > " + id] = bp;
  }
  assert.deepEqual(totals(kusel), expected);
  const skippedBelow = rheinlandPfalz
    ? [
        ...(!versichererLbs ? ["sv-holding-stuttgart"] : []),
        "mbg-rheinland-pfalz",
        ...(versichererLbs ? ["provinzial-rheinland-holding"] : []),
        ...(verbundunternehmen ? ["siz"] : []),
        ...(bayern
          ? ["vbg", "consal", "vkb-rechtsschutz-service", "baybg"]
          : []),
        ...(versichererLbs
          ? ["bav-beteiligung-oeffentliche-versicherer", "s-pensionsmanagement"]
          : []),
        "bsoe",
        "sv-holding-dresden",
        ...(verbundunternehmen
          ? ["deutsche-assistance-service", "assistance-partner"]
          : []),
      ]
    : [];
  assert.deepEqual(kusel.skipped.above, []);
  assert.deepEqual([...kusel.skipped.below].sort(), skippedBelow.sort());
  assert.equal(kusel.differs, rheinlandPfalz);
  const active = atlas.capitalNet("ksk-kusel");
  const current = totals(active);
  // The earlier targets survive except the reported VKB group holding; its
  // 100 % pension-fund quote is not evidenced as economic ownership.
  for (const [pair, bp] of Object.entries(expected)) {
    if (pair === "ksk-kusel > vkb-pensionskasse") assert.ok(!(pair in current));
    else assert.equal(current[pair], bp, pair);
  }
  const reported = active.reportedAggregates?.find(
    (r) => r.id === "vkb-vkb-pensionskasse",
  );
  assert.equal(reported?.reported.bp, 10000);
  assert.equal(reported?.evidence[0].source, "vkb-aoer-gb-2025");
  const andsafe = active.stakes.find((s) => s.target === "andsafe");
  assert.deepEqual(
    andsafe?.share.paths.map((p) => p.steps.map((s) => s.id)),
    [
      [
        "ksk-kusel-mitglied-svrp",
        "svrp-provinzial-rheinland-holding",
        "provinzial-rheinland-holding-provinzial-holding",
        "provinzial-holding-provinzial-next",
        "provinzial-next-andsafe",
      ],
    ],
  );
  assert.deepEqual(
    andsafe?.share.total.value,
    reduce(286n * 3333n * 4450n, 10000n ** 3n),
  );
  assert.equal(andsafe?.share.total.bp, 42);
});

test("Mittelbare Beteiligungen gibt es auch, wenn niemand dazwischen ausgeblendet wird", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Eigner", "Bank", "50/100"],
        ["Bank", "Tochter", "50/100"],
      ],
      { institution: { Bank: { kind: "Bank" } } },
    ),
  );
  const net = capitalNet("Eigner");
  assert.deepEqual(net.skipped, { above: [], below: [] });
  assert.deepEqual(totals(net), {
    "Eigner > Bank": 5000,
    "Eigner > Tochter": 2500,
  });
  assert.equal(net.differs, true);
  // All of its shares are direct, so the net would look the same.
  assert.equal(capitalNet("Bank").differs, false);
  const differing = (id: string) => atlas.capitalNet(id).differs;
  for (const id of ["svn", "stuttgart", "bayernlb", "nordlb"])
    assert.equal(differing(id), true, id);
  // Its owners stand there with their direct shares alone. The LBBW is no such
  // case since it reaches the MBG Sachsen also through the Bürgschaftsbank,
  // and so does the Helaba the MBG Thüringen.
  assert.equal(differing("helaba"), true);
  // SaarLB has a direct open stake and an indirect one via SIKB: 13 % × 40 %.
  const saarStake = atlas
    .capitalNet("saarlb")
    .stakes.find((stake) => stake.target === "sparkassen-sikb-beteiligung");
  assert.equal(differing("saarlb"), true);
  assert.equal(saarStake?.share.indirect.bp, 520);
  assert.equal(saarStake?.share.total.state, "offen");
  const ph = atlas.capitalNet("provinzial-leben-hannover");
  assert.ok(ph.differs);
  const hannover = ph.stakes.find((s) => s.source === "region-hannover");
  assert.deepEqual(
    hannover?.share.paths.map((p) => p.steps.map((s) => s.id)),
    [
      [
        "region-hannover-sparkasse-hannover",
        "sparkasse-hannover-svn",
        "svn-provinzial-leben-hannover",
      ],
    ],
  );
  assert.deepEqual(hannover?.share.total.value, reduce(1666n, 100000n));
  assert.deepEqual(
    ph.stakes.find((s) => s.source === "svn")?.unknownHolders?.value,
    reduce(3416n, 100000n),
  );
  // SV Saar is a recorded shareholder (BBS Gesellschafterliste), its share
  // at the reporting date is open. The entire unknown-holder factor remains
  // with the association; the line now explicitly says „Halter nicht bekannt“.
  const bbs = atlas.capitalNet("buergschaftsbank-saarland");
  const svsaar = bbs.stakes.find((s) => s.source === "svsaar");
  assert.equal(
    atlas.relationship("svsaar-buergschaftsbank-saarland").capitalParticipation
      ?.evidence[0].source,
    "sl-sikb-bbs",
  );
  assert.equal(svsaar?.share.total.state, "offen");
  assert.deepEqual(svsaar?.unknownHolderFactor?.value, whole);
  assert.equal(svsaar?.unknownHolders?.value, null);
  assert.ok(bbs.differs);
  for (const { id } of atlas.graph.institutions) {
    const {
      stakes,
      skipped,
      differs,
      unknownOwners,
      nonDivisibleAttributed,
      reportedAggregates,
    } = atlas.capitalNet(id);
    const changed = stakes.filter((s) => {
      const recorded = atlas.graph.relationships.find(
        (r) => r.source === s.source && r.target === s.target,
      );
      return (
        !recorded ||
        s.unknownHolders !== undefined ||
        (recorded.bp ?? recorded.associationBp) !== s.share.total.bp ||
        // Without any quote the line still shows that it is indirect as well.
        (s.indirect && s.share.total.bp === null)
      );
    });
    // The button never appears where the picture would stay the same.
    if (differs)
      assert.ok(
        changed.length ||
          skipped.above.length ||
          skipped.below.length ||
          unknownOwners ||
          nonDivisibleAttributed?.length ||
          reportedAggregates?.length,
        id,
      );
    // Without it nothing indirect is kept back.
    else assert.ok(stakes.every((s) => !s.indirect));
  }
});

test("Ein nur teilweise erfasster Halter bleibt mit vollem Anteil stehen, seine Halter kommen nicht hinzu", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Land", "Lücke", "20/100"],
        ["Land", "Bank", "100/100"],
        ["Lücke", "Ziel", "60/100"],
        ["Rest", "Ziel", "10/100"],
        ["Bank", "Ziel", "30/100"],
      ],
      { structure: { Bank: "vollständig", Ziel: "vollständig" } },
    ),
  );
  const net = capitalNet("Ziel");
  assert.deepEqual(totals(net), {
    "Lücke > Ziel": 6000,
    "Rest > Ziel": 1000,
    "Land > Ziel": 3000,
  });
  assert.deepEqual(net.skipped.above, ["Bank"]);
  // Part of what the Land holds stands with the company in the net.
  assert.deepEqual(
    net.stakes.map((s) => [s.source, s.partial, s.elsewhere]),
    [
      ["Lücke", false, []],
      ["Rest", false, []],
      ["Land", true, ["Lücke"]],
    ],
  );
});

test("Hinter einem Regionalverband wird nicht weitergerechnet, hinter einem Sparkassenzweckverband schon", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Kasse", "Regionalverband", "100/100"],
        ["Kreis", "Zweckverband", "100/100"],
        ["Regionalverband", "Bank", "40/100"],
        ["Zweckverband", "Bank", "60/100"],
      ],
      {
        institution: {
          Regionalverband: { kind: "Verband", ...full },
          Zweckverband: {
            kind: "Verband",
            type: "Sparkassenzweckverband",
            ...full,
          },
          Bank: { kind: "Bank", ...full },
        },
      },
    ),
  );
  assert.deepEqual(totals(capitalNet("Bank")), {
    "Regionalverband > Bank": 4000,
    "Kreis > Bank": 6000,
  });
  // Seen from below, only the Zweckverband is a mere link.
  assert.deepEqual(totals(capitalNet("Kasse")), {
    "Kasse > Regionalverband": 10000,
    "Kasse > Bank": 4000,
  });
  assert.deepEqual(totals(capitalNet("Kreis")), { "Kreis > Bank": 6000 });
  assert.deepEqual(capitalNet("Kreis").skipped, {
    above: [],
    below: ["Zweckverband"],
  });
});

test("Hinter einem teilweise erfassten Verband geht es nur bei vollständigen Anteilen am Zweckverband weiter", () => {
  const member = (source: string, target: string, value?: string) => ({
    id: source + "-" + target,
    source,
    target,
    role: { value: "Mitgliedschaft", evidence },
    ...(value ? { associationShare: { value, evidence } } : {}),
  });
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Bekannt", "Bank", "50/100"],
        ["Lückenhaft", "Bank", "30/100"],
        ["Regionalverband", "Bank", "20/100"],
      ],
      {
        relationships: [
          member("Kreis", "Bekannt", "3/4"),
          member("Stadt", "Bekannt", "1/4"),
          member("Kreis", "Lückenhaft", "3/4"),
          member("Gemeinde", "Lückenhaft"),
          member("Kasse", "Regionalverband", "1/1"),
        ],
        institution: {
          Bekannt: { kind: "Verband", type: "Sparkassenzweckverband" },
          Lückenhaft: { kind: "Verband", type: "Sparkassenzweckverband" },
          Regionalverband: { kind: "Verband" },
          Bank: { kind: "Bank", ...full },
        },
      },
    ),
  );
  assert.deepEqual(totals(capitalNet("Bank")), {
    "Kreis > Bank": 3750,
    "Stadt > Bank": 1250,
    "Lückenhaft > Bank": 3000,
    "Regionalverband > Bank": 2000,
  });
});

test("Sind alle Halter bekannt, aber Anteile offen, stehen die Halter mit offenem Anteil da", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["A", "Holding", null],
        ["B", "Holding", null],
        ["Holding", "Ziel", "100/100"],
      ],
      { structure: { Holding: "vollständig" } },
    ),
  );
  assert.deepEqual(totals(capitalNet("Ziel")), {
    "A > Ziel": "offen",
    "B > Ziel": "offen",
  });
});

test("Wechselseitig Beteiligte bleiben stehen, auch wenn alle ihre Halter erfasst sind", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["A", "B", "100/100"],
        ["B", "A", "100/100"],
        ["B", "Ziel", "30/100"],
        ["Ziel", "C", "50/100"],
        ["C", "Ziel", "20/100"],
      ],
      { structure: { A: "vollständig", B: "vollständig" } },
    ),
  );
  const net = capitalNet("Ziel");
  assert.deepEqual(totals(net), {
    // The Ziel holds 50 % × 20 % = 10 % of itself. That is half of C's share.
    "B > Ziel": 3333,
    "C > Ziel": 1111,
    "Ziel > C": 5000,
  });
  assert.deepEqual(net.skipped, { above: [], below: [] });
  // The circle is worked out, so nothing is missing.
  assert.deepEqual(
    net.stakes.map((s) => s.partial),
    [false, false, false],
  );
});

test("Ein treuhänderisch gehaltener Anteil steht beim Treugeber neben dem eigenen Kapital", () => {
  const { entrusted, capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Geber", "Ziel", "10/100"],
        ["Hand", "Ziel", "30/100"],
        ["Ziel", "Tochter", "50/100"],
      ],
      { relationships: [trust("Geber", "Hand")] },
    ),
  );
  assert.deepEqual(entrusted("Geber", "Ziel"), ["Hand"]);
  assert.deepEqual(entrusted("Geber", "Tochter"), ["Hand"]);
  assert.deepEqual(entrusted("Hand", "Ziel"), []);
  assert.deepEqual(totals(capitalNet("Ziel")), {
    "Geber > Ziel": 1000,
    "Hand > Ziel": 3000,
    "Ziel > Tochter": 5000,
  });
  assert.deepEqual(atlas.entrusted("sicherungsreserve", "helaba"), ["beta"]);
});

/** The shares on one side of the net around an institution, in basis points. */
const side = (
  id: string,
  from: "source" | "target",
  to: "source" | "target",
  model = atlas,
) =>
  Object.fromEntries(
    model
      .capitalNet(id)
      .stakes.filter((s) => s[from] === id)
      .map((s) => [s[to], s.share.total.bp ?? s.share.total.state]),
  );
const owners = (id: string, model = atlas) =>
  side(id, "target", "source", model);
const investments = (id: string) => side(id, "source", "target");

test("Hinter den Landesbanken und Sparkassen stehen die Eigentümer am Ende der Kette", async () => {
  const legacy = await legacyAtlas();
  assert.deepEqual(owners("bayernlb"), { by: 8017, svb: "offen" });
  const svb = atlas
    .capitalNet("bayernlb")
    .stakes.find(({ source }) => source === "svb");
  assert.equal(svb?.openClassAllocation, true);
  assert.equal(atlas.capitalShare("svb", "bayernlb-holding").direct.bp, 1983);
  // The documented class members and their intermediate special-purpose
  // associations stay out of the result while the allocation is open.
  assert.deepEqual(atlas.capitalNet("bayernlb").skipped.above, [
    "bayernlb-holding",
    "kreissparkasse-traunstein-trostberg",
    "sparkasse-ansbach",
    "sparkasse-aschaffenburg-miltenberg",
    "sparkasse-bamberg",
    "sparkasse-forchheim",
    "sparkasse-fuerstenfeldbruck",
    "sparkasse-kulmbach-kronach",
    "sparkasse-mittelfranken-sued",
    "sparkasse-neu-ulm-illertissen",
    "sparkasse-regensburg",
    "zv-sparkasse-ansbach",
    "zv-sparkasse-aschaffenburg-miltenberg",
    "zv-sparkasse-fuerstenfeldbruck",
    "zv-sparkasse-kulmbach-kronach",
    "zv-sparkasse-mittelfranken-sued",
    "zv-sparkasse-regensburg",
  ]);
  assert.deepEqual(owners("nordlb", legacy), {
    ni: 5811,
    svn: 888,
    st: 622,
    gamma: 1189,
    delta: 1189,
    sbv: 178,
    szv: 123,
  });
  const nord = atlas
    .capitalNet("nordlb")
    .stakes.filter((s) => s.target === "nordlb");
  const svnRest = nord.find((s) => s.source === "svn");
  assert.deepEqual(
    svnRest?.unknownHolders?.value,
    reduce(3416n * 28253943226n, 10000n * 318216497531n),
  );
  assert.deepEqual(
    nord.find((s) => s.source === "region-hannover")?.share.total.value,
    reduce(1666n * 28253943226n, 10000n * 318216497531n),
  );
  assert.deepEqual(add(nord.map((s) => s.share.total.value!)), whole);
  assert.deepEqual(owners("sparkasse-osnabrueck"), {
    "stadt-osnabrueck": 5000,
    "landkreis-osnabrueck": 5000,
  });
  assert.deepEqual(owners("sparkasse-goettingen"), {
    "zv-sparkasse-goettingen": 10000,
  });
  assert.deepEqual(owners("sparkasse-goettingen", legacy), {
    "stadt-goettingen": "offen",
    "landkreis-goettingen": "offen",
  });
  // A Bank between two others remains, a holding does not.
  const country = investments("ni");
  assert.equal(country.nordlb, 5811);
  assert.equal(country.nbank, 10000);
  assert.ok(!("hanbg" in country));
});

test("Die Eigentümer decken den belegten wirtschaftlichen Anteil im Quellenband ab", () => {
  // § 3 LBBW-Satzung: 141.217.335.177 von 348.391.286.765 Cent werden
  // dem SVBW rechtlich zugerechnet. LBBW-Anteilsbesitz (HGB-Abschluss 2025):
  // 100 % Berlin und MMV Bank, 66,67 % Austria. Nur der übrige Betrag ist verteilt.
  const throughLbbw: Record<string, bigint> = {
    lbbw: 10000n,
    "lbbw-berlin-beteiligungs-ag": 10000n,
    "mmv-bank": 10000n,
    "austria-beteiligung": 6667n,
  };
  const separateChecked: string[] = [];
  const checked = atlas.graph.institutions.filter(({ id }) => {
    const { structure, association, stakes } = atlas.profile(id);
    const complete = {
      Kapitalquote: structure.status === "vollständig",
      Verbandsanteil: !!association?.complete,
      "Alleinige Trägerschaft": stakes.rows.length > 0,
    }[stakes.basis];
    if (!complete) return false;
    const net = atlas.capitalNet(id);
    const shares = net.stakes
      .filter((s) => s.target === id)
      .map((s) => s.share.total);
    if (!shares.every((s) => s.state === "berechnet")) return false;
    const min = add(shares.map((s) => s.min));
    const max = add(shares.map((s) => s.max));
    const factor = throughLbbw[id];
    if (factor) {
      const base = 348391286765n * 10000n;
      const economic = reduce(base - 141217335177n * factor, base);
      assert.deepEqual(add(shares.map((s) => s.value!)), economic, id);
      assert.ok(!greater(min, economic) && !greater(economic, max), id);
      assert.deepEqual(
        net.nonDivisibleAttributed?.map((r) => [
          r.id,
          r.capitalCents,
          r.aggregate.value,
        ]),
        [["svbw-lbbw", 141217335177n, reduce(141217335177n, 348391286765n)]],
        id,
      );
      separateChecked.push(id);
    } else assert.ok(!greater(min, whole) && !greater(whole, max), id);
    return true;
  });
  assert.equal(
    atlas.relationship("svbw-lbbw").combined?.evidence[0].source,
    "lbbw-satzung",
  );
  assert.deepEqual(separateChecked.sort(), Object.keys(throughLbbw).sort());
  assert.ok(checked.length > 40, String(checked.length));
});

const supports = (source: string, target: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Trägerschaft", evidence },
});

test("Versicherer bleiben wie Banken unter den Beteiligungen stehen, Gesellschaften nicht", () => {
  const { capitalNet } = loadAtlas(
    snapshotOf(
      [
        ["Eigner", "Versicherer", "90/100"],
        ["Eigner", "Holding", "80/100"],
        ["Versicherer", "Rück", "50/100"],
        ["Holding", "Rück", "10/100"],
      ],
      { institution: { Versicherer: { kind: "Versicherer" } } },
    ),
  );
  const net = capitalNet("Eigner");
  assert.deepEqual(totals(net), {
    "Eigner > Versicherer": 9000,
    "Eigner > Rück": 5300,
  });
  assert.deepEqual(net.skipped.below, ["Holding"]);
});

test("Träger ohne Anteil bleiben neben den Beteiligungen als Endpunkte stehen", () => {
  const { assetsNet } = loadAtlas(
    snapshotOf(
      [
        ["Anstalt", "Holding", "50/100"],
        ["Holding", "Ziel", "50/100"],
      ],
      {
        relationships: [
          supports("Träger", "Anstalt"),
          supports("Holding", "Einrichtung"),
          supports("Anstalt", "Einrichtung"),
        ],
        institution: { Anstalt: { kind: "Versicherer" } },
      },
    ),
  );
  const supported = (id: string) => assetsNet(id).supported.map((s) => s.id);
  assert.deepEqual(supported("Anstalt"), [
    "Träger-Anstalt",
    "Anstalt-Einrichtung",
  ]);
  // Behind another institution they would add nothing to its share.
  assert.deepEqual(supported("Ziel"), []);
  // Whoever has a share stands there with it, and nobody stands there twice.
  // The Helaba owns the Frankfurter Sparkasse, a member of the SGVHT, which
  // in turn holds shares in the Helaba.
  const mutual = [
    "sgvsh sparkasse-suedholstein",
    "helaba sgvht",
    "frankfurter-sparkasse sgvht",
    "frankfurter-sparkasse helaba",
  ];
  for (const { id } of atlas.graph.institutions) {
    const { stakes, skipped } = atlas.capitalNet(id);
    const { supported } = atlas.assetsNet(id);
    const above = stakes.filter((s) => s.target === id).map((s) => s.source);
    const below = stakes.filter((s) => s.source === id).map((s) => s.target);
    assert.equal(new Set(above).size, above.length, id + " Eigentümer");
    assert.equal(new Set(below).size, below.length, id + " Beteiligungen");
    // Only these hold each other and stand there once as owner and once as holding.
    for (const other of above.filter((other) => below.includes(other)))
      assert.ok(
        mutual.includes([id, other].sort().join(" ")),
        "Unerwartet wechselseitig: " + id + " " + other,
      );
    for (const entries of [
      [...above, ...skipped.above],
      [...below, ...skipped.below],
    ])
      assert.equal(new Set(entries).size, entries.length, id);
    const supportedIds = supported.map((r) =>
      r.source === id ? r.target : r.source,
    );
    assert.equal(new Set(supportedIds).size, supportedIds.length, id);
    for (const other of supportedIds)
      assert.ok(
        ![...above, ...below, ...skipped.above, ...skipped.below].includes(
          other,
        ),
        id,
      );
    if (id === "sparkasse-suedholstein") {
      // 16,69 % SGVSH-Stammkapital (Satzung); umgekehrt hält der SGVSH
      // 4,9 Mio. € an Südholstein. Seine bekannten Halter stehen oberhalb.
      assert.equal(
        stakes.find((s) => s.target === "sgvsh")?.share.direct.bp,
        1669,
      );
      assert.equal(
        atlas.relationship("sgvsh-sparkasse-suedholstein").cents,
        490000000n,
      );
      assert.ok(skipped.above.includes("sgvsh"));
      assert.ok(!above.includes("sgvsh"));
    }
  }
});

test("Um die öffentlichen Versicherer bleiben Versicherer und Landschaften stehen", async () => {
  const legacy = await legacyAtlas();
  const brandkasse = "landschaftliche-brandkasse-hannover";
  const net = atlas.capitalNet(brandkasse);
  assert.deepEqual(net.skipped, {
    above: [],
    below: [
      "ao-beteiligungsgesellschaft",
      "norddeutsche-gesellschaft-vermoegensanlagen",
      ...(bayern ? ["consal"] : []),
      ...(verbundunternehmen
        ? ["deutsche-assistance-service", "assistance-partner"]
        : []),
    ],
  });
  assert.equal(investments(brandkasse)["provinzial-leben-hannover"], 9000);
  assert.equal(atlas.assetsNet(brandkasse).supported.length, 7);
  assert.deepEqual(owners("oeffentliche-leben-oldenburg", legacy), {
    [brandkasse]: 7200,
    ni: 1900,
    svn: 900,
  });
  const oldenburg = atlas.capitalNet("oeffentliche-leben-oldenburg").stakes;
  // SVN holds 10 % of the Landesbrandkasse, which holds 90 % of ÖLV.
  assert.deepEqual(
    oldenburg.find((s) => s.source === "svn")?.unknownHolders?.value,
    reduce(3416n * 9n, 1000000n),
  );
  assert.deepEqual(
    oldenburg.find((s) => s.source === "region-hannover")?.share.total.value,
    reduce(1666n * 9n, 1000000n),
  );
  const dr = owners("deutsche-rueck", legacy);
  const original = {
    [brandkasse]: 2029,
    "ostfriesische-landschaft": 58,
    "sv-gebaeude": 2000,
    svn: 29,
  };
  // #34: BVV holds 25.10%; via VKB the recorded VBG, SVSaar, SVB and
  // SVRP shares (83.92%, .28%, 14.22%, 1.58%) reach Deutsche Rück.
  const throughVkb = bayern ? { vbg: 2106, svsaar: 7, svb: 357, svrp: 40 } : {};
  // #26: new direct BGV 2.5%, PH 25.10%, SAS 2.5%. PH owners:
  // 10.28% SGVSH, 22.20% SVWL, 44.50% Rheinland Holding split
  // 34/33.33/32.67, 23.02% LWL. SAS: 51% Sachsen holding,
  // 49% BSOE, itself 55% SVH / 45% Bayern Leben.
  // The remaining BW shares trace the recorded SVBW-KG capital
  // and its ten Beteiligungs-KGs (Nr. 9 is incomplete and stays).
  // Literal cohorts are rounded only at the end of those paths.
  const insurerAdditions = versichererLbs
    ? {
        bgv: 250,
        sgvsh: 258,
        svwl: 557,
        vbg: 2141,
        svsaar: 7,
        svb: 363,
        svrp: 415,
        rsgv: 380,
        "landschaftsverband-rheinland": 365,
        "landschaftsverband-westfalen-lippe": 578,
        "beteiligungsgesellschaft-sparkassen-sachsen": 128,
        sgvht: 22,
        "genossenschaftsverband-bayern": 14,
        svbw: 0,
        "kreissparkasse-heilbronn": 2,
        "sparkasse-karlsruhe": 2,
        "sparkasse-heidelberg": 1,
        "sparkasse-freiburg-noerdlicher-breisgau": 1,
        "sparkasse-kraichgau": 1,
        "sparkasse-tauberfranken": 1,
        "sparkasse-rhein-neckar-nord": 2,
        "sparkasse-offenburg-ortenau": 1,
        "sparkasse-bodensee": 1,
        "sparkasse-hegau-bodensee": 1,
        "sparkasse-hochrhein": 1,
        "sparkasse-neckartal-odenwald": 1,
        "sparkasse-schwarzwald-baar": 1,
        "svb-versicherungsbeteiligung-nr-9": 1,
        "landkreis-boeblingen": 2,
        "zv-sparkasse-pforzheim-calw": 2,
        "landkreis-ludwigsburg": 2,
        "landkreis-goeppingen": 1,
        "landkreis-esslingen": 2,
        "rems-murr-kreis": 2,
        ostalbkreis: 1,
        "landkreis-ravensburg": 1,
        "landkreis-biberach": 1,
        "landkreis-reutlingen": 1,
        "landkreis-tuebingen": 1,
        zollernalbkreis: 1,
        "sparkasse-bonndorf-stuehlingen": 0,
        "sparkasse-kinzigtal": 0,
        "sparkasse-wolfach": 0,
        "sparkasse-wiesental": 0,
        "sparkasse-st-blasien": 0,
        "bezirkssparkasse-reichenau": 0,
        "landkreis-freudenstadt": 1,
        "landkreis-heidenheim": 1,
        "landkreis-rottweil": 1,
        "landkreis-tuttlingen": 1,
        "landkreis-schwaebisch-hall": 1,
        "sparkasse-rastatt-gernsbach": 1,
        "sparkasse-pfullendorf-messkirch": 0,
        "sparkasse-baden-baden-gaggenau": 0,
        "sparkasse-hanauerland": 0,
        "sparkasse-hochschwarzwald": 0,
        "sparkasse-markgraeflerland": 0,
        "sparkasse-loerrach-rheinfelden": 0,
        "sparkasse-staufen-breisach": 0,
        "stadt-ulm": 1,
        "alb-donau-kreis": 1,
        "landkreis-sigmaringen": 0,
        hohenlohekreis: 0,
      }
    : {};
  assert.deepEqual(dr, { ...original, ...throughVkb, ...insurerAdditions });
  const rueck = atlas.capitalNet("deutsche-rueck").stakes;
  // SVN → Ostfriesische Brandkasse (25 %) → Deutsche Rück (1,15 %).
  assert.deepEqual(
    rueck.find((s) => s.source === "svn")?.unknownHolders?.value,
    reduce(3416n * 25n * 115n, 10000n * 100n * 10000n),
  );
  assert.equal(
    rueck.find((s) => s.source === brandkasse)?.share.total.bp,
    2029,
  );
  assert.equal(
    rueck.find((s) => s.source === "sv-gebaeude")?.share.total.bp,
    2000,
  );
  assert.deepEqual(legacy.capitalNet("svn").skipped, {
    above: [],
    below: [
      ...(verbundunternehmen ? ["siz"] : []),
      ...(bayern ? ["consal"] : []),
      ...(verbundunternehmen
        ? ["deutsche-assistance-service", "assistance-partner"]
        : []),
    ],
  });
});

test("Jeder Versicherer ist als solcher gekennzeichnet, auch eine tatsächlich rückversichernde Holding", () => {
  // Provinzial Holding GB 2025 PDF-S.13; SV Konzern GB 2025 PDF-S.4:
  // both actively undertake reinsurance business (Glossar: Versicherer).
  const active = new Set([
    ...(versichererLbs
      ? [
          "provinzial-holding",
          "sv-holding-stuttgart",
          "bgv-versicherung",
          "badische-rechtsschutzversicherung",
          "andsafe",
        ]
      : []),
    ...(verbundunternehmen ? ["skp-re"] : []),
  ]);
  for (const id of active)
    assert.equal(atlas.profile(id).kind, "Versicherer", id);
  if (!versichererLbs) {
    for (const id of ["provinzial-holding", "sv-holding-stuttgart"])
      assert.equal(atlas.profile(id).kind, "Gesellschaft", id);
  }
  for (const { id } of atlas.graph.institutions) {
    const { kind, name } = atlas.profile(id);
    assert.equal(
      kind === "Versicherer",
      active.has(id) ||
        (id !== "s-vm" &&
          /versicherung|brandkasse|pensionskasse|krankenkasse|pojišťovna/i.test(
            name ?? "",
          ) &&
          !/gesellschaft|holding|vertriebs- und service|beteiligungs-gmbh/i.test(
            name ?? "",
          )),
      id,
    );
  }
});

test("Jeder Sparkassenzweckverband ist als solcher gekennzeichnet, kein anderer Verband", () => {
  for (const { id } of atlas.graph.institutions) {
    const { kind, name, type } = atlas.profile(id);
    assert.equal(
      type === "Sparkassenzweckverband",
      kind === "Verband" &&
        /sparkassenzweckverband|zweckverband .*sparkasse/i.test(name ?? ""),
      id,
    );
  }
  assert.throws(
    () =>
      loadAtlas(
        snapshotOf([["A", "B", "50/100"]], {
          institution: { A: { type: "Sparkassenzweckverband" } },
        }),
      ),
    /Sparkassenzweckverband ohne Verband: A/,
  );
});

test("Hinter einem Regionalverband zeigt das Netz nur, woran er selbst beteiligt ist", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["Sparkasse", "Verband", "50/100"],
        ["Verband", "Bank", "40/100"],
        ["Verband", "Versicherer", "20/100"],
        ["Bank", "Tochter", "50/100"],
        ["Bank", "Gemeinsam", "10/100"],
        // Ways around the association.
        ["Sparkasse", "Direkt", "30/100"],
        ["Direkt", "Enkel", "50/100"],
        ["Sparkasse", "Gemeinsam", "10/100"],
        ["Gemeinsam", "Urenkel", "50/100"],
      ],
      {
        institution: {
          Verband: { kind: "Verband" },
          Bank: { kind: "Bank" },
          Direkt: { kind: "Bank" },
          Gemeinsam: { kind: "Bank" },
        },
      },
    ),
  );
  const net = totals(atlas.capitalNet("Sparkasse"));
  assert.deepEqual(Object.keys(net).sort(), [
    "Sparkasse > Bank",
    "Sparkasse > Direkt",
    "Sparkasse > Enkel",
    "Sparkasse > Gemeinsam",
    "Sparkasse > Urenkel",
    "Sparkasse > Verband",
    "Sparkasse > Versicherer",
  ]);
  // The value counts every way, also the one through the association.
  assert.equal(net["Sparkasse > Gemeinsam"], 1200);
  // The calculation keeps what the net leaves out.
  assert.equal(atlas.capitalShare("Sparkasse", "Tochter").total.bp, 1000);
  // The association's own net shows everything behind it.
  assert.ok("Verband > Tochter" in totals(atlas.capitalNet("Verband")));
});
