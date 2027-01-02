import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import type { NetView } from "../src/views.ts";
const optIn = { associationEndpoints: "cycles" } as const;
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
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);
function directCycle(a: string, rounded = false) {
  return snapshotOf(
    [
      ["V", "T", rounded ? "50" : "1/2"],
      ["B", "T", "1/2"],
    ],
    {
      relationships: [member("T", "V", "2/5"), member("A", "V", a)],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { T: "vollständig" },
    },
  );
}

test("A partial Verband in a retained cycle passes its known part; the unknown endpoint is not a self-return", () => {
  const data = directCycle("1/5"),
    old = loadAtlas(data),
    atlas = loadAtlas(data, optIn);
  assert.equal(owners(old.assetsNet("V"), "V").B, undefined);
  assert.ok(owners(old.assetsNet("V"), "V").T);
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 8n),
    V: r(1n, 4n),
    B: r(5n, 8n),
  });
  assert.deepEqual(held(net, "V", "T")!.unknownHolderFactor!.value, r(2n, 5n));
  assert.deepEqual(held(net, "V", "T")!.unknownHolders!.value, r(1n, 4n));
  assert.deepEqual(
    held(net, "A", "T")!.steps.map((s) => s.id),
    ["A-V", "V-T"],
  );
  const v = atlas.assetsNet("V");
  assert.deepEqual(owners(v, "V"), { T: r(1n, 4n), A: r(1n, 4n) });
  assert.deepEqual(v.unknownOwners!.value, r(1n, 2n));
  assert.deepEqual(held(v, "V", "T")!.known.value, r(1n, 2n));
  assert.deepEqual(
    held(atlas.assetsNet("A"), "A", "T")!.known.value,
    r(1n, 8n),
  );
});

test("A fully known Verband in a circle has no remainder and the ordinary cyclic endpoint remains", () => {
  const atlas = loadAtlas(directCycle("3/5"), optIn);
  assert.deepEqual(owners(atlas.assetsNet("T"), "T"), {
    A: r(3n, 8n),
    B: r(5n, 8n),
  });
  const selected = atlas.assetsNet("V");
  assert.deepEqual(owners(selected, "V"), { T: r(1n, 4n), A: r(3n, 4n) });
  assert.equal(selected.unknownOwners, undefined);
  assert.deepEqual(held(selected, "V", "T")!.known.value, r(1n, 2n));
});

test("A hard ordinary cyclic endpoint returns its own portion just once; its exact zero row disappears", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["B", "T", "1/2"],
        ["T", "R", "1/1"],
      ],
      {
        relationships: [member("R", "V", "1/5"), member("A", "V", "1/5")],
        institution: {
          V: { kind: "Verband" },
          T: { kind: "Bank" },
          R: { kind: "Bank" },
        },
        structure: { T: "vollständig", R: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 9n),
    B: r(5n, 9n),
    V: r(1n, 3n),
  });
  assert.equal(held(net, "R", "T"), undefined);
  assert.deepEqual(
    held(atlas.assetsNet("R"), "R", "T")!.known.value,
    r(1n, 10n),
  );
  assert.deepEqual(held(net, "V", "T")!.unknownHolders!.value, r(1n, 3n));
  const selected = atlas.assetsNet("V");
  assert.deepEqual(owners(selected, "V"), { A: r(2n, 9n), R: r(1n, 9n) });
  assert.deepEqual(selected.unknownOwners!.value, r(2n, 3n));
  assert.deepEqual(held(selected, "V", "T")!.known.value, r(1n, 2n));
  assert.deepEqual(
    held(atlas.assetsNet("A"), "A", "T")!.known.value,
    r(1n, 9n),
  );
});

function twoVerbaende(outside = false) {
  return loadAtlas(
    snapshotOf(outside ? [["V", "T", "1/1"]] : [], {
      relationships: [
        member("A", "V", "3/10"),
        member("W", "V", "1/5"),
        member("B", "W", "2/5"),
        member("V", "W", "1/2"),
      ],
      institution: { V: { kind: "Verband" }, W: { kind: "Verband" } },
      structure: outside ? { T: "vollständig" } : {},
    }),
    optIn,
  );
}

test("Two partial Verbände in a retained circle keep separate normalized residual endpoints", () => {
  const atlas = twoVerbaende();
  const v = atlas.assetsNet("V"),
    w = atlas.assetsNet("W");
  assert.deepEqual(owners(v, "V"), {
    A: r(1n, 3n),
    B: r(4n, 45n),
    W: r(1n, 45n),
  });
  assert.deepEqual(v.unknownOwners!.value, r(5n, 9n));
  assert.deepEqual(owners(w, "W"), {
    A: r(1n, 6n),
    B: r(4n, 9n),
    V: r(5n, 18n),
  });
  assert.deepEqual(w.unknownOwners!.value, r(1n, 9n));
  assert.deepEqual(held(v, "V", "W")!.known.value, r(1n, 2n));
  assert.deepEqual(held(w, "W", "V")!.known.value, r(1n, 5n));
});

test("A residual source at the entry of an upstream cycle is redistributed before the path leaves it", () => {
  const atlas = twoVerbaende(true),
    net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 3n),
    B: r(4n, 45n),
    W: r(1n, 45n),
    V: r(5n, 9n),
  });
  assert.deepEqual(
    held(net, "V", "T")!.steps.map((s) => s.id),
    ["V-T"],
  );
  assert.deepEqual(held(net, "V", "T")!.unknownHolders!.value, r(5n, 9n));
  assert.deepEqual(held(atlas.assetsNet("V"), "V", "T")!.known.value, r(1n));
});

test("Rounded self-return bounds are preserved, not converted to fabricated exact shares", () => {
  const atlas = loadAtlas(directCycle("1/5", true), optIn),
    net = atlas.assetsNet("T");
  const b = held(net, "B", "T")!.known,
    a = held(net, "A", "T")!.known,
    v = held(net, "V", "T")!.unknownHolders!;
  assert.equal(b.state, "berechnet");
  assert.equal(a.state, "berechnet");
  assert.equal(v.state, "berechnet");
  assert.deepEqual(
    { value: b.value, min: b.min, max: b.max },
    { value: r(5n, 8n), min: r(25000n, 40001n), max: r(25000n, 39999n) },
  );
  assert.deepEqual(
    { value: a.value, min: a.min, max: a.max },
    { value: r(1n, 8n), min: r(9999n, 80002n), max: r(10001n, 79998n) },
  );
  assert.deepEqual(
    { value: v.value, min: v.min, max: v.max },
    { value: r(1n, 4n), min: r(9999n, 40001n), max: r(10001n, 39999n) },
  );
});

test("Unproved, fully closed and mixed hard/retained cycles are explicitly not supported", () => {
  const unknown = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["B", "T", "1/2"],
      ],
      {
        relationships: [member("T", "V", null), member("A", "V", "2/5")],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  assert.throws(() => unknown.assetsNet("T"), /unbelegter Kreis/);
  const closed = loadAtlas(
    snapshotOf([["V", "T", "1/1"]], {
      relationships: [member("T", "V", "1/1")],
      institution: { V: { kind: "Verband" } },
      structure: { T: "vollständig" },
    }),
    optIn,
  );
  assert.throws(() => closed.assetsNet("T"), /geschlossener Kreis/);
  const mixed = loadAtlas(
    snapshotOf(
      [
        ["V", "R", "1/2"],
        ["A", "R", "1/2"],
      ],
      {
        relationships: [
          member("R", "V", "1/4"),
          member("W", "V", "1/4"),
          member("V", "W", "1/4"),
        ],
        institution: { V: { kind: "Verband" }, W: { kind: "Verband" } },
        structure: { R: "vollständig" },
      },
    ),
    optIn,
  );
  assert.throws(() => mixed.assetsNet("V"), /gemischter Kreis/);
});

test("A no-known Verband outside the circle remains a whole hard endpoint before redistribution", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["Z", "T", "1/2"],
      ],
      {
        relationships: [
          member("T", "V", "2/5"),
          member("A", "V", "1/5"),
          member("Z-Member", "Z", null),
        ],
        institution: {
          V: { kind: "Verband" },
          Z: { kind: "Verband" },
          T: { kind: "Bank" },
        },
        structure: { T: "vollständig" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 8n),
    V: r(1n, 4n),
    Z: r(5n, 8n),
  });
  assert.deepEqual(held(net, "Z", "T")!.unknownHolderFactor!.value, r(1n));
  assert.deepEqual(held(net, "Z", "T")!.unknownHolders!.value, r(5n, 8n));
  assert.deepEqual(atlas.assetsNet("Z").unknownOwners!.value, r(1n));
  assert.deepEqual(
    held(atlas.assetsNet("Z"), "Z", "T")!.known.value,
    r(5n, 8n), // Z is external to the cycle; its individual interest also grows (ADR-0011).
  );
});

test("An ordinary partly known company in the circle is still the endpoint; its unknown company holders are not invented", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "5/10"],
        ["B", "T", "3/10"],
      ],
      {
        relationships: [member("T", "V", "2/5"), member("A", "V", "1/5")],
        institution: { V: { kind: "Verband" }, T: { kind: "Gesellschaft" } },
        structure: { T: "teilweise" },
      },
    ),
    optIn,
  );
  const net = atlas.assetsNet("T");
  assert.deepEqual(owners(net, "T"), {
    A: r(1n, 8n),
    B: r(3n, 8n),
    V: r(1n, 4n),
  });
  assert.equal(net.unknownOwners, undefined);
  const v = atlas.assetsNet("V");
  assert.deepEqual(owners(v, "V"), { T: r(1n, 4n), A: r(1n, 4n) });
  assert.deepEqual(v.unknownOwners!.value, r(1n, 2n));
});
