// A numerical anchor on a nearby star is not necessarily the actual hit.
// Only native measured paint, exact integer/noninteger hits and both complete
// same-pose grip trials can qualify an obsolete theoretical-anchor red.
export type AnchorFrame = {
  id: string;
  gap: number;
  painted: boolean;
  centerHit?: string;
  roundedCenterHit?: string;
  anchorHit?: string;
  roundedAnchorHit?: string;
};
export type AnchorWitness = {
  initial: AnchorFrame;
  frames: AnchorFrame[];
  released: boolean;
};
export type AnchorQualification = {
  intended: string;
  before: number;
  away: number;
  replayed: boolean;
  interpreted: AnchorWitness;
  actual: AnchorWitness;
};
const valid = (
  { initial, frames, released }: AnchorWitness,
  roundedCenter = true,
) =>
  released &&
  Number.isFinite(initial.gap) &&
  initial.painted &&
  initial.centerHit === initial.id &&
  (!roundedCenter || initial.roundedCenterHit === initial.id) &&
  initial.anchorHit === initial.id &&
  frames.length === 8 &&
  frames.every(
    (f, i) =>
      f.id === initial.id &&
      f.painted &&
      f.centerHit === f.id &&
      f.roundedCenterHit === f.id &&
      f.anchorHit === f.id &&
      f.roundedAnchorHit === f.id &&
      f.gap / 1.25 ** (i + 1) <= initial.gap + 8,
  );

export function anchorQualification({
  intended,
  before,
  away,
  replayed,
  interpreted,
  actual,
}: AnchorQualification) {
  return (
    replayed &&
    Number.isFinite(before) &&
    Number.isFinite(away) &&
    away > before + 8 &&
    interpreted.initial.id !== intended &&
    (interpreted.initial.roundedAnchorHit === interpreted.initial.id ||
      interpreted.initial.roundedAnchorHit === intended) &&
    actual.initial.id === intended &&
    actual.initial.gap < 1e-6 &&
    actual.initial.roundedAnchorHit === intended &&
    valid(interpreted) &&
    valid(actual)
  );
}

/** A rounded centre may belong to another star in an actual close overlap.
 * An integer grip on the same painted intended mark must still be witnessed. */
export type IntegerAnchorQualification = {
  original: AnchorQualification;
  replayed: boolean;
  anchor: { x: number; y: number };
  center: { x: number; y: number };
  radius: number;
  actual: AnchorWitness;
};
export function integerAnchorQualification({
  original,
  replayed,
  anchor,
  center,
  radius,
  actual,
}: IntegerAnchorQualification) {
  const { intended, before, away, interpreted } = original;
  const old = original.actual;
  const other = interpreted.initial.id;
  const measuredGap = Math.hypot(anchor.x - center.x, anchor.y - center.y);
  return (
    replayed &&
    original.replayed &&
    Number.isFinite(before) &&
    Number.isFinite(away) &&
    away > before + 8 &&
    other !== intended &&
    interpreted.initial.roundedAnchorHit === other &&
    valid(interpreted) &&
    old.initial.id === intended &&
    old.initial.gap < 1e-6 &&
    old.initial.roundedCenterHit === other &&
    old.initial.roundedAnchorHit === other &&
    valid(old, false) &&
    Number.isInteger(anchor.x) &&
    Number.isInteger(anchor.y) &&
    Number.isFinite(center.x) &&
    Number.isFinite(center.y) &&
    Number.isFinite(radius) &&
    radius > 0 &&
    measuredGap <= radius &&
    Math.abs(actual.initial.gap - measuredGap) < 1e-6 &&
    actual.initial.id === intended &&
    actual.initial.roundedCenterHit === other &&
    actual.initial.roundedAnchorHit === intended &&
    valid(actual, false)
  );
}

type MeasuredAnchor = AnchorFrame & {
  offset: { x: number; y: number };
  k: number;
  paintAtAnchor?: string;
};

/** A continuous gesture can keep its original institution even when a new
 * pointer-down at the same pixel would hit another painted institution. */
export function occludedAnchorQualification(
  proof: AnchorQualification,
  initial: MeasuredAnchor,
  frames: readonly MeasuredAnchor[],
) {
  const { interpreted, actual, intended } = proof;
  const held = initial.id;
  return (
    proof.replayed &&
    Number.isFinite(proof.before) &&
    Number.isFinite(proof.away) &&
    proof.away > proof.before + 8 &&
    held !== intended &&
    initial.painted &&
    [
      initial.centerHit,
      initial.roundedCenterHit,
      initial.anchorHit,
      initial.roundedAnchorHit,
    ].every((hit) => hit === held) &&
    initial.k > 0 &&
    interpreted.released &&
    frames.length === 8 &&
    frames.some((f) => f.paintAtAnchor && f.paintAtAnchor !== held) &&
    frames.every((f, i) => {
      const scale = f.k / initial.k;
      return (
        f.id === held &&
        f.painted &&
        f.centerHit === held &&
        f.roundedCenterHit === held &&
        f.k > (frames[i - 1] ?? initial).k &&
        (f.anchorHit === held || !!f.paintAtAnchor) &&
        f.roundedAnchorHit === f.anchorHit &&
        Math.hypot(
          f.offset.x - initial.offset.x * scale,
          f.offset.y - initial.offset.y * scale,
        ) < 1e-6
      );
    }) &&
    actual.initial.id === intended &&
    actual.initial.gap < 1e-6 &&
    actual.initial.roundedAnchorHit === intended &&
    valid(actual)
  );
}

export function stableCenterAnchor(witness: AnchorWitness) {
  return (
    witness.initial.gap === 0 &&
    witness.initial.roundedAnchorHit === witness.initial.id &&
    valid(witness)
  );
}
