import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, combinedStake, type Stake } from "./example.ts";
import type { NetView } from "../src/views.ts";
const optIn = {
  associationEndpoints: "cycles",
  influenceCycles: true,
} as const;
const separate = {
  associationEndpoints: "acyclic",
  influenceCycles: true,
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
const minority: Stake[] = [
  ["B", "C", "2/10"],
  ["C", "B", "2/10"],
  ["X1", "B", "4/10"],
  ["X2", "B", "4/10"],
  ["Y1", "C", "4/10"],
  ["Y2", "C", "4/10"],
];
const structure = { B: "vollständig", C: "vollständig", T: "vollständig" };
test("A minority ownership circle among other holders is not a mutual voting control; A's separate half is unchanged", () => {
  const data = snapshotOf(
    [["A", "T", "5/10"], ["B", "T", "5/10"], ...minority],
    { structure, institution: { T: { kind: "Bank" } } },
  );
  for (const mode of [optIn, separate]) {
    const atlas = loadAtlas(data, mode),
      up = atlas.influenceNet("T");
    assert.deepEqual(owners(up, "T"), { A: 5000, B: 5000 });
    const a = held(up, "A", "T")!;
    assert.equal(a.total.bp, 5000);
    assert.deepEqual(
      a.steps.map((s) => s.id),
      ["A-T"],
    );
    assert.deepEqual(held(atlas.influenceNet("A"), "A", "T")!.known, a.known);
    assert.deepEqual(
      held(atlas.influenceNet("B"), "B", "T")!.known,
      held(up, "B", "T")!.known,
    );
  }
  assert.throws(
    () =>
      loadAtlas(data, { associationEndpoints: "acyclic" }).influenceNet("A"),
    /Kreis nicht freigegeben/,
  );
  assert.throws(
    () => loadAtlas(data, { associationEndpoints: "cycles" }).influenceNet("A"),
    /Einfluss bei Kreis-Opt-in/,
  );
  assert.throws(
    () => loadAtlas(data, separate).assetsNet("T"),
    /Kreis nicht freigegeben/,
  );
  assert.throws(
    () => loadAtlas(data, { influenceCycles: true }),
    /Einfluss bei Kreisen nur im Verbands-Opt-in/,
  );
  assert.deepEqual(
    loadAtlas(data).influenceNet("T"),
    loadAtlas(data, {}).influenceNet("T"),
  );
});
test("A regional majority still forwards the whole interest beside a minority other-owner circle", () => {
  const data = snapshotOf(
    [["V", "T", "4/10"], ["B", "T", "6/10"], ...minority],
    {
      relationships: [member("A", "V", "3/5"), member("U", "V", null)],
      structure,
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T");
  assert.deepEqual(owners(up, "T"), { A: 4000, B: 6000 });
  const a = held(up, "A", "T")!;
  assert.equal(a.known.bp, 4000);
  assert.deepEqual(
    a.steps.map((s) => s.id),
    ["A-V", "V-T"],
  );
  assert.deepEqual(held(atlas.influenceNet("A"), "A", "T")!.known, a.known);
  assert.equal(held(atlas.assetsNet("T"), "A", "T")!.known.bp, 2400);
});
test("A proved one-way strict majority in a capital ownership cycle is not mutual control", () => {
  const data = snapshotOf(
    [
      ["A", "B", "6/10"],
      ["B", "A", "4/10"],
      ["X", "A", "3/10"],
      ["Y", "A", "3/10"],
      ["C", "B", "4/10"],
    ],
    {
      structure: { A: "vollständig", B: "vollständig" },
      institution: { A: { kind: "Bank" }, B: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn),
    a = atlas.influenceNet("A"),
    b = atlas.influenceNet("B");
  assert.deepEqual(owners(a, "A"), { B: 4000, X: 3000, Y: 3000 });
  assert.deepEqual(owners(b, "B"), { A: 6000, C: 4000 });
  assert.deepEqual(held(a, "A", "B")!.known, held(b, "A", "B")!.known);
  assert.deepEqual(held(b, "B", "A")!.known, held(a, "B", "A")!.known);
  assert.deepEqual(
    held(a, "A", "B")!.steps.map((s) => s.id),
    ["A-B"],
  );
});
test("Exact halves in a cycle do not create voting control, nor does the proved voting exception", () => {
  const halves = snapshotOf(
    [
      ["A", "B", "1/2"],
      ["B", "A", "1/2"],
      ["C", "A", "1/2"],
      ["D", "B", "1/2"],
    ],
    {
      structure: { A: "vollständig", B: "vollständig" },
      institution: { A: { kind: "Bank" }, B: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(halves, optIn);
  assert.deepEqual(owners(atlas.influenceNet("A"), "A"), { B: 5000, C: 5000 });
  assert.deepEqual(owners(atlas.influenceNet("B"), "B"), { A: 5000, D: 5000 });
  const voting = snapshotOf(
    [
      ["V", "A", "4/10"],
      ["X", "A", "3/10"],
      ["Y", "A", "3/10"],
      ["V", "T", "1/1"],
    ],
    {
      relationships: [
        {
          ...member("A", "V", "3/5"),
          noVotingMajority: { value: true, evidence },
        },
        member("B", "V", "2/5"),
      ],
      institution: {
        V: { kind: "Verband", type: "Sparkassenzweckverband" },
        A: { kind: "Bank" },
        T: { kind: "Bank" },
      },
      structure: { A: "vollständig", T: "vollständig" },
    },
  );
  const v = loadAtlas(voting, optIn);
  assert.deepEqual(owners(v.influenceNet("T"), "T"), { V: 10000 });
  assert.equal(held(v.influenceNet("A"), "A", "T"), undefined);
});
test("True mutual voting control in an other-owner cone stays explicitly unsupported", () => {
  const data = snapshotOf(
    [
      ["A", "T", "1/2"],
      ["B", "T", "1/2"],
      ["B", "C", "6/10"],
      ["C", "B", "6/10"],
      ["X", "B", "4/10"],
      ["Y", "C", "4/10"],
    ],
    { structure, institution: { T: { kind: "Bank" } } },
  );
  const atlas = loadAtlas(data, optIn);
  for (const id of ["A", "T", "B"])
    assert.throws(
      () => atlas.influenceNet(id),
      /gegenseitiger Einfluss|gegenseitige Kontrolle/,
    );
});
test("Two incomparable nominal majorities proven within published rounding bands are not resolved alphabetically", () => {
  const data = snapshotOf(
    [
      ["A", "X1", "1/1"],
      ["A", "X2", "1/1"],
      ["B", "Y1", "1/1"],
      ["B", "Y2", "1/1"],
      ["X1", "T", "25.01"],
      ["X2", "T", "25"],
      ["Y1", "T", "25.01"],
      ["Y2", "T", "25"],
      ["T", "Q", "1/1"],
    ],
    {
      structure: {
        X1: "vollständig",
        X2: "vollständig",
        Y1: "vollständig",
        Y2: "vollständig",
        T: "vollständig",
        Q: "vollständig",
      },
      institution: { T: { kind: "Bank" }, Q: { kind: "Bank" } },
    },
  );
  const atlas = loadAtlas(data, optIn);
  for (const id of ["A", "T", "Q"])
    assert.throws(
      () => atlas.influenceNet(id),
      /mehrdeutiger Einfluss|mehrdeutige Kontrolle/,
    );
});
test("An unclear combined holding inside an ownership cycle remains unavailable", () => {
  const data = snapshotOf(
    [
      ["C", "B", "2/10"],
      ["X", "B", "8/10"],
      ["Y", "C", "8/10"],
    ],
    {
      ...combinedStake("B", "C", 2000, "ungeklärt"),
      structure: { B: "vollständig", C: "vollständig" },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.throws(
    () => atlas.influenceNet("B"),
    /unbelegter Kreis|Zurechnung.*Kreis/,
  );
});
test("A proved ordinary upper-end trustee keeps the same majority beside another holder's minority circle", () => {
  const data = snapshotOf(
    [["V", "T", "4/10"], ["B", "T", "6/10"], ...minority],
    {
      relationships: [
        member("F", "V", "3/5"),
        member("U", "V", null),
        {
          id: "P-F",
          source: "P",
          target: "F",
          role: { value: "Treuhand", evidence },
        },
      ],
      structure,
      institution: {
        P: { collective: true },
        V: { kind: "Verband" },
        T: { kind: "Bank" },
      },
    },
  );
  const atlas = loadAtlas(data, optIn),
    up = atlas.influenceNet("T"),
    p = held(up, "P", "T")!;
  assert.deepEqual(owners(up, "T"), { P: 4000, B: 6000 });
  assert.equal(p.known.bp, 4000);
  assert.deepEqual(
    new Set(p.steps.map((s) => s.id)),
    new Set(["P-F", "F-V", "V-T"]),
  );
  assert.deepEqual(held(atlas.influenceNet("P"), "P", "T")!.known, p.known);
});

test("A combined-dependent sibling majority outside the returned target cone cannot impede it; its own target remains guarded", () => {
  const data = snapshotOf([["A", "T", "1/2"], ["B", "T", "1/2"], ...minority], {
    ...combinedStake("B", "S", 6000, "ungeklärt"),
    structure,
    institution: { T: { kind: "Bank" }, S: { kind: "Bank" } },
  });
  const atlas = loadAtlas(data, optIn);
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { A: 5000, B: 5000 });
  assert.equal(held(atlas.influenceNet("A"), "A", "T")!.known.bp, 5000);
  assert.throws(
    () => atlas.influenceNet("B"),
    /Zurechnung als Einflussmehrheit/,
  );
  assert.throws(
    () => atlas.influenceNet("S"),
    /Zurechnung als Einflussmehrheit/,
  );
});

test("A mutually controlled descendant sibling outside the actual target ancestor cone is irrelevant, but the sibling's own net is guarded", () => {
  const data = snapshotOf(
    [
      ["A", "T", "1/2"],
      ["B", "T", "1/2"],
      ["B", "S", "2/10"],
      ["S", "R", "6/10"],
      ["R", "S", "6/10"],
      ["X", "S", "2/10"],
      ["Y", "R", "4/10"],
    ],
    {
      structure: { S: "vollständig", R: "vollständig", T: "vollständig" },
      institution: {
        T: { kind: "Bank" },
        S: { kind: "Bank" },
        R: { kind: "Bank" },
      },
    },
  );
  const atlas = loadAtlas(data, optIn);
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { A: 5000, B: 5000 });
  assert.equal(held(atlas.influenceNet("A"), "A", "T")!.known.bp, 5000);
  assert.throws(() => atlas.influenceNet("B"), /gegenseitige Kontrolle/);
  assert.throws(() => atlas.influenceNet("S"), /gegenseitige Kontrolle/);
});
