// The divided circle around a selection. All measures are pixels around it, at
// the zoom in which it opens.
import { phoneWidth, type Point } from "./point.ts";

/** Those of a sort stand together, in this order. */
export const sorts = [
  "Bund",
  "Länder",
  "Kreise",
  "Städte",
  "Weitere Kommunen",
  "Zweckverbände",
  "Verbände",
  "Sparkassen",
  "Banken",
  "Versicherer",
  "Gesellschaften",
  "Stiftungen",
  "Unselbstständige Einheiten",
] as const;
export type Sort = (typeof sorts)[number];

export type Member = {
  id: string;
  /** Owner or sponsor of the selection, otherwise its holding. */
  owner: boolean;
  /** In percent, null if open. */
  share: number | null;
  sort: Sort;
  name: string;
};

export type Room = { a: number; b: number; spacing: number };

/**
 * Half axes of the ellipse. A small net leaves room around it, where the rest
 * of the net peeks in.
 */
export function room(width: number, height: number, n: number): Room {
  const narrow = width <= phoneWidth;
  const dense = n > 24;
  const b = Math.max(90, height / 2 - (narrow ? (dense ? 56 : 92) : 64));
  return {
    a: Math.max(
      90,
      Math.min(
        width / 2 - (narrow ? (dense ? 52 : 74) : 160),
        narrow ? 160 : b * 1.9,
      ),
    ),
    b,
    spacing: narrow ? 40 : 46,
  };
}

/** A point on the ellipse at `u`, the share of its length clockwise from the top. */
function ellipse(a: number, b: number) {
  const steps = 360;
  const lengths = [0];
  const point = (i: number) => {
    const angle = (2 * Math.PI * i) / steps - Math.PI / 2;
    return { x: a * Math.cos(angle), y: b * Math.sin(angle) };
  };
  for (let i = 1; i <= steps; i++) {
    const p = point(i - 1),
      q = point(i);
    lengths.push(lengths[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
  }
  const total = lengths[steps];
  return {
    length: total,
    at(u: number) {
      const wanted = (((u % 1) + 1) % 1) * total;
      let low = 0,
        high = steps;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (lengths[middle] <= wanted) low = middle;
        else high = middle;
      }
      return point(
        low + (wanted - lengths[low]) / (lengths[high] - lengths[low] || 1),
      );
    },
  };
}

/** The sizes of the arcs, one behind the other. */
const arcs = [1, 0.76, 0.53, 0.33];

/** How many arcs lie one behind the other. */
function depth(n: number, { a, b, spacing }: Room) {
  let fits = 0,
    used = 0;
  for (const size of arcs) {
    fits += (ellipse(a * size, b * size).length / spacing) * 0.8;
    used++;
    if (fits >= n) break;
  }
  return used;
}

/** Highest share first, open ones last, then by name. */
const order = (a: Member, b: Member) =>
  sorts.indexOf(a.sort) - sorts.indexOf(b.sort) ||
  (b.share ?? -1) - (a.share ?? -1) ||
  a.name.localeCompare(b.name, "de") ||
  (a.id < b.id ? -1 : 1);

/**
 * Owners stand at the top, holdings at the bottom, each from left to right.
 * Each side gets as much of the circle as its number needs. Those of a sort
 * stand together. Nothing but the members themselves counts, so that a new
 * institution elsewhere in the atlas moves none of them.
 */
export function split(members: Member[], space: Room) {
  const places = new Map<string, Point>();
  const n = members.length;
  const top = members.filter((m) => m.owner).sort(order),
    bottom = members.filter((m) => !m.owner).sort(order);
  const both = top.length && bottom.length;
  const fraction = both
    ? Math.max(0.16, Math.min(0.84, top.length / n))
    : top.length
      ? 1
      : 0;
  const sizes = n <= 7 ? [0.92] : arcs.slice(0, depth(n, space));
  const rings = sizes.map((size) => ellipse(space.a * size, space.b * size));
  const place = (list: Member[], middle: number, part: number) => {
    // A gap between the two sides.
    const used = both ? part - 0.04 : part;
    list.forEach(({ id }, i) => {
      const u =
        part === 1
          ? middle + i / list.length
          : middle - used / 2 + ((i + 0.5) / list.length) * used;
      places.set(id, rings[i % rings.length].at(u));
    });
  };
  place(top, 0, fraction);
  place(bottom.reverse(), 0.5, 1 - fraction);
  return places;
}
