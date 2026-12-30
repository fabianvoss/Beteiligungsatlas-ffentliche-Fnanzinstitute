import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, groupValue, combinedStake } from "./example.ts";
import type { NetView } from "../src/views.ts";
const optIn = { associationEndpoints: "acyclic" } as const;
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);
const owners = (net: NetView, id: string) =>
  Object.fromEntries(
    net.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, s.known.bp]),
  );
test("A disjoint ordinary combined quote retains its old direct influence, regional majority forwards the whole ordinary share", () => {
  const data = snapshotOf(
    [
      ["V", "T", "40/100"],
      ["C", "T", "40/100"],
    ],
    {
      relationships: [
        member("A", "V", "3/5"),
        member("U", "V", null),
        ...combinedStake("B", "T", 2000, "zugerechnete Anteile").relationships,
      ],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { T: "vollständig" },
    },
  );
  const old = loadAtlas(data),
    atlas = loadAtlas(data, optIn);
  const up = atlas.influenceNet("T");
  assert.deepEqual(owners(up, "T"), { A: 4000, B: 2000, C: 4000 });
  const a = held(up, "A", "T")!;
  assert.equal(a.known.bp, 4000);
  assert.deepEqual(
    a.steps.map((s) => s.id),
    ["A-V", "V-T"],
  );
  assert.deepEqual(held(atlas.influenceNet("A"), "A", "T")!.known, a.known);
  const b = held(up, "B", "T")!;
  assert.equal(b.attributed, true);
  assert.deepEqual(b.known, held(old.influenceNet("T"), "B", "T")!.known);
  assert.deepEqual(b.steps, held(old.influenceNet("T"), "B", "T")!.steps);
});
test("An aggregate that could include another person's shares cannot itself prove a newly propagated majority", () => {
  const data = snapshotOf(
    [
      ["A", "B", "1/1"],
      ["T", "Q", "1/1"],
    ],
    {
      ...combinedStake("B", "T", 6000, "zugerechnete Anteile"),
      structure: { B: "vollständig", Q: "vollständig" },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.throws(
    () => atlas.influenceNet("A"),
    /Zurechnung.*Einfluss|Einfluss.*Zurechnung/,
  );
  assert.throws(
    () => atlas.influenceNet("Q"),
    /Zurechnung.*Einfluss|Einfluss.*Zurechnung/,
  );
});
test("An attributed Verband holding and an overlapping alternative route cannot be newly attributed", () => {
  const data = snapshotOf([["A", "T", "10/100"]], {
    relationships: [
      member("A", "V", "3/5"),
      member("U", "V", null),
      ...combinedStake("V", "T", 4000, "zugerechnete Anteile").relationships,
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
  });
  const atlas = loadAtlas(data, optIn);
  assert.throws(
    () => atlas.influenceNet("A"),
    /Zurechnung.*Einfluss|Einfluss.*Zurechnung/,
  );
  assert.throws(
    () => atlas.influenceNet("T"),
    /Zurechnung.*Einfluss|Einfluss.*Zurechnung/,
  );
});
test("Ordinary published group value is not a voting share; unrelated Verband majority still counts its full holding", () => {
  const data = snapshotOf(
    [
      ["A", "B", "1/1"],
      ["A", "T", "10/100"],
      ["B", "T", null],
      ["V", "T", "40/100"],
      ["T", "Q", "1/1"],
    ],
    {
      relationships: [member("X", "V", "3/5"), member("U", "V", null)],
      groups: [groupValue("A-B-group", ["A", "B"], 6000, "T")],
      institution: {
        V: { kind: "Verband" },
        T: { kind: "Bank" },
        Q: { kind: "Bank" },
      },
      structure: { B: "vollständig", Q: "vollständig" },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T");
  assert.deepEqual(owners(up, "T"), { A: 1000, X: 4000 });
  assert.equal(held(up, "A", "T")!.total.state, "offen");
  assert.equal(held(up, "X", "T")!.known.bp, 4000);
  assert.equal(held(atlas.influenceNet("A"), "A", "Q"), undefined);
  assert.equal(held(atlas.influenceNet("X"), "X", "Q"), undefined);
  assert.equal(held(atlas.influenceNet("X"), "X", "T")!.known.bp, 4000);
});
test("A group member newly controlled through a Verband remains unsupported pending proof", () => {
  const data = snapshotOf(
    [
      ["A", "T", "10/100"],
      ["V", "T", "40/100"],
    ],
    {
      relationships: [member("A", "V", "3/5"), member("U", "V", null)],
      groups: [groupValue("A-V-group", ["A", "V"], 5000, "T")],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.throws(
    () => atlas.influenceNet("A"),
    /Zusammenfassung.*Einfluss|Einfluss.*Zusammenfassung/,
  );
  assert.throws(
    () => atlas.influenceNet("T"),
    /Zusammenfassung.*Einfluss|Einfluss.*Zusammenfassung/,
  );
});

test("Exact half and proved voting exception cannot be promoted by an unrelated combined quote", () => {
  for (const a of [
    member("A", "V", "1/2"),
    { ...member("A", "V", "3/5"), noVotingMajority: { value: true, evidence } },
  ]) {
    const data = snapshotOf(
      [
        ["V", "T", "40/100"],
        ["C", "T", "40/100"],
      ],
      {
        relationships: [
          a,
          member("U", "V", null),
          ...combinedStake("B", "T", 2000, "zugerechnete Anteile")
            .relationships,
        ],
        institution: {
          V: { kind: "Verband", type: "Sparkassenzweckverband" },
          T: { kind: "Bank" },
        },
        structure: { T: "vollständig" },
      },
    );
    const atlas = loadAtlas(data, optIn);
    assert.deepEqual(owners(atlas.influenceNet("T"), "T"), {
      V: 4000,
      B: 2000,
      C: 4000,
    });
    assert.equal(held(atlas.influenceNet("A"), "A", "T"), undefined);
  }
});
test("An unclear combined quote with an alternative controlled route is explicitly unavailable", () => {
  const data = snapshotOf([["V", "T", "20/100"]], {
    relationships: [
      member("A", "V", "3/5"),
      member("U", "V", null),
      ...combinedStake("A", "T", 2000, "ungeklärt").relationships,
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
  });
  const atlas = loadAtlas(data, optIn);
  assert.throws(() => atlas.influenceNet("A"), /Zurechnung im Einflussweg/);
  assert.throws(() => atlas.influenceNet("T"), /Zurechnung im Einflussweg/);
});
test("A group member's newly attributed trust interest remains guarded", () => {
  const data = snapshotOf(
    [
      ["F", "T", "10/100"],
      ["B", "T", null],
    ],
    {
      relationships: [
        {
          id: "P-F",
          source: "P",
          target: "F",
          role: { value: "Treuhand", evidence },
        },
      ],
      groups: [groupValue("F-B-group", ["F", "B"], 6000, "T")],
      institution: { T: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.throws(() => atlas.influenceNet("T"), /Zusammenfassung.*Einfluss/);
  assert.throws(() => atlas.influenceNet("P"), /Zusammenfassung.*Einfluss/);
});
