// How the stars of the open sky grow into symbols while one comes closer: the
// important ones first, and none larger than there is room.
import { smooth, type Point } from "./point.ts";

export type Star = Point & {
  id: string;
  degree: number;
  /** The diameter of its symbol at this zoom in pixels, 0 for a mere star. */
  size: number;
  /** More important ones close to it, and how far away they are. */
  above: { star: Star; apart: number }[];
};

/** From so many connections on, an institution is a hub. */
export const hubDegree = 8;
/** Growing beyond this size a star turns into a symbol, and here it is one. */
export const symbolFrom = 9;
export const symbolFull = 17;
/** So much larger is the symbol of a hub. */
const extra = 6;
/** So many important neighbors can stand in the way of a growing star. */
const most = 8;

/** The diameter of a symbol where there is room for it. */
export const fullSize = (degree: number, small: number) =>
  degree >= hubDegree ? small + extra : small;

/** All stars, those with the most connections first. */
export function byWeight(
  places: Map<string, Point>,
  degree: (id: string) => number,
) {
  const stars = [...places]
    .map(([id, p]): Star => ({
      id,
      ...p,
      degree: degree(id),
      size: 0,
      above: [],
    }))
    .sort((a, b) => b.degree - a.degree || (a.id < b.id ? -1 : 1));
  const first = stars.findIndex((s) => s.degree < hubDegree);
  const hubs = first < 0 ? stars.length : first;
  stars.forEach((a, i) => {
    // Hubs reach further than others that stand closer.
    a.above = [
      ...nearest(a, stars, 0, Math.min(i, hubs)),
      ...nearest(a, stars, hubs, i),
    ];
  });
  return stars;
}

/**
 * Sets the size of every star for this many times the whole sky, at so many
 * pixels to a unit of it.
 */
export function grow(stars: Star[], zoom: number, k: number, small: number) {
  const hubs = smooth(Math.log(zoom / 1.15) / Math.log(1.9)),
    others = smooth(Math.log(zoom / 1.7) / Math.log(2.2));
  for (const star of stars) {
    const grown = star.degree >= hubDegree ? hubs : others;
    let size = fullSize(star.degree, small) * grown;
    // A star takes up a little room as well.
    if (size)
      for (const { star: other, apart } of star.above)
        size = Math.min(size, 2 * k * apart - Math.max(other.size, 8) - 2);
    star.size = Math.max(0, size);
  }
}

/** The stars closest to one, among those from one place in the list to another. */
function nearest(a: Star, stars: Star[], start: number, end: number) {
  let near: Star["above"] = [];
  let reach = Infinity;
  const sorted = () => near.sort((p, q) => p.apart - q.apart).slice(0, most);
  for (let j = start; j < end; j++) {
    const star = stars[j];
    const apart = Math.hypot(a.x - star.x, a.y - star.y);
    if (apart >= reach) continue;
    near.push({ star, apart });
    if (near.length < 2 * most) continue;
    near = sorted();
    reach = near[most - 1].apart;
  }
  return sorted();
}
