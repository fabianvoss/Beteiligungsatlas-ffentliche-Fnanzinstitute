// How the stars of the open sky grow into symbols while one comes closer: the
// important ones first, and none larger than there is room.
import { sides, type Body } from "./closeup.ts";
import { clamp, mix, smooth, type Point } from "./point.ts";
import type { Measure } from "./open-sky.ts";
import { fullSize, hubDegree } from "./sizes.ts";
import { placeTexts, type Want } from "./texts.ts";

export type Star = Point & {
  id: string;
  degree: number;
  /** The diameter of its symbol at this zoom in pixels, 0 for a mere star. */
  size: number;
  /** The side of its symbol that is kept free for its name, if it is a hub. */
  side?: number;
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

/** All stars, those with the most connections first. */
export function byWeight(
  places: Map<string, Point>,
  degree: (id: string) => number,
) {
  return [...places]
    .map(([id, p]): Star => ({
      id,
      ...p,
      degree: degree(id),
      size: 0,
    }))
    .sort((a, b) => b.degree - a.degree || (a.id < b.id ? -1 : 1));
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
      const wants = those.map(({ id, x, y, degree }, j): Want => {
        const at = (k: number) => ({ x: x * k * fit, y: y * k * fit });
        const closer = next?.sizes[j] ?? Infinity;
        return {
          id,
          ...at(zoom),
          degree,
          alpha: 1,
          // Next to a more important one that grows faster, a star would shrink
          // again. It rather waits.
          size: Math.min(sizes[j], closer),
          name: !done,
          rows: [],
          promised: done ? last.get(id) : undefined,
          sides: [nearer.get(id)!, last.get(id) ?? 2, ...sides],
          also: next && { ...at(next.zoom), size: closer },
        };
      });
      const placed = placeTexts(
        wants,
        { zoom, sparse: false, open: [], growing: true },
        { sides: new Map(), slots: new Map() },
        measure,
      );
      steps[i].sides = placed.memory.sides;
      for (const [id, side] of placed.memory.sides) nearer.set(id, side);
      wants.forEach(({ id, size, also }, j) => {
        const [now, closer] = placed.shrunk.get(id) ?? [size];
        sizes[j] = Math.min(now, closer ?? now);
        if (!also || closer === undefined || closer >= also.size) return;
        next.sizes[j] = closer;
        same = false;
      });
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
 * Sets the size of every star for this many times the whole sky, at so many
 * pixels to a unit of it, as far as there is room.
 */
function grow(stars: Star[], zoom: number, k: number, small: number) {
  // Hubs get first claim on their full size before ordinary stars start.
  // The collision and name-placement passes still limit each actual size.
  const othersStart = 1.7,
    hubsStart = 1.15;
  const hubs = smooth(
      Math.log(zoom / hubsStart) / Math.log(othersStart / hubsStart),
    ),
    others = smooth(Math.log(zoom / othersStart) / Math.log(2.2));
  // Every earlier star within reach can limit the next size. A fixed number
  // of closest stars misses larger symbols behind a crowd of small ones.
  // In screen pixels a cell covers the largest possible collision distance.
  const cell = fullSize(hubDegree, small) + 2;
  const buckets = new Map<string, Star[]>();
  const key = (x: number, y: number) => `${x},${y}`;
  for (const star of stars) {
    const grown = star.degree >= hubDegree ? hubs : others;
    let size = fullSize(star.degree, small) * grown;
    const x = Math.floor((star.x * k) / cell),
      y = Math.floor((star.y * k) / cell);
    if (size)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const other of buckets.get(key(x + dx, y + dy)) ?? []) {
            const apart = Math.hypot(star.x - other.x, star.y - other.y);
            size = Math.min(size, 2 * k * apart - Math.max(other.size, 8) - 2);
          }
    star.size = Math.max(0, size);
    const own = key(x, y);
    const here = buckets.get(own);
    if (here) here.push(star);
    else buckets.set(own, [star]);
  }
}
