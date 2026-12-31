import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, combinedStake } from "./example.ts";
import type { NetView } from "../src/views.ts";
const proof = [
  { source: "register", location: "Tabelle 1 · bestätigte Zuordnung" },
];
const policy = (
  id: string,
  kind: "statutory-voting" | "group-capital-proxy" = "group-capital-proxy",
) => ({ id, kind, evidence: proof }) as const;
const optIn = {
  associationEndpoints: "cycles",
  influenceCycles: true,
  influenceAttributions: [policy("G-T")],
} as const;
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);
const owners = (net: NetView, id: string) =>
  Object.fromEntries(
    net.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, s.known.bp]),
  );
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const group = (aggregate: number) =>
  snapshotOf(
    [
      ["G", "D", "1/1"],
      ["D", "T", "20"],
      ["C", "T", String(100 - aggregate)],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", aggregate * 100, "ungeklärt")
            .relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { D: "vollständig", T: "vollständig", Q: "vollständig" },
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
    },
  );
test("A reported group 40% that already covers a controlled direct 20% is not a 60% majority", () => {
  const atlas = loadAtlas(group(40), optIn),
    up = atlas.influenceNet("T"),
    d = atlas.influenceNet("G");
  assert.deepEqual(owners(up, "T"), { G: 4000, C: 6000 });
  const g = held(up, "G", "T")!;
  assert.equal(g.known.bp, 4000);
  assert.equal(g.total.bp, 4000);
  assert.equal(g.attributed, true);
  assert.equal(held(d, "G", "Q"), undefined);
  assert.deepEqual(
    g.reasons!.counted.map((r) => r.holder),
    ["G"],
  );
  assert.deepEqual(g.influenceAttributions![0].contained, ["D-T"]);
  assert.equal(g.influenceAttributions![0].proof.kind, "group-capital-proxy");
  assert.equal(g.influenceAttributions![0].proof.directVoting, false);
  assert.deepEqual(held(d, "G", "T")!.known, g.known);
});
test("A proved group 60% can control, but same-group dependent 20% never makes it 80%", () => {
  const atlas = loadAtlas(group(60), optIn),
    up = atlas.influenceNet("T"),
    d = atlas.influenceNet("G");
  assert.deepEqual(owners(up, "T"), { G: 6000, C: 4000 });
  assert.equal(held(up, "G", "T")!.total.bp, 6000);
  const q = held(d, "G", "Q")!;
  assert.equal(q.known.bp, 10000);
  assert.ok(
    q.steps.some(
      (s) =>
        s.id === "G-T" &&
        s.influenceAttribution?.kind === "group-capital-proxy",
    ),
  );
  assert.deepEqual(held(atlas.influenceNet("Q"), "G", "Q")!.known, q.known);
});
test("Independent controlled direct shares outside the group are counted separately", () => {
  const data = snapshotOf(
    [
      ["P", "G", "1/1"],
      ["P", "H", "1/1"],
      ["H", "T", "20"],
      ["C", "T", "40"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 4000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: {
        G: "vollständig",
        H: "vollständig",
        T: "vollständig",
        Q: "vollständig",
      },
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T");
  assert.deepEqual(owners(up, "T"), { P: 6000, C: 4000 });
  assert.deepEqual(
    held(up, "P", "T")!.reasons!.counted.map((r) => r.holder),
    ["H", "G"],
  );
  assert.equal(held(atlas.influenceNet("P"), "P", "Q")!.known.bp, 10000);
});
test("Possible cross-top overlap is explicit and non-additive, without guessing dependent control", () => {
  const data = snapshotOf(
    [
      ["G", "D", "45"],
      ["X", "D", "55"],
      ["D", "T", "20"],
      ["C", "T", "20"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 6000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { D: "vollständig", T: "vollständig", Q: "vollständig" },
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T");
  const g = held(up, "G", "T")!,
    x = held(up, "X", "T")!;
  assert.equal(g.known.bp, 6000);
  assert.equal(g.total.state, "offen");
  assert.equal(x.known.bp, 2000);
  assert.equal(x.total.state, "offen");
  assert.deepEqual(g.influenceAttributions![0].possibleOverlap, ["D-T"]);
  assert.deepEqual(x.nonAdditiveWithGroups, ["G-T"]);
  assert.equal(held(atlas.influenceNet("G"), "G", "Q")!.known.bp, 10000);
});
test("A statutory attributed direct capital-linked vote is displayed separately from unknown own economic capital", () => {
  const data = snapshotOf([["C", "T", "60/100"]], {
    relationships: [
      member("A", "V", "2/5"),
      member("U", "V", null),
      {
        id: "V-T",
        source: "V",
        target: "T",
        role: { value: "Trägerschaft", evidence },
        capital: { value: "40", evidence },
        combined: { value: "zugerechnete Anteile", evidence },
      },
    ],
    structure: { T: "vollständig" },
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
  });
  const atlas = loadAtlas(data, {
    associationEndpoints: "cycles",
    influenceCycles: true,
    nonDivisibleAttributed: ["V-T"],
    influenceAttributions: [policy("V-T", "statutory-voting")],
  });
  const v = held(atlas.influenceNet("T"), "V", "T")!;
  assert.equal(v.known.bp, 4000);
  assert.equal(v.attributed, true);
  assert.equal(v.influenceAttributions![0].proof.kind, "statutory-voting");
  assert.equal(v.influenceAttributions![0].proof.directVoting, true);
  assert.deepEqual(held(atlas.influenceNet("V"), "V", "T")!.known, v.known);
  assert.equal(held(atlas.influenceNet("A"), "A", "T"), undefined);
  assert.equal(
    atlas.assetsNet("T").nonDivisibleAttributed![0].economicOwn.state,
    "offen",
  );
  assert.equal(held(atlas.assetsNet("T"), "V", "T"), undefined);
});
test("A named group authorization never removes an unrelated ambiguous combined majority guard", () => {
  const data = {
    ...group(60),
    relationships: [
      ...group(60).relationships,
      {
        ...combinedStake("G", "Q", 6000, "zugerechnete Anteile")
          .relationships[0],
      },
    ],
  };
  assert.throws(() => loadAtlas(data, optIn).influenceNet("G"), /Zurechnung/);
});

test("A named group proof for a skipped controlled link is still available in the reverse direction, never an added downstream stake", () => {
  const data = group(60);
  data.institutions.find((i) => i.id === "T")!.kind = "Gesellschaft";
  const atlas = loadAtlas(data, optIn),
    up = held(atlas.influenceNet("T"), "G", "T")!,
    down = atlas.influenceNet("G");
  assert.equal(held(down, "G", "T"), undefined);
  const proof = down.skippedInfluenceAttributions!.find(
    (s) => s.target === "T",
  )!;
  assert.deepEqual(proof.known, up.known);
  assert.deepEqual(proof.total, up.total);
  assert.deepEqual(proof.steps, up.steps);
  assert.equal(held(down, "G", "Q")!.known.bp, 10000);
  assert.equal(proof.influenceAttributions![0].proof.target, "T");
});
test("An inconsistent covered subtotal or an interacting group aggregate remains guarded", () => {
  const excessive = snapshotOf(
    [
      ["G", "D", "1/1"],
      ["D", "T", "40"],
      ["C", "T", "70"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 3000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { D: "vollständig" },
      institution: { T: { kind: "Bank" } },
    },
  );
  assert.throws(
    () => loadAtlas(excessive, optIn).influenceNet("T"),
    /übersteigen Konzern-Einflusszurechnung/,
  );
  const interacting = snapshotOf(
    [
      ["G", "H", "1/1"],
      ["C", "T", "30"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 4000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
        {
          ...combinedStake("H", "T", 3000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { H: "vollständig" },
      institution: { T: { kind: "Bank" } },
    },
  );
  assert.throws(
    () =>
      loadAtlas(interacting, {
        ...optIn,
        influenceAttributions: [policy("G-T"), policy("H-T")],
      }).influenceNet("T"),
    /mehrdeutige Überschneidung/,
  );
});

test("A same-top possible overlap remains a minimum, not a majority inferred by adding the uncertain alternate route", () => {
  const data = snapshotOf(
    [
      ["P", "G", "1/1"],
      ["G", "H", "45"],
      ["P", "H", "55"],
      ["H", "T", "20"],
      ["C", "T", "40"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [
        {
          ...combinedStake("G", "T", 4000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: {
        G: "vollständig",
        H: "vollständig",
        T: "vollständig",
        Q: "vollständig",
      },
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T"),
    p = held(up, "P", "T")!;
  assert.equal(p.known.bp, 4000);
  assert.equal(p.total.state, "offen");
  assert.deepEqual(p.influenceAttributions![0].possibleOverlap, ["H-T"]);
  assert.deepEqual(
    p.reasons!.counted.map((r) => r.holder),
    ["G"],
  );
  assert.equal(held(atlas.influenceNet("P"), "P", "Q"), undefined);
});
test("A proved upstream voting-majority exception still defeats propagation of a named group proxy", () => {
  const data = snapshotOf(
    [
      ["V", "G", "1/1"],
      ["C", "T", "30"],
    ],
    {
      relationships: [
        {
          ...member("A", "V", "3/5"),
          noVotingMajority: { value: true, evidence },
        },
        member("U", "V", "2/5"),
        {
          ...combinedStake("G", "T", 7000, "ungeklärt").relationships[0],
          combined: { value: "ungeklärt", evidence },
        },
      ],
      structure: { G: "vollständig", T: "vollständig" },
      institution: {
        V: { kind: "Verband", type: "Sparkassenzweckverband" },
        T: { kind: "Bank" },
      },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { C: 3000, V: 7000 });
  assert.equal(held(atlas.influenceNet("A"), "A", "T"), undefined);
  const v = held(atlas.influenceNet("V"), "V", "T")!;
  assert.equal(v.known.bp, 7000);
  assert.deepEqual(v.influenceAttributions![0].proof.reported.value, {
    numerator: 7n,
    denominator: 10n,
  });
});
test("Explicit influence proof validation rejects unrelated sources, nonexistent/ordinary relation, missing stage and duplicate elections", () => {
  const data = group(60);
  assert.throws(
    () =>
      loadAtlas(data, {
        ...optIn,
        influenceAttributions: [
          {
            ...policy("G-T"),
            evidence: [{ source: "unrelated", location: "other" }],
          },
        ],
      }),
    /Einflusszurechnung/,
  );
  assert.throws(
    () => loadAtlas(data, { ...optIn, influenceAttributions: [policy("C-T")] }),
    /Einflusszurechnung/,
  );
  assert.throws(
    () =>
      loadAtlas(data, {
        ...optIn,
        influenceAttributions: [policy("G-T"), policy("G-T")],
      }),
    /Einflusszurechnung/,
  );
  assert.throws(
    () => loadAtlas(data, { influenceAttributions: [policy("G-T")] }),
    /Einflusszurechnung/,
  );
});
