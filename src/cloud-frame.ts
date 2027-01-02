import type { Frame, Item, Label } from "./frame.ts";
import type { Point, Rect } from "./point.ts";

const same = Object.is;
function list<T, U>(
  a: readonly T[],
  b: readonly U[],
  equal: (x: T, y: U) => boolean,
) {
  return a.length === b.length && a.every((x, i) => equal(x, b[i]));
}
function ordered<T, U>(
  a: Iterable<T> & { size: number },
  b: Iterable<U> & { size: number },
  equal: (x: T, y: U) => boolean,
) {
  if (a.size !== b.size) return false;
  const next = b[Symbol.iterator]();
  for (const x of a) if (!equal(x, next.next().value!)) return false;
  return true;
}
const point = (a: Point, b: Point) => same(a.x, b.x) && same(a.y, b.y);
const box = (a: Rect, b: Rect) =>
  ["left", "right", "top", "bottom"].every((k) =>
    same(a[k as keyof Rect], b[k as keyof Rect]),
  );
const item = (a: Item, b: Item) =>
  a.id === b.id &&
  point(a, b) &&
  same(a.alpha, b.alpha) &&
  same(a.rank, b.rank) &&
  a.highlight === b.highlight &&
  same(a.clear, b.clear) &&
  same(a.size, b.size);
const label = (a: Label, b: Label) =>
  box(a, b) &&
  a.align === b.align &&
  list(a.lines, b.lines, same) &&
  list(a.rows, b.rows, (x, y) => x.text === y.text && x.line === y.line);

/** Compose makes fresh maps/items for each fade frame. In a stationary cloud
 * the complete immutable geometry can nevertheless be identical. Compare
 * every Frame field, in its actual order. Shared immutable model, selection,
 * and line objects must retain identity: equality of their IDs alone is not
 * enough for the ordered hit oracle or its recorded relation targets. */
export function sameCloudFrame(a: Frame, b: Frame) {
  // Cheap guards before visiting the entire stock.
  if (
    a.selection !== b.selection ||
    a.shown !== b.shown ||
    a.sky !== b.sky ||
    a.institutions !== b.institutions ||
    !point(a.camera, b.camera) ||
    !same(a.camera.k, b.camera.k) ||
    !same(a.screen.width, b.screen.width) ||
    !same(a.screen.height, b.screen.height) ||
    !same(a.screen.foot, b.screen.foot) ||
    a.screen.narrow !== b.screen.narrow ||
    a.away !== b.away ||
    a.active !== b.active ||
    !same(a.focusing, b.focusing) ||
    !same(a.light, b.light) ||
    !same(a.morph, b.morph)
  )
    return false;
  // All fields deliberately enumerated; a new Frame field needs review.
  const compared = {
    selection: true,
    highlight: a.highlight === b.highlight,
    shown: true,
    sky: true,
    institutions: true,
    camera: true,
    screen: true,
    away: true,
    active: true,
    focusing: true,
    light: true,
    morph: true,
    positions: ordered(
      a.positions,
      b.positions,
      ([id, p], [other, q]) => id === other && point(p, q),
    ),
    items: list(a.items, b.items, item),
    symbols: ordered(a.symbols, b.symbols, item),
    labels: ordered(
      a.labels,
      b.labels,
      ([p, x], [q, y]) => item(p, q) && label(x, y),
    ),
    names: list(a.names, b.names, box),
    figures: list(
      a.figures,
      b.figures,
      (x, y) =>
        box(x, y) &&
        x.text === y.text &&
        x.line === y.line &&
        x.marker === y.marker,
    ),
    headings:
      a.headings === undefined || b.headings === undefined
        ? a.headings === b.headings
        : list(
            a.headings,
            b.headings,
            (x, y) =>
              box(x, y) &&
              x.text === y.text &&
              x.color === y.color &&
              (x.leader && y.leader
                ? point(x.leader, y.leader)
                : x.leader === y.leader) &&
              same(x.alpha, y.alpha),
          ),
    open: list(
      a.open,
      b.open,
      (x, y) =>
        x.line === y.line &&
        x.own === y.own &&
        point(x.from, y.from) &&
        point(x.to, y.to),
    ),
    lanes: ordered(
      a.lanes,
      b.lanes,
      ([line, n], [other, m]) => line === other && same(n, m),
    ),
    clear: ordered(
      a.clear,
      b.clear,
      ([id, n], [other, m]) => id === other && same(n, m),
    ),
  } satisfies Record<keyof Frame, boolean>;
  return Object.values(compared).every(Boolean);
}

/** At most the last base/final pair; no old selection or movement is retained.
 * The caller clears it when a picture moves or its font measurements change.
 * Both frames are immutable snapshots. Reuse the final identity so the exact
 * scene and cell hit cache also remain available during the fade. */
export class CloudFrameMemo {
  private cached?: { base: Frame; final: Frame };
  clear() {
    this.cached = undefined;
  }
  complete(base: Frame, make: (base: Frame) => Frame) {
    if (this.cached && sameCloudFrame(this.cached.base, base))
      return this.cached.final;
    const final = make(base);
    this.cached = { base, final };
    return final;
  }
}
