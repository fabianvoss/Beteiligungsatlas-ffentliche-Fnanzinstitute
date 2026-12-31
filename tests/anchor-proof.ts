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
export function anchorQualification({
  intended,
  before,
  away,
  replayed,
  interpreted,
  actual,
}: AnchorQualification) {
  const valid = ({ initial, frames, released }: AnchorWitness) =>
    released &&
    Number.isFinite(initial.gap) &&
    initial.painted &&
    initial.centerHit === initial.id &&
    initial.roundedCenterHit === initial.id &&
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
