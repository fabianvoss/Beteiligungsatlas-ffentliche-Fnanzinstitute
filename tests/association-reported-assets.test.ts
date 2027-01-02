import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, combinedStake } from "./example.ts";
import type { NetView } from "../src/views.ts";
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const report = (source: string, target: string, bp: number) => ({
  ...combinedStake(source, target, bp, "ungeklärt").relationships[0],
  combined: { value: "ungeklärt", evidence },
});
const mode = {
  associationEndpoints: "cycles",
  influenceCycles: true,
  influenceAttributions: [
    {
      id: "G-T",
      kind: "group-capital-proxy",
      evidence: [{ source: "register", location: "Tabelle 1 · Konzernanteil" }],
    },
  ],
  reportedAggregates: ["G-T"],
} as const;
const held = (n: NetView, s: string, t: string) =>
  n.stakes.find((x) => x.source === s && x.target === t);
const owners = (n: NetView, t: string) =>
  Object.fromEntries(
    n.stakes
      .filter((s) => s.target === t)
      .map((s) => [s.source, s.known.value]),
  );
test("Reported dependent-group quote is separate from an association residual, with no economic projection", () => {
  const data = snapshotOf(
    [
      ["V", "G", "1/1"],
      ["C", "T", "40"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        member("U", "V", null),
        report("G", "T", 6000),
      ],
      institution: {
        V: { kind: "Verband" },
        T: { kind: "Bank" },
        Q: { kind: "Bank" },
      },
      structure: { G: "vollständig", T: "vollständig", Q: "vollständig" },
    },
  );
  const a = loadAtlas(data, mode);
  const t = a.assetsNet("T"),
    q = a.assetsNet("Q");
  assert.deepEqual(owners(t, "T"), { C: r(2n, 5n) });
  assert.deepEqual(owners(q, "Q"), { C: r(2n, 5n) });
  const b = t.reportedAggregates![0];
  assert.equal(b.kind, "reported-group");
  assert.equal(b.id, "G-T");
  assert.equal(b.target, "T");
  assert.deepEqual(b.reported.value, r(3n, 5n));
  assert.equal(b.economicOwn.state, "offen");
  assert.equal(b.possibleOverlap, true);
  assert.equal(b.directEconomic, "offen");
  for (const id of ["V", "G", "A", "U", "Q"])
    assert.deepEqual(a.assetsNet(id).reportedAggregates, t.reportedAggregates);
  assert.equal(held(a.assetsNet("A"), "A", "T"), undefined);
  assert.equal(held(a.assetsNet("G"), "G", "Q"), undefined);
  assert.deepEqual(
    a.influenceNet("T"),
    loadAtlas(data, { ...mode, reportedAggregates: undefined }).influenceNet(
      "T",
    ),
  );
  assert.deepEqual(
    a.capitalShare("G", "T"),
    loadAtlas(data).capitalShare("G", "T"),
  );
});
test("Separate proved holdings are retained; group report is not added even to a possibly covered subsidiary path", () => {
  const data = snapshotOf(
    [
      ["V", "G", "1/1"],
      ["G", "D", "1/1"],
      ["D", "T", "20"],
      ["C", "T", "40"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        member("U", "V", null),
        report("G", "T", 6000),
      ],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { G: "vollständig", D: "vollständig", T: "vollständig" },
    },
  );
  const a = loadAtlas(data, mode),
    t = a.assetsNet("T"),
    v = a.assetsNet("V");
  assert.deepEqual(owners(t, "T"), {
    A: r(2n, 25n),
    V: r(3n, 25n),
    C: r(2n, 5n),
  });
  assert.deepEqual(held(v, "V", "T")!.known.value, r(1n, 5n));
  assert.equal(held(v, "V", "T")!.total.state, "offen");
  assert.deepEqual(
    held(v, "V", "T")!.steps.map((s) => s.id),
    ["V-G", "G-D", "D-T"],
  );
  assert.deepEqual(held(v, "V", "T")!.possibleReportedOverlap, ["G-T"]);
  assert.deepEqual(held(t, "V", "T")!.unknownHolders!.value, r(3n, 25n));
  assert.equal(held(t, "V", "T")!.total.state, "offen");
  assert.deepEqual(held(t, "V", "T")!.possibleReportedOverlap, ["G-T"]);
  assert.equal(held(t, "C", "T")!.possibleReportedOverlap, undefined);
  assert.deepEqual(v.reportedAggregates, t.reportedAggregates);
});
test("No proof, duplicate IDs and unrelated ordinary relation cannot authorize a reported aggregate", () => {
  const d = snapshotOf([["C", "T", "40"]], {
    relationships: [report("G", "T", 6000)],
    institution: { T: { kind: "Bank" } },
  });
  for (const opts of [
    { ...mode, influenceAttributions: [] },
    { ...mode, reportedAggregates: ["G-T", "G-T"] },
    { ...mode, reportedAggregates: ["C-T"] },
    { reportedAggregates: ["G-T"] },
  ] as const)
    assert.throws(() => loadAtlas(d, opts), /#190:/);
});
test("A supported trustee's proved part and original group context both remain visible at the principal", () => {
  const data = snapshotOf(
    [
      ["G", "D", "45"],
      ["F", "D", "55"],
      ["D", "T", "20"],
      ["C", "T", "40"],
    ],
    {
      relationships: [
        report("G", "T", 6000),
        {
          id: "P-F",
          source: "P",
          target: "F",
          role: { value: "Treuhand", evidence },
        },
      ],
      institution: { T: { kind: "Bank" }, P: { collective: true } },
      structure: { D: "vollständig", T: "vollständig" },
    },
  );
  const a = loadAtlas(data, mode),
    t = a.assetsNet("T"),
    p = a.assetsNet("P"),
    f = a.assetsNet("F");
  for (const s of [held(t, "P", "T")!, held(p, "P", "T")!]) {
    assert.deepEqual(s.known.value, r(11n, 100n));
    assert.equal(s.total.state, "offen");
    assert.deepEqual(s.possibleReportedOverlap, ["G-T"]);
    assert.deepEqual(
      s.steps.map((s) => s.id),
      ["P-F", "F-D", "D-T"],
    );
  }
  assert.deepEqual(p.reportedAggregates, t.reportedAggregates);
  assert.deepEqual(p.reportedAggregates, f.reportedAggregates);
});
