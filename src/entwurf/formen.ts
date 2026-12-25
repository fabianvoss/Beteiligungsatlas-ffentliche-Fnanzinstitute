// Der geteilte Kreis um eine Auswahl. Alle Maße sind Bildpunkte um die Auswahl
// bei Zoom 1 der Detailansicht.
import type { Point } from "../layout.ts";

export type Member = {
  id: string;
  /** Owner or sponsor of the selection, otherwise its holding. */
  owner: boolean;
  /** For the order of the names, null if open. */
  share: number | null;
  /** Those of one group stand together. */
  group: string;
};

export type Room = { a: number; b: number; spacing: number };

/**
 * Half axes of the ellipse. A small net leaves room around it, where the rest
 * of the net peeks in.
 */
export function room(width: number, height: number, n: number): Room {
  const narrow = width <= 760;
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

/** How many arcs lie one behind the other. */
function depth(n: number, { a, b, spacing }: Room) {
  let fits = 0,
    arcs = 0;
  for (const size of [1, 0.76, 0.53, 0.33]) {
    fits += (ellipse(a * size, b * size).length / spacing) * 0.8;
    arcs++;
    if (fits >= n) break;
  }
  return arcs;
}

/** The mean of angles, turned so that `middle` is zero. */
const turned = (angles: number[], middle: number) =>
  angles
    .map((v) => Math.atan2(Math.sin(v - middle), Math.cos(v - middle)))
    .reduce((sum, v) => sum + v, 0) / angles.length;

/**
 * Owners start at the top, holdings at the bottom. Each side gets as much of
 * the circle as its number needs. Those of one group stand together; groups
 * and their members follow the direction in which they stand in the sky.
 */
export function split(
  members: Member[],
  space: Room,
  /** The direction of each in the sky, as an angle on the screen. */
  towards: (id: string) => number,
) {
  const places = new Map<string, Point>();
  const n = members.length;
  const top = members.filter((u) => u.owner),
    bottom = members.filter((u) => !u.owner);
  const both = top.length && bottom.length;
  const fraction = both
    ? Math.max(0.16, Math.min(0.84, top.length / n))
    : top.length
      ? 1
      : 0;
  const arcs = depth(n, space);
  const sizes = n <= 7 ? [0.92] : [1, 0.76, 0.53, 0.33].slice(0, arcs);
  const rings = sizes.map((size) => ellipse(space.a * size, space.b * size));
  const place = (list: Member[], middle: number, part: number) => {
    // A gap between the two sides.
    const used = both ? part - 0.04 : part;
    const centre = middle * 2 * Math.PI - Math.PI / 2;
    const groups = new Map<string, Member[]>();
    for (const member of list)
      (
        groups.get(member.group) ??
        groups.set(member.group, []).get(member.group)!
      ).push(member);
    const order = (ids: Member[]) =>
      turned(
        ids.map((m) => towards(m.id)),
        centre,
      );
    [...groups.values()]
      .sort((a, b) => order(a) - order(b))
      .flatMap((group) => group.sort((a, b) => order([a]) - order([b])))
      .forEach((member, i) => {
        const u =
          part === 1
            ? middle + i / list.length
            : middle - used / 2 + ((i + 0.5) / list.length) * used;
        places.set(member.id, rings[i % rings.length].at(u));
      });
  };
  place(top, 0, fraction);
  place(bottom, 0.5, 1 - fraction);
  return places;
}
