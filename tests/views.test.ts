// „Einfluss“ und „Vermögen“ (#94): jede Regel an kleinen Netzen, dazu der ganze Bestand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas, type Connection } from "../src/atlas.ts";
import { atlas } from "../src/model.ts";
import { add } from "../src/shares.ts";
import type { NetView } from "../src/views.ts";
import { evidence, snapshotOf, type Stake } from "./example.ts";

/** Each line as "source > target": the basis points, "mindestens n" or "offen". */
const figures = ({ stakes }: NetView) =>
  Object.fromEntries(
    stakes.map((s) => [
      s.source + " > " + s.target,
      s.total.bp ??
        (s.known.state === "berechnet" ? "mindestens " + s.known.bp : "offen"),
    ]),
  );
const owners = (view: NetView, id: string) =>
  Object.fromEntries(
    Object.entries(figures(view))
      .filter(([line]) => line.endsWith("> " + id))
      .map(([line, value]) => [line.split(" > ")[0], value]),
  );
const holdings = (view: NetView, id: string) =>
  Object.fromEntries(
    Object.entries(figures(view))
      .filter(([line]) => line.startsWith(id + " >"))
      .map(([line, value]) => [line.split(" > ")[1], value]),
  );
const load = (stakes: Stake[], extra?: Parameters<typeof snapshotOf>[1]) =>
  loadAtlas(snapshotOf(stakes, extra));
const trust = (source: string, target: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Treuhand", evidence },
});
const full = "vollständig";
const separateInfluenceReports = [
  "bayernlb-voeb-immobilienanalyse",
  "svb-deka-erwerbsgesellschaft",
  "svb-deutsche-leasing-kg",
];

const unquotedMembership = (target: string, row: Connection) =>
  atlas.profile(target).kind === "Verband" &&
  row.kinds.includes("Mitgliedschaft") &&
  row.bp === null &&
  row.associationBp === null;

test("Wer mehr als 50 % hat, dem zählen deren Anteile voll, zusammen mit den eigenen", () => {
  const net = load(
    [
      ["Land", "Holding", "60/100"],
      ["X", "Holding", "40/100"],
      ["Land", "Bank", "10/100"],
      ["Holding", "Bank", "50/100"],
      ["Y", "Bank", "40/100"],
    ],
    { structure: { Holding: full, Bank: full } },
  );
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), {
    Land: 6000,
    Y: 4000,
  });
  assert.deepEqual(net.influenceNet("Bank").skipped.above, ["Holding"]);
  assert.deepEqual(holdings(net.influenceNet("Land"), "Land"), { Bank: 6000 });
  // The wealth view multiplies as before.
  assert.deepEqual(owners(net.assetsNet("Bank"), "Bank"), {
    Land: 4000,
    X: 2000,
    Y: 4000,
  });
});

test("Genau 50 % sind keine Mehrheit, die Gesellschaft bleibt selbst stehen", () => {
  const net = load(
    [
      ["A", "Holding", "50/100"],
      ["B", "Holding", "50/100"],
      ["Holding", "Bank", "80/100"],
      ["A", "Bank", "20/100"],
      ["Bank", "Tochter", "100/100"],
    ],
    {
      structure: { Holding: full, Bank: full, Tochter: full },
      institution: { Bank: { kind: "Bank" } },
    },
  );
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), {
    Holding: 8000,
    A: 2000,
  });
  // Nobody moves up: A holds the Holding itself, not what lies behind it.
  assert.deepEqual(holdings(net.influenceNet("B"), "B"), { Holding: 5000 });
  assert.deepEqual(holdings(net.assetsNet("B"), "B"), {
    Bank: 4000,
    Tochter: 4000,
  });
});

test("Die Mehrheit kann auch erst mit den Anteilen der Beherrschten entstehen", () => {
  const net = load(
    [
      ["A", "Tochter", "100/100"],
      ["A", "Ziel", "30/100"],
      ["Tochter", "Ziel", "30/100"],
      ["B", "Ziel", "40/100"],
      ["Ziel", "Enkel", "70/100"],
    ],
    { structure: { Tochter: full, Ziel: full } },
  );
  assert.deepEqual(owners(net.influenceNet("Enkel"), "Enkel"), { A: 7000 });
});

test("Bei gegenseitiger Beteiligung zählt jeder Anteil genau einmal", () => {
  const net = load(
    [
      ["A", "B", "60/100"],
      ["X", "B", "40/100"],
      ["B", "A", "60/100"],
      ["Y", "A", "40/100"],
      ["A", "Ziel", "30/100"],
      ["B", "Ziel", "70/100"],
    ],
    { structure: { A: full, B: full, Ziel: full } },
  );
  const view = net.influenceNet("Ziel");
  const total = view.stakes
    .filter((s) => s.target === "Ziel")
    .reduce((sum, s) => sum + s.total.bp!, 0);
  assert.equal(total, 10000);
});

test("Niemand ist an sich selbst beteiligt, der Anteil der eigenen Tochter bleibt bei ihr", () => {
  const net = load(
    [
      ["Bank", "Tochter", "60/100"],
      ["X", "Tochter", "40/100"],
      ["Tochter", "Bank", "20/100"],
      ["Y", "Bank", "40/100"],
      ["Z", "Bank", "40/100"],
    ],
    { structure: { Tochter: full, Bank: full } },
  );
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), {
    Tochter: 2000,
    Y: 4000,
    Z: 4000,
  });
});

test("Ohne Treugeber-Mehrheit und ohne Kette bleibt nichts liegen: Treuhand zählt beim Treugeber", () => {
  const net = load(
    [
      ["Treuhaender", "Bank", "20/100"],
      ["Land", "Bank", "80/100"],
    ],
    {
      relationships: [trust("Geber", "Treuhaender")],
      structure: { Bank: full },
    },
  );
  const view = net.influenceNet("Bank");
  assert.deepEqual(owners(view, "Bank"), { Geber: 2000, Land: 8000 });
  assert.deepEqual(view.stakes.find((s) => s.source === "Geber")!.via, [
    "Treuhaender",
  ]);
  assert.deepEqual(owners(net.assetsNet("Bank"), "Bank"), {
    Geber: 2000,
    Land: 8000,
  });
  // Also seen from the Treugeber, in both views.
  assert.deepEqual(holdings(net.influenceNet("Geber"), "Geber"), {
    Bank: 2000,
  });
  assert.deepEqual(holdings(net.assetsNet("Geber"), "Geber"), { Bank: 2000 });
  assert.ok(net.influenceNet("Geber").differs);
});

test("Hält der Treuhänder auch über einen Endpunkt, heißt es beim Treugeber mindestens", () => {
  const net = load(
    [
      ["Treuhaender", "Holding", "30/100"],
      ["Y", "Holding", null],
      ["Holding", "Bank", "90/100"],
      ["Geber", "Bank", "10/100"],
    ],
    {
      relationships: [trust("Geber", "Treuhaender")],
      structure: { Holding: "teilweise", Bank: full },
    },
  );
  const view = net.assetsNet("Bank");
  assert.deepEqual(owners(view, "Bank"), {
    Holding: 9000,
    Geber: "mindestens 1000",
  });
  assert.deepEqual(view.stakes.find((s) => s.source === "Geber")!.elsewhere, [
    "Holding",
  ]);
  assert.equal(holdings(net.assetsNet("Geber"), "Geber").Bank, 3700);
});

test("Auch bei einem Sammelknoten zählt die Treuhand beim Treugeber", () => {
  const net = load(
    [
      ["Treuhaender", "Bank", "60/100"],
      ["Bank", "Tochter", "100/100"],
    ],
    {
      relationships: [trust("Fonds", "Treuhaender")],
      institution: { Fonds: { collective: true }, Bank: { kind: "Bank" } },
    },
  );
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), { Fonds: 6000 });
  assert.deepEqual(owners(net.assetsNet("Bank"), "Bank"), { Fonds: 6000 });
  // Also seen from the node itself, with what its majority brings along.
  assert.deepEqual(holdings(net.influenceNet("Fonds"), "Fonds"), {
    Bank: 6000,
    Tochter: 10000,
  });
});

test("Bei mehreren einzeln erfassten Treugebern bleibt der Anteil beim Treuhänder", () => {
  const net = load([["Treuhaender", "Bank", "100/100"]], {
    relationships: [
      trust("Fonds", "Treuhaender"),
      trust("Zweiter", "Treuhaender"),
    ],
    structure: { Bank: full },
  });
  for (const view of [net.influenceNet("Bank"), net.assetsNet("Bank")])
    assert.deepEqual(owners(view, "Bank"), { Treuhaender: 10000 });
});

test("Fehlt in der Kette ein belegter Anteil, heißt es mindestens, ohne jeden Anteil nur offen", () => {
  const net = load(
    [
      ["Land", "Bank", "30/100"],
      ["Land", "Holding", null],
      ["Holding", "Bank", "20/100"],
      ["Verein", "Bank", null],
    ],
    {
      institution: { Land: { kind: "Land" } },
    },
  );
  for (const view of [net.influenceNet("Bank"), net.assetsNet("Bank")]) {
    const { Land, Verein } = owners(view, "Bank");
    assert.equal(Land, "mindestens 3000");
    assert.equal(Verein, "offen");
  }
});

test("Träger ohne Anteil bleiben mit offen stehen, reine Mitgliedschaften entfallen", () => {
  const role = (source: string, target: string, value: string) => ({
    id: source + "-" + target,
    source,
    target,
    role: { value, evidence },
  });
  const net = load(
    [
      ["Versicherer", "Tochter", "100/100"],
      ["Tochter", "Enkel", "100/100"],
    ],
    {
      relationships: [
        role("Traeger", "Versicherer", "Trägerschaft"),
        role("Mitglied", "Versicherer", "Mitgliedschaft"),
        role("GP", "Versicherer", "Komplementärstellung"),
      ],
    },
  );
  for (const view of [
    net.influenceNet("Versicherer"),
    net.assetsNet("Versicherer"),
  ]) {
    assert.deepEqual(
      view.supported.map((s) => [s.source, s.open]),
      [["Traeger", true]],
    );
    assert.deepEqual(owners(view, "Versicherer"), {});
  }
});

test("Ein Anteil am Zweckverband über 50 % zählt wie eine Mehrheit", () => {
  const member = (source: string, share: number) => ({
    id: source + "-zv",
    source,
    target: "ZV",
    role: { value: "Mitgliedschaft", evidence },
    associationShare: { value: share, evidence },
  });
  const net = load([], {
    relationships: [
      member("Kreis", 8800),
      member("Stadt", 1200),
      {
        id: "zv-sparkasse",
        source: "ZV",
        target: "Sparkasse",
        role: { value: "Trägerschaft", evidence },
        soleHolder: true,
      },
    ],
    structure: { ZV: "nicht erfasst", Sparkasse: "nicht erfasst" },
    institution: {
      ZV: { kind: "Verband", type: "Sparkassenzweckverband" },
      Sparkasse: { kind: "Bank" },
    },
  });
  assert.deepEqual(owners(net.influenceNet("Sparkasse"), "Sparkasse"), {
    Kreis: 10000,
  });
  assert.deepEqual(owners(net.assetsNet("Sparkasse"), "Sparkasse"), {
    Kreis: 8800,
    Stadt: 1200,
  });
});

test("Eine belegte Anteilsmehrheit ohne Stimmenmehrheit am Zweckverband zählt nicht als Einfluss", () => {
  const member = (source: string, share: number) => ({
    id: source + "-zv",
    source,
    target: "ZV",
    role: { value: "Mitgliedschaft", evidence },
    associationShare: { value: share, evidence },
  });
  const net = load([], {
    relationships: [
      { ...member("Stadt", 5504), noVotingMajority: { value: true, evidence } },
      member("Kreis", 4496),
      {
        id: "zv-sparkasse",
        source: "ZV",
        target: "Sparkasse",
        role: { value: "Trägerschaft", evidence },
        soleHolder: true,
      },
    ],
    structure: { ZV: "nicht erfasst", Sparkasse: "nicht erfasst" },
    institution: {
      ZV: { kind: "Verband", type: "Sparkassenzweckverband" },
      Sparkasse: { kind: "Bank" },
    },
  });
  assert.deepEqual(owners(net.influenceNet("Sparkasse"), "Sparkasse"), {
    ZV: 10000,
  });
  assert.deepEqual(holdings(net.influenceNet("Stadt"), "Stadt"), { ZV: 5504 });
  assert.deepEqual(owners(net.assetsNet("Sparkasse"), "Sparkasse"), {
    Stadt: 5504,
    Kreis: 4496,
  });
  assert.deepEqual(holdings(net.assetsNet("Stadt"), "Stadt"), {
    Sparkasse: 5504,
  });
});

test("Hinter einem Regionalverband wird nicht weiter nach oben gezählt", () => {
  const net = load(
    [
      ["Sparkasse", "Verband", "60/100"],
      ["Verband", "Bank", "100/100"],
    ],
    { institution: { Verband: { kind: "Verband" } } },
  );
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), {
    Verband: 10000,
  });
});

test("Am Regionalverband stehen von unten auch unmittelbare Anteile, für den Träger einer Mehrheit voll", () => {
  const net = load(
    [
      ["Kreis", "Sparkasse", "60/100"],
      ["Stadt", "Sparkasse", "40/100"],
      ["Sparkasse", "Verband", "70/100"],
      ["Andere", "Verband", "30/100"],
      ["Verband", "Bank", "100/100"],
    ],
    {
      institution: {
        Verband: { kind: "Verband" },
        Sparkasse: { kind: "Bank" },
        Bank: { kind: "Bank" },
      },
      structure: { Sparkasse: full, Verband: full, Bank: full },
    },
  );
  const from = (id: string) => holdings(net.influenceNet(id), id);
  assert.deepEqual(from("Sparkasse"), { Verband: 7000 });
  assert.deepEqual(from("Kreis"), { Sparkasse: 6000, Verband: 7000 });
  // No majority, so nothing beyond the Sparkasse.
  assert.deepEqual(from("Stadt"), { Sparkasse: 4000 });
  // The Verband keeps its own holders, and nobody stands in for it.
  assert.deepEqual(owners(net.influenceNet("Verband"), "Verband"), {
    Sparkasse: 7000,
    Andere: 3000,
  });
  assert.deepEqual(owners(net.influenceNet("Bank"), "Bank"), {
    Verband: 10000,
  });
});

test("Unmittelbare Anteile am Regionalverband im Bestand", () => {
  const at = (id: string, verband: string) =>
    holdings(atlas.influenceNet(id), id)[verband];
  assert.equal(at("haspa", "hsgv"), 7487);
  assert.equal(at("sparkasse-hannover", "svn"), 1666);
  assert.equal(at("sparkasse-magdeburg", "osv"), 262);
  // 1,22 % of each Kreissparkasse. It has exactly 50 % of the Sparkasse
  // Osnabrück, which is no majority: only by wealth half of its 6,56 % counts.
  const district = "landkreis-osnabrueck";
  assert.equal(at(district, "svn"), 244);
  assert.equal(holdings(atlas.assetsNet(district), district).svn, 572);
});

test("Einfluss erfasst unmittelbare Beteiligungen von der Quellseite und trennt offene Mitgliedschaften und Berichte", () => {
  const outgoing = new Map<string, Connection[]>();
  for (const { id } of atlas.graph.institutions) {
    for (const row of atlas.profile(id).stakes.rows) {
      const rows = outgoing.get(row.source) ?? [];
      rows.push(row);
      outgoing.set(row.source, rows);
    }
  }
  let checked = 0;
  for (const { id, short } of atlas.graph.institutions) {
    const view = atlas.influenceNet(id);
    const shown = new Set([
      ...view.stakes
        .filter((s) => s.source === id)
        .flatMap((s) => [s.target, ...s.via]),
      ...view.skipped.below,
    ]);
    for (const row of outgoing.get(id) ?? []) {
      checked++;
      if (separateInfluenceReports.includes(row.id)) {
        assert.ok(
          view.reportedAggregates?.some((report) => report.id === row.id),
          row.id,
        );
      } else if (unquotedMembership(row.target, row)) {
        assert.ok(
          !view.stakes.some(
            (stake) =>
              stake.target === row.target && stake.holders.includes(id),
          ),
          row.id,
        );
      } else {
        assert.ok(
          shown.has(row.target),
          `${short} → ${atlas.profile(row.target).short}`,
        );
      }
    }
  }
  assert.ok(checked > 300, String(checked));
});

test("Im Bestand steht kein Treuhänder mitten in einer Kette", () => {
  // „Vermögen“ passes on what a trustee holds at the upper end of a chain only
  // (ADR-0009). A chain goes on above it if somebody holds the trustee or the
  // Treugeber, or if one Treuhand follows another.
  const trusts = atlas.graph.relationships.filter((r) =>
    r.kinds.includes("Treuhand"),
  );
  assert.ok(trusts.length > 0);
  for (const { source, target } of trusts) {
    for (const id of [source, target])
      assert.deepEqual(atlas.profile(id).stakes.rows, [], id);
    assert.ok(!trusts.some((r) => r.target === source), source);
  }
});

test("Die vier Fälle des Entwurfs", () => {
  const ol = "oeffentliche-leben-oldenburg";
  assert.deepEqual(owners(atlas.influenceNet(ol), ol), {
    "landschaftliche-brandkasse-hannover": 9000,
    ni: 1000,
  });
  const brandkasse = "ostfriesische-brandkasse";
  assert.deepEqual(owners(atlas.influenceNet(brandkasse), brandkasse), {
    "ostfriesische-landschaft": 5000,
    "landschaftliche-brandkasse-hannover": 2500,
    svn: 2500,
  });
  assert.equal(owners(atlas.influenceNet("nordlb"), "nordlb").ni, 5811);
  assert.equal(holdings(atlas.influenceNet("ni"), "ni").nordlb, 5811);

  for (const { id, retained, goettingen, otherOwners } of [
    {
      id: ol,
      retained: 307,
      goettingen: 5,
      otherOwners: { "landschaftliche-brandkasse-hannover": 7200, ni: 1900 },
    },
    {
      id: brandkasse,
      retained: 854,
      goettingen: 14,
      otherOwners: {
        "ostfriesische-landschaft": 5000,
        "landschaftliche-brandkasse-hannover": 2500,
      },
    },
    { id: "nordlb", retained: 303, goettingen: 5, otherOwners: { ni: 5811 } },
  ]) {
    const view = atlas.assetsNet(id);
    const shares = owners(view, id);
    for (const [source, bp] of Object.entries(otherOwners))
      assert.equal(shares[source], bp, `${source} → ${id}`);
    const rows = view.stakes.filter((stake) => stake.target === id);
    const svn = rows.find((stake) => stake.source === "svn");
    assert.equal(svn?.total.bp, retained, id);
    assert.equal(svn?.unknownHolders?.bp, retained, id);
    assert.equal(svn?.unknownHolderFactor?.bp, 3416, id);
    // Landkreis Göttingen is known to hold 40% of the Osterode association,
    // which holds its Sparkasse; the Sparkasse holds 1.38% of SVN.
    assert.equal(
      shares["landkreis-goettingen"],
      "mindestens " + goettingen,
      id,
    );
    const known = add(
      rows.flatMap(({ known }) => (known.value ? [known.value] : [])),
    );
    assert.deepEqual(known, { numerator: 1n, denominator: 1n }, id);
  }
  for (const view of [atlas.influenceNet("saarlb"), atlas.assetsNet("saarlb")])
    assert.deepEqual(owners(view, "saarlb"), {
      sl: "offen",
      svsaar: "offen",
      "srv-kg": "offen",
    });
});

test("Hinter einem Zweckverband mit bekannten Anteilen stehen in Vermögen seine Mitglieder", () => {
  const bank = "sparkasse-minden-luebbecke";
  assert.deepEqual(owners(atlas.assetsNet(bank), bank), {
    "kreis-minden-luebbecke": 4900,
    "stadt-minden": 4200,
    "stadt-petershagen": 900,
  });
});

test("Kein Zweckverband mit vollständigen Anteilen steht in Vermögen als Eigentümer", () => {
  let checked = 0;
  for (const { id } of atlas.graph.institutions) {
    const { type, association } = atlas.profile(id);
    if (type !== "Sparkassenzweckverband" || !association?.complete) continue;
    for (const { target: bank } of atlas.profile(id).sponsorships) {
      checked++;
      const { assetsNet } = atlas;
      const stated = Object.keys(owners(assetsNet(bank), bank));
      assert.ok(!stated.includes(id), id);
      for (const { source } of association.rows)
        assert.ok(stated.includes(source), `${source} fehlt an ${bank}`);
    }
  }
  assert.ok(checked > 50, String(checked));
});

test("Ein Zweckverband mit unbekannten Anteilen bleibt in Vermögen stehen", () => {
  assert.deepEqual(owners(atlas.assetsNet("mbs"), "mbs"), { "zv-mbs": 10000 });
});

test("Treuhand an NORD/LB und Helaba: Die Fonds stehen statt der FIDES-Gesellschaften", () => {
  const funds = ["sicherungsreserve", "sparkassenstuetzungsfonds"];
  // Part of the Helaba belongs to itself, by way of the Frankfurter Sparkasse
  // and the SGVHT. That part counts for the others: 4,11 % ÷ (100 % − 7,77 %).
  for (const [bank, share, assets] of [
    ["nordlb", 1189, 1189],
    ["helaba", 411, 445],
  ] as const)
    for (const [view, expected] of [
      [atlas.influenceNet(bank), share],
      [atlas.assetsNet(bank), assets],
    ] as const) {
      const shares = owners(view, bank);
      for (const fund of funds) assert.equal(shares[fund], expected);
      for (const trustee of ["alpha", "beta", "gamma", "delta"])
        assert.ok(!(trustee in shares), trustee);
    }
  for (const fund of funds)
    assert.deepEqual(holdings(atlas.influenceNet(fund), fund), {
      nordlb: 1189,
      helaba: 411,
    });
});

test("Treuhand zählt vollständig und der Treugeber bleibt benannt", () => {
  const held = atlas
    .influenceNet("gamma")
    .stakes.find((s) => s.target === "nordlb")!;
  assert.deepEqual(held.principals, ["sparkassenstuetzungsfonds"]);
});

test("Eine belegte Kapitalbeteiligung an einem Verband bleibt in beiden Richtungen offen", () => {
  const source = "sgvsh";
  const target = "dsgv-oek";
  for (const focus of [source, target]) {
    const net = atlas.influenceNet(focus);
    const stake = net.stakes.find(
      (row) => row.source === source && row.target === target,
    );
    assert.ok(stake, focus);
    assert.equal(stake.kind, "Kapitalbeteiligung");
    assert.equal(stake.known.bp, null);
    assert.equal(stake.total.state, "offen");
    assert.deepEqual(
      stake.steps.map((step) => step.id),
      ["sgvsh-dsgv-oek"],
    );
  }
});

test("Eine unbezifferte Mitgliedschaft mit Kapitalbezug bleibt in beiden Einflussrichtungen beim Verband", () => {
  const { source, target } = atlas.relationship(
    "landessparkasse-oldenburg-svn",
  );
  for (const focus of [source, target]) {
    assert.ok(
      !atlas
        .influenceNet(focus)
        .stakes.some(
          (stake) => stake.target === target && stake.holders.includes(source),
        ),
      focus,
    );
  }
});

test("Zu jeder Institution mit vollständig belegten Anteilen ergibt Einfluss 100 %", () => {
  let checked = 0;
  for (const { id, short } of atlas.graph.institutions) {
    const { stakes, structure, association } = atlas.profile(id);
    const complete =
      stakes.basis === "Kapitalquote"
        ? structure.status === "vollständig" &&
          stakes.rows.every((r) => r.bp !== null)
        : stakes.basis === "Verbandsanteil"
          ? !!association?.complete
          : stakes.rows.length > 0;
    if (!complete) continue;
    checked++;
    // What is counted. "mindestens" says that a share may yet move here.
    const shares = atlas
      .influenceNet(id)
      .stakes.filter((s) => s.target === id)
      .map((s) => s.known);
    let min = 0;
    let max = 0;
    for (const share of shares) {
      assert.equal(share.state, "berechnet", short);
      if (share.state !== "berechnet") continue;
      min += Number(share.min.numerator) / Number(share.min.denominator);
      max += Number(share.max.numerator) / Number(share.max.denominator);
    }
    // Published quotes are rounded, so 100 % has to lie within their bounds.
    assert.ok(min <= 1 + 1e-9 && max >= 1 - 1e-9, `${short}: ${min} – ${max}`);
  }
  assert.ok(checked > 80, String(checked));
});

test("Einfluss zählt unmittelbare Anteile genau einmal und weist offene Mitgliedschaften und Sonderberichte getrennt aus", () => {
  const outgoingReports = new Map(
    separateInfluenceReports.map((id) => {
      const { source } = atlas.relationship(id);
      const report = atlas
        .influenceNet(source)
        .reportedAggregates?.find((row) => row.id === id);
      assert.ok(report, id);
      return [id, report];
    }),
  );
  const checkedReports = new Set<string>();
  for (const { id, short } of atlas.graph.institutions) {
    const net = atlas.influenceNet(id);
    const counted = net.stakes.filter((stake) => stake.target === id);
    const profile = atlas.profile(id);
    const expected = profile.stakes.rows.filter((row) => {
      const report = outgoingReports.get(row.id);
      if (report) {
        assert.deepEqual(
          net.reportedAggregates?.find((report) => report.id === row.id),
          report,
          row.id,
        );
        assert.ok(!counted.some((stake) => stake.holders.includes(row.source)));
        checkedReports.add(row.id);
        return false;
      }
      return !unquotedMembership(id, row);
    });
    assert.deepEqual(
      counted.flatMap((stake) => stake.holders).sort(),
      expected.map((row) => row.source).sort(),
      short,
    );
  }
  assert.deepEqual(checkedReports, new Set(separateInfluenceReports));
});

test("Der Einfluss ist bei jeder Institution schnell berechnet", (t) => {
  const { institutions } = atlas.graph;
  const start = performance.now();
  for (const { id } of institutions) atlas.influenceNet(id);
  const each = (performance.now() - start) / institutions.length;
  t.diagnostic(`${each.toFixed(1)} ms je Institution`);
  assert.ok(each < 20);
});
