import { gap, type Point } from "../src/point.ts";

/** The first closest institution far enough to drag. Read each position in
 * the current, stationary picture once rather than sorting it repeatedly. */
export function nearestOther(
  ids: readonly string[],
  focus: string,
  at: (id: string) => Point,
): string {
  const middle = at(focus);
  let nearest: string | undefined;
  let distance = Infinity;
  for (const id of ids) {
    const d = gap(at(id), middle);
    if (d > 40 && d < distance) {
      nearest = id;
      distance = d;
    }
  }
  return nearest!;
}
