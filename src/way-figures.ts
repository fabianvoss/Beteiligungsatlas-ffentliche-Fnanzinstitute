import { type Point, type Rect, byLength, overlaps } from "./point.ts";
import { figurePlace, within } from "./way-layout.ts";
type Edge = { from: string; to: string; figure?: number };
/** Figures are placed simultaneously: an earlier figure reserves its box. */
export function figureFaults(
  places: ReadonlyMap<string, Point>,
  edges: readonly Edge[],
  occupied: readonly Rect[],
  frame?: Rect,
) {
  const taken = [...occupied],
    flaws: string[] = [];
  const length = (e: Edge) => {
    const a = places.get(e.from)!,
      b = places.get(e.to)!;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  // Keep the original raw length ordering for the map-space oracle. At the
  // opening frame, use the same rounded order as the text placement.
  const order = [...edges].sort((a, b) =>
    frame ? byLength(length(a), length(b)) : length(a) - length(b),
  );
  for (const e of order) {
    if (!e.figure) continue;
    const place = figurePlace(
      places.get(e.from)!,
      places.get(e.to)!,
      e.figure,
      (box) =>
        taken.every((t) => !overlaps(t, box)) &&
        edges.every(
          (o) =>
            o === e || !within(places.get(o.from)!, places.get(o.to)!, box),
        ),
    );
    if (place) {
      // Text placement reserves the chosen box before dropping it if clipped.
      // Testing only whether some in-frame slot exists would certify a box the
      // renderer never chooses.
      taken.push(place.box);
      if (
        frame &&
        (place.box.left < frame.left ||
          place.box.right > frame.right ||
          place.box.top < frame.top ||
          place.box.bottom > frame.bottom)
      )
        flaws.push(`Zahl ${e.from} → ${e.to} außerhalb des Bilds`);
    } else flaws.push(`Zahl ${e.from} → ${e.to} ohne Platz`);
  }
  return flaws;
}
