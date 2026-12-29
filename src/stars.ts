// How the stars of the open sky grow into symbols while one comes closer: the
// important ones first, and none larger than there is room.
import { sides, spots, type Body } from "./closeup.ts";
import {
  clamp,
  mix,
  overlaps,
  smooth,
  square,
  type Point,
  type Rect,
} from "./point.ts";

export type Star = Point & {
  id: string;
  degree: number;
  /** The diameter of its symbol at this zoom in pixels, 0 for a mere star. */
  size: number;
  /** The side of its symbol that is kept free for its name, if it is a hub. */
  side?: number;
  /** More important ones close to it, and how far away they are. */
  above: { star: Star; apart: number }[];
};

type Sky = {
  /** So many pixels to a unit when the whole sky is in the picture. */
  fit: number;
  /** The diameter of a symbol. */
  small: number;
  /** So many times the whole sky is the closest one gets. */
  end: number;
  /** How large the name of an institution is, and its side from close up. */
  name: (id: string) => Omit<Body, "radius">;
  home: (id: string) => number;
};

/** From so many connections on, an institution is a hub. */
export const hubDegree = 8;
/** Growing beyond this size a star turns into a symbol, and here it is one. */
export const symbolFrom = 9;
export const symbolFull = 17;
/** So far from its middle a hub takes up room while it is a star. */
export const hubStar = 5;
/** So much larger is the symbol of a hub. */
const extra = 6;
/** So many important neighbors can stand in the way of a growing star. */
const most = 16;

/** The diameters of a symbol, and of that of the selection. */
export const symbolSizes = (narrow: boolean) =>
  narrow ? { small: 28, large: 40 } : { small: 34, large: 48 };

/** Half a symbol with the ring that the selection has around it. */
export function halfSymbol(chosen: boolean, narrow: boolean) {
  const { small, large } = symbolSizes(narrow);
  return chosen ? large / 2 + 4 : small / 2;
}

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

/** So much closer each step is at which the sizes are worked out. */
const step = 1.05;
/** A star grows by no more than so many pixels from one step to the next. */
const fastest = 5.5;

/** Works out how the stars grow, and sets their sizes for any zoom. */
export function growing(stars: Star[], { fit, small, end, name, home }: Sky) {
  const hubs = stars.filter((s) => s.degree >= hubDegree);
  const sideOf = new Map(hubs.map((hub) => [hub, home(hub.id)]));
  const steps: { sizes: number[]; named: (number | undefined)[] }[] = [];
  // From close up outwards, so that a name keeps the side it has in the end.
  for (let i = Math.ceil(Math.log(end) / Math.log(step)); i >= 0; i--) {
    const zoom = step ** i,
      k = zoom * fit;
    grow(stars, zoom, k, small);
    // Next to a more important one that grows faster, a star would shrink
    // again. It rather waits.
    const after = steps.at(-1)?.sizes;
    if (after)
      stars.forEach((star, j) => (star.size = Math.min(star.size, after[j])));
    // Others wait to grow until there is room beside the name of a hub. A less
    // important hub does so as well, or the more important one goes nameless.
    const taken = new Boxes();
    const symbols = new Boxes();
    const waits = (star: Star) => {
      const p = at(star, k);
      // Names further away leave it all the room it wants.
      for (const { box } of taken.near(square(p, star.size / 2 + 1)))
        star.size = Math.min(star.size, room(p.x, p.y, box));
    };
    const boxes = new Boxes(
      hubs.map((hub) => square(at(hub, k), hub.size / 2)),
    );
    // No name covers a hub, not even while that is a star.
    const points = new Boxes(hubs.map((hub) => square(at(hub, k), hubStar)));
    const named = hubs.map((hub, j) => {
      if (hub.size) waits(hub);
      let side: number | undefined;
      if (hub.size >= symbolFull) {
        const { width, height } = name(hub.id);
        const all = spots(at(hub, k), hub.size / 2, width, height);
        const boxOf = (side: number) => {
          const [left, top] = all[side];
          return { left, top, right: left + width, bottom: top + height };
        };
        const free = [...new Set([sideOf.get(hub)!, ...sides])].filter(
          (side) => {
            const box = boxOf(side);
            return (
              !taken.covered(box) &&
              !symbols.covered(box) &&
              !points.covered(box, (i) => i !== j)
            );
          },
        );
        // Best where it covers none of the hubs to come either.
        side =
          free.find((side) => !boxes.covered(boxOf(side), (i) => i > j)) ??
          free[0];
        // Where it is too narrow for its name, a hub stays a star.
        if (side === undefined) hub.size = Math.min(hub.size, symbolFrom);
        else {
          taken.add(boxOf(side));
          sideOf.set(hub, side);
        }
      }
      if (hub.size > symbolFrom) symbols.add(square(at(hub, k), hub.size / 2));
      return side;
    });
    for (const star of stars)
      if (star.size && star.degree < hubDegree) waits(star);
    steps.push({ sizes: stars.map((star) => star.size), named });
  }
  steps.reverse();
  // Where the name of a hub no longer stands in the way, none jumps up at once.
  for (let i = 1; i < steps.length; i++)
    steps[i].sizes = steps[i].sizes.map((size, j) =>
      Math.min(size, steps[i - 1].sizes[j] + fastest),
    );
  return (zoom: number) => {
    const t = clamp(Math.log(zoom) / Math.log(step), 0, steps.length - 1);
    const low = steps[Math.floor(t)],
      high = steps[Math.ceil(t)];
    stars.forEach((star, j) => {
      star.size = mix(low.sizes[j], high.sizes[j], t % 1);
      // About to become a symbol, it stands where its name will have room.
      star.side = low.named[j] ?? high.named[j];
    });
  };
}

/** Boxes by where they are, so that only those nearby are looked at. */
class Boxes {
  private cells = new Map<number, { box: Rect; i: number }[]>();
  private count = 0;
  constructor(boxes: Rect[] = []) {
    for (const box of boxes) this.add(box);
  }
  add(box: Rect) {
    const entry = { box, i: this.count++ };
    for (const cell of cellsOf(box)) {
      const there = this.cells.get(cell);
      if (there) there.push(entry);
      else this.cells.set(cell, [entry]);
    }
  }
  /** Those that can touch this box, some of them more than once. */
  near(box: Rect) {
    return cellsOf(box).flatMap((cell) => this.cells.get(cell) ?? []);
  }
  /** Whether one overlaps this box, among those that count. */
  covered(box: Rect, counts: (i: number) => boolean = () => true) {
    return cellsOf(box).some((cell) =>
      this.cells.get(cell)?.some((o) => counts(o.i) && overlaps(box, o.box)),
    );
  }
}
function cellsOf({ left, right, top, bottom }: Rect) {
  const size = 100;
  const cells: number[] = [];
  for (let x = Math.floor(left / size); x <= right / size; x++)
    for (let y = Math.floor(top / size); y <= bottom / size; y++)
      cells.push(x * 1e6 + y);
  return cells;
}

const at = ({ x, y }: Point, k: number) => ({ x: x * k, y: y * k });
/** The diameter of a symbol that still has room beside a name. */
function room(x: number, y: number, box: Rect) {
  const dx = Math.max(box.left - x, 0, x - box.right),
    dy = Math.max(box.top - y, 0, y - box.bottom);
  // The room of a symbol is a square.
  return Math.max(0, 2 * Math.max(dx, dy) - 1);
}

/**
 * Sets the size of every star for this many times the whole sky, at so many
 * pixels to a unit of it, as far as there is room.
 */
function grow(stars: Star[], zoom: number, k: number, small: number) {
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
    const x = a.x - star.x,
      y = a.y - star.y;
    const apart = Math.sqrt(x * x + y * y);
    if (apart >= reach) continue;
    near.push({ star, apart });
    if (near.length < 2 * most) continue;
    near = sorted();
    reach = near[most - 1].apart;
  }
  return sorted();
}
