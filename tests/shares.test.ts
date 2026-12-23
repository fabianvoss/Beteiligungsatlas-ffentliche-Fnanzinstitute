import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import {
  evidence,
  snapshotOf,
  combinedStake as combined,
  groupValue as group,
  type Stake,
} from "./example.ts";
import { atlas, reference } from "../src/model.ts";

/** An atlas of these stakes, see `snapshotOf`. */
const network = (...input: Parameters<typeof snapshotOf>) =>
  loadAtlas(snapshotOf(...input));

test("10 % unmittelbar und 50 % von 40 % mittelbar ergeben 30 % insgesamt", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["A", "B", "50/100"],
    ["B", "C", "40/100"],
  ]).capitalShare("A", "C");
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.bp, 2000);
  assert.equal(share.total.bp, 3000);
  assert.deepEqual(
    share.paths.map((p) => [p.steps.map((s) => s.id), p.share.bp]),
    [
      [["A-C"], 1000],
      [["A-B", "B-C"], 2000],
    ],
  );
});

test("Exakte Beträge bleiben über alle Pfade erhalten, gerundet wird erst das Ergebnis", () => {
  // Three times 1/3 × 1/100. Rounding each path first would give 0,99 %.
  const share = network([
    ["A", "B1", "100/300"],
    ["A", "B2", "100/300"],
    ["A", "B3", "100/300"],
    ["B1", "C", "10/1000"],
    ["B2", "C", "10/1000"],
    ["B3", "C", "10/1000"],
  ]).capitalShare("A", "C");
  assert.deepEqual(
    share.paths.map((p) => p.share.bp),
    [33, 33, 33],
  );
  assert.equal(share.indirect.bp, 100);
  assert.deepEqual(share.total.value, { numerator: 1n, denominator: 100n });
  assert.equal(share.total.exact, true);
});

test("Eine veröffentlichte Quote ohne Beträge fließt ein und kennzeichnet das Ergebnis als gerundete Rechengrundlage", () => {
  const share = network([
    ["A", "B", "12.14"],
    ["B", "C", "50/100"],
  ]).capitalShare("A", "C");
  assert.equal(share.indirect.bp, 607);
  assert.equal(share.total.bp, 607);
  assert.equal(share.total.exact, false);
  assert.deepEqual(
    share.paths[0].steps.map((s) => s.input),
    ["veröffentlichte Quote", "Betrag"],
  );
});

test("Eine Mitgliedschaft vermittelt keinen Kapitalanteil und bleibt als institutionelle Verbindung sichtbar", () => {
  const share = network(
    [
      ["A", "C", "10/100"],
      ["B", "C", "40/100"],
    ],
    {
      relationships: [
        {
          id: "A-B",
          source: "A",
          target: "B",
          role: { value: "Mitgliedschaft", evidence },
        },
      ],
    },
  ).capitalShare("A", "C");
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.state, "nicht erfasst");
  assert.equal(share.total.bp, 1000);
  assert.equal(share.paths.length, 1);
  assert.deepEqual(
    share.institutional.paths.map((path) =>
      path.map((r) => [r.source, r.kind, r.target]),
    ),
    [
      [
        ["A", "Mitgliedschaft", "B"],
        ["B", "Kapitalbeteiligung", "C"],
      ],
    ],
  );
});

test("Eine unbekannte Quote hält die Gesamtsumme offen, der belegte Teil bleibt sichtbar", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["A", "B", null],
    ["B", "C", "40/100"],
  ]).capitalShare("A", "C");
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.state, "offen");
  assert.equal(share.total.state, "offen");
  assert.equal(share.total.bp, null);
  assert.equal(share.known.bp, 1000);
  assert.deepEqual(share.open, [{ reason: "offene Quote", connection: "A-B" }]);
  assert.deepEqual(
    share.paths[1].steps.map((s) => s.input),
    ["offen", "Betrag"],
  );
});

test("Fehlende Nachweise und Quellenkonflikte lassen den betroffenen Pfad offen", () => {
  const relation = (fields: object) => ({
    id: "A-B",
    source: "A",
    target: "B",
    ...fields,
  });
  const stakes: Stake[] = [["B", "C", "40/100"]];
  const unproven = network(stakes, {
    relationships: [relation({ quote: { value: 5000, evidence: [] } })],
  }).capitalShare("A", "C");
  assert.equal(unproven.total.state, "offen");
  assert.deepEqual(unproven.open, [
    { reason: "Beteiligung nicht belegt", connection: "A-B" },
  ]);
  const disputed = network([...stakes, ["X", "B", "1/100"]], {
    relationships: [
      relation({
        capital: { value: "50", evidence },
        quote: {
          value: 6000,
          evidence: [...evidence, { ...evidence[0], location: "Tabelle 2" }],
          conflict: {
            question: "Welche Quote ist maßgeblich?",
            checks: {
              entity: "Derselbe Rechtsträger",
              asOf: "Derselbe Stichtag",
              basis: "Dieselbe Bezugsgröße",
              rounding: "Keine Rundungsfrage",
            },
          },
        },
      }),
    ],
  }).capitalShare("A", "C");
  assert.equal(disputed.total.state, "offen");
  assert.deepEqual(disputed.open, [
    { reason: "Quellenkonflikt", connection: "A-B" },
  ]);
});

test("Eine wechselseitige Beteiligung lässt die Gesamtsumme offen und nennt den Kreis", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["A", "B", "50/100"],
    ["B", "C", "40/100"],
    ["C", "B", "20/100"],
  ]).capitalShare("A", "C");
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.state, "offen");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 3000);
  assert.deepEqual(share.open, [
    { reason: "Kreis", institutions: ["C", "B"], connections: ["B-C", "C-B"] },
  ]);
  assert.deepEqual(
    share.paths.map((p) => p.steps.map((s) => [s.id, s.circular])),
    [
      [["A-C", false]],
      [
        ["A-B", false],
        ["B-C", true],
      ],
    ],
  );
});

test("Auch ein Kreis neben der Beteiligungskette ist an einem Schritt erkennbar", () => {
  const marked = (stakes: Stake[]) =>
    network(stakes)
      .capitalShare("A", "C")
      .paths.flatMap((p) => p.steps)
      .flatMap((s) => (s.circular ? [s.id] : []));
  assert.deepEqual(
    marked([
      ["A", "B", "50/100"],
      ["B", "C", "40/100"],
      ["B", "D", "10/100"],
      ["D", "B", "10/100"],
    ]),
    ["B-C"],
  );
  // A meets the circle only at the target itself.
  assert.deepEqual(
    marked([
      ["A", "C", "50/100"],
      ["C", "D", "10/100"],
      ["D", "C", "10/100"],
    ]),
    ["A-C"],
  );
});

test("Ein Kreis außerhalb der Beteiligungskette berührt das Ergebnis nicht", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["X", "C", "40/100"],
    ["X", "Y", "10/100"],
    ["Y", "X", "10/100"],
  ]).capitalShare("A", "C");
  assert.equal(share.total.bp, 1000);
  assert.deepEqual(share.open, []);
});

test("Ein veröffentlichter Gruppenwert steht neben der berechneten Summe und zählt nicht zusätzlich", () => {
  const share = network(
    [
      ["A", "C", "10/100"],
      ["A", "B", "100/100"],
      ["B", "C", "40/100"],
      ["X", "C", "50/100"],
    ],
    { groups: [group("A gesamt", ["A", "B"], 5000)] },
  ).capitalShare("A", "C");
  assert.equal(share.total.bp, 5000);
  assert.deepEqual(
    share.summaries.map((s) => [s.short, s.members, s.published.value, s.use]),
    [["A gesamt", ["A", "B"], 5000, "Vergleich"]],
  );
});

test("Bei offenen Einzelanteilen tritt der veröffentlichte Gruppenwert an ihre Stelle", () => {
  const share = network(
    [
      ["A", "C", "10"],
      ["A", "B", "100/100"],
      ["B", "C", null],
      ["A", "D", "50/100"],
      ["D", "C", "20"],
    ],
    { groups: [group("A gesamt", ["A", "B"], 5000)] },
  ).capitalShare("A", "C");
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.state, "offen");
  assert.deepEqual(
    share.paths.map((p) => [p.steps.length, p.replaced]),
    [
      [1, true],
      [2, true],
      [2, false],
    ],
  );
  // 50 % for the group plus 50 % × 20 % through D, without the 10 % once more.
  assert.equal(share.total.bp, 6000);
  assert.equal(share.total.exact, false);
  assert.deepEqual(share.open, []);
  assert.equal(share.summaries[0].use, "ersetzt Einzelanteile");
});

test("Ein Gruppenwert ersetzt nichts, wenn die Mitglieder unterschiedlich zugerechnet werden", () => {
  const share = network(
    [
      ["A", "C", "10"],
      ["A", "B", "80/100"],
      ["B", "C", null],
    ],
    { groups: [group("A gesamt", ["A", "B"], 5000)] },
  ).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.deepEqual(share.open, [{ reason: "offene Quote", connection: "B-C" }]);
  assert.deepEqual(
    share.summaries.map((s) => s.use),
    ["nicht aufteilbar"],
  );
});

test("Überschneidende Gruppenwerte ersetzen keine Einzelanteile", () => {
  const share = network(
    [
      ["A", "C", "10"],
      ["A", "B", "100/100"],
      ["A", "D", "100/100"],
      ["B", "C", null],
      ["D", "C", null],
    ],
    {
      groups: [
        group("A mit B", ["A", "B"], 5000),
        group("A mit D", ["A", "D"], 3000),
      ],
    },
  ).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 1000);
  assert.deepEqual(
    share.summaries.map((s) => s.use),
    ["Vergleich", "Vergleich"],
  );
});

test("Nicht vollständig erfasste Kapitalstrukturen auf dem Weg zum Ziel werden genannt", () => {
  const share = network(
    [
      ["A", "C", "10/100"],
      ["A", "B", "100/100"],
      ["B", "C", "40/100"],
      ["X", "C", "50/100"],
    ],
    {
      structure: {
        A: "nicht erfasst",
        B: "vollständig",
        C: "vollständig",
        X: "nicht erfasst",
      },
    },
  ).capitalShare("A", "C");
  assert.equal(share.total.bp, 5000);
  assert.deepEqual(share.incomplete, ["X"]);
});

test("Zu einer Institution lassen sich alle Ausgangs- und Zielinstitutionen mit Beteiligungskette abrufen", () => {
  const { capitalChains } = network(
    [
      ["A", "B", "50/100"],
      ["B", "C", "40/100"],
      ["A", "C", "10/100"],
      ["C", "D", null],
      ["C", "A", "1/100"],
    ],
    {
      relationships: [
        {
          id: "B-V",
          source: "B",
          target: "V",
          role: { value: "Mitgliedschaft", evidence },
        },
      ],
    },
  );
  assert.deepEqual(capitalChains("D"), {
    holders: [
      { id: "C", indirect: false },
      { id: "B", indirect: true },
      { id: "A", indirect: true },
    ],
    investments: [],
  });
  assert.deepEqual(capitalChains("A").investments, [
    { id: "B", indirect: false },
    { id: "C", indirect: true },
    { id: "D", indirect: true },
  ]);
  assert.deepEqual(capitalChains("V"), { holders: [], investments: [] });
});

test("Quoten einer Kette gelten am selben Stichtag, abweichende Beobachtungen werden nicht kombiniert", () => {
  const dated = (asOf: string) => ({
    relationships: [
      {
        id: "A-B",
        source: "A",
        target: "B",
        quote: { value: 5000, evidence: [{ ...evidence[0], asOf }] },
      },
    ],
  });
  const stakes: Stake[] = [["B", "C", "40/100"]];
  assert.throws(() => network(stakes, dated("2026-09-30")), /Zeitangaben/);
  const atlas = network(stakes, dated("2025-12-31"));
  assert.equal(atlas.asOf, "2025-12-31");
  assert.equal(atlas.capitalShare("A", "C").total.bp, 2000);
});

test("Land Niedersachsen hält NORD/LB-Kapital unmittelbar und über die HanBG", () => {
  const share = atlas.capitalShare("ni", "nordlb");
  assert.equal(share.direct.bp, 912);
  assert.equal(share.indirect.bp, 4899);
  assert.equal(share.total.bp, 5811);
  // 184.916.497.590 ÷ 318.216.497.531 Cent
  assert.deepEqual(share.total.value, {
    numerator: 184916497590n,
    denominator: 318216497531n,
  });
  assert.deepEqual(
    share.paths.map((p) => p.steps.map((s) => [s.source, s.target])),
    [
      [["ni", "nordlb"]],
      [
        ["ni", "hanbg"],
        ["hanbg", "nordlb"],
      ],
    ],
  );
  assert.deepEqual(
    share.summaries.map((s) => [s.published.value, s.members, s.use]),
    [[5811, ["hanbg", "ni"], "Vergleich"]],
  );
  assert.deepEqual(share.open, []);
});

test("Der offene Landesanteil an der Landesbeteiligungen BW hält den Gesamtanteil an der LBBW offen", () => {
  const share = atlas.capitalShare("bw", "lbbw");
  assert.equal(share.direct.bp, 2499);
  assert.equal(share.total.state, "offen");
  // 24,99 % directly and 12,14 % × 15,55 % through L-Bank
  assert.equal(share.known.bp, 2688);
  assert.deepEqual(
    share.open.map((o) => o.reason),
    ["Beteiligung nicht belegt"],
  );
});

test("Die Suche nach institutionellen Verbindungen endet auch bei Kreisen und kündigt weitere Treffer an", () => {
  const member = (source: string, target: string) => ({
    id: source + "~" + target,
    source,
    target,
    role: { value: "Mitgliedschaft", evidence },
  });
  const clubs = Array.from({ length: 11 }, (_, i) => "V" + i);
  const { institutional, total } = network([["X", "C", "10/100"]], {
    relationships: clubs.flatMap((v) => [
      member("A", v),
      member(v, "C"),
      member("C", v),
    ]),
  }).capitalShare("A", "C");
  assert.equal(total.state, "nicht erfasst");
  assert.equal(institutional.paths.length, 10);
  assert.equal(institutional.more, true);
});

test("Ein Gruppenwert mit der Ausgangsinstitution bleibt auch ohne Aufteilung sichtbar und wird nicht addiert", () => {
  // The historical stand does not yet know who holds the HanBG.
  const share = reference.capitalShare("ni", "nordlb");
  assert.equal(share.total.bp, 912);
  assert.ok(share.incomplete.includes("hanbg"));
  assert.deepEqual(
    share.summaries.map((s) => [s.published.value, s.members, s.use]),
    [[5811, ["hanbg", "ni"], "nicht aufteilbar"]],
  );
});

test("Gruppenwerte zu wechselseitig Beteiligten lassen die Rechnung enden", () => {
  const { capitalShare } = network(
    [
      ["B", "C", "10/100"],
      ["C", "B", "10/100"],
      ["X", "C", "10/100"],
      ["X", "B", "10/100"],
      ["A", "D", "10/100"],
    ],
    {
      groups: [
        group("Gruppe C", ["B", "X"], 2000, "C"),
        group("Gruppe B", ["C", "X"], 2000, "B"),
      ],
    },
  );
  assert.equal(capitalShare("A", "C").total.state, "nicht erfasst");
  assert.equal(capitalShare("X", "C").total.state, "offen");
  assert.equal(capitalShare("B", "C").total.state, "offen");
});

test("Belegte Treuhand eines Beteiligten begleitet das Ergebnis", () => {
  const atlas = network(
    [
      ["A", "C", "10/100"],
      ["X", "C", "10/100"],
    ],
    {
      relationships: [
        {
          id: "T~A",
          source: "T",
          target: "A",
          role: { value: "Treuhand", evidence },
        },
      ],
    },
  );
  assert.deepEqual(
    atlas.capitalShare("A", "C").trusts.map((r) => [r.source, r.target]),
    [["T", "A"]],
  );
  assert.deepEqual(atlas.capitalShare("X", "C").trusts, []);
});

test("Ein Gruppenwert unter einem belegten Einzelanteil ersetzt ihn nicht, der Widerspruch wird benannt", () => {
  const atlas = network(
    [
      ["A", "C", "30"],
      ["A", "B", "100/100"],
      ["B", "C", null],
    ],
    { groups: [group("A gesamt", ["A", "B"], 500)] },
  );
  const share = atlas.capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 3000);
  assert.deepEqual(
    share.paths.map((p) => p.replaced),
    [false, false],
  );
  assert.deepEqual(share.open, [{ reason: "offene Quote", connection: "B-C" }]);
  assert.deepEqual(
    share.summaries.map((s) => [s.published.value, s.use]),
    [[500, "widerspricht Einzelanteilen"]],
  );
  assert.equal(atlas.profile("C").structure.groups[0].contradicted, true);
});

test("Ein Gruppenwert widerspricht auch belegten Quoten seiner Mitglieder und den Anteilen der übrigen Beteiligten", () => {
  const use = (stakes: Stake[], bp: number) => {
    const share = network(stakes, {
      groups: [group("A gesamt", ["A", "B"], bp)],
    }).capitalShare("A", "C");
    return [share.total.bp, share.summaries[0].use];
  };
  const whole: Stake = ["A", "B", "100/100"];
  const proven: Stake[] = [whole, ["A", "C", "10"], ["B", "C", "20"]];
  assert.deepEqual(use(proven, 5000), [3000, "widerspricht Einzelanteilen"]);
  // Half a hundredth of rounding per quote explains 30,01 %, but not more.
  assert.deepEqual(use(proven, 3001), [3000, "Vergleich"]);
  // X holds 60 %, so A and B cannot hold 50 % together.
  const partly: Stake[] = [whole, ["A", "C", "10"], ["B", "C", null]];
  assert.deepEqual(use([...partly, ["X", "C", "60"]], 5000), [
    null,
    "widerspricht Einzelanteilen",
  ]);
  assert.deepEqual(use([...partly, ["X", "C", "50"]], 5000), [
    5000,
    "ersetzt Einzelanteile",
  ]);
});

test("Eine strittige Bezugsgröße am Ziel lässt die Summe wegen des Quellenkonflikts offen", () => {
  const disputed = (value: string) => ({
    value,
    evidence: [...evidence, { ...evidence[0], location: "Tabelle 2" }],
    conflict: {
      question: "Welche Bezugsgröße ist maßgeblich?",
      checks: {
        entity: "Derselbe Rechtsträger",
        asOf: "Derselbe Stichtag",
        basis: "Stammkapital oder Haftkapital",
        rounding: "Keine Rundungsfrage",
      },
    },
  });
  const reasons = (share: string | null, institution: object) => {
    const result = network([["A", "C", share]], {
      institution: { C: institution },
    }).capitalShare("A", "C");
    assert.equal(result.total.state, "offen");
    return result.open;
  };
  const conflict = [
    { reason: "Quellenkonflikt zur Bezugsgröße", connection: "A-C" },
  ];
  const basis = { capitalBasis: disputed("Stammkapital") };
  assert.deepEqual(reasons("40", basis), conflict);
  assert.deepEqual(reasons("40/100", basis), conflict);
  assert.deepEqual(reasons("40/100", { capital: disputed("100") }), conflict);
  assert.deepEqual(reasons(null, basis), [
    { reason: "offene Quote", connection: "A-C" },
  ]);
});

test("Gerundete Ausgangsquoten begrenzen die Genauigkeit des Ergebnisses", () => {
  // 40 % to the nearest percent stands for anything from 39,5 % to 40,5 %.
  const rounded = {
    relationships: [
      {
        id: "A-B",
        source: "A",
        target: "B",
        quote: { value: 4000, evidence },
        quotePrecision: 100,
      },
    ],
  };
  const { total } = network([["B", "C", "50/100"]], rounded).capitalShare(
    "A",
    "C",
  );
  assert.equal(total.bp, 2000);
  assert.equal(total.exact, false);
  assert.deepEqual(total.range, { from: 1975, to: 2025 });
  // Two decimals in, two decimals out: nothing beyond the displayed rounding.
  const fine = network([
    ["A", "B", "12.14"],
    ["B", "C", "100/100"],
  ]).capitalShare("A", "C").total;
  assert.equal(fine.exact, false);
  assert.equal(fine.range, null);
  const exact = network([["A", "C", "1/3"]]).capitalShare("A", "C").total;
  assert.equal(exact.exact, true);
  assert.equal(exact.range, null);
});

test("Eine Summe über 100 % aus gerundeten Quoten bleibt als Rundungsfolge erkennbar", () => {
  const { total } = network([
    ["A", "B", "100/100"],
    ["A", "C", "66.67"],
    ["B", "C", "33.34"],
  ]).capitalShare("A", "C");
  assert.equal(total.bp, 10001);
  // 66,665 % + 33,335 % are exactly 100 %, more is not possible.
  assert.deepEqual(total.range, { from: 10000, to: 10000 });
});

test("Eine Quote einschließlich mittelbarer Anteile zählt einmal, die enthaltenen Pfade kommen nicht hinzu", () => {
  const share = network(
    [
      ["A", "B", "50/100"],
      ["B", "C", "20"],
      ["X", "A", "50/100"],
      ["X", "B", "10/100"],
    ],
    combined("A", "C", 4000, "mittelbare Anteile"),
  );
  const own = share.capitalShare("A", "C");
  assert.equal(own.total.bp, 4000);
  assert.deepEqual(own.open, []);
  assert.deepEqual([own.direct.state, own.indirect.state], ["offen", "offen"]);
  assert.deepEqual(
    own.paths.map((p) => [p.steps.map((s) => s.id), p.contained]),
    [
      [["A-C"], null],
      [["A-B", "B-C"], "A-C"],
    ],
  );
  // 50 % × 40 % through A, plus the separate 10 % × 20 % through B alone.
  assert.equal(share.capitalShare("X", "C").total.bp, 2200);
});

test("Belegte Pfade über einer Quote, die sie enthalten soll, lassen die Gesamtsumme offen", () => {
  const share = network(
    [
      ["A", "B", "100/100"],
      ["B", "C", "30"],
    ],
    combined("A", "C", 1000, "mittelbare Anteile"),
  ).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 1000);
  assert.deepEqual(share.open, [
    { reason: "Widerspruch zur zusammengefassten Quote", connection: "A-C" },
  ]);
});

test("Eine Quote einschließlich zugerechneter Anteile anderer wird nicht um weitere Pfade ergänzt und nicht weitergerechnet", () => {
  const extra = combined("A", "C", 4000, "zugerechnete Anteile");
  const alone = network([["X", "A", "50/100"]], extra);
  const own = alone.capitalShare("A", "C");
  assert.equal(own.total.bp, 4000);
  assert.equal(own.direct.state, "offen");
  assert.equal(own.indirect.state, "nicht erfasst");
  // How much of the 40 % A holds itself, and X through it, is unknown.
  const upstream = alone.capitalShare("X", "C");
  assert.equal(upstream.total.state, "offen");
  assert.equal(upstream.known.state, "nicht erfasst");
  assert.deepEqual(upstream.open, [
    { reason: "zusammengefasste Quote", connection: "A-C" },
  ]);
  const overlapping = network(
    [
      ["A", "B", "50/100"],
      ["B", "C", "20"],
    ],
    extra,
  ).capitalShare("A", "C");
  assert.equal(overlapping.total.state, "offen");
  assert.equal(overlapping.known.bp, 4000);
  assert.deepEqual(overlapping.open, [
    { reason: "Überschneidung", connection: "A-C" },
  ]);
});

test("Neben einer zusammengefassten Quote mit unklarem Umfang ersetzt ein Gruppenwert nichts", () => {
  const share = network(
    [
      ["A", "B", "100/100"],
      ["B", "C", null],
    ],
    {
      ...combined("A", "C", 1000, "zugerechnete Anteile"),
      groups: [group("A gesamt", ["A", "B"], 3000)],
    },
  ).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 1000);
  assert.deepEqual(
    share.summaries.map((s) => s.use),
    ["Vergleich"],
  );
});

test("Die Kennzeichnung einer zusammengefassten Quote setzt eine Quote oder einen Betrag voraus", () => {
  const { relationships } = combined("A", "C", 4000, "zugerechnete Anteile");
  assert.throws(
    () =>
      network([], {
        relationships: relationships.map(({ quote, ...r }) => ({
          ...r,
          capitalParticipation: { value: true, evidence },
        })),
      }),
    /Zusammengefasste Quote ohne Quote/,
  );
});

test("Der SVBW-Anteil an der LBBW enthält nach der Satzung zugerechnete Anteile seiner Mitgliedssparkassen", () => {
  const { combined } = atlas.relationship("svbw-lbbw");
  assert.equal(combined?.value, "zugerechnete Anteile");
  assert.deepEqual(
    combined?.evidence.map((e) => [e.source, e.location]),
    [["lbbw-satzung", "§ 3 Abs. 3 · Seite 2"]],
  );
  const share = atlas.capitalShare("svbw", "lbbw");
  assert.equal(share.total.bp, 4053);
  assert.equal(share.total.exact, true);
  assert.equal(share.direct.state, "offen");
  // Nothing in the stored evidence decides this for the BWK.
  for (const id of ["lbbw-bwk", "lbank-bwk"]) {
    assert.equal(atlas.relationship(id).combined, undefined);
    assert.match(atlas.relationship(id).open!, /mittelbar/);
  }
});

test("Ein Anteil in der Hand eines Treuhänders wird dem Treugeber nicht angerechnet, aber benannt", () => {
  const share = atlas.capitalShare("dsgv-ev", "helaba");
  assert.equal(share.total.state, "nicht erfasst");
  assert.deepEqual(
    share.trusts.map((r) => [r.source, r.target]),
    [["dsgv-ev", "beta"]],
  );
  // A member of the settlor reaches the trustee's stake in the same way.
  assert.deepEqual(
    atlas.capitalShare("svn", "helaba").trusts.map((r) => r.id),
    ["beta-dsgv-ev-treuhand"],
  );
});

test("Derselbe Anteil am Ziel zählt je Beteiligungsweg nur mit dem dort durchgereichten Teil, doppelte Einträge werden abgelehnt", () => {
  const stakes: Stake[] = [
    ["A", "B", "50/100"],
    ["A", "D", "100/100"],
    ["D", "B", "50/100"],
    ["B", "C", "40/100"],
  ];
  // Both ways lead to the same 40 % of B, which A holds completely.
  assert.equal(network(stakes).capitalShare("A", "C").total.bp, 4000);
  assert.throws(
    () =>
      network(stakes, {
        relationships: [
          {
            id: "B-C noch einmal",
            source: "B",
            target: "C",
            quote: { value: 4000, evidence },
          },
        ],
      }),
    /Doppelte Kennung/,
  );
});
