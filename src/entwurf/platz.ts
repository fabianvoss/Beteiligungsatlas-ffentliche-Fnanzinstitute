// Schafft Platz: schiebt Kästen (Symbol und Name) auseinander, bis keiner
// einen anderen verdeckt, und lässt sie dabei in ihrer Nachbarschaft.
import type { Point } from "../layout.ts";

/** How far symbol and name reach from the middle of the symbol, in pixels. */
export type Extent = { half: number; top: number; bottom: number };

export function makeRoom(
  places: Map<string, Point>,
  extent: (id: string) => Extent,
  fixed: Set<string> = new Set(),
  keep: (p: Point) => void = () => {},
  rounds = 2000,
) {
  const list = [...places].map(([id, p]) => ({
    id,
    p,
    ...extent(id),
    held: fixed.has(id),
  }));
  const cell =
    Math.max(...list.map((n) => Math.max(2 * n.half, n.bottom + n.top))) + 4;
  for (let round = 0; round < rounds; round++) {
    let touching = 0;
    const cells = new Map<number, typeof list>();
    for (const b of list) {
      const column = Math.floor(b.p.x / cell),
        row = Math.floor(b.p.y / cell);
      for (let cx = column - 1; cx <= column + 1; cx++)
        for (let cy = row - 1; cy <= row + 1; cy++)
          for (const a of cells.get(cx * 100003 + cy) ?? []) {
            if (a.held && b.held) continue;
            const dx = b.p.x - a.p.x,
              dy = b.p.y - a.p.y;
            const x = a.half + b.half + 3 - Math.abs(dx);
            const y =
              (dy >= 0 ? a.bottom + b.top : b.bottom + a.top) +
              3 -
              Math.abs(dy);
            if (x <= 0 || y <= 0) continue;
            touching++;
            const share = a.held ? 0 : b.held ? 1 : 0.5;
            // The shorter way apart.
            if (x < y * 1.4) {
              const push = (x + 0.5) * (dx < 0 ? -1 : 1);
              a.p.x -= push * share;
              b.p.x += push * (1 - share);
            } else {
              const push = (y + 0.5) * (dy < 0 ? -1 : 1);
              a.p.y -= push * share;
              b.p.y += push * (1 - share);
            }
          }
      const key = column * 100003 + row;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push(b);
    }
    for (const n of list) if (!n.held) keep(n.p);
    if (!touching) break;
  }
}
