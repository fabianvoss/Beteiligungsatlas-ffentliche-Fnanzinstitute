import type { Point } from "../src/point.ts";

/** A missed coarse raster is not absence if the actual rounded center works. */
export function qualifyDissolveGrid(evidence: {
  painted: boolean;
  visible: boolean;
  exact: boolean;
  roundedHit: boolean;
  rounded: Point;
  pixels: readonly Point[];
}): Point[] {
  const { painted, visible, exact, roundedHit, rounded, pixels } = evidence;
  const same = (p: Point) => p.x === rounded.x && p.y === rounded.y;
  if (!painted || !visible || !exact || !roundedHit || !pixels.some(same))
    return [];
  return [rounded, ...pixels.filter((p) => !same(p))];
}
