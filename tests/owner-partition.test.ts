import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ownerPartition,
  partitionEndpoint,
  scaleBand,
  type Band,
} from "../src/owner-partition.ts";
import { type Share, unsettled } from "../src/shares.ts";

const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const exact = (numerator: bigint, denominator = 1n): Band => ({
  value: r(numerator, denominator),
  min: r(numerator, denominator),
  max: r(numerator, denominator),
});
const row = (id: string, band: Band, proven = true) => ({
  id,
  proven,
  share: {
    state: "berechnet",
    ...band,
    bp: Number(
      (band.value.numerator * 20000n + band.value.denominator) /
        (2n * band.value.denominator),
    ),
    exact:
      band.min.numerator === band.max.numerator &&
      band.min.denominator === band.max.denominator,
    range: null,
  } satisfies Share,
});
const unknown = (id: string) => ({ id, proven: true, share: unsettled });

test("A known two-fifths passes through a Verband; its unknown three-fifths stays", () => {
  const known = row("A", exact(2n, 5n));
  const partition = ownerPartition({
    kind: "Verband",
    complete: false,
    rows: [known, unknown("B")],
  });
  assert.deepEqual(partition, {
    status: "partitioned",
    forward: [known],
    terminal: { kind: "unknown-holders", factor: exact(3n, 5n) },
  });
  assert.equal(partition.status, "partitioned");
  assert.deepEqual(
    scaleBand(exact(1n, 2n), partition.terminal!.factor),
    exact(3n, 10n),
  );
});

test("Without a proven share the Verband is the whole terminal, not its members", () => {
  const part = ownerPartition({
    kind: "Verband",
    complete: true,
    rows: [unknown("A"), row("Conflict", exact(2n, 5n), false)],
  });
  assert.deepEqual(part, {
    status: "partitioned",
    forward: [],
    terminal: { kind: "unknown-holders", factor: exact(1n) },
  });
  assert.deepEqual(
    ownerPartition({ kind: "Verband", complete: false, rows: [] }),
    part,
  );
});

test("Fully known shares are passed without a residual; ordinary endpoints remain whole", () => {
  const rows = [row("A", exact(2n, 5n)), row("B", exact(3n, 5n))];
  assert.deepEqual(ownerPartition({ kind: "Verband", complete: true, rows }), {
    status: "partitioned",
    forward: rows,
    terminal: null,
  });
  assert.deepEqual(ownerPartition({ kind: "Verband", complete: false, rows }), {
    status: "partitioned",
    forward: rows,
    terminal: null,
  });
  assert.deepEqual(ownerPartition({ kind: "ordinary-endpoint" }), {
    status: "partitioned",
    forward: [],
    terminal: { kind: "ordinary", factor: exact(1n) },
  });
});

test("Nested Verbaende retain their own separate fractional endpoints", () => {
  const v = ownerPartition({
    kind: "Verband",
    complete: false,
    rows: [row("W", exact(2n, 5n))],
  });
  const w = ownerPartition({
    kind: "Verband",
    complete: false,
    rows: [row("A", exact(1n, 2n))],
  });
  assert.equal(v.status, "partitioned");
  assert.equal(w.status, "partitioned");
  const throughW = v.forward[0].share;
  assert.deepEqual(
    {
      A: scaleBand(throughW, w.forward[0].share),
      W: scaleBand(throughW, w.terminal!.factor),
      V: v.terminal!.factor,
    },
    { A: exact(1n, 5n), W: exact(1n, 5n), V: exact(3n, 5n) },
  );
});

test("Rounded known shares retain the complementary reversed uncertainty through a path", () => {
  const share = { value: r(2n, 5n), min: r(39n, 100n), max: r(41n, 100n) };
  const part = ownerPartition({
    kind: "Verband",
    complete: false,
    rows: [row("A", share)],
  });
  assert.equal(part.status, "partitioned");
  assert.deepEqual(part.terminal!.factor, {
    value: r(3n, 5n),
    min: r(59n, 100n),
    max: r(61n, 100n),
  });
  assert.deepEqual(
    scaleBand(
      { value: r(1n, 2n), min: r(49n, 100n), max: r(51n, 100n) },
      part.terminal!.factor,
    ),
    { value: r(3n, 10n), min: r(2891n, 10000n), max: r(3111n, 10000n) },
  );
});

test("A fully proven rounded partition does not invent an unknown 1% holder", () => {
  const rows = [
    row("A", { value: r(49n, 100n), min: r(48n, 100n), max: r(1n, 2n) }),
    row("B", { value: r(1n, 2n), min: r(49n, 100n), max: r(51n, 100n) }),
  ];
  assert.deepEqual(ownerPartition({ kind: "Verband", complete: true, rows }), {
    status: "partitioned",
    forward: rows,
    terminal: null,
  });
});

test("An unresolved nominal excess is not normalized or silently assigned", () => {
  const rows = [
    row("A", { value: r(51n, 100n), min: r(1n, 2n), max: r(52n, 100n) }),
    row("B", { value: r(1n, 2n), min: r(49n, 100n), max: r(51n, 100n) }),
  ];
  assert.deepEqual(ownerPartition({ kind: "Verband", complete: false, rows }), {
    status: "unresolved-rounding",
  });
  assert.deepEqual(ownerPartition({ kind: "Verband", complete: true, rows }), {
    status: "partitioned",
    forward: rows,
    terminal: null,
  });
});

test("A proven rounded zero retains its possible positive part, exact zero does not", () => {
  const zero = row("A", { value: r(0n), min: r(0n), max: r(1n, 100n) });
  const part = ownerPartition({
    kind: "Verband",
    complete: false,
    rows: [zero, row("B", exact(0n))],
  });
  assert.deepEqual(part, {
    status: "partitioned",
    forward: [zero],
    terminal: {
      kind: "unknown-holders",
      factor: { value: r(1n), min: r(99n, 100n), max: r(1n) },
    },
  });
});

test("The local seam accepts an exact proved share from the public atlas calculation", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["V", "T", "1/2"],
        ["B", "T", "1/2"],
      ],
      {
        relationships: [
          {
            id: "A-V",
            source: "A",
            target: "V",
            role: { value: "Mitgliedschaft", evidence },
            associationShare: { value: "2/5", evidence },
          },
          {
            id: "C-V",
            source: "C",
            target: "V",
            role: { value: "Mitgliedschaft", evidence },
            associationShare: { value: null, evidence },
          },
        ],
        institution: { V: { kind: "Verband" } },
        structure: { T: "vollständig" },
      },
    ),
  );
  const profile = atlas.profile("V");
  const rows = profile.stakes.rows.map((r) => {
    const result = atlas.capitalShare(r.source, "V");
    return { id: r.id, proven: !result.open.length, share: result.known };
  });
  const partition = ownerPartition({
    kind: "Verband",
    complete: profile.association!.complete,
    rows,
  });
  assert.equal(partition.status, "partitioned");
  assert.deepEqual(
    partition.forward.map((r) => [r.id, r.share.value]),
    [["A-V", r(2n, 5n)]],
  );
  assert.deepEqual(partition.terminal!.factor, exact(3n, 5n));
  const path = atlas.capitalShare("V", "T").known;
  assert.equal(path.state, "berechnet");
  assert.deepEqual(scaleBand(path, partition.terminal!.factor), exact(3n, 10n));
  // Activation is intentionally absent: the old view retains the whole V row.
  assert.deepEqual(
    atlas
      .assetsNet("T")
      .stakes.filter((s) => s.target === "T")
      .map((s) => [s.source, s.known.value]),
    [
      ["V", r(1n, 2n)],
      ["B", r(1n, 2n)],
    ],
  );
  assert.equal(
    atlas.assetsNet("V").stakes.find((s) => s.target === "T")?.known.bp,
    5000,
  );
});

test("A quote-complete capital-basis Verband has no unknown residual even without a capital amount", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["A", "V", "50"],
        ["B", "V", "50"],
      ],
      {
        structure: { V: "vollständig" },
        institution: { V: { kind: "Verband" } },
      },
    ),
  );
  const profile = atlas.profile("V");
  assert.equal(profile.stakes.basis, "Kapitalquote");
  assert.equal(profile.structure.complete, false);
  assert.equal(profile.structure.quoteTotal, 10000);
  const actual = partitionEndpoint(profile, (r) => ({
    share: atlas.capitalShare(r.source, r.target).direct,
    proven: true,
  }));
  assert.equal(actual.status, "partitioned");
  assert.equal(actual.terminal, null);
  assert.deepEqual(
    actual.forward.map((r) => [r.id, r.share.value]),
    [
      ["A-V", r(1n, 2n)],
      ["B-V", r(1n, 2n)],
    ],
  );
});

test("A sole legally documented holder is complete; an ordinary partial company is not divided", () => {
  const atlas = loadAtlas(
    snapshotOf([["A", "G", "2/5"]], {
      relationships: [
        {
          id: "A-V",
          source: "A",
          target: "V",
          role: { value: "Trägerschaft", evidence },
          soleHolder: true,
        },
      ],
      institution: { V: { kind: "Verband" } },
    }),
  );
  const actual = partitionEndpoint(atlas.profile("V"), (row) => ({
    share: atlas.capitalShare(row.source, row.target).direct,
    proven: true,
  }));
  assert.equal(actual.status, "partitioned");
  assert.equal(actual.terminal, null);
  assert.deepEqual(
    actual.forward.map((row) => [row.id, row.share.value]),
    [["A-V", r(1n)]],
  );
  assert.deepEqual(
    partitionEndpoint(atlas.profile("G"), () => {
      throw Error("a company endpoint must not be evaluated");
    }),
    {
      status: "partitioned",
      forward: [],
      terminal: { kind: "ordinary", factor: exact(1n) },
    },
  );
});

test("A profile with missing, ambiguous or duplicate holding basis cannot be allocated", () => {
  const atlas = loadAtlas(
    snapshotOf([["A", "V", "2/5"]], {
      institution: { V: { kind: "Verband" } },
    }),
  );
  const p = atlas.profile("V"),
    measured = () => ({ share: row("A", exact(2n, 5n)).share, proven: true });
  assert.throws(
    () =>
      partitionEndpoint(
        { ...p, stakes: { basis: "Verbandsanteil", rows: p.stakes.rows } },
        measured,
      ),
    /Anteilsgrundlage/,
  );
  assert.throws(
    () =>
      partitionEndpoint(
        { ...p, association: { complete: false, rows: p.stakes.rows } },
        measured,
      ),
    /Mehrere Anteilsgrundlagen/,
  );
  assert.throws(
    () =>
      partitionEndpoint(
        {
          ...p,
          stakes: {
            basis: "Kapitalquote",
            rows: [...p.stakes.rows, ...p.stakes.rows],
          },
        },
        measured,
      ),
    /Halterliste/,
  );
  assert.throws(
    () =>
      partitionEndpoint(
        { ...p, stakes: { basis: "Kapitalquote", rows: [] } },
        measured,
      ),
    /Halterliste/,
  );
  const noKnown = partitionEndpoint(p, () => ({
    share: unsettled,
    proven: false,
  }));
  assert.deepEqual(noKnown, {
    status: "partitioned",
    forward: [],
    terminal: { kind: "unknown-holders", factor: exact(1n) },
  });
});

test("Invalid duplicate rows or nonnegative ordered ratio violations cannot reach the partition", () => {
  const a = row("A", exact(2n, 5n));
  assert.throws(
    () => ownerPartition({ kind: "Verband", complete: false, rows: [a, a] }),
    /Doppelte Halterzeile/,
  );
  for (const band of [
    exact(-1n, 5n),
    exact(1n, 0n),
    { value: r(1n, 2n), min: r(3n, 4n), max: r(1n) },
    exact(6n, 5n),
  ]) {
    assert.throws(
      () =>
        ownerPartition({
          kind: "Verband",
          complete: false,
          rows: [{ ...a, share: { ...a.share, ...band } }],
        }),
      /Anteilsbereich/,
    );
  }
  assert.throws(() => scaleBand(exact(1n), exact(6n, 5n)), /Anteilsbereich/);
});
