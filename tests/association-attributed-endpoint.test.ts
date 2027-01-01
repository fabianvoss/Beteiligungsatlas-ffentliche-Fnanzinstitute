import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf, groupValue } from "./example.ts";
import type { NetView } from "../src/views.ts";
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const attributed = (source: string, target: string, cents: string) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Trägerschaft", evidence },
  capital: { value: cents, evidence },
  combined: { value: "zugerechnete Anteile", evidence },
});
const member = (source: string, target: string, value: string | null) => ({
  id: source + "-" + target,
  source,
  target,
  role: { value: "Mitgliedschaft", evidence },
  associationShare: { value, evidence },
});
const mode = (cycles = false) =>
  ({
    associationEndpoints: cycles ? "cycles" : "acyclic",
    nonDivisibleAttributed: ["V-T"],
  }) as const;
const held = (net: NetView, source: string, target: string) =>
  net.stakes.find((s) => s.source === source && s.target === target);
const owners = (net: NetView, id: string) =>
  Object.fromEntries(
    net.stakes
      .filter((s) => s.target === id)
      .map((s) => [s.source, s.known.value]),
  );
test("A selected attributed aggregate is retained outside economic owner rows, no fraction allocated to Verband or members", () => {
  const data = snapshotOf([["C", "T", "60/100"]], {
    relationships: [
      member("A", "V", "2/5"),
      member("U", "V", null),
      attributed("V", "T", "40"),
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  const old = loadAtlas(data);
  assert.equal(
    old.profile("T").stakes.rows.find((s) => s.id === "V-T")!.cents,
    40n,
  );
  const before = old.capitalShare("V", "T");
  assert.equal(before.attributed, true);
  assert.deepEqual(before.total.value, r(2n, 5n));
  assert.equal(before.direct.state, "offen");
  for (const cycle of [false, true]) {
    const atlas = loadAtlas(data, mode(cycle));
    assert.deepEqual(atlas.capitalShare("V", "T"), before);
    assert.deepEqual(atlas.profile("T"), old.profile("T"));
    assert.deepEqual(atlas.graph, old.graph);
    const up = atlas.assetsNet("T"),
      down = atlas.assetsNet("V"),
      memberNet = atlas.assetsNet("A");
    assert.deepEqual(owners(up, "T"), { C: r(3n, 5n) });
    assert.equal(held(down, "V", "T"), undefined);
    assert.equal(held(memberNet, "A", "T"), undefined);
    const block = up.nonDivisibleAttributed![0];
    assert.equal(block.id, "V-T");
    assert.equal(block.source, "V");
    assert.equal(block.target, "T");
    assert.deepEqual(block.aggregate.value, r(2n, 5n));
    assert.equal(block.aggregate.exact, true);
    assert.equal(block.capitalCents, 40n);
    assert.equal(block.economicOwn.state, "offen");
    assert.equal(block.possibleOverlap, true);
    assert.deepEqual(down.nonDivisibleAttributed, up.nonDivisibleAttributed);
    assert.deepEqual(
      memberNet.nonDivisibleAttributed,
      up.nonDivisibleAttributed,
    );
    assert.ok(!up.supported.some((s) => s.id === "V-T"));
    assert.ok(!down.supported.some((s) => s.id === "V-T"));
    assert.deepEqual(
      atlas.capitalNet("T").nonDivisibleAttributed,
      up.nonDivisibleAttributed,
    );
  }
  assert.throws(
    () => loadAtlas(data, { associationEndpoints: "acyclic" }).assetsNet("T"),
    /Rest.*Zurechnung/,
  );
});
test("Independently proved direct holdings stay economic even if the attribution could overlap; never add aggregate to owner sums", () => {
  const data = snapshotOf(
    [
      ["A", "T", "10/100"],
      ["C", "T", "60/100"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        member("U", "V", null),
        attributed("V", "T", "40"),
      ],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    },
  );
  for (const cycle of [false, true]) {
    const atlas = loadAtlas(data, mode(cycle)),
      up = atlas.assetsNet("T"),
      down = atlas.assetsNet("A");
    assert.deepEqual(owners(up, "T"), { A: r(1n, 10n), C: r(3n, 5n) });
    assert.deepEqual(held(up, "A", "T")!.known, held(down, "A", "T")!.known);
    assert.equal(held(up, "A", "T")!.total.state, "offen");
    assert.equal(held(down, "A", "T")!.total.state, "offen");
    assert.deepEqual(
      held(down, "A", "T")!.steps.map((s) => s.id),
      ["A-T"],
    );
    assert.deepEqual(up.nonDivisibleAttributed, down.nonDivisibleAttributed);
    assert.deepEqual(up.nonDivisibleAttributed![0].aggregate.value, r(2n, 5n));
  }
});
test("Only proved separate Verband economic path is partitioned, never the attributed aggregate", () => {
  const data = snapshotOf(
    [
      ["V", "D", "1/2"],
      ["E", "D", "1/2"],
      ["D", "T", "20/100"],
      ["C", "T", "40/100"],
    ],
    {
      relationships: [
        member("A", "V", "2/5"),
        member("U", "V", null),
        attributed("V", "T", "40"),
      ],
      institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
      structure: { D: "vollständig", T: "vollständig" },
    },
  );
  for (const cycle of [false, true]) {
    const atlas = loadAtlas(data, mode(cycle)),
      up = atlas.assetsNet("T"),
      d = atlas.assetsNet("V");
    assert.deepEqual(owners(up, "T"), {
      A: r(1n, 25n),
      V: r(3n, 50n),
      E: r(1n, 10n),
      C: r(2n, 5n),
    });
    assert.deepEqual(held(up, "V", "T")!.unknownHolders!.value, r(3n, 50n));
    assert.deepEqual(held(up, "V", "T")!.unknownHolderFactor!.value, r(3n, 5n));
    assert.deepEqual(held(d, "V", "T")!.known.value, r(1n, 10n));
    assert.equal(held(d, "V", "T")!.total.state, "offen");
    assert.deepEqual(
      held(d, "V", "T")!.steps.map((s) => s.id),
      ["V-D", "D-T"],
    );
    assert.deepEqual(up.nonDivisibleAttributed, d.nonDivisibleAttributed);
  }
});
test("A second unattributed policy is not implied by selecting one aggregate", () => {
  const data = snapshotOf([["C", "T", "20/100"]], {
    relationships: [
      member("A", "V", "2/5"),
      member("B", "W", "2/5"),
      attributed("V", "T", "40"),
      attributed("W", "T", "40"),
    ],
    institution: {
      V: { kind: "Verband" },
      W: { kind: "Verband" },
      T: { kind: "Bank" },
    },
    structure: { T: "vollständig" },
  });
  assert.throws(
    () => loadAtlas(data, mode()).assetsNet("T"),
    /Rest.*Zurechnung/,
  );
});
test("Policy rejects an unproved or ordinary relation, duplicate IDs, and a group containing this aggregate", () => {
  const data = snapshotOf([["C", "T", "60/100"]], {
    relationships: [member("A", "V", "2/5"), attributed("V", "T", "40")],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  assert.throws(
    () =>
      loadAtlas(data, {
        associationEndpoints: "acyclic",
        nonDivisibleAttributed: ["C-T"],
      }),
    /Zurechnung/,
  );
  assert.throws(
    () =>
      loadAtlas(data, {
        associationEndpoints: "acyclic",
        nonDivisibleAttributed: ["V-T", "V-T"],
      }),
    /Zurechnung/,
  );
  assert.throws(
    () => loadAtlas(data, { nonDivisibleAttributed: ["V-T"] }),
    /Zurechnung/,
  );
  const grouped = {
    ...data,
    groups: [groupValue("V-C-group", ["V", "C"], 10000, "T")],
  };
  assert.throws(() => loadAtlas(grouped, mode()).assetsNet("T"), /Zurechnung/);
});

test("A selected legal aggregate in a circle or a direct trust arrangement is not treated as an ordinary unallocated block", () => {
  const loop = snapshotOf([["C", "T", "60/100"]], {
    relationships: [
      member("T", "V", "2/5"),
      member("U", "V", null),
      attributed("V", "T", "40"),
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  assert.throws(() => loadAtlas(loop, mode(true)), /Zurechnung/);
  const trust = snapshotOf([["C", "T", "60/100"]], {
    relationships: [
      member("A", "V", "2/5"),
      attributed("V", "T", "40"),
      {
        id: "P-V",
        source: "P",
        target: "V",
        role: { value: "Treuhand", evidence },
      },
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  assert.throws(() => loadAtlas(trust, mode()), /Zurechnung/);
});
test("No known economic ownership is fabricated for a downstream target when the entire ordinary capital is only an attributed block", () => {
  const data = snapshotOf([["T", "Q", "1/1"]], {
    relationships: [member("A", "V", "2/5"), attributed("V", "T", "100")],
    institution: {
      V: { kind: "Verband" },
      T: { kind: "Gesellschaft", capital: { value: "100", evidence } },
      Q: { kind: "Bank" },
    },
    structure: { T: "vollständig", Q: "vollständig" },
  });
  const atlas = loadAtlas(data, mode());
  const q = atlas.assetsNet("Q");
  assert.deepEqual(owners(q, "Q"), {});
  assert.equal(q.nonDivisibleAttributed![0].id, "V-T");
  assert.deepEqual(q.nonDivisibleAttributed![0].aggregate.value, r(1n));
  assert.equal(q.nonDivisibleAttributed![0].target, "T");
  assert.equal(q.nonDivisibleAttributed![0].economicOwn.state, "offen");
});
test("Removing the authorized aggregate cannot change another overlapping combined amount's proof", () => {
  const another = {
    ...attributed("A", "T", "20"),
    combined: { value: "ungeklärt" },
  };
  const data = snapshotOf([["C", "T", "40/100"]], {
    relationships: [
      member("A", "V", "3/5"),
      attributed("V", "T", "40"),
      another,
    ],
    institution: { V: { kind: "Verband" }, T: { kind: "Bank" } },
    structure: { T: "vollständig" },
  });
  const atlas = loadAtlas(data, mode());
  assert.throws(
    () => atlas.assetsNet("A"),
    /weitere Zusammenfassung oder Zurechnung/,
  );
  assert.throws(
    () => atlas.assetsNet("T"),
    /weitere Zusammenfassung oder Zurechnung/,
  );
});
