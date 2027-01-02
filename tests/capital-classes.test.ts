import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAtlas } from "../src/atlas.ts";
import { evidence, snapshotOf } from "./example.ts";

const classes = [
  { id: "I", name: "Stammkapital I", capital: { value: "2500", evidence } },
  { id: "II", name: "Stammkapital II", capital: { value: "7500", evidence } },
];
const member = (source: string, first: string, second: string | null) => ({
  id: `${source}-V`,
  source,
  target: "V",
  role: { value: "Mitgliedschaft", evidence },
  classShares: [
    { id: "I", share: { value: first, evidence } },
    { id: "II", share: { value: second, evidence } },
  ],
});

test("Am Verband selbst zählt das nach Stammkapital gewichtete Klassenrecht", () => {
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { V: { kind: "Verband", capitalClasses: classes } },
      relationships: [member("A", "2.1", "2.7")],
    }),
  );
  const result = atlas.capitalShare("A", "V");
  assert.deepEqual(result.total.value, { numerator: 51n, denominator: 2000n });
  assert.equal(result.total.exact, false);
  assert.deepEqual(
    result.paths[0].steps[0].classes?.map(({ name }) => name),
    ["Stammkapital I", "Stammkapital II"],
  );
});

const allocation = (onward: string[], parts: [string, string][]) => ({
  onward,
  shares: {
    value: parts.map(([id, part]) => ({ id, part })),
    evidence,
  },
});

test("Eine belegte Klassenaufteilung misst den Weg, ohne die direkte Quote umzudeuten", () => {
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { V: { kind: "Verband", capitalClasses: classes } },
      relationships: [
        member("A", "2.1", "2.7"),
        {
          id: "V-T",
          source: "V",
          target: "T",
          quote: { value: 2000, evidence },
          classAllocations: [
            allocation(
              [],
              [
                ["I", "3/4"],
                ["II", "1/4"],
              ],
            ),
          ],
        },
      ],
    }),
  );
  const result = atlas.capitalShare("A", "T");
  assert.deepEqual(result.total.value, { numerator: 9n, denominator: 2000n });
  assert.deepEqual(atlas.capitalShare("V", "T").total.value, {
    numerator: 1n,
    denominator: 5n,
  });
  assert.deepEqual(
    result.paths[0].steps[0].classes?.map(({ name }) => name),
    ["Stammkapital I", "Stammkapital II"],
  );
});

test("Eine nachgelagerte Zuordnung gilt nur über die belegte Folge", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["Z", "Deka", "1/2"],
        ["Z", "Andere", "1/2"],
      ],
      {
        institution: { V: { kind: "Verband", capitalClasses: classes } },
        relationships: [
          member("A", "2.1", "2.7"),
          {
            id: "V-Z",
            source: "V",
            target: "Z",
            quote: { value: 1263, evidence },
            classAllocations: [allocation(["Z-Deka"], [["I", "1/1"]])],
          },
        ],
      },
    ),
  );
  assert.deepEqual(atlas.capitalShare("A", "Deka").total.value, {
    numerator: 26523n,
    denominator: 20000000n,
  });
  assert.equal(atlas.capitalShare("A", "Z").total.state, "offen");
  assert.equal(atlas.capitalShare("A", "Andere").total.state, "offen");
  assert.equal(atlas.capitalShare("V", "Z").direct.bp, 1263);
});

test("Eine belegte Klasse ist trotz offener anderer Klasse nutzbar", () => {
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { V: { kind: "Verband", capitalClasses: classes } },
      relationships: [
        member("A", "2.1", null),
        member("B", "0.00", null),
        {
          id: "V-T",
          source: "V",
          target: "T",
          quote: { value: 1422, evidence },
          classAllocations: [allocation([], [["I", "1/1"]])],
        },
      ],
    }),
  );
  assert.equal(atlas.capitalShare("A", "V").total.state, "offen");
  assert.deepEqual(atlas.capitalShare("A", "T").total.value, {
    numerator: 14931n,
    denominator: 5000000n,
  });
  assert.deepEqual(atlas.capitalShare("B", "T").total.value, {
    numerator: 0n,
    denominator: 1n,
  });
});

test("Belegte Anteile werden pro Klasse auf höchstens 100 Prozent geprüft", () => {
  assert.throws(
    () =>
      loadAtlas(
        snapshotOf([], {
          institution: { V: { kind: "Verband", capitalClasses: classes } },
          relationships: [member("A", "60", "2"), member("B", "41", "3")],
        }),
      ),
    /Anteile der Kapitalklasse übersteigen 100 %: I/,
  );
});

test("Vermögen rechnet belegte Klassenhalter weiter und belässt den Klassenrest beim Verband", () => {
  const atlas = loadAtlas(
    snapshotOf([], {
      institution: { V: { kind: "Verband", capitalClasses: classes } },
      relationships: [
        member("A", "2.1", null),
        member("B", "20.0", "25.0"),
        {
          id: "V-T",
          source: "V",
          target: "T",
          quote: { value: 1422, evidence },
          classAllocations: [allocation([], [["I", "1/1"]])],
        },
        {
          id: "V-H",
          source: "V",
          target: "H",
          quote: { value: 1983, evidence },
        },
      ],
    }),
    { associationEndpoints: "acyclic" },
  );
  const owners = atlas.assetsNet("T").stakes;
  const a = owners.find((s) => s.source === "A");
  const rest = owners.find((s) => s.source === "V");
  assert.deepEqual(a?.known.value, {
    numerator: 14931n,
    denominator: 5000000n,
  });
  assert.deepEqual(rest?.unknownHolders?.value, {
    numerator: 553869n,
    denominator: 5000000n,
  });
  assert.deepEqual(rest?.unknownHolderFactor?.value, {
    numerator: 779n,
    denominator: 1000n,
  });
  const unknown = atlas.assetsNet("H").stakes.filter((s) => s.target === "H");
  assert.deepEqual(
    unknown.map((s) => s.source),
    ["V"],
  );
  assert.equal(unknown[0].total.state, "offen");
  assert.equal(unknown[0].unknownHolders, undefined);
  assert.equal(atlas.capitalShare("V", "H").direct.bp, 1983);
  assert.ok(!atlas.assetsNet("A").stakes.some((s) => s.target === "H"));
});

test("Klassenspezifische Reste zählen je belegtem Weg, ein dritter Weg bleibt offen", () => {
  const atlas = loadAtlas(
    snapshotOf(
      [
        ["I", "T", "2/4"],
        ["II", "T", "1/4"],
        ["U", "T", "1/4"],
      ],
      {
        institution: {
          V: { kind: "Verband", capitalClasses: classes },
          I: { kind: "Verband" },
          II: { kind: "Verband" },
          U: { kind: "Verband" },
        },
        relationships: [
          member("A", "20.0", "40.0"),
          {
            id: "V-I",
            source: "V",
            target: "I",
            quote: { value: 2000, evidence },
            classAllocations: [allocation(["I-T"], [["I", "1/1"]])],
          },
          {
            id: "V-II",
            source: "V",
            target: "II",
            quote: { value: 3000, evidence },
            classAllocations: [allocation(["II-T"], [["II", "1/1"]])],
          },
          {
            id: "V-U",
            source: "V",
            target: "U",
            quote: { value: 1000, evidence },
          },
        ],
      },
    ),
    { associationEndpoints: "acyclic" },
  );
  const owners = atlas.assetsNet("T").stakes;
  const a = owners.find((s) => s.source === "A");
  const rest = owners.find((s) => s.source === "V");
  assert.equal(a?.total.state, "offen");
  assert.deepEqual(a?.known.value, { numerator: 1n, denominator: 20n });
  assert.equal(rest?.total.state, "offen");
  assert.deepEqual(rest?.unknownHolders?.value, {
    numerator: 1n,
    denominator: 8n,
  });
  assert.equal(rest?.unknownHolderFactor, undefined);
  const held = atlas.assetsNet("A").stakes.find((s) => s.target === "T");
  assert.equal(held?.total.state, "offen");
  assert.deepEqual(held?.known.value, { numerator: 1n, denominator: 20n });
});
