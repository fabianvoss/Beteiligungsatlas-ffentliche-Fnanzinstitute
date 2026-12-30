// The historical Desktop OEV opening used a 9px point reservation and the
// actual stroke's half-width. Keep this strict geometry independent of waivers.
import { gap, passage, square, type Point, type Rect } from "../src/point.ts";
import type { Placed } from "../src/touch.ts";

export const physicalFocuses = [
  "sparkasse-vorderpfalz",
  "zv-sparkasse-vorderpfalz",
] as const;
export const physicalTarget = "oev-online-dienste";

export type Stroke = {
  from: Point;
  to: Point;
  width: number;
};

export function foreignStations(
  stroke: Stroke,
  source: string,
  target: string,
  stations: readonly Placed[],
) {
  return stations
    .filter((station) => {
      if (station.id === source || station.id === target) return false;
      const radius = (station.symbol ? station.size / 2 : 9) + stroke.width / 2;
      return !!passage(stroke.from, stroke.to, square(station, radius));
    })
    .map((station) => station.id);
}

/** Length remaining inside the screen after the actual drawn text blocks erase it. */
export function visibleLength(stroke: Stroke, screen: Rect, erased: Rect[]) {
  const clipped = passage(stroke.from, stroke.to, screen);
  if (!clipped) return 0;
  let portions = [clipped];
  for (const rect of erased) {
    const cut = passage(stroke.from, stroke.to, rect);
    if (!cut) continue;
    portions = portions.flatMap(([a, b]): [number, number][] => [
      ...(a < Math.min(b, cut[0])
        ? [[a, Math.min(b, cut[0])] as [number, number]]
        : []),
      ...(Math.max(a, cut[1]) < b
        ? [[Math.max(a, cut[1]), b] as [number, number]]
        : []),
    ]);
  }
  return (
    portions.reduce((length, [a, b]) => length + (b - a), 0) *
    gap(stroke.from, stroke.to)
  );
}
