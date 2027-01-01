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
