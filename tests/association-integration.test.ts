import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import type { NetView } from "../src/views.ts";

const acyclic = { associationEndpoints: "acyclic" } as const;
const cycles = { associationEndpoints: "cycles" } as const;
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const trust = (source: string, target: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Treuhand", evidence },
});
const owners = (net: NetView, id: string) =>
  Object.fromEntries(
    net.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, s.known.value]),
  );
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);

test("A proved majority through an upper-end trustee controls the Verband in the acyclic influence mode", () => {
  const atlas = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [
        member("F", "V", "3/5"),
        member("B", "V", null),
        trust("P", "F"),
      ],
      institution: { V: { kind: "Verband" }, P: { collective: true } },
      structure: { T: "vollständig" },
    }),
    acyclic,
  );
  const influence = atlas.influenceNet("T");
  assert.deepEqual(owners(influence, "T"), { P: r(1n) });
  const p = held(influence, "P", "T")!;
  assert.equal(p.known.bp, 10000);
  assert.deepEqual(
    new Set(p.steps.map((s) => s.id)),
    new Set(["P-F", "F-V", "V-T"]),
  );
  assert.deepEqual(held(atlas.influenceNet("P"), "P", "T")!.known, p.known);
  const assets = atlas.assetsNet("T");
  assert.deepEqual(owners(assets, "T"), { P: r(3n, 5n), V: r(2n, 5n) });
  assert.deepEqual(held(assets, "V", "T")!.unknownHolders!.value, r(2n, 5n));
  assert.deepEqual(
    held(atlas.assetsNet("P"), "P", "T")!.known.value,
    r(3n, 5n),
  );
});

const mixedGraph = (own = false, multiple = false) =>
  snapshotOf(
    own
      ? [
          ["V", "T", "2/4"],
          ["P", "T", "1/4"],
          ["F", "T", "1/4"],
        ]
      : [
          ["V", "T", "1/2"],
          ["F", "T", "1/2"],
        ],
    {
      relationships: [
        member("T", "V", "2/5"),
        member("A", "V", "1/5"),
        trust("P", "F"),
        ...(multiple ? [trust("Q", "F")] : []),
      ],
      institution: {
        V: { kind: "Verband" },
        T: { kind: "Bank" },
        P: { collective: true },
      },
      structure: { T: "vollständig" },
    },
  );

test("A collective fund as an ordinary upper-end principal receives the external cycle share exactly once", () => {
  const data = mixedGraph(),
    atlas = loadAtlas(data, cycles);
  assert.throws(
    () => loadAtlas(data, acyclic).assetsNet("T"),
    /Kreis nicht freigegeben/,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 8n),
    V: r(1n, 4n),
    P: r(5n, 8n),
  });
  const p = held(net, "P", "T")!;
  assert.equal(p.unknownHolders, undefined);
  assert.deepEqual(p.via, ["F"]);
  assert.deepEqual(
    p.steps.map((s) => s.id),
    ["P-F", "F-T"],
  );
  assert.deepEqual(
    held(atlas.assetsNet("P"), "P", "T")!.known.value,
    r(5n, 8n),
  );
  assert.deepEqual(
    held(atlas.assetsNet("P"), "P", "T")!.steps.map((s) => s.id),
    ["P-F", "F-T"],
  );
  assert.deepEqual(held(net, "V", "T")!.unknownHolders!.value, r(1n, 4n));
  assert.throws(
    () => atlas.influenceNet("T"),
    /Einfluss bei Kreis-Opt-in nicht freigegeben/,
  );
});

test("Own and upper-end entrusted cycle paths are scaled exactly once, multiple principals stay unsplit", () => {
  const atlas = loadAtlas(mixedGraph(true), cycles),
    net = atlas.assetsNet("T"),
    p = held(net, "P", "T")!;
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 8n),
    V: r(1n, 4n),
    P: r(5n, 8n),
  });
  assert.deepEqual(
    new Set(p.steps.map((s) => s.id)),
    new Set(["P-T", "P-F", "F-T"]),
  );
  assert.deepEqual(
    held(atlas.assetsNet("P"), "P", "T")!.known.value,
    r(5n, 8n),
  );
  const unsplit = loadAtlas(mixedGraph(false, true), cycles),
    result = unsplit.assetsNet("T");
  assert.deepEqual(owners(result, "T"), {
    A: r(1n, 8n),
    V: r(1n, 4n),
    F: r(5n, 8n),
  });
  assert.deepEqual(
    new Set(held(result, "F", "T")!.principals),
    new Set(["P", "Q"]),
  );
  assert.equal(held(unsplit.assetsNet("P"), "P", "T"), undefined);
  assert.equal(held(unsplit.assetsNet("Q"), "Q", "T"), undefined);
});

test("Complex trust endpoints and a same-source Verband remainder remain guarded in cycle mode", () => {
  const trusteeWithOwners = snapshotOf(
    [
      ["V", "T", "1/2"],
      ["F", "T", "1/2"],
      ["A", "F", "1/1"],
    ],
    {
      relationships: [
        member("T", "V", "2/5"),
        member("B", "V", "1/5"),
        trust("P", "F"),
      ],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { T: "vollständig", F: "vollständig" },
    },
  );
  assert.throws(
    () => loadAtlas(trusteeWithOwners, cycles).assetsNet("T"),
    /Treuhand nicht freigegeben/,
  );
  const overlap = snapshotOf(
    [
      ["V", "T", "2/4"],
      ["P", "T", "1/4"],
      ["F", "T", "1/4"],
    ],
    {
      relationships: [
        member("T", "V", "2/5"),
        member("B", "V", "1/5"),
        trust("P", "F"),
      ],
      institution: {
        V: { kind: "Verband" },
        P: { kind: "Verband" },
        T: { kind: "Bank" },
      },
      structure: { T: "vollständig" },
    },
  );
  assert.throws(
    () => loadAtlas(overlap, cycles).assetsNet("T"),
    /nicht eindeutige Restzuordnung/,
  );
  assert.throws(
    () => loadAtlas(overlap, cycles).assetsNet("P"),
    /nicht eindeutige Restzuordnung/,
  );
});

test("A sole upper-end trustee's proved Verband path grows through the circle without redistributing the unknown remainder", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["B", "T", "1/2"],
      ],
      {
        relationships: [
          member("T", "V", "2/5"),
          member("F", "V", "1/5"),
          trust("P", "F"),
        ],
        institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
        structure: { T: "vollständig" },
      },
    ),
    cycles,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    B: r(5n, 8n),
    V: r(1n, 4n),
    P: r(1n, 8n),
  });
  const p = held(net, "P", "T")!;
  assert.deepEqual(
    p.steps.map((s) => s.id),
    ["P-F", "F-V", "V-T"],
  );
  assert.deepEqual(held(atlas.assetsNet("P"), "P", "T")!.known, p.known);
  assert.deepEqual(held(net, "V", "T")!.unknownHolderFactor!.value, r(2n, 5n));
});

test("Multiple principals cannot gain a fabricated majority or share in the acyclic mode", () => {
  const atlas = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [
        member("F", "V", "3/5"),
        member("B", "V", null),
        trust("P", "F"),
        trust("Q", "F"),
      ],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    }),
    acyclic,
  );
  assert.deepEqual(owners(atlas.influenceNet("T"), "T"), { F: r(1n) });
  assert.equal(held(atlas.influenceNet("P"), "P", "T"), undefined);
  assert.equal(held(atlas.influenceNet("Q"), "Q", "T"), undefined);
  assert.deepEqual(owners(atlas.assetsNet("T"), "T"), {
    F: r(3n, 5n),
    V: r(2n, 5n),
  });
});
