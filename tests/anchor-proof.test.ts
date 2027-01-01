import { test } from "node:test";
import assert from "node:assert/strict";
import {
  anchorQualification,
  integerAnchorQualification,
  occludedAnchorQualification,
  type IntegerAnchorQualification,
  type AnchorQualification,
  type AnchorWitness,
} from "./anchor-proof.ts";
const trial = (id: string, initialGap: number): AnchorWitness => ({
  initial: {
    id,
    gap: initialGap,
    painted: true,
    centerHit: id,
    roundedCenterHit: id,
    anchorHit: id,
    roundedAnchorHit: id,
  },
  frames: Array.from({ length: 8 }, (_, i) => ({
    id,
    gap: initialGap * 1.25 ** (i + 1),
    painted: true,
    centerHit: id,
    roundedCenterHit: id,
    anchorHit: id,
    roundedAnchorHit: id,
  })),
  released: true,
});
const make = (): AnchorQualification => ({
  intended: "intended",
  before: 1.789,
  away: 430.575,
  replayed: true,
  interpreted: trial("actual-other", 1.221),
  actual: trial("intended", 0),
});
test("Nur zwei echte, vollständig erhaltene Griffe qualifizieren den falschen theoretischen Anker", () => {
  assert.ok(anchorQualification(make()));
  // Initial rounded anchor may already be a different identity: that is the
  // ambiguity of the old proxy, not permission to miss any later real hit.
  const ambiguous = make();
  ambiguous.interpreted.initial.roundedAnchorHit = "intended";
  assert.ok(anchorQualification(ambiguous));
  const defects: Array<(a: AnchorQualification) => void> = [
    (a) => {
      a.replayed = false;
    },
    (a) => {
      a.away = 9;
    },
    (a) => {
      a.interpreted.initial.id = "intended";
    },
    (a) => {
      a.actual.initial.id = "other";
    },
    (a) => {
      a.actual.initial.gap = 2;
    },
    (a) => {
      a.actual.initial.roundedAnchorHit = "other";
    },
    (a) => {
      a.interpreted.initial.centerHit = "other";
    },
    (a) => {
      a.interpreted.initial.roundedAnchorHit = undefined;
    },
    (a) => {
      a.interpreted.initial.roundedAnchorHit = "third";
    },
    (a) => {
      a.interpreted.frames[0].painted = false;
    },
    (a) => {
      a.actual.frames[0].roundedCenterHit = "other";
    },
    (a) => {
      a.actual.frames[0].roundedAnchorHit = "other";
    },
    (a) => {
      a.interpreted.frames[0].gap = 100;
    },
    (a) => {
      a.actual.frames[0].gap = 10.01;
    },
    (a) => {
      a.actual.frames.pop();
    },
    (a) => {
      a.actual.released = false;
    },
  ];
  for (const defect of defects) {
    const a = make();
    defect(a);
    assert.ok(!anchorQualification(a), defect.toString());
  }
});

test("Ein ganzzahliger Griff auf demselben gemalten Stern beweist nur einen echten Rundungsüberlapp", () => {
  const makeInteger = (): IntegerAnchorQualification => {
    const original = make();
    original.actual.initial.roundedCenterHit = "actual-other";
    original.actual.initial.roundedAnchorHit = "actual-other";
    const actual = trial("intended", 0.7);
    actual.initial.roundedCenterHit = "actual-other";
    return {
      original,
      replayed: true,
      anchor: { x: 10, y: 20 },
      center: { x: 10.7, y: 20 },
      radius: 8,
      actual,
    };
  };
  const exact = makeInteger();
  assert.ok(!anchorQualification(exact.original));
  assert.ok(integerAnchorQualification(exact));
  const defects: Array<(a: IntegerAnchorQualification) => void> = [
    (a) => {
      a.replayed = false;
    },
    (a) => {
      a.original.replayed = false;
    },
    (a) => {
      a.original.interpreted.initial.roundedAnchorHit = "intended";
    },
    (a) => {
      a.original.interpreted.frames[0].painted = false;
    },
    (a) => {
      a.original.actual.initial.roundedCenterHit = "intended";
    },
    (a) => {
      a.original.actual.initial.roundedAnchorHit = "third";
    },
    (a) => {
      a.original.actual.initial.centerHit = "actual-other";
    },
    (a) => {
      a.original.actual.frames[0].gap = 100;
    },
    (a) => {
      a.anchor.x += 0.1;
    },
    (a) => {
      a.center.x += 0.1;
    },
    (a) => {
      a.radius = 0.6;
    },
    (a) => {
      a.radius = Infinity;
    },
    (a) => {
      a.actual.initial.painted = false;
    },
    (a) => {
      a.actual.initial.centerHit = "actual-other";
    },
    (a) => {
      a.actual.initial.roundedCenterHit = "third";
    },
    (a) => {
      a.actual.initial.anchorHit = "actual-other";
    },
    (a) => {
      a.actual.initial.roundedAnchorHit = "actual-other";
    },
    (a) => {
      a.actual.frames[0].painted = false;
    },
    (a) => {
      a.actual.frames[0].roundedCenterHit = "actual-other";
    },
    (a) => {
      a.actual.frames[0].anchorHit = "actual-other";
    },
    (a) => {
      a.actual.frames[0].roundedAnchorHit = "actual-other";
    },
    (a) => {
      a.actual.frames[0].gap = 100;
    },
    (a) => {
      a.actual.frames.pop();
    },
    (a) => {
      a.actual.released = false;
    },
  ];
  for (const defect of defects) {
    const a = makeInteger();
    defect(a);
    assert.ok(!integerAnchorQualification(a), defect.toString());
  }
});

test("Überdeckter Griff hält die Richtung und den Maßstab seines ursprünglichen Punkts", () => {
  const proof = make();
  const initial = {
    ...proof.interpreted.initial,
    offset: { x: -1.221, y: 0 },
    k: 1,
  };
  const frames = proof.interpreted.frames.map((f, i) => ({
    ...f,
    offset: { x: -1.221 * 1.25 ** (i + 1), y: 0 },
    k: 1.25 ** (i + 1),
    anchorHit: "cover",
    roundedAnchorHit: "cover",
    paintAtAnchor: "cover",
  }));
  assert.equal(occludedAnchorQualification(proof, initial, frames), true);
  assert.equal(
    occludedAnchorQualification(
      proof,
      initial,
      frames.map(({ paintAtAnchor, ...f }) => f),
    ),
    false,
  );
  frames[0].offset.y = 1;
  assert.equal(occludedAnchorQualification(proof, initial, frames), false);
});
