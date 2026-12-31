import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import type { NetView } from "../src/views.ts";

const optIn = { associationEndpoints: "acyclic" } as const;
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const owners = (net: NetView, id: string) =>
  Object.fromEntries(
    net.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, s.known.bp]),
  );
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

test("A majority over a regional Verband counts its interest in full in both directions", () => {
  const snapshot = snapshotOf(
    [
      ["V", "T", "2/5"],
      ["C", "T", "3/5"],
    ],
    {
      relationships: [member("A", "V", "3/5"), member("B", "V", "2/5")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    },
  );
  const old = loadAtlas(snapshot),
    atlas = loadAtlas(snapshot, optIn);
  assert.deepEqual(owners(old.influenceNet("T"), "T"), { V: 4000, C: 6000 });
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { A: 4000, C: 6000 });
  const a = held(atlas.influenceNet("A"), "A", "T")!;
  assert.equal(a.known.bp, 4000);
  assert.deepEqual(
    a.steps.map((s) => s.id),
    ["A-V", "V-T"],
  );
  assert.deepEqual(
    held(atlas.assetsNet("T"), "A", "T")!.known.value,
    r(6n, 25n),
  );
});

test("Strict majority, nominal rounding and voting exception are unchanged", () => {
  for (const [a, b, controls] of [
    ["1/2", "1/2", false],
    ["5001/10000", "4999/10000", true],
  ] as const) {
    const atlas = loadAtlas(
      snapshotOf([["V", "T", "1/1"]], {
        relationships: [
          { ...member("A", "V", a), roundedShare: true, quotePrecision: 1 },
          { ...member("B", "V", b), roundedShare: true, quotePrecision: 1 },
        ],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      }),
      optIn,
    );
    assert.deepEqual(
      owners(atlas.influenceNet("T"), "T"),
      controls ? { A: 10000 } : { V: 10000 },
    );
    assert.equal(
      held(atlas.influenceNet("A"), "A", "T")?.known.bp,
      controls ? 10000 : undefined,
    );
  }
  const voting = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [
        {
          ...member("A", "V", "3/5"),
          noVotingMajority: { value: true, evidence },
        },
        member("B", "V", "2/5"),
      ],
      institution: { V: { kind: "Verband", type: "Sparkassenzweckverband" } },
      structure: { T: "vollständig" },
    }),
    optIn,
  );
  assert.deepEqual(owners(voting.influenceNet("T"), "T"), { V: 10000 });
  assert.equal(held(voting.influenceNet("A"), "A", "T"), undefined);
  assert.equal(held(voting.assetsNet("T"), "A", "T")!.known.bp, 6000);
});

test("Two controlled holders count once and the selected Verband uses the same top-owner rule", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["A", "S", "1/1"],
        ["V", "T", "2/5"],
        ["C", "T", "3/5"],
      ],
      {
        relationships: [
          member("A", "V", "3/10"),
          member("S", "V", "1/4"),
          member("B", "V", "9/20"),
        ],
        institution: { S: { kind: "Bank" }, V: { kind: "Verband" } },
        structure: { S: "vollständig", T: "vollständig" },
      },
    ),
    optIn,
  );
  const own = held(atlas.influenceNet("V"), "A", "V")!;
  assert.deepEqual(owners(atlas.influenceNet("V"), "V"), { A: 5500, B: 4500 });
  assert.equal(own.known.bp, 5500);
  assert.deepEqual(
    new Set(own.steps.map((s) => s.id)),
    new Set(["A-S", "A-V", "S-V"]),
  );
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { A: 4000, C: 6000 });
  assert.equal(held(atlas.influenceNet("A"), "A", "T")!.known.bp, 4000);
});

test("Unknown association members are omitted, but an open path preserves the minimum elsewhere", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["A", "T", "1/10"],
        ["V", "T", "4/10"],
        ["D", "T", "5/10"],
      ],
      {
        relationships: [member("B", "V", "2/5"), member("A", "V", null)],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const v = atlas.influenceNet("V");
  assert.deepEqual(owners(v, "V"), { B: 4000 });
  assert.deepEqual(v.unknownOwners?.value, r(3n, 5n));
  assert.equal(held(atlas.influenceNet("A"), "A", "V"), undefined);
  const a = held(atlas.influenceNet("A"), "A", "T")!,
    top = held(atlas.influenceNet("T"), "A", "T")!;
  assert.equal(a.known.bp, 1000);
  assert.equal(top.known.bp, 1000);
  assert.equal(a.total.state, "offen");
  assert.equal(top.total.state, "offen");
  assert.ok(a.steps.some((s) => s.id === "A-V"));
  assert.ok(top.steps.some((s) => s.id === "A-V"));
});

test("A complex other-owner chain of a returned target remains unsupported", () => {
  const snapshot = snapshotOf(
    [
      ["A", "T", "1/2"],
      ["B", "T", "1/2"],
      ["B", "C", "1/1"],
      ["C", "B", "1/1"],
    ],
    {
      structure: { T: "vollständig", B: "vollständig", C: "vollständig" },
    },
  );
  assert.doesNotThrow(() => loadAtlas(snapshot).influenceNet("A"));
  assert.throws(
    () => loadAtlas(snapshot, optIn).influenceNet("A"),
    /Kreis nicht freigegeben/,
  );
});
