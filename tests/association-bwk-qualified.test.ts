import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";
import type { NetView } from "../src/views.ts";
const r = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const record = {
  source: "lbbw-lbank-bericht2025",
  location: "S. 219 · Nr. 4",
  extract:
    "BWK GmbH Unternehmensbeteiligungsgesellschaft · Stuttgart · 10,00 [Anteile in %]",
};
const mode = {
  associationEndpoints: "cycles",
  influenceCycles: true,
  directQualifications: ["lbank-bwk"],
} as const;
const held = (n: NetView, s: string, t: string) =>
  n.stakes.find((x) => x.source === s && x.target === t);
const fixture = () => {
  const d = snapshotOf(
    [
      ["bw", "lbank", "1/1"],
      ["lbank", "lb-bw", "20"],
      ["bw", "lb-bw", null],
      ["lb-bw", "lbbw", "25/100"],
      ["bw", "lbbw", "25/100"],
      ["C", "lbbw", "50/100"],
      ["lbbw", "bwk", "40"],
    ],
    {
      relationships: [
        {
          id: "lbank-bwk",
          source: "lbank",
          target: "bwk",
          quote: { value: 1000, evidence: [record] },
          combined: { value: "ungeklärt" },
        },
      ],
      structure: {
        lbank: "vollständig",
        lbbw: "vollständig",
        bwk: "teilweise",
      },
      institution: {
        lbank: { kind: "Bank" },
        lbbw: { kind: "Bank" },
        bw: { kind: "Land" },
      },
    },
  );
  return {
    ...d,
    sources: [...d.sources, { ...d.sources[0], id: record.source }],
  };
};
test("Separately proved BWK direct quote adds a distinct path, while unknown Landesbeteiligungen remains open", () => {
  const data = fixture(),
    old = loadAtlas(data),
    a = loadAtlas(data, mode);
  const before = old.capitalShare("bw", "bwk"),
    bw = a.capitalShare("bw", "bwk"),
    lb = a.capitalShare("lbank", "bwk");
  assert.deepEqual(before.known.value, r(1n, 5n));
  assert.deepEqual(bw.known.value, r(11n, 50n));
  assert.equal(bw.total.state, "offen");
  assert.deepEqual(lb.known.value, r(3n, 25n));
  assert.deepEqual(lb.total.value, r(3n, 25n));
  assert.deepEqual(
    bw.paths
      .filter((p) => p.share.state === "berechnet")
      .map((p) => p.steps.map((s) => s.id)),
    [
      ["bw-lbbw", "lbbw-bwk"],
      ["bw-lbank", "lbank-bwk"],
      ["bw-lbank", "lbank-lb-bw", "lb-bw-lbbw", "lbbw-bwk"],
    ],
  );
  assert.equal(bw.paths.filter((p) => p.counted).length, 4);
  assert.ok(
    bw.paths.some((p) => p.steps.some((s) => s.id === "bw-lb-bw" && s.reason)),
  );
  const p = lb.paths.flatMap((p) => p.steps).find((s) => s.id === "lbank-bwk")!;
  assert.equal(p.combined, null);
  assert.equal(p.directQualification?.id, "lbank-bwk");
  assert.deepEqual(p.directQualification?.originalQuoteEvidence, [record]);
  assert.equal(p.directQualification?.originalCombined, "ungeklärt");
  assert.deepEqual(p.directQualification?.share.value, r(1n, 10n));
  assert.deepEqual(a.relationship("lbank-bwk"), old.relationship("lbank-bwk"));
  assert.deepEqual(a.profile("bwk"), old.profile("bwk"));
  assert.deepEqual(a.graph, old.graph);
  assert.equal(a.relationship("lbank-bwk").combined?.value, "ungeklärt");
  const down = held(a.assetsNet("bw"), "bw", "bwk")!;
  assert.deepEqual(down.known.value, r(11n, 50n));
  assert.equal(down.total.state, "offen");
  assert.ok(
    down.steps.some(
      (s) => s.id === "lbank-bwk" && s.directQualification?.id === "lbank-bwk",
    ),
  );
  const up = held(a.assetsNet("bwk"), "bw", "bwk")!;
  assert.deepEqual(up.known.value, r(1n, 5n));
  assert.equal(up.total.state, "offen");
  assert.ok(
    up.steps.some(
      (s) => s.id === "lbank-bwk" && s.directQualification?.id === "lbank-bwk",
    ),
  );
});
test("Ordinary direct proxy is 10% influence, not majority or the economic path sum", () => {
  const a = loadAtlas(fixture(), mode),
    up = held(a.influenceNet("bwk"), "bw", "bwk")!,
    down = held(a.influenceNet("bw"), "bw", "bwk")!,
    lb = held(a.influenceNet("lbank"), "lbank", "bwk")!;
  for (const s of [up, down, lb]) {
    assert.deepEqual(s.known.value, r(1n, 10n));
    assert.ok(
      s.steps.some(
        (p) =>
          p.id === "lbank-bwk" && p.directQualification?.id === "lbank-bwk",
      ),
    );
    assert.equal(s.attributed, false);
  }
  assert.deepEqual(
    held(a.influenceNet("bwk"), "lbbw", "bwk")!.known.value,
    r(2n, 5n),
  );
  assert.deepEqual(up.known, down.known);
  assert.deepEqual(up.steps, down.steps);
});
test("Sole direct qualification rejects different ID, quote amount, original proof, duplicate or omitted mode", () => {
  const d = fixture();
  for (const o of [
    { ...mode, directQualifications: ["lbbw-bwk"] },
    { ...mode, directQualifications: ["lbank-bwk", "lbank-bwk"] },
    { directQualifications: ["lbank-bwk"] },
  ] as const)
    assert.throws(() => loadAtlas(d, o), /#190:/);
  for (const quote of [
    { value: 1001, evidence: [record] },
    { value: 1000, evidence: [evidence[0]] },
  ]) {
    const modified = {
      ...d,
      relationships: d.relationships.map((x) =>
        "id" in x && x.id === "lbank-bwk" ? { ...x, quote } : x,
      ),
    };
    assert.throws(() => loadAtlas(modified, mode), /#190:/);
  }
});
