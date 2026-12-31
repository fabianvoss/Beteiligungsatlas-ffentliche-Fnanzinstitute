import type { Point } from "./point.ts";

/** How far symbol and name reach from the middle of the symbol, in pixels. */
export type Extent = { half: number; top: number; bottom: number };

/** Pairs this much further apart than touching are watched as well. */
const margin = 24;

/**
 * Where many stand, as plain numbers: they are gone through some hundred times
 * for every selection.
 */
export type Spots = { x: Float64Array; y: Float64Array };

export const spotsOf = (points: Point[]): Spots => ({
  x: Float64Array.from(points, (p) => p.x),
  y: Float64Array.from(points, (p) => p.y),
});

/**
 * Calls `visit` for all pairs that stand in the same or in touching cells, by
 * their places in the list. With a fixed mask, omit pairs of two held
 * points. The mask must stay constant even if visit moves points.
 */
export function closePairs(
  { x, y }: Spots,
  cell: number,
  visit: (a: number, b: number) => void,
  held?: Uint8Array,
) {
  const { length } = x;
  const mask = 2 ** Math.ceil(Math.log2(length * 2 + 1)) - 1;
  // The last one entered under each key, and the one before each.
  const last = new Int32Array(mask + 1).fill(-1);
  const before = new Int32Array(length);
  // A held point only needs free predecessors. Link them in the same
  // insertion order and with the same pre-visit cell as in the full chain.
  const freeLast = held ? new Int32Array(mask + 1).fill(-1) : last;
  const freeBefore = held ? new Int32Array(length) : before;
  const columns = new Int32Array(length);
  const rows = new Int32Array(length);
  const key = (cx: number, cy: number) => (cx * 7919 + cy * 104729) & mask;
  for (let i = 0; i < length; i++) {
    const column = Math.floor(x[i] / cell),
      row = Math.floor(y[i] / cell);
    const fixed = held?.[i];
    const heads = fixed ? freeLast : last;
    const links = fixed ? freeBefore : before;
    for (let cx = column - 1; cx <= column + 1; cx++)
      for (let cy = row - 1; cy <= row + 1; cy++)
        for (let j = heads[key(cx, cy)]; j >= 0; j = links[j])
          if (columns[j] === cx && rows[j] === cy) visit(j, i);
    const own = key(column, row);
    columns[i] = column;
    rows[i] = row;
    before[i] = last[own];
    last[own] = i;
    if (held && !fixed) {
      freeBefore[i] = freeLast[own];
      freeLast[own] = i;
    }
  }
}

type Items = Spots & {
  half: Float64Array;
  top: Float64Array;
  bottom: Float64Array;
  /** 1 for those that stay where they are. */
  held: Uint8Array;
};

/** The two of each pair that touches or nearly does, one after the other. */
function near(items: Items, cell: number, indexed: boolean) {
  const { x, y, half, top, bottom, held } = items;
  const pairs: number[] = [];
  closePairs(
    items,
    cell,
    (a, b) => {
      if (held[a] && held[b]) return;
      const dy = y[b] - y[a];
      if (
        Math.abs(x[b] - x[a]) < half[a] + half[b] + margin &&
        Math.abs(dy) <
          (dy < 0 ? bottom[b] + top[a] : bottom[a] + top[b]) + margin
      )
        pairs.push(a, b);
    },
    indexed ? held : undefined,
  );
  return Int32Array.from(pairs);
}

/**
 * Pushes the pairs that touch apart and marks them as moved. Looks only at those
 * of which one has moved since the last round, because no other pair can touch
 * anew. Returns how many touched.
 */
function push(
  { x, y, half, top, bottom, held }: Items,
  pairs: Int32Array,
  earlier: Uint8Array,
  moved: Uint8Array,
  more: number,
) {
  let touching = 0;
  for (let i = 0; i < pairs.length; i += 2) {
    const a = pairs[i],
      b = pairs[i + 1];
    if (!(earlier[a] | earlier[b] | moved[a] | moved[b])) continue;
    const dx = x[b] - x[a],
      dy = y[b] - y[a];
    const wide = half[a] + half[b] + 3 - Math.abs(dx);
    if (wide <= 0) continue;
    const high =
      (dy >= 0 ? bottom[a] + top[b] : bottom[b] + top[a]) + 3 - Math.abs(dy);
    if (high <= 0) continue;
    touching++;
    moved[a] = moved[b] = 1;
    if (held[a] || held[b]) {
      // Away from the middle, or it would come back there.
      const n = held[a] ? b : a;
      const sx = held[a] ? dx : -dx,
        sy = held[a] ? dy : -dy;
      const far = Math.hypot(x[n], y[n]) || 1;
      const ux = x[n] / far,
        uy = y[n] / far;
      const way =
        Math.min(
          ux ? (Math.sign(ux) * (wide + Math.abs(dx)) - sx) / ux : Infinity,
          uy ? (Math.sign(uy) * (high + Math.abs(dy)) - sy) / uy : Infinity,
        ) + 0.5;
      x[n] += ux * way;
      y[n] += uy * way;
    } else if (wide < high * 1.4) {
      // The shorter way apart.
      const by = (wide / 2 + more) * (dx < 0 ? -1 : 1);
      x[a] -= by;
      x[b] += by;
    } else {
      const by = (high / 2 + more) * (dy < 0 ? -1 : 1);
      y[a] -= by;
      y[b] += by;
    }
  }
  return touching;
}

/**
 * Pushes symbols with their names apart until none covers another, and keeps
 * them in their neighborhood.
 */
export function makeRoom(
  places: Map<string, Point>,
  extent: (id: string) => Extent,
  fixed: Set<string> = new Set(),
  keep?: (p: Point) => void,
) {
  const points = [...places.values()];
  const extents = [...places.keys()].map(extent);
  const items: Items = {
    ...spotsOf(points),
    half: Float64Array.from(extents, (e) => e.half),
    top: Float64Array.from(extents, (e) => e.top),
    bottom: Float64Array.from(extents, (e) => e.bottom),
    held: Uint8Array.from(places.keys(), (id) => (fixed.has(id) ? 1 : 0)),
  };
  const cell =
    Math.max(...extents.map((e) => Math.max(2 * e.half, e.bottom + e.top))) +
    margin;
  let pairs = new Int32Array();
  let moved = new Uint8Array(points.length),
    earlier = new Uint8Array(points.length);
  let fresh = false;
  for (let round = 0, age = 0; round < 3000; round++) {
    [earlier, moved] = [moved, earlier];
    if (!fresh && age-- <= 0) {
      pairs = near(items, cell, fixed.size ** 2 > points.length);
      // Pairs not watched so far can touch already.
      earlier.fill(1);
      fresh = true;
      age = 8;
    }
    moved.fill(0);
    // Where it gets stuck, pushing a little further helps.
    const more = Math.min(6, 0.3 + round / 30);
    const touching = push(items, pairs, earlier, moved, more);
    // Whoever has not moved is where it is kept already.
    if (keep) keepAll(items, keep, round ? moved : undefined);
    if (touching) fresh = false;
    else if (fresh) break;
    else age = 0;
  }
  points.forEach((p, i) => {
    p.x = items.x[i];
    p.y = items.y[i];
  });
}

/** Keeps all that are free, or only those that moved, where they belong. */
export function keepAll(
  { x, y, held }: Spots & { held: Uint8Array },
  keep: (p: Point) => void,
  moved?: Uint8Array,
) {
  const at = { x: 0, y: 0 };
  for (let i = 0; i < x.length; i++) {
    if (held[i] || (moved && !moved[i])) continue;
    at.x = x[i];
    at.y = y[i];
    keep(at);
    x[i] = at.x;
    y[i] = at.y;
  }
}
