import { test } from "node:test";
import assert from "node:assert/strict";
import {
  anchorQualification,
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
