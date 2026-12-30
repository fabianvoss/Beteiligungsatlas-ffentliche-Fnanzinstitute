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
const quote = (
  source: string,
  target: string,
  bp: number,
  kind: "reported-indirect" | "reported-trust",
) => {
  const proof = [
    {
      ...evidence[0],
      extract:
        kind === "reported-indirect"
          ? "indirekt 60,0"
          : "Treuhänderisch gehaltene Beteiligungen: 60,00",
    },
  ];
  return {
    ...combinedStake(source, target, bp, "zugerechnete Anteile")
      .relationships[0],
    quote: { value: bp, evidence: proof },
    combined: { value: "zugerechnete Anteile", evidence: proof },
    note: {
      value:
        kind === "reported-indirect"
          ? "Unmittelbarer Inhaber nicht benannt."
          : "Treuhänderisch gehalten; keine Weiterrechnung an Träger.",
      evidence: proof,
    },
  };
};
const approval = (
  id: string,
  kind: "reported-indirect" | "reported-trust",
) => ({ id, kind, evidence: [{ source: "register", location: "Tabelle 1" }] });
const opts = (id: string, kind: "reported-indirect" | "reported-trust") =>
  ({
    associationEndpoints: "cycles",
    influenceCycles: true,
    unallocatedReports: [approval(id, kind)],
  }) as const;
const held = (n: NetView, s: string, t: string) =>
  n.stakes.find((x) => x.source === s && x.target === t);
const owners = (n: NetView, t: string) =>
  Object.fromEntries(
    n.stakes
      .filter((s) => s.target === t)
      .map((s) => [s.source, s.known.value]),
  );
test("A reported indirect aggregate is neither immediate economic capital nor independently proved votes", () => {
  const data = snapshotOf(
    [
      ["G", "D", "1/1"],
      ["D", "T", "1/5"],
      ["C", "T", "1/5"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [quote("G", "T", 6000, "reported-indirect")],
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
      structure: { D: "vollständig", T: "teilweise", Q: "vollständig" },
    },
  );
  const a = loadAtlas(data, opts("G-T", "reported-indirect"));
  for (const mode of ["assetsNet", "influenceNet"] as const) {
    const u = a[mode]("T"),
      d = a[mode]("G"),
      q = a[mode]("Q");
    assert.deepEqual(owners(u, "T"), { G: r(1n, 5n), C: r(1n, 5n) });
    assert.equal(held(u, "G", "T")!.total.state, "offen");
    assert.deepEqual(held(u, "G", "T")!.known, held(d, "G", "T")!.known);
    assert.deepEqual(u.reportedAggregates, d.reportedAggregates);
    assert.deepEqual(q.reportedAggregates, u.reportedAggregates);
    const b = u.reportedAggregates![0];
    assert.equal(b.kind, "reported-indirect");
    assert.deepEqual(b.reported.value, r(3n, 5n));
    assert.equal(b.directEconomic, "offen");
    assert.equal(b.voting, "offen");
    if (mode === "influenceNet") {
      assert.equal(held(d, "G", "Q"), undefined);
      const p = held(u, "G", "T")!.steps.find((s) => s.id === "G-T")!;
      assert.equal(p.share!.state, "offen");
      assert.equal(p.unallocatedReport, "G-T");
      assert.deepEqual(
        held(u, "G", "T")!.reasons!.counted.map((x) => x.holder),
        ["D"],
      );
    }
  }
  assert.deepEqual(
    a.capitalShare("G", "T"),
    loadAtlas(data).capitalShare("G", "T"),
  );
});
test("Held-in-trust report never gives Verband members a beneficiary share or voting control", () => {
  const data = snapshotOf(
    [
      ["A", "T", "1/5"],
      ["C", "T", "1/5"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        member("U", "V", null),
        quote("V", "T", 6000, "reported-trust"),
      ],
      institution: {
        V: { kind: "Verband" },
        T: { kind: "Bank" },
        Q: { kind: "Bank" },
      },
      structure: { T: "teilweise", Q: "vollständig" },
    },
  );
  const a = loadAtlas(data, opts("V-T", "reported-trust"));
  for (const mode of ["assetsNet", "influenceNet"] as const) {
    const u = a[mode]("T"),
      d = a[mode]("V"),
      memberNet = a[mode]("A");
    assert.deepEqual(owners(u, "T"), { A: r(1n, 5n), C: r(1n, 5n) });
    assert.equal(held(u, "V", "T"), undefined);
    assert.equal(held(d, "V", "T"), undefined);
    assert.equal(held(d, "V", "Q"), undefined);
    assert.equal(held(memberNet, "A", "T")!.total.state, "offen");
    assert.deepEqual(u.reportedAggregates, d.reportedAggregates);
    const b = u.reportedAggregates![0];
    assert.equal(b.kind, "reported-trust");
    assert.equal(b.beneficiary, "offen");
    assert.equal(b.voting, "offen");
    assert.deepEqual(b.reported.value, r(3n, 5n));
  }
});
test("Reject unproved source, wrong report kind, duplicate approval and selecting without endpoint opt-in", () => {
  const d = snapshotOf([["C", "T", "1/5"]], {
    relationships: [quote("G", "T", 6000, "reported-indirect")],
    institution: { T: { kind: "Bank" } },
  });
  for (const o of [
    {
      ...opts("G-T", "reported-indirect"),
      unallocatedReports: [
        {
          ...approval("G-T", "reported-indirect"),
          evidence: [{ source: "register", location: "not the cited table" }],
        },
      ],
    },
    opts("G-T", "reported-trust"),
    {
      ...opts("G-T", "reported-indirect"),
      unallocatedReports: [
        approval("G-T", "reported-indirect"),
        approval("G-T", "reported-indirect"),
      ],
    },
    { unallocatedReports: [approval("G-T", "reported-indirect")] },
  ] as const)
    assert.throws(() => loadAtlas(d, o), /#190:/);
});
test("An independently controlling other holder does not close an explicit related unallocated report in the reverse direction", () => {
  const data = snapshotOf(
    [
      ["G", "D", "1/1"],
      ["D", "T", "1/5"],
      ["A", "T", "3/5"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [quote("G", "T", 6000, "reported-indirect")],
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
      structure: { D: "vollständig", T: "teilweise", Q: "vollständig" },
    },
  );
  const a = loadAtlas(data, opts("G-T", "reported-indirect"));
  const up = held(a.influenceNet("T"), "G", "T")!,
    down = held(a.influenceNet("G"), "G", "T")!;
  for (const s of [up, down]) {
    assert.deepEqual(s.known.value, r(1n, 5n));
    assert.equal(s.total.state, "offen");
    assert.deepEqual(
      s.reasons!.counted.map((x) => x.holder),
      ["D"],
    );
    const report = s.steps.find((s) => s.id === "G-T")!;
    assert.equal(report.unallocatedReport, "G-T");
    assert.equal(report.share!.state, "offen");
  }
  assert.deepEqual(up.steps, down.steps);
  assert.equal(held(a.influenceNet("G"), "G", "Q"), undefined);
  assert.deepEqual(held(a.influenceNet("A"), "A", "Q")!.known.value, r(1n));
  assert.deepEqual(held(a.influenceNet("Q"), "A", "Q")!.known.value, r(1n));
});
