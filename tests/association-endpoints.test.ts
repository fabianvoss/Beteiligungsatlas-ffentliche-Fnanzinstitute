import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, groupValue, combinedStake, snapshotOf } from "./example.ts";
import type { NetView } from "../src/views.ts";

const optIn = { associationEndpoints: "acyclic" } as const;
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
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
      .map((s) => [s.source, s.known.value]),
  );
const held = (net: NetView, id: string, target: string) =>
  net.stakes.find((s) => s.source === id && s.target === target);
const partial = snapshotOf(
  [
    ["V", "T", "1/2"],
    ["B", "T", "1/2"],
  ],
  {
    relationships: [member("A", "V", "2/5"), member("C", "V", null)],
    institution: { V: { kind: "Verband" } },
    structure: { T: "vollständig" },
  },
);

test("A partial Verband remains an explicit residual endpoint without blocking the proven holder", () => {
  const old = loadAtlas(partial),
    atlas = loadAtlas(partial, optIn);
  assert.deepEqual(owners(old.assetsNet("T"), "T"), {
    V: r(1n, 2n),
    B: r(1n, 2n),
  });
  const target = atlas.assetsNet("T");
  assert.deepEqual(owners(target, "T"), {
    A: r(1n, 5n),
    V: r(3n, 10n),
    B: r(1n, 2n),
  });
  assert.equal(held(target, "V", "T")!.unknownHolders?.bp, 3000);
  assert.deepEqual(
    held(target, "A", "T")!.steps.map((s) => s.id),
    ["A-V", "V-T"],
  );
  assert.deepEqual(
    held(atlas.assetsNet("A"), "A", "T")!.known.value,
    r(1n, 5n),
  );
  const own = atlas.assetsNet("V");
  assert.deepEqual(own.unknownOwners?.value, r(3n, 5n));
  assert.deepEqual(owners(own, "V"), { A: r(2n, 5n) });
  assert.deepEqual(held(own, "V", "T")!.known.value, r(1n, 2n));
});

test("A member without a proved quota is absorbed by the Verband, not an open holdings line", () => {
  const atlas = loadAtlas(partial, optIn);
  assert.equal(held(atlas.assetsNet("C"), "C", "V"), undefined);
  assert.equal(held(atlas.assetsNet("C"), "C", "T"), undefined);
  assert.equal(owners(atlas.assetsNet("T"), "T").C, undefined);
});

test("Nested partial Verbände divide only once; ordinary partial companies still stop owner paths", () => {
  const nested = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [member("A", "W", "1/2"), member("W", "V", "2/5")],
      institution: { V: { kind: "Verband" }, W: { kind: "Verband" } },
      structure: { T: "vollständig" },
    }),
    optIn,
  );
  const net = nested.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 5n),
    W: r(1n, 5n),
    V: r(3n, 5n),
  });
  assert.deepEqual(held(net, "W", "T")!.unknownHolderFactor!.value, r(1n, 2n));
  assert.deepEqual(
    held(net, "A", "T")!.steps.map((s) => s.id),
    ["A-W", "W-V", "V-T"],
  );
  assert.deepEqual(
    held(nested.assetsNet("A"), "A", "T")!.known.value,
    r(1n, 5n),
  );
  assert.deepEqual(
    held(nested.assetsNet("W"), "W", "T")!.known.value,
    r(2n, 5n),
  );
  assert.deepEqual(held(nested.assetsNet("V"), "V", "T")!.known.value, r(1n));
  const company = loadAtlas(
    snapshotOf(
      [
        ["A", "G", "2/5"],
        ["G", "T", "1/1"],
      ],
      { structure: { T: "vollständig" } },
    ),
    optIn,
  );
  assert.deepEqual(owners(company.assetsNet("T"), "T"), { G: r(1n) });
  assert.equal(
    held(company.assetsNet("T"), "G", "T")!.unknownHolders,
    undefined,
  );
});

test("A fully known Verband leaves no residual, an entirely unknown Zweckverband remains whole", () => {
  const complete = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [member("A", "V", "2/5"), member("B", "V", "3/5")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    }),
    optIn,
  );
  assert.deepEqual(owners(complete.assetsNet("T"), "T"), {
    A: r(2n, 5n),
    B: r(3n, 5n),
  });
  assert.equal(complete.assetsNet("V").unknownOwners, undefined);
  const none = loadAtlas(
    snapshotOf([], {
      relationships: [
        member("A", "ZV", null),
        {
          id: "ZV-T",
          source: "ZV",
          target: "T",
          role: { value: "Trägerschaft", evidence },
          soleHolder: true,
        },
      ],
      institution: {
        ZV: { kind: "Verband", type: "Sparkassenzweckverband" },
        T: { kind: "Bank" },
      },
      structure: { ZV: "nicht erfasst", T: "nicht erfasst" },
    }),
    optIn,
  );
  assert.deepEqual(owners(none.assetsNet("T"), "T"), { ZV: r(1n) });
  assert.deepEqual(
    held(none.assetsNet("T"), "ZV", "T")!.unknownHolders!.value,
    r(1n),
  );
  assert.deepEqual(none.assetsNet("ZV").unknownOwners!.value, r(1n));
  assert.deepEqual(owners(none.assetsNet("ZV"), "ZV"), {});
  assert.equal(held(none.assetsNet("A"), "A", "T"), undefined);
});

test("A holder's multiple proved paths and the two residuals never add the same path twice", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["W", "T", "1/2"],
      ],
      {
        relationships: [member("A", "V", "1/2"), member("A", "W", "1/2")],
        institution: { V: { kind: "Verband" }, W: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 2n),
    V: r(1n, 4n),
    W: r(1n, 4n),
  });
  const a = held(net, "A", "T")!;
  assert.equal(a.steps.length, 4);
  assert.deepEqual(a.total.value, r(1n, 2n));
  assert.deepEqual(a.elsewhere, []);
  assert.deepEqual(
    held(atlas.assetsNet("A"), "A", "T")!.known.value,
    r(1n, 2n),
  );
});

test("Unsupported modes and relationships fail explicitly, without changing the existing default", () => {
  const loop = snapshotOf([["V", "G", "1/1"]], {
    relationships: [member("G", "V", "3/5"), member("A", "V", "2/5")],
    institution: { V: { kind: "Verband" } },
    structure: { G: "vollständig" },
  });
  assert.doesNotThrow(() => loadAtlas(loop).assetsNet("G"));
  assert.throws(
    () => loadAtlas(loop, optIn).assetsNet("G"),
    /Kreis nicht freigegeben/,
  );
  const trust = snapshotOf(
    [
      ["V", "T", "1/1"],
      ["Q", "P", "1/1"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        {
          id: "P-A",
          source: "P",
          target: "A",
          role: { value: "Treuhand", evidence },
        },
      ],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    },
  );
  assert.doesNotThrow(() => loadAtlas(trust).assetsNet("T"));
  assert.throws(
    () => loadAtlas(trust, optIn).assetsNet("T"),
    /Treuhand nicht freigegeben/,
  );
  const summary = snapshotOf(
    [
      ["V", "T", "1/2"],
      ["B", "T", "1/2"],
    ],
    {
      relationships: [member("A", "V", "2/5")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
      groups: [groupValue("group", ["V", "B"], 10000, "T")],
    },
  );
  assert.doesNotThrow(() => loadAtlas(summary).assetsNet("T"));
  // An ordinary published comparison that does not replace a path is safe.
  assert.doesNotThrow(() => loadAtlas(summary, optIn).assetsNet("T"));
  const combined = snapshotOf([["V", "T", "1/2"]], {
    relationships: [
      member("A", "V", "2/5"),
      ...combinedStake("B", "T", 5000, "zugerechnete Anteile").relationships,
    ],
    institution: { V: { kind: "Verband" } },
    structure: { T: "vollständig" },
  });
  assert.doesNotThrow(() => loadAtlas(combined).assetsNet("T"));
  // An independent ordinary combined quote keeps its own old semantics.
  assert.doesNotThrow(() => loadAtlas(combined, optIn).assetsNet("T"));
  assert.deepEqual(owners(loadAtlas(partial, optIn).assetsNet("T"), "T"), {
    A: r(1n, 5n),
    V: r(3n, 10n),
    B: r(1n, 2n),
  });
  assert.throws(
    () => loadAtlas(loop, optIn).influenceNet("G"),
    /Kreis nicht freigegeben/,
  );
});

test("A rounded input's nominal and complementary bands survive both directions without normalization", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["B", "T", "1/2"],
      ],
      {
        relationships: [
          { ...member("A", "V", "2/5"), roundedShare: true, quotePrecision: 1 },
          member("C", "V", null),
        ],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T"),
    a = held(net, "A", "T")!.known,
    v = held(net, "V", "T")!.unknownHolders!;
  assert.equal(a.state, "berechnet");
  assert.equal(v.state, "berechnet");
  assert.deepEqual(
    { value: a.value, min: a.min, max: a.max },
    { value: r(1n, 5n), min: r(7999n, 40000n), max: r(8001n, 40000n) },
  );
  assert.deepEqual(
    { value: v.value, min: v.min, max: v.max },
    { value: r(3n, 10n), min: r(11999n, 40000n), max: r(12001n, 40000n) },
  );
  assert.deepEqual(held(atlas.assetsNet("A"), "A", "T")!.known, a);
  assert.deepEqual(
    held(atlas.assetsNet("V"), "V", "T")!.known.value,
    r(1n, 2n),
  );
});

test("A proved direct interest stays a minimum if another membership path has an unknown share", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["A", "T", "1/2"],
        ["V", "T", "1/2"],
      ],
      {
        relationships: [member("A", "V", null)],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const top = held(atlas.assetsNet("T"), "A", "T")!,
    down = held(atlas.assetsNet("A"), "A", "T")!;
  assert.deepEqual(top.known.value, r(1n, 2n));
  assert.deepEqual(down.known, top.known);
  assert.equal(top.total.state, "offen");
  assert.equal(down.total.state, "offen");
  assert.deepEqual(
    down.steps.map((s) => s.id),
    ["A-T"],
  );
  assert.deepEqual(
    held(atlas.assetsNet("T"), "V", "T")!.unknownHolders!.value,
    r(1n, 2n),
  );
});
