// A genuinely dense way may use its existing individually visible star when
// a full intermediate glyph would take a foreign stroke. No route moves,
// and neither endpoint nor an ordinary net can acquire this treatment.
import { ends, type Selection } from "./frame.ts";
import { touches, type Line } from "./lines.ts";
import { square, type Point } from "./point.ts";
import { pointRoom, symbolSizes, wayStrokeWidth } from "./sizes.ts";
import { within } from "./way-layout.ts";

type Geometry = Pick<
  Selection,
  "id" | "way" | "net" | "lines" | "opens" | "k0"
>;
type View = Readonly<{
  destination: string;
  positions: ReadonlyMap<string, Point>;
  lanes: ReadonlyMap<Line, number>;
  narrow: boolean;
  z: number;
}>;
/** Only a measured hard full-square opening chord qualifies. The existing
 * point square plus visible half-stroke must be clear of every foreign line,
 * at that opening and here. Restore the full symbol only when it too clears
 * the actual stroke; no new search, camera or layout change. */
export function tangentWayStars(
  selection: Geometry,
  view: View,
): ReadonlySet<string> | undefined {
  const way = selection.way,
    { destination, positions, lanes, z, narrow } = view;
  const opening = selection.opens / selection.k0;
  if (
    !way ||
    destination === selection.id ||
    !way.sides.has(destination) ||
    !(opening > 0 && opening < 1 && z >= opening)
  )
    return;
  const atOpening = new Map(
    [...way.sides.keys()].map((id) => {
      const p = selection.net.get(id)!;
      return [id, { x: p.x * opening, y: p.y * opening }] as const;
    }),
  );
  const segments = (points: ReadonlyMap<string, Point>) =>
    selection.lines.map((line) => ({
      line,
      ends: ends(line, { positions: points, lanes }),
    }));
  const old = segments(atOpening),
    now = segments(positions);
  const radius = symbolSizes(narrow).small / 2,
    halfStroke = wayStrokeWidth / 2;
  const stars = new Set<string>();
  for (const id of way.sides.keys()) {
    if (id === selection.id || id === destination) continue;
    const origin = atOpening.get(id)!,
      at = positions.get(id)!;
    const before = old.filter(({ line }) => !touches(line, id)),
      current = now.filter(({ line }) => !touches(line, id));
    const crosses = (all: typeof old, p: Point, r: number, room: number) =>
      all.some(({ ends: [a, b] }) => within(a, b, square(p, r), room) > 0);
    // Keep the actual known hard-square failure as the activation witness,
    // not a newly invented margin-only category on other normal ways.
    if (
      !crosses(before, origin, radius, 0) ||
      crosses(before, origin, pointRoom, halfStroke)
    )
      continue;
    if (
      crosses(current, at, radius, halfStroke) &&
      !crosses(current, at, pointRoom, halfStroke)
    )
      stars.add(id);
  }
  return stars.size ? stars : undefined;
}
