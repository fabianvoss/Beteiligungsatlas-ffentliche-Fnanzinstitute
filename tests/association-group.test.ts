import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, groupValue, combinedStake } from "./example.ts";
import type { NetView } from "../src/views.ts";

const acyclic = { associationEndpoints: "acyclic" } as const;
const cycles = { associationEndpoints: "cycles" } as const;
const frac = (numerator: bigint, denominator = 1n) => ({
  numerator,
  denominator,
});
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target)!;

test("ordinary combined quote stays open, never forwarded as an invented 20 percent", () => {
  const data = snapshotOf([["A", "T", "10/100"]], {
    relationships: [
      member("A", "V", "2/5"),
      member("U", "V", null),
      ...combinedStake("V", "T", 5000, "zugerechnete Anteile").relationships,
    ],
    institution: {
      V: { kind: "Verband" },
      A: { kind: "Land" },
      T: { kind: "Bank" },
    },
  });
  for (const mode of [acyclic, cycles]) {
    const atlas = loadAtlas(data, mode);
    const a = held(atlas.assetsNet("A"), "A", "T");
    assert.deepEqual(a.known.value, frac(1n, 10n));
    assert.equal(a.total.state, "offen");
    const old = loadAtlas(data).capitalShare("A", "T");
    const calculated = atlas
      .capitalNet("A")
      .stakes.find((s) => s.source === "A" && s.target === "T")!.share;
    for (const key of ["known", "total", "paths", "open", "summaries"] as const)
      assert.deepEqual(calculated[key], old[key], key);
    assert.deepEqual(calculated.open, [
      { reason: "zusammengefasste Quote", connection: "V-T" },
    ]);
    assert.throws(() => atlas.assetsNet("T"), /Rest.*Zurechnung/);
  }
  assert.throws(
    () => loadAtlas(data, acyclic).influenceNet("A"),
    /Zusammenfassung oder Zurechnung/,
  );
});

test("ordinary group value replaces its existing member paths, separate ordinary stake and disjoint Verband residual remain", () => {
  const data = snapshotOf(
    [
      ["A", "B", "1/1"],
      ["A", "C", "10/100"],
      ["B", "C", null],
      ["A", "D", "1/2"],
      ["E", "D", "1/2"],
      ["D", "C", "20/100"],
      ["V", "C", "20/100"],
    ],
    {
      relationships: [member("X", "V", "1/4"), member("U", "V", null)],
      groups: [groupValue("A-B-group", "A B".split(" "), 5000)],
      institution: {
        A: { kind: "Land" },
        X: { kind: "Land" },
        V: { kind: "Verband" },
        C: { kind: "Bank" },
      },
      structure: { B: "vollständig", D: "vollständig" },
    },
  );
  for (const mode of [acyclic, cycles]) {
    const atlas = loadAtlas(data, mode);
    const base = loadAtlas(data).capitalShare("A", "C");
    const a = held(atlas.assetsNet("C"), "A", "C");
    assert.deepEqual(a.known.value, frac(3n, 5n));
    assert.deepEqual(a.known, base.known);
    const calculated = atlas
      .capitalNet("C")
      .stakes.find((s) => s.source === "A" && s.target === "C")!.share;
    for (const key of ["known", "total", "paths", "open", "summaries"] as const)
      assert.deepEqual(calculated[key], base[key], key);
    assert.equal(calculated.summaries[0].use, "ersetzt Einzelanteile");
    assert.deepEqual(
      calculated.paths.map((p) => [
        p.steps.map((s) => s.id),
        p.counted,
        p.replaced,
        p.contained,
      ]),
      [
        [["A-C"], false, true, null],
        [["A-B", "B-C"], false, true, null],
        [["A-D", "D-C"], true, false, null],
      ],
    );
    assert.deepEqual(held(atlas.assetsNet("A"), "A", "C").known, a.known);
    assert.deepEqual(
      held(atlas.assetsNet("C"), "X", "C").known.value,
      frac(1n, 20n),
    );
    assert.deepEqual(
      held(atlas.assetsNet("C"), "V", "C").unknownHolders!.value,
      frac(3n, 20n),
    );
  }
});

test("filtered unknown association path cannot suppress a possible overlap", () => {
  const data = snapshotOf([["V", "T", "40/100"]], {
    relationships: [
      member("A", "V", null),
      ...combinedStake("A", "T", 2000, "zugerechnete Anteile").relationships,
    ],
    institution: {
      A: { kind: "Land" },
      V: { kind: "Verband" },
      T: { kind: "Bank" },
    },
  });
  const old = loadAtlas(data).capitalShare("A", "T");
  assert.equal(old.known.bp, 2000);
  assert.equal(old.total.state, "offen");
  assert.deepEqual(old.open, [{ reason: "Überschneidung", connection: "A-T" }]);
  for (const mode of [acyclic, cycles]) {
    const atlas = loadAtlas(data, mode);
    assert.throws(
      () => atlas.assetsNet("A"),
      /geänderte Zusammenfassung oder Zurechnung/,
    );
    assert.throws(
      () => atlas.assetsNet("T"),
      /geänderte Zusammenfassung oder Zurechnung/,
    );
  }
});

test("a group replacement must not be scaled into a Verband's own unknown residual", () => {
  const data = snapshotOf(
    [
      ["V", "B", "1/1"],
      ["V", "T", "10/100"],
      ["B", "T", null],
    ],
    {
      relationships: [member("A", "V", "1/4"), member("U", "V", null)],
      groups: [groupValue("V-B-group", ["V", "B"], 5000, "T")],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { B: "vollständig" },
    },
  );
  for (const mode of [acyclic, cycles])
    assert.throws(
      () => loadAtlas(data, mode).assetsNet("T"),
      /Rest.*Zusammenfassung/,
    );
});

test("combined quote on the association basis itself remains unavailable", () => {
  const data = snapshotOf([["V", "T", "1/1"]], {
    ...combinedStake("A", "V", 3000, "zugerechnete Anteile"),
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
  });
  for (const mode of [acyclic, cycles])
    assert.throws(
      () => loadAtlas(data, mode).assetsNet("T"),
      /Zusammenfassung oder Zurechnung/,
    );
});

test("a group comparison whose member path was removed by filtering remains unavailable", () => {
  const data = snapshotOf(
    [
      ["A", "C", "10/100"],
      ["V", "B", "1/1"],
      ["B", "C", null],
    ],
    {
      relationships: [member("A", "V", null)],
      groups: [groupValue("A-B-group", ["A", "B"], 5000, "C")],
      institution: {
        A: { kind: "Land" },
        V: { kind: "Verband" },
        C: { kind: "Bank" },
      },
      structure: { B: "vollständig" },
    },
  );
  const old = loadAtlas(data).capitalShare("A", "C");
  assert.equal(old.summaries[0].use, "nicht aufteilbar");
  for (const mode of [acyclic, cycles]) {
    const atlas = loadAtlas(data, mode);
    assert.throws(
      () => atlas.assetsNet("A"),
      /geänderte Zusammenfassung oder Zurechnung/,
    );
    assert.throws(
      () => atlas.assetsNet("C"),
      /geänderte Zusammenfassung oder Zurechnung/,
    );
  }
});

test("a group value on the association's own holding basis remains unavailable", () => {
  const data = snapshotOf(
    [
      ["A", "V", "10/100"],
      ["B", "V", null],
      ["V", "T", "1/1"],
    ],
    {
      groups: [groupValue("A-B-group", ["A", "B"], 5000, "V")],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    },
  );
  for (const mode of [acyclic, cycles]) {
    const atlas = loadAtlas(data, mode);
    assert.throws(
      () => atlas.assetsNet("V"),
      /Zusammenfassung oder Zurechnung/,
    );
    assert.throws(
      () => atlas.assetsNet("T"),
      /Zusammenfassung oder Zurechnung/,
    );
  }
});
