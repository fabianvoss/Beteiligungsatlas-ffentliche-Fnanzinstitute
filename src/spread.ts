import type { Point } from "./layout.ts";

/** How far symbol and name reach from the middle of the symbol, in pixels. */
export type Extent = { half: number; top: number; bottom: number };

type Item = Extent & { p: Point; held: boolean };

/** Pairs this much further apart than touching are watched as well. */
const margin = 24;

/** Calls `visit` for all pairs that stand in the same or in touching cells. */
export function closePairs<T extends { p: Point }>(
  list: T[],
  cell: number,
  visit: (a: T, b: T) => void,
) {
  const mask = 2 ** Math.ceil(Math.log2(list.length * 2 + 1)) - 1;
  // The last one entered under each key, and the one before each.
  const last = new Int32Array(mask + 1).fill(-1);
  const before = new Int32Array(list.length);
  const columns = new Int32Array(list.length);
  const rows = new Int32Array(list.length);
  const key = (cx: number, cy: number) => (cx * 7919 + cy * 104729) & mask;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const column = Math.floor(b.p.x / cell),
      row = Math.floor(b.p.y / cell);
    for (let cx = column - 1; cx <= column + 1; cx++)
      for (let cy = row - 1; cy <= row + 1; cy++)
        for (let j = last[key(cx, cy)]; j >= 0; j = before[j])
          if (columns[j] === cx && rows[j] === cy) visit(list[j], b);
    const own = key(column, row);
    columns[i] = column;
    rows[i] = row;
    before[i] = last[own];
    last[own] = i;
  }
}

/** All pairs that touch or nearly do. */
function near(list: Item[], cell: number) {
  const pairs: [Item, Item][] = [];
  closePairs(list, cell, (a, b) => {
    if (a.held && b.held) return;
    const dy = b.p.y - a.p.y;
    if (
      Math.abs(b.p.x - a.p.x) < a.half + b.half + margin &&
      Math.abs(dy) < (dy < 0 ? b.bottom + a.top : a.bottom + b.top) + margin
    )
      pairs.push([a, b]);
  });
  return pairs;
}

/**
 * Pushes symbols with their names apart until none covers another, and keeps
 * them in their neighborhood.
 */
export function makeRoom(
  places: Map<string, Point>,
  extent: (id: string) => Extent,
  fixed: Set<string> = new Set(),
  keep: (p: Point) => void = () => {},
) {
  const list: Item[] = [...places].map(([id, p]) => ({
    p,
    ...extent(id),
    held: fixed.has(id),
  }));
  const free = list.filter((n) => !n.held);
  const cell =
    Math.max(...list.map((n) => Math.max(2 * n.half, n.bottom + n.top))) +
    margin;
  let pairs: [Item, Item][] = [];
  let fresh = false;
  for (let round = 0, age = 0; round < 3000; round++) {
    if (!fresh && age-- <= 0) {
      pairs = near(list, cell);
      fresh = true;
      age = 8;
    }
    let touching = 0;
    // Where it gets stuck, pushing a little further helps.
    const more = Math.min(6, 0.3 + round / 30);
    for (const [a, b] of pairs) {
      const dx = b.p.x - a.p.x,
        dy = b.p.y - a.p.y;
      const x = a.half + b.half + 3 - Math.abs(dx);
      if (x <= 0) continue;
      const y =
        (dy >= 0 ? a.bottom + b.top : b.bottom + a.top) + 3 - Math.abs(dy);
      if (y <= 0) continue;
      touching++;
      if (a.held || b.held) {
        // Away from the middle, or it would come back there.
        const [n, sx, sy] = a.held ? [b, dx, dy] : [a, -dx, -dy];
        const far = Math.hypot(n.p.x, n.p.y) || 1;
        const ux = n.p.x / far,
          uy = n.p.y / far;
        const way =
          Math.min(
            ux ? (Math.sign(ux) * (x + Math.abs(dx)) - sx) / ux : Infinity,
            uy ? (Math.sign(uy) * (y + Math.abs(dy)) - sy) / uy : Infinity,
          ) + 0.5;
        n.p.x += ux * way;
        n.p.y += uy * way;
      } else if (x < y * 1.4) {
        // The shorter way apart.
        const push = (x / 2 + more) * (dx < 0 ? -1 : 1);
        a.p.x -= push;
        b.p.x += push;
      } else {
        const push = (y / 2 + more) * (dy < 0 ? -1 : 1);
        a.p.y -= push;
        b.p.y += push;
      }
    }
    for (const n of free) keep(n.p);
    if (touching) fresh = false;
    else if (fresh) break;
    else age = 0;
  }
}
