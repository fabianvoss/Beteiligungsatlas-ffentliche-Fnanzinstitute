// A recorded connection between two neighbors must not run through the
// selected symbol. Move only its ends, keeping the divided circle's order.
import type { Line } from "./lines.ts";
import { gap, off, type Point } from "./point.ts";

type Places = Map<string, Point>;
const origin = { x: 0, y: 0 };

export function clearChords(
  circle: Places,
  chords: readonly Line[],
  radius: number,
  neighborRadius: number,
  chosenRadius: number,
  bounds: Point,
  preserves: (candidate: Places) => boolean,
): Places {
  const edges = chords.filter(
    (l) => circle.has(l.source) && circle.has(l.target),
  );
  edges.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const clearance = (places: Places, edge: Line) =>
    off(origin, places.get(edge.source)!, places.get(edge.target)!);
  const angle = (p: Point) => Math.atan2(p.y, p.x);
  const turn = (a: Point, b: Point) =>
    Math.atan2(Math.sin(angle(b) - angle(a)), Math.cos(angle(b) - angle(a)));
  let result = circle;
  for (const edge of edges) {
    if (clearance(result, edge) > radius) continue;
    const a = result.get(edge.source)!,
      b = result.get(edge.target)!;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (!length) continue;
    const normal = { x: -dy / length, y: dx / length };
    const away = a.x * normal.x + a.y * normal.y >= 0 ? 1 : -1;
    const limit = (id: string, p: Point) =>
      Math.min(
        Math.PI,
        ...[...result]
          .filter(([other]) => other !== id)
          .map(([, q]) => Math.abs(turn(p, q))),
      ) * 0.4;
    const ends = [
      [edge.source, a],
      [edge.target, b],
    ] as const;
    for (let shift = 2; shift <= radius * 2; shift += 2) {
      let found = false;
      for (const direction of [away, -away]) {
        const candidate = new Map(result);
        for (const [id, p] of ends)
          candidate.set(id, {
            x: p.x + normal.x * shift * direction,
            y: p.y + normal.y * shift * direction,
          });
        if (
          ends.some(([id, p]) => {
            const q = candidate.get(id)!;
            return (
              gap(origin, q) < chosenRadius + neighborRadius ||
              Math.abs(q.x) + neighborRadius > bounds.x ||
              Math.abs(q.y) + neighborRadius > bounds.y ||
              Math.abs(turn(p, q)) > limit(id, p) ||
              Math.sign(p.y) !== Math.sign(q.y) ||
              [...result].some(
                ([other, old]) =>
                  other !== id &&
                  gap(q, candidate.get(other)!) <
                    Math.min(gap(p, old), 2 * neighborRadius + 2),
              )
            );
          })
        )
          continue;
        if (
          clearance(candidate, edge) <= radius ||
          edges.some(
            (other) =>
              clearance(candidate, other) <
              Math.min(clearance(result, other), radius + 1),
          )
        )
          continue;
        if (!preserves(candidate)) continue;
        result = candidate;
        found = true;
        break;
      }
      if (found) break;
    }
  }
  return result;
}
