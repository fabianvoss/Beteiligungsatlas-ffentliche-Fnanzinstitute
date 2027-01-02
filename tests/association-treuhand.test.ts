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
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

const ordinary = snapshotOf(
  [
    ["V", "T", "1/2"],
    ["F", "T", "1/2"],
  ],
  {
    relationships: [member("A", "V", "2/5"), trust("P", "F")],
    institution: { V: { kind: "Verband" }, P: { collective: true } },
    structure: { T: "vollständig" },
  },
);

test("An ordinary collective fund's trustee share counts exactly once beside a Verband remainder", () => {
  const old = loadAtlas(ordinary),
    atlas = loadAtlas(ordinary, optIn);
  assert.deepEqual(owners(old.assetsNet("T"), "T"), {
    V: r(1n, 2n),
    P: r(1n, 2n),
  });
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 5n),
    V: r(3n, 10n),
    P: r(1n, 2n),
  });
  const p = held(net, "P", "T")!;
  assert.deepEqual(p.via, ["F"]);
  assert.deepEqual(
    p.steps.map((s) => s.id),
    ["P-F", "F-T"],
  );
  assert.deepEqual(p.known.value, r(1n, 2n));
  assert.equal(p.unknownHolders, undefined);
  assert.deepEqual(held(net, "V", "T")!.unknownHolders!.value, r(3n, 10n));
  assert.deepEqual(
    held(atlas.assetsNet("P"), "P", "T")!.known.value,
    r(1n, 2n),
  );
  assert.deepEqual(
    held(atlas.assetsNet("V"), "V", "T")!.known.value,
    r(1n, 2n),
  );
});

test("Two principals leave an unsplittable trust interest at the trustee", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["F", "T", "1/2"],
      ],
      {
        relationships: [
          member("A", "V", "2/5"),
          trust("P", "F"),
          trust("Q", "F"),
        ],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 5n),
    V: r(3n, 10n),
    F: r(1n, 2n),
  });
  assert.deepEqual(
    new Set(held(net, "F", "T")!.principals),
    new Set(["P", "Q"]),
  );
  assert.equal(held(atlas.assetsNet("P"), "P", "T"), undefined);
  assert.equal(held(atlas.assetsNet("Q"), "Q", "T"), undefined);
});

test("An ordinary principal's own and entrusted shares retain their individual exact paths", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "2/4"],
        ["P", "T", "1/4"],
        ["F", "T", "1/4"],
      ],
      {
        relationships: [member("A", "V", "2/5"), trust("P", "F")],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 5n),
    V: r(3n, 10n),
    P: r(1n, 2n),
  });
  const p = held(net, "P", "T")!;
  assert.deepEqual(
    new Set(p.steps.map((s) => s.id)),
    new Set(["P-T", "P-F", "F-T"]),
  );
  const below = held(atlas.assetsNet("P"), "P", "T")!;
  assert.deepEqual(below.known.value, p.known.value);
  assert.deepEqual(
    new Set(below.steps.map((s) => s.id)),
    new Set(["P-T", "P-F", "F-T"]),
  );
});

test("Upstream stakes, chained trust and fractional same-source attribution stay unsupported", () => {
  const withPrincipal = snapshotOf(
    [
      ["V", "T", "1/2"],
      ["F", "T", "1/2"],
    ],
    {
      relationships: [member("A", "V", "2/5"), trust("V", "F")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    },
  );
  const trusteeOwned = snapshotOf(
    [
      ["A", "F", "1/1"],
      ["F", "T", "1/1"],
    ],
    {
      relationships: [trust("P", "F")],
      structure: { F: "vollständig", T: "vollständig" },
    },
  );
  const chained = snapshotOf([["F", "T", "1/1"]], {
    relationships: [trust("Q", "P"), trust("P", "F")],
    structure: { T: "vollständig" },
  });
  const residualOnly = snapshotOf(
    [
      ["V", "T", "1/2"],
      ["F", "T", "1/2"],
    ],
    {
      relationships: [trust("V", "F")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    },
  );
  const trusteeVerband = snapshotOf([["F", "T", "1/1"]], {
    relationships: [trust("P", "F")],
    institution: { F: { kind: "Verband" } },
    structure: { T: "vollständig" },
  });
  for (const snapshot of [
    withPrincipal,
    trusteeOwned,
    chained,
    trusteeVerband,
  ]) {
    assert.doesNotThrow(() => loadAtlas(snapshot).assetsNet("T"));
    assert.throws(
      () => loadAtlas(snapshot, optIn).assetsNet("T"),
      /Treuhand nicht freigegeben/,
    );
  }
  assert.throws(
    () => loadAtlas(residualOnly, optIn).assetsNet("T"),
    /nicht eindeutige Restzuordnung/,
  );
  assert.throws(
    () => loadAtlas(residualOnly, optIn).assetsNet("V"),
    /nicht eindeutige Restzuordnung/,
  );
});

test("Only a proved fractional path of a trustee through a Verband is assigned to its principal", () => {
  for (const known of [true, false]) {
    const atlas = loadAtlas(
      snapshotOf([["V", "T", "1/1"]], {
        relationships: [
          member("F", "V", known ? "2/5" : null),
          member("A", "V", null),
          trust("P", "F"),
        ],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      }),
      optIn,
    );
    const net = atlas.assetsNet("T");
    assert.deepEqual(
      owners(net, "T"),
      known ? { P: r(2n, 5n), V: r(3n, 5n) } : { V: r(1n) },
    );
    const p = held(net, "P", "T");
    const down = held(atlas.assetsNet("P"), "P", "T");
    if (known) {
      assert.deepEqual(
        p!.steps.map((s) => s.id),
        ["P-F", "F-V", "V-T"],
      );
      assert.deepEqual(down!.known.value, r(2n, 5n));
      assert.deepEqual(
        down!.steps.map((s) => s.id),
        ["P-F", "F-V", "V-T"],
      );
    } else {
      assert.equal(p, undefined);
      assert.equal(down, undefined);
    }
  }
});
