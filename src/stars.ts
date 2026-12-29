// How the stars of the open sky grow into symbols while one comes closer: the
// important ones first, and none larger than there is room.
import { sides, type Body } from "./closeup.ts";
import { clamp, mix, smooth, type Point, type Rect } from "./point.ts";
import type { Measure } from "./open-sky.ts";
import { placeTexts, type Want } from "./texts.ts";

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

/** Works out how the stars grow, and tells their sizes and names at any zoom. */
export function growing(stars: Star[], { fit, small, end, name, home }: Sky) {
  const measure: Measure = {
    block: (id) => ({ lines: [], rows: [], ...name(id) }),
    row: () => 0,
  };
  /** From each step to the next, a hub has its name on the same side. */
  type Step = {
    zoom: number;
    sizes: number[];
    sides: ReadonlyMap<string, number>;
  };
  const steps = Array.from(
    { length: Math.ceil(Math.log(end) / Math.log(step)) + 1 },
    (_, i): Step => {
      const zoom = step ** i;
      grow(stars, zoom, zoom * fit, small);
      return { zoom, sizes: stars.map((s) => s.size), sides: new Map() };
    },
  );
  const index = new Map(stars.map(({ id }, j) => [id, j]));
  /**
   * Gives out room for the names of the hubs, from close up outwards, so that a
   * name keeps the side it has in the end. Less important ones wait to grow
   * until there is room beside it. Tells whether that changed nothing more.
   */
  const settle = (those: Star[], done: boolean) => {
    let same = true;
    const nearer = new Map(those.map(({ id }) => [id, home(id)]));
    for (let i = steps.length - 1; i >= 0; i--) {
      const { zoom, sizes, sides: last } = steps[i],
        next = steps[i + 1];
      const wants = those.flatMap(({ id, x, y, degree }, j): Want[] => {
        const closer = next?.sizes[j] ?? Infinity;
        // Next to a more important one that grows faster, a star would shrink
        // again. It rather waits.
        const size = (sizes[j] = Math.min(sizes[j], closer));
        // A mere star is in nobody's way.
        if (degree < hubDegree && next && closer <= symbolFrom) return [];
        const at = (k: number) => ({ x: x * k * fit, y: y * k * fit });
        return [
          {
            id,
            ...at(zoom),
            degree,
            alpha: 1,
            size,
            name: !done,
            rows: [],
            promised: done ? last.get(id) : undefined,
            sides: [nearer.get(id)!, last.get(id) ?? 2, ...sides],
            also: next && { ...at(next.zoom), size: closer },
          },
        ];
      });
      const placed = placeTexts(
        wants,
        { zoom, sparse: false, open: [], growing: true },
        { sides: new Map(), slots: new Map() },
        measure,
      );
      steps[i].sides = placed.memory.sides;
      for (const [id, side] of placed.memory.sides) nearer.set(id, side);
      for (const [id, [now, closer = now]] of placed.shrunk) {
        const j = index.get(id)!;
        sizes[j] = Math.min(now, closer);
        if (!next || closer >= next.sizes[j]) continue;
        next.sizes[j] = closer;
        same = false;
      }
    }
    // Where the name of a hub no longer stands in the way, none jumps up at once.
    for (let i = 1; i < steps.length; i++)
      those.forEach((_, j) => {
        const most = steps[i - 1].sizes[j] + fastest;
        if (steps[i].sizes[j] <= most) return;
        steps[i].sizes[j] = most;
        same = false;
      });
    return same;
  };
  // They come first in the list. A name moves when its symbol gets smaller, so
  // they are given out anew until no symbol does.
  const hubs = stars.filter((s) => s.degree >= hubDegree);
  while (!settle(hubs, false));
  settle(stars, true);
  return (zoom: number) => {
    const t = clamp(Math.log(zoom) / Math.log(step), 0, steps.length - 1);
    const low = steps[Math.floor(t)],
      high = steps[Math.ceil(t)];
    stars.forEach((star, j) => {
      star.size = mix(low.sizes[j], high.sizes[j], t % 1);
      star.side = low.sides.get(star.id);
    });
  };
}

/**
 * The diameters of a symbol that still has room beside a name, here and a step
 * closer, on the same side of it.
 */
export function roomBeside(at: readonly Point[], room: readonly Rect[]) {
  // The room of a symbol is a square.
  const x = at.map((p, i) => Math.max(room[i].left - p.x, p.x - room[i].right)),
    y = at.map((p, i) => Math.max(room[i].top - p.y, p.y - room[i].bottom));
  const wider = Math.min(...x) > Math.min(...y) ? x : y;
  return wider.map((apart) => Math.max(0, 2 * apart - 1));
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
