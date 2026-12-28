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

test("Ein unbekannter Anteil im Kreis lässt die Gesamtsumme offen, das Ergebnis nennt den Kreis", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["A", "B", "50/100"],
    ["B", "C", "40/100"],
    ["C", "B", null],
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

test("Auch ein Kreis mit unbekanntem Anteil neben der Beteiligungskette ist an einem Schritt erkennbar", () => {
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
      ["D", "B", null],
    ]),
    ["B-C"],
  );
  // A meets the circle only at the target itself.
  assert.deepEqual(
    marked([
      ["A", "C", "50/100"],
      ["C", "D", "10/100"],
      ["D", "C", null],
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
  // (10 % + 10 % × 10 %) ÷ 99 %, and B holds nothing in itself.
  assert.equal(capitalShare("X", "C").total.bp, 1111);
  assert.equal(capitalShare("B", "C").total.bp, 1000);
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

test("Eine Treuhand abseits der eigenen Kapitalbeteiligung steht nur bei den institutionellen Verbindungen", () => {
  const trusts = (source: string, stakes: Stake[], capital?: object) => {
    const share = network([["B", "C", "10/100"], ...stakes], {
      relationships: [
        {
          id: "S~B",
          source: "S",
          target: "B",
          role: { value: "Treuhand", evidence },
          ...capital,
        },
      ],
    }).capitalShare(source, "C");
    return [share.trusts, share.institutional.trusts].map((list) =>
      list.map((r) => r.id),
    );
  };
  assert.deepEqual(trusts("S", []), [["S~B"], []]);
  assert.deepEqual(trusts("S", [["S", "C", "50/100"]]), [[], ["S~B"]]);
  // Here the trustee stands on the way of the capital itself.
  assert.deepEqual(trusts("S", [], { quote: { value: 5000, evidence } }), [
    ["S~B"],
    [],
  ]);
  assert.deepEqual(trusts("B", []), [["S~B"], []]);
});

test("Der Hinweis auf eine Treuhand hängt nicht an der gekürzten Liste der Verbindungen", () => {
  const link = (source: string, target: string, value: string) => ({
    id: source + "~" + target,
    source,
    target,
    role: { value, evidence },
  });
  const clubs = Array.from({ length: 11 }, (_, i) => "V" + i);
  const share = network([["B", "C", "10/100"]], {
    relationships: [
      ...clubs.flatMap((v) => [
        link("S", v, "Mitgliedschaft"),
        link(v, "C", "Mitgliedschaft"),
      ]),
      link("S", "T", "Mitgliedschaft"),
      link("T", "B", "Treuhand"),
      // Neither leads from S over the trustee's stake to C.
      link("Y", "B", "Treuhand"),
      link("T", "V0", "Treuhand"),
    ],
  }).capitalShare("S", "C");
  assert.equal(share.institutional.more, true);
  assert.deepEqual(
    share.trusts.map((r) => r.id),
    ["T~B"],
  );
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

test("Hält ein Beteiligter allein das gesamte, vollständig erfasste Kapital, ist die Quote von 100 % genau", () => {
  const total = (status: string, others: Stake[] = []) =>
    network([["A", "B", "100"], ["B", "C", "40/100"], ...others], {
      structure: { B: status },
    }).capitalShare("A", "C").total;
  assert.equal(total("vollständig").exact, true);
  assert.equal(total("vollständig").bp, 4000);
  // Otherwise 100,00 % may stand for a little less.
  assert.equal(total("teilweise").exact, false);
  assert.equal(total("vollständig", [["X", "B", "0"]]).exact, false);
});

test("Zugerechnete Anteile sind im Ergebnis und in allem erkennbar, was daraus folgt", () => {
  const { capitalShare } = network(
    [
      ["C", "D", "50/100"],
      ["A", "D", "10/100"],
      ["A", "E", "10/100"],
      ["A", "F", "40/100"],
      ["C", "G", "10"],
      ["F", "G", null],
    ],
    {
      ...combined("A", "C", 4000, "zugerechnete Anteile"),
      groups: [group("Gruppe", ["C", "F"], 3000, "G")],
    },
  );
  const attributed = (target: string) => capitalShare("A", target).attributed;
  assert.deepEqual(["C", "D", "E", "F", "G"].map(attributed), [
    true,
    true,
    false,
    false,
    true,
  ]);
  // 40 % of the group value, which rests on the attributed 40 % as well.
  assert.equal(capitalShare("A", "G").total.bp, 1200);
  assert.equal(capitalShare("C", "D").attributed, false);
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
  // Between 44,993 % and 45,007 %: "rund" already says as much.
  const slight = network([
    ["A", "B", "90"],
    ["B", "C", "50"],
  ]).capitalShare("A", "C").total;
  assert.equal(slight.exact, false);
  assert.equal(slight.range, null);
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
  assert.deepEqual(total.min, { numerator: 1n, denominator: 1n });
});

test("Ist ungeklärt, ob eine Quote mittelbare Anteile enthält, bleibt die Gesamtsumme nur neben einem weiteren Pfad offen", () => {
  const { capitalShare } = network(
    [
      ["A", "B", "50/100"],
      ["B", "C", "20"],
      ["B", "D", "20"],
      ["X", "A", "50/100"],
      ["X", "B", "10/100"],
    ],
    {
      relationships: [
        ...combined("A", "C", 4000, "ungeklärt").relationships,
        ...combined("X", "D", 500, "ungeklärt").relationships,
        ...combined("A", "E", 3000, "ungeklärt").relationships,
      ],
    },
  );
  const own = capitalShare("A", "C");
  assert.equal(own.total.state, "offen");
  assert.equal(own.known.bp, 4000);
  assert.equal(own.direct.state, "offen");
  assert.equal(own.indirect.bp, 1000);
  assert.deepEqual(own.open, [{ reason: "Überschneidung", connection: "A-C" }]);
  assert.deepEqual(
    own.paths.map((p) => [p.steps.map((s) => s.id), p.contained, p.counted]),
    [
      [["A-C"], null, true],
      [["A-B", "B-C"], "A-C", false],
    ],
  );
  // 50 % × 40 % through A, plus the separate 10 % × 20 % through B alone.
  const above = capitalShare("X", "C");
  assert.equal(above.total.state, "offen");
  assert.equal(above.known.bp, 2200);
  // The paths prove more than the quote: 50 % × 50 % × 20 % + 10 % × 20 %.
  assert.equal(capitalShare("X", "D").known.bp, 700);
  // Without another path the quote stands, for its holder and everyone above.
  const alone = capitalShare("A", "E");
  assert.deepEqual([alone.direct.bp, alone.total.bp], [3000, 3000]);
  assert.equal(capitalShare("X", "E").total.bp, 1500);
});

test("Zwei Quoten, die denselben Pfad enthalten können, zählen ihn im belegten Mindestwert nur einmal", () => {
  // A holds 100 % of B, B 50 % of C, C 40 % of D. Both quotes describe nothing but that chain.
  const share = network(
    [
      ["A", "B", "100/100"],
      ["B", "C", "50"],
      ["C", "D", "40"],
    ],
    {
      relationships: [
        ...combined("A", "C", 5000, "ungeklärt").relationships,
        ...combined("B", "D", 2000, "ungeklärt").relationships,
      ],
    },
  ).capitalShare("A", "D");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 2000);
  assert.deepEqual(
    share.open.map((o) => o.reason),
    ["Überschneidung", "Überschneidung"],
  );
});

test("Eine strittige oder unbelegte Zurechnung gilt als ungeklärt", () => {
  const { relationships } = combined("A", "C", 4000, "zugerechnete Anteile");
  const conflict = {
    evidence: [...evidence, { ...evidence[0], location: "Tabelle 2" }],
    conflict: {
      question: "Sind fremde Anteile enthalten?",
      checks: {
        entity: "Derselbe Rechtsträger",
        asOf: "Derselbe Stichtag",
        basis: "Dieselbe Bezugsgröße",
        rounding: "Keine Rundungsfrage",
      },
    },
  };
  for (const change of [conflict, { evidence: [] }]) {
    const atlas = network(
      [
        ["A", "B", "100/100"],
        ["B", "C", "20"],
      ],
      {
        relationships: relationships.map((r) => ({
          ...r,
          combined: { ...r.combined, ...change },
        })),
      },
    );
    assert.equal(atlas.relationship("A-C").combined?.value, "ungeklärt");
    const share = atlas.capitalShare("A", "C");
    assert.equal(share.total.state, "offen");
    assert.equal(share.known.bp, 4000);
    assert.deepEqual(share.open, [
      { reason: "Überschneidung", connection: "A-C" },
    ]);
  }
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

test("Ein Gruppenwert verdrängt keine Quote von ungeklärtem Umfang", () => {
  // A's 30 % may contain more than the group value of 5 % describes.
  const share = network(
    [
      ["S", "A", "100/100"],
      ["S", "B", "100/100"],
      ["B", "C", null],
    ],
    {
      ...combined("A", "C", 3000, "ungeklärt"),
      groups: [group("S gesamt", ["A", "B"], 500)],
    },
  ).capitalShare("S", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 3000);
  assert.equal(share.summaries[0].use, "Vergleich");
});

test("Quoten, die Anteile eines anderen Beteiligten enthalten, dürfen zusammen über 100 % liegen", () => {
  // A's 60 % include the 20 % of B, X holds the other 40 %.
  const stakes: Stake[] = [
    ["A", "B", "100/100"],
    ["B", "C", "20"],
    ["X", "C", "40"],
  ];
  const structure = { C: "vollständig" };
  for (const value of ["ungeklärt", "zugerechnete Anteile"] as const) {
    const atlas = network(stakes, {
      ...combined("A", "C", 6000, value),
      structure,
    });
    assert.equal(atlas.capitalShare("A", "C").known.bp, 6000);
    const { overlapping, quoteTotal } = atlas.profile("C").structure;
    assert.deepEqual([overlapping, quoteTotal], [true, null]);
  }
  // The same with amounts, and no sum that counts B twice.
  const { relationships } = combined("A", "C", 6000, "ungeklärt");
  const amounts = network(
    [
      ["B", "C", "20/100"],
      ["X", "C", "40/100"],
    ],
    {
      structure,
      relationships: relationships.map((r) => ({
        ...r,
        capital: { value: "60", evidence },
      })),
    },
  ).profile("C").structure;
  assert.deepEqual(
    [amounts.overlapping, amounts.complete, amounts.total, amounts.known],
    [true, false, null, null],
  );
  assert.throws(
    () => network([...stakes, ["A", "C", "60"]], { structure }),
    /Unerklärte Summe/,
  );
});

test("Neben einer zusammengefassten Quote gilt ein Gruppenwert nicht vorschnell als Widerspruch", () => {
  const contradicted = (
    value: "ungeklärt" | "zugerechnete Anteile",
    bp: number,
    members = ["A", "B"],
    stakes: Stake[] = [],
  ) =>
    network([["A", "B", "100/100"], ["B", "C", "20"], ...stakes], {
      ...combined("A", "C", 4000, value),
      groups: [group("Gruppe", members, bp)],
    }).profile("C").structure.groups[0].contradicted;
  for (const value of ["ungeklärt", "zugerechnete Anteile"] as const) {
    // A's 40 % include the 20 % of B, so 40 % is what both hold together.
    assert.equal(contradicted(value, 4000), false);
    // A and D publish 90 % including the 20 % of B, who is not a member.
    assert.equal(
      contradicted(value, 9000, ["A", "D"], [["D", "C", "50"]]),
      false,
    );
    // Even counted twice the shares do not reach 70 %.
    assert.equal(contradicted(value, 7000), true);
  }
});

test("Ein gerundeter Gruppenwert widerspricht genaueren Einzelanteilen nicht", () => {
  const use = (bp: number, precision: number, stake = "48.99") => {
    const share = network(
      [
        ["A", "B", "100/100"],
        ["A", "C", "9.12"],
        ["B", "C", stake],
      ],
      { groups: [group("A gesamt", ["A", "B"], bp, "C", precision)] },
    ).capitalShare("A", "C");
    return share.summaries[0].use;
  };
  assert.equal(use(5800, 100), "Vergleich");
  assert.equal(use(5810, 10), "Vergleich");
  assert.equal(use(5800, 1), "widerspricht Einzelanteilen");
  assert.equal(use(5700, 100), "widerspricht Einzelanteilen");
  assert.throws(() => use(5811, 100), /Rundungsgenauigkeit/);
  // The rounding of the published value carries over where it stands in for open shares.
  const { total } = network(
    [
      ["A", "B", "100/100"],
      ["A", "C", "9.12"],
      ["B", "C", null],
    ],
    { groups: [group("A gesamt", ["A", "B"], 5800, "C", 100)] },
  ).capitalShare("A", "C");
  assert.equal(total.bp, 5800);
  assert.deepEqual(total.range, { from: 5750, to: 5850 });
  // Amounts are checked against the published value in the same way.
  const amounts = (bp: number) =>
    network(
      [
        ["A", "C", "912/10000"],
        ["B", "C", "4899/10000"],
      ],
      { groups: [group("A gesamt", ["A", "B"], bp, "C", 100)] },
    );
  assert.equal(
    amounts(5800).profile("C").structure.groups[0].contradicted,
    false,
  );
  assert.throws(() => amounts(5700), /Gruppenwert/);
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
});

test("Der Anteil der L-Bank an der BWK bleibt offen, weil 10 % die mittelbaren Anteile schon enthalten können", () => {
  // The LBBW accounts mark indirect holdings with footnotes; the BWK carries neither of them.
  const direct = atlas.relationship("lbbw-bwk");
  assert.equal(direct.combined, undefined);
  assert.deepEqual(
    direct.note?.evidence.map((e) => e.extract),
    ["Mittelbar gehalten.", "Einschließlich mittelbar gehaltener Anteile."],
  );
  // Nothing in the stored evidence decides it for the L-Bank.
  const { combined } = atlas.relationship("lbank-bwk");
  assert.deepEqual([combined?.value, combined?.evidence], ["ungeklärt", []]);
  const share = atlas.capitalShare("lbank", "bwk");
  assert.equal(share.total.state, "offen");
  assert.equal(share.known.bp, 1000);
  assert.deepEqual(share.open, [
    { reason: "Überschneidung", connection: "lbank-bwk" },
  ]);
  const lbbw = atlas.capitalShare("lbbw", "bwk");
  assert.equal(lbbw.direct.bp, 4000);
  assert.equal(lbbw.total.bp, 4000);
  assert.equal(atlas.capitalShare("svbw", "bwk").total.bp, 1621);
});

test("Alleinige Beteiligungen im Bestand rechnen mit genau 100 %", () => {
  assert.equal(atlas.capitalShare("seg", "bsk1818").total.exact, true);
  assert.equal(
    atlas.capitalShare("svbw", "lbbw-berlin-beteiligungs-ag").total.exact,
    true,
  );
});

test("Ein Anteil in der Hand eines Treuhänders wird dem Treugeber nicht angerechnet, aber benannt", () => {
  const share = atlas.capitalShare("sicherungsreserve", "helaba");
  assert.equal(share.total.state, "nicht erfasst");
  assert.deepEqual(
    share.trusts.map((r) => [r.source, r.target]),
    [["sicherungsreserve", "beta"]],
  );
  assert.equal(
    atlas.capitalShare("dsgv-ev", "helaba").total.state,
    "nicht erfasst",
  );
  assert.equal(
    atlas.capitalShare("svn", "helaba").total.state,
    "nicht erfasst",
  );
  const kinds = atlas
    .capitalShare("svn", "helaba")
    .institutional.paths.flatMap((path) => path.map((r) => r.kind));
  assert.ok(kinds.includes("Mitgliedschaft") && kinds.includes("Treuhand"));
  // A member of the settlor reaches the trustee's stake in the same way.
  assert.deepEqual(
    atlas.capitalShare("svn", "helaba").trusts.map((r) => r.id),
    [
      "sparkassenstuetzungsfonds-alpha-treuhand",
      "sicherungsreserve-beta-treuhand",
    ],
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
