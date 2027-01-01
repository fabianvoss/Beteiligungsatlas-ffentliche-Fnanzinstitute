// Wechselseitige Beteiligungen werden zu Ende gerechnet (#138, ADR-0011).
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { legacyAtlas } from "./legacy-atlas.ts";
import { add, greater, reduce, whole } from "../src/shares.ts";
import { atlas } from "../src/model.ts";
import type { NetView } from "../src/views.ts";
import {
  combinedStake,
  groupValue,
  snapshotOf,
  type Stake,
} from "./example.ts";

const network = (...input: Parameters<typeof snapshotOf>) =>
  loadAtlas(snapshotOf(...input));
const full = "vollständig";

const figure = (s: NetView["stakes"][number]) =>
  s.total.bp ??
  (s.known.state === "berechnet" ? "mindestens " + s.known.bp : "offen");
const owners = (view: NetView, id: string) =>
  Object.fromEntries(
    view.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, figure(s)]),
  );
const holdings = (view: NetView, id: string) =>
  Object.fromEntries(
    view.stakes
      .filter((s) => s.source === id)
      .map((s) => [s.target, figure(s)]),
  );
const fraction = (numerator: bigint, denominator: bigint) => ({
  numerator,
  denominator,
});

/**
 * The endless chain in plain numbers: step by step up from the target, what
 * reaches the source stays there. Knows nothing of circles.
 */
function endless(stakes: [string, string, number][], from: string, to: string) {
  let at = new Map([[to, 1]]);
  let arrived = 0;
  for (let step = 0; step < 3000 && at.size; step++) {
    const next = new Map<string, number>();
    for (const [holder, target, share] of stakes) {
      const part = (at.get(target) ?? 0) * share;
      if (part < 1e-15) continue;
      if (holder === from) arrived += part;
      else next.set(holder, (next.get(holder) ?? 0) + part);
    }
    at = next;
  }
  return arrived;
}
const near = (
  value: { numerator: bigint; denominator: bigint } | null,
  expected: number,
  label: string,
) => {
  assert.ok(value, label);
  const got = Number(value.numerator) / Number(value.denominator);
  assert.ok(Math.abs(got - expected) < 1e-9, `${label}: ${got} ≠ ${expected}`);
};

const simple: Stake[] = [
  ["A", "C", "10/100"],
  ["A", "B", "50/100"],
  ["B", "C", "40/100"],
  ["C", "B", "20/100"],
];

test("Ein einfacher Kreis wird zu Ende gerechnet", () => {
  // C holds 20 % × 40 % = 8 % of itself.
  const { capitalShare } = network(simple);
  const share = capitalShare("A", "C");
  // 30 % ÷ 92 %
  assert.deepEqual(share.total.value, fraction(15n, 46n));
  assert.equal(share.total.bp, 3261);
  assert.equal(share.total.exact, true);
  // What is held directly stays as it is, the circle adds to the rest.
  assert.equal(share.direct.bp, 1000);
  assert.equal(share.indirect.bp, 2261);
  assert.deepEqual(share.open, []);
  assert.deepEqual(
    share.paths.map((p) => [
      p.steps.length,
      p.share.bp,
      p.own.map((o) => [o.at, o.through, o.share.bp]),
    ]),
    [
      [1, 1087, [["C", ["B"], 800]]],
      [2, 2174, [["C", ["B"], 800]]],
    ],
  );
  // (50 % + 20 % × 10 %) ÷ 92 %
  assert.equal(capitalShare("A", "B").total.bp, 5652);
});

test("Wer selbst im Kreis steht, ist an sich selbst nicht beteiligt", () => {
  const { capitalShare } = network(simple);
  for (const [source, target, bp] of [
    ["B", "C", 4000],
    ["C", "B", 2000],
  ] as const) {
    const share = capitalShare(source, target);
    assert.equal(share.total.bp, bp);
    assert.deepEqual(share.paths[0].own, []);
  }
});

test("Der Kreis zählt auch bei dem, was hinter ihm steht", () => {
  const { capitalShare } = network([
    ["A", "B", "50/100"],
    ["X", "B", "30/100"],
    ["C", "B", "20/100"],
    ["B", "C", "40/100"],
    ["Y", "C", "60/100"],
    ["C", "Ziel", "50/100"],
  ]);
  // 50 % × 40 % × 50 % ÷ 92 %
  assert.equal(capitalShare("A", "Ziel").total.bp, 1087);
  assert.equal(capitalShare("C", "Ziel").total.bp, 5000);
  assert.equal(capitalShare("B", "Ziel").total.bp, 2000);
  const sum = ["A", "X", "Y"].reduce((all, id) => {
    const { value } = capitalShare(id, "Ziel").total;
    return all + Number(value!.numerator) / Number(value!.denominator);
  }, 0);
  assert.ok(Math.abs(sum - 0.5) < 1e-12);
});

const entangled: [string, string, number][] = [
  ["A", "B", 30],
  ["C", "B", 40],
  ["D", "B", 30],
  ["B", "C", 50],
  ["E", "C", 25],
  ["D", "C", 25],
  ["C", "D", 60],
  ["B", "D", 10],
  ["F", "D", 30],
  ["B", "Ziel", 70],
  ["D", "Ziel", 20],
  ["A", "Ziel", 10],
];

test("Verschränkte Kreise ergeben dasselbe wie die endlos fortgesetzte Kette", () => {
  const { capitalShare } = network(
    entangled.map(([a, b, share]): Stake => [a, b, share + "/100"]),
  );
  const stakes = entangled.map(([a, b, share]): [string, string, number] => [
    a,
    b,
    share / 100,
  ]);
  for (const target of ["B", "C", "D", "Ziel"]) {
    let outside = 0;
    for (const source of ["A", "B", "C", "D", "E", "F"]) {
      if (source === target) continue;
      const { total } = capitalShare(source, target);
      const expected = endless(stakes, source, target);
      near(total.value, expected, `${source} an ${target}`);
      if (["A", "E", "F"].includes(source)) outside += expected;
    }
    // Nothing gets lost: those outside the circles own all of it.
    assert.ok(Math.abs(outside - 1) < 1e-9, target);
  }
});

test("Mit unbekanntem Anteil im Kreis bleibt der belegte Teil eine Untergrenze", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["B", "C", "40/100"],
    ["A", "B", "50/100"],
    ["C", "B", null],
  ]).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  assert.equal(share.indirect.state, "offen");
  assert.equal(share.known.bp, 3000);
  assert.deepEqual(
    share.open.map((o) => o.reason),
    ["Kreis"],
  );
});

test("Ein zweiter, belegter Kreis zählt neben einem unbekannten schon mit", () => {
  const share = network([
    ["A", "C", "10/100"],
    ["B", "C", "40/100"],
    ["C", "B", "20/100"],
    ["D", "C", "30/100"],
    ["C", "D", null],
  ]).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  // 10 % ÷ 92 %, whatever C holds of D could only add to that.
  assert.equal(share.known.bp, 1087);
});

test("Eine Quote im Kreis, die mittelbare Anteile schon enthalten kann, zählt dort nicht doppelt", () => {
  const share = network(
    [
      ["A", "C", "10/100"],
      ["B", "C", "40/100"],
      ["C", "D", "50/100"],
      ["D", "B", "20/100"],
    ],
    combinedStake("C", "B", 3000, "ungeklärt"),
  ).capitalShare("A", "C");
  assert.equal(share.total.state, "offen");
  // Only the way over D is certain: 10 % ÷ (100 % − 50 % × 20 % × 40 %).
  assert.equal(share.known.bp, 1042);
});

test("Ein geschlossener Kreis hat keinen Eigentümer, was hinter ihm steht, behält seine Zahlen", () => {
  const { assetsNet, capitalShare } = network(
    [
      ["A", "B", "100/100"],
      ["B", "A", "100/100"],
      ["B", "Ziel", "30/100"],
      ["C", "Ziel", "70/100"],
    ],
    { structure: { A: full, B: full, Ziel: full } },
  );
  assert.deepEqual(owners(assetsNet("A"), "A"), { B: "offen" });
  assert.deepEqual(owners(assetsNet("B"), "B"), { A: "offen" });
  assert.deepEqual(owners(assetsNet("Ziel"), "Ziel"), { B: 3000, C: 7000 });
  assert.equal(capitalShare("A", "Ziel").total.bp, 3000);
  assert.equal(capitalShare("C", "Ziel").total.bp, 7000);
});

test("Die Eigentümer um eine Institution im Kreis ergeben zusammen genau 100 %", () => {
  const { assetsNet } = network(
    [
      ["A", "Bank", "50/100"],
      ["Verband", "Bank", "50/100"],
      ["Bank", "Tochter", "100/100"],
      ["Tochter", "Verband", "20/100"],
      ["B", "Verband", "80/100"],
    ],
    { structure: { Bank: full, Tochter: full, Verband: full } },
  );
  // The bank holds 10 % of itself. That part of the Verband's 50 % is not its own.
  const view = assetsNet("Bank");
  assert.deepEqual(owners(view, "Bank"), { A: 5556, Verband: 4444 });
  assert.deepEqual(
    view.stakes
      .filter((s) => s.target === "Bank")
      .map((s) => [
        s.source,
        s.own.map((o) => [o.at, o.through, o.share.bp]),
        s.deducted,
      ]),
    [
      ["A", [["Bank", ["Tochter", "Verband"], 1000]], false],
      ["Verband", [["Bank", ["Tochter", "Verband"], 1000]], true],
    ],
  );
  assert.deepEqual(holdings(assetsNet("Verband"), "Verband"), {
    Bank: 5000,
    Tochter: 5000,
  });
});

test("Ist unbekannt, wie viel eines Eigentümers in den Kreis zurückfließt, gilt nur sein sicher fremder Teil", () => {
  const view = (rest: Stake[]) =>
    network(
      [
        ["A", "Bank", "50/100"],
        ["Verband", "Bank", "50/100"],
        ["Bank", "Verband", null],
        ...rest,
      ],
      { structure: { Bank: full } },
    ).assetsNet("Bank");
  assert.deepEqual(owners(view([["B", "Verband", "60/100"]]), "Bank"), {
    A: "mindestens 5000",
    Verband: "mindestens 3000",
  });
  assert.deepEqual(owners(view([]), "Bank"), {
    A: "mindestens 5000",
    Verband: "offen",
  });
});

test("Der Helaba-Kreis erhält die vollständige historische Summe und die belegte aktive Verteilung", async () => {
  const legacy = await legacyAtlas();
  // 100 % × 15,54 % × 50 % = 7,77 % of the Helaba belong to itself.
  const view = legacy.assetsNet("helaba");
  assert.deepEqual(owners(view, "helaba"), {
    he: 3261,
    th: 380,
    rsgv: 445,
    svwl: 445,
    sparkassenstuetzungsfonds: 445,
    sicherungsreserve: 445,
    sgvht: 4579,
  });
  const values = view.stakes
    .filter((s) => s.target === "helaba")
    .map((s) => s.total.value!);
  const sum = values.reduce(
    (a, b) => ({
      numerator: a.numerator * b.denominator + b.numerator * a.denominator,
      denominator: a.denominator * b.denominator,
    }),
    fraction(0n, 1n),
  );
  assert.equal(sum.numerator, sum.denominator);
  const active = atlas
    .assetsNet("helaba")
    .stakes.filter((s) => s.target === "helaba");
  const known = active.map((s) => {
    assert.equal(s.known.state, "berechnet");
    return s.known;
  });
  // § 13 der Steinfurt-Satzung: 23 veröffentlichte Einzelquoten ergeben 99,9 %.
  // KSK Steinfurt hält 3,42 % des SVWL (JA 2025, PDF-S. 54); dessen Kapital
  // an der Helaba stammt aus dem Beteiligungsbericht Hessen, PDF-S. 129.
  const denominator = 1000n * 10000n * 77395763968n * 9223n;
  const deficit = 342n * 3177870069n * 10000n;
  assert.deepEqual(
    add(known.map((s) => s.value!)),
    reduce(denominator - deficit, denominator),
  );
  assert.ok(
    !greater(add(known.map((s) => s.min)), whole) &&
      !greater(whole, add(known.map((s) => s.max))),
  );
  const sg = active.find((s) => s.source === "sgvht");
  // 60,38 % unzugeordnet × 50 % / (1 − 7,77 %). Die Naspa hält 10,40 % am SGVHT.
  assert.deepEqual(sg?.unknownHolders?.value, reduce(3019n, 9223n));
  assert.deepEqual(
    active.find((s) => s.source === "zv-nassau")?.known.value,
    reduce(520n, 9223n),
  );
  for (const stock of [legacy, atlas]) {
    const share = stock.capitalShare("he", "helaba");
    assert.equal(share.total.bp, 3261);
    assert.equal(share.direct.bp, 3007);
    assert.deepEqual(share.open, []);
    assert.deepEqual(
      share.paths[0].own.map((o) => [o.at, o.through, o.share.value]),
      [["helaba", ["frankfurter-sparkasse", "sgvht"], reduce(777n, 10000n)]],
    );
  }
});

test("Im ganzen Bestand steht kein Mindestwert mehr allein wegen eines Kreises", () => {
  for (const { id } of atlas.graph.institutions)
    for (const { id: holder } of atlas.capitalChains(id).holders)
      assert.ok(
        !atlas.capitalShare(holder, id).open.some((o) => o.reason === "Kreis"),
        `${holder} an ${id}`,
      );
});

test("Die Eigentümer ergeben in Vermögen nirgends mehr als 100 %", () => {
  for (const { id } of atlas.graph.institutions) {
    let min = 0;
    for (const { target, known } of atlas.assetsNet(id).stakes)
      if (target === id && known.state === "berechnet")
        min += Number(known.min.numerator) / Number(known.min.denominator);
    assert.ok(min <= 1 + 1e-9, `${id}: ${min}`);
  }
});

test("Im ganzen Bestand entspricht jeder belegte Gesamtanteil der endlosen Kette", () => {
  // Read from the profiles, so that no calculated share is compared with itself.
  const stakes: [string, string, number][] = [];
  for (const { id } of atlas.graph.institutions) {
    const { structure, stakes: held } = atlas.profile(id);
    for (const r of held.rows) {
      const share = r.associationShare?.value;
      const part =
        held.basis === "Kapitalquote"
          ? r.cents !== null && structure.base !== null
            ? Number(r.cents) / Number(structure.base)
            : r.bp === null
              ? null
              : r.bp / 10000
          : held.basis === "Verbandsanteil"
            ? share
              ? Number(share.numerator) / Number(share.denominator)
              : null
            : 1;
      if (part !== null) stakes.push([r.source, id, part]);
    }
  }
  const nets = new Map<string, NetView>();
  let compared = 0;
  for (const { id } of atlas.graph.institutions)
    for (const { id: holder } of atlas.capitalChains(id).holders) {
      const { total, paths } = atlas.capitalShare(holder, id);
      if (total.state !== "berechnet" || paths.every((p) => !p.own.length))
        continue;
      near(total.value, endless(stakes, holder, id), `${holder} an ${id}`);
      compared++;
      // Seen from the holder, the net states the same share.
      if (!nets.has(holder)) nets.set(holder, atlas.assetsNet(holder));
      const down = nets
        .get(holder)!
        .stakes.find((s) => s.source === holder && s.target === id);
      if (down?.total.state === "berechnet")
        assert.equal(down.total.bp, total.bp, `${holder} an ${id}`);
    }
  assert.ok(compared > 500, String(compared));
});

test("Eine nur zugerechnete Quote im Kreis zählt auch im Netz nicht zum Eigenanteil", () => {
  const { assetsNet, capitalShare } = network(
    [
      ["X", "Bank", "50/100"],
      ["V", "Bank", "50/100"],
      ["Y", "V", "70/100"],
    ],
    {
      ...combinedStake("Bank", "V", 3000, "zugerechnete Anteile"),
      structure: { Bank: full, V: full },
    },
  );
  // Of the V only the 70 % of the Y are certain to be somebody else's.
  assert.deepEqual(owners(assetsNet("Bank"), "Bank"), {
    X: "mindestens 5000",
    V: "mindestens 3500",
  });
  assert.equal(capitalShare("X", "Bank").known.bp, 5000);
});

test("Kann eine Quote den Weg über den Ausgangspunkt schon enthalten, bleibt der Kreis offen", () => {
  const { capitalShare } = network(
    [
      ["C", "D", "50/100"],
      ["D", "B", "20/100"],
      ["B", "C", "40/100"],
    ],
    combinedStake("C", "B", 3000, "ungeklärt"),
  );
  const share = capitalShare("D", "C");
  assert.equal(share.total.state, "offen");
  // 20 % × 40 %. If the quote includes the way over the D it is 8,70 %.
  assert.equal(share.known.bp, 800);
  assert.deepEqual(
    share.open.map((o) => o.reason),
    ["Kreis"],
  );
});

test("Kann eine Quote den Weg über das Ziel schon enthalten, wächst der Anteil nicht", () => {
  const { capitalShare } = network(
    [
      ["C", "A", "24/100"],
      ["B", "A", "14/100"],
      ["A", "B", "55/100"],
    ],
    combinedStake("C", "B", 2300, "ungeklärt"),
  );
  const share = capitalShare("C", "A");
  assert.equal(share.total.state, "offen");
  // 24 % + 23 % × 14 %. If the quote includes the way over the A it is 27,49 %.
  assert.equal(share.known.bp, 2722);
  assert.deepEqual(
    share.open.map((o) => o.reason),
    ["Kreis"],
  );
});

test("Hinter einem gelösten Kreis tritt ein Gruppenwert wieder an die Stelle offener Anteile", () => {
  const { capitalShare } = network(
    [
      ["A", "P", "90/100"],
      ["R", "P", "10/100"],
      ["P", "R", "20/100"],
      ["W", "R", "80/100"],
      ["A", "Q", "4500/4900"],
      ["Y", "Q", "400/4900"],
      ["P", "Ziel", null],
      ["Q", "Ziel", null],
      ["Z", "Ziel", "40.00"],
    ],
    { groups: [groupValue("Gruppe", ["P", "Q"], 6000, "Ziel")] },
  );
  // 90 % ÷ 98 % = 45/49 of the P and as much of the Q, of 60 % together.
  assert.equal(capitalShare("A", "Ziel").total.bp, 5510);
});
