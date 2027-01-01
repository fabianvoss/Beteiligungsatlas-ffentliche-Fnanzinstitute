// Where the institutions of a way stand on the map: in steps, the owner before
// all it holds a share in. Every line is straight. Whoever a line passes by
// makes room for it to the side, so that no line needs a detour.
//
// All measures are map pixels at zoom 1. There, everything has its room. A long
// way takes as much of the map as it needs, and is seen from further away.
import {
  clamp,
  gap as pointGap,
  passage,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { textScreenMargin, wayStrokeWidth } from "./sizes.ts";

/** Where a painted step enters the reserved square of a station, in screen pixels. */
function stationPassage(
  from: Point,
  to: Point,
  station: Point,
  halfRoom: number,
) {
  return passage(from, to, square(station, halfRoom + wayStrokeWidth / 2));
}

export function stepCrossesStation(
  from: Point,
  to: Point,
  station: Point,
  halfRoom: number,
) {
  return !!stationPassage(from, to, station, halfRoom);
}

/** Whether at least one pixel of the straight stroke remains exposed. */
export function stepHasExposedStroke(
  { from, to }: { from: Point; to: Point },
  masks: readonly Rect[],
  area: Rect,
) {
  const part = passage(from, to, area);
  if (!part) return false;
  const [start, end] = part;
  const length = pointGap(from, to);
  let covered = start;
  for (const [a, b] of masks
    .flatMap((mask) => {
      const interval = passage(from, to, mask);
      return interval ? [interval] : [];
    })
    .sort((a, b) => a[0] - b[0])) {
    if (b <= covered) continue;
    if ((Math.min(a, end) - covered) * length >= 1) return true;
    covered = Math.max(covered, b);
    if (covered >= end) return false;
  }
  return (end - covered) * length >= 1;
}

/** An institution with half its symbol and what its name takes up. */
type WayNode = {
  id: string;
  radius: number;
  width: number;
  height: number;
};
/** A step, with how wide its figure is if it has one. */
type WayEdge = { from: string; to: string; figure?: number };
/** Where a name stands beside its symbol: right, left, below or above. */
export type Side = 0 | 1 | 2 | 3;
export type WayLayout = {
  /** The institutions, the owner first, with the sides of their names. */
  places: Map<string, Point & { side: Side }>;
  /** What all of it takes up. */
  box: Rect;
  /** The zoom at which all of it is in the picture. */
  zoom: number;
  /** What is in the middle of the picture then. */
  middle: Point;
};
type Area = {
  width: number;
  height: number;
  /** From top to bottom, otherwise from left to right. */
  down: boolean;
};

const gap = 3;
export const nameBox = (
  { x, y }: Point,
  side: Side,
  radius: number,
  width: number,
  height: number,
): Rect => {
  const reach = radius + gap;
  const left =
    side === 0 ? x + reach : side === 1 ? x - reach - width : x - width / 2;
  const top =
    side === 2 ? y + reach : side === 3 ? y - reach - height : y - height / 2;
  return { left, top, right: left + width, bottom: top + height };
};

/** How deep two boxes lie in each other, with some room around them. */
const depth = (a: Rect, b: Rect, room: number) =>
  Math.min(
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  ) + room;

/** How much of a line lies in a box, from 0 to 1. */
export function within(a: Point, b: Point, r: Rect, room = 0) {
  // Mostly it is nowhere near.
  if (
    Math.max(a.x, b.x) < r.left - room ||
    Math.min(a.x, b.x) > r.right + room ||
    Math.max(a.y, b.y) < r.top - room ||
    Math.min(a.y, b.y) > r.bottom + room
  )
    return 0;
  let from = 0,
    to = 1;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  if (dx) {
    const s = (r.left - room - a.x) / dx,
      t = (r.right + room - a.x) / dx;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  if (dy) {
    const s = (r.top - room - a.y) / dy,
      t = (r.bottom + room - a.y) / dy;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  return Math.max(0, to - from);
}

/** On which side of a line a point lies, by its sign. */
const turn = (a: Point, b: Point, p: Point) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const crossing = (a: Point, b: Point, c: Point, d: Point) =>
  turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

const figureHeight = 14;
/** Along a line, in which order a figure looks for its place. */
const figureSteps = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7];
/** The figure on a line where it covers nothing and no other line runs. */
export function figurePlace(
  from: Point,
  to: Point,
  width: number,
  free: (box: Rect) => boolean,
  first?: number,
) {
  for (const t of first === undefined ? figureSteps : [first, ...figureSteps]) {
    const x = from.x + (to.x - from.x) * t,
      y = from.y + (to.y - from.y) * t;
    const box = {
      left: x - width / 2,
      right: x + width / 2,
      top: y - figureHeight / 2,
      bottom: y + figureHeight / 2,
    };
    if (free(box)) return { t, box };
  }
}

/** The longest way from the top, cut off where holdings run in a circle. */
function levelsOf(ids: string[], edges: WayEdge[], late: boolean) {
  const known = new Map<string, number>();
  const level = (id: string, seen: Set<string>): number =>
    known.get(id) ??
    Math.max(
      0,
      ...edges
        .filter((e) => e.to === id && !seen.has(e.from))
        .map((e) => level(e.from, new Set([...seen, id])) + 1),
    );
  for (const id of ids) known.set(id, level(id, new Set()));
  if (late)
    // Whoever is held by others moves on, right before what it holds.
    for (const id of [...ids].sort((a, b) => known.get(b)! - known.get(a)!)) {
      const below = edges.filter((e) => e.from === id).map((e) => e.to);
      if (below.length && edges.some((e) => e.to === id))
        known.set(
          id,
          Math.max(
            known.get(id)!,
            Math.min(...below.map((b) => known.get(b)!)) - 1,
          ),
        );
    }
  return known;
}

/** A level with more than `most` institutions spreads over several. */
function spread(level: Map<string, number>, most: number) {
  const found = new Map<string, number>();
  let next = 0;
  for (const l of [...new Set(level.values())].sort((a, b) => a - b)) {
    const ids = [...level.keys()].filter((id) => level.get(id) === l);
    ids.forEach((id, i) => found.set(id, next + Math.floor(i / most)));
    next += Math.ceil(ids.length / most);
  }
  return found;
}

/**
 * The institutions of each level side by side, in an order in which few lines
 * cross. A line that passes a level holds a place there as well.
 */
function start(ids: string[], edges: WayEdge[], level: Map<string, number>) {
  const levels: string[][] = Array.from(
    { length: Math.max(...level.values()) + 1 },
    () => [],
  );
  for (const id of ids) levels[level.get(id)!].push(id);
  const links: [string, string][] = [];
  for (const e of edges) {
    let last = e.from;
    for (let l = level.get(e.from)! + 1; l < level.get(e.to)!; l++) {
      const lane = `${l} ${e.from} ${e.to}`;
      levels[l].push(lane);
      links.push([last, lane]);
      last = lane;
    }
    links.push([last, e.to]);
  }
  const at = new Map<string, number>();
  const settle = (list: string[]) =>
    list.forEach((key, i) => at.set(key, i - (list.length - 1) / 2));
  levels.forEach(settle);
  for (let round = 0; round < 8; round++)
    for (const list of round % 2 ? [...levels].reverse() : levels) {
      const pull = new Map(
        list.map((key) => {
          const others = links.flatMap(([a, b]) =>
            a === key ? [at.get(b)!] : b === key ? [at.get(a)!] : [],
          );
          return [
            key,
            others.length
              ? others.reduce((sum, o) => sum + o, 0) / others.length
              : at.get(key)!,
          ];
        }),
      );
      list.sort((a, b) => pull.get(a)! - pull.get(b)!);
      settle(list);
    }
  return at;
}

/** So much of a line is seen between two symbols, with its arrow. */
const visible = 26;

type State = { across: number[]; sides: Side[] };

/**
 * Arranges a way for an area: from top to bottom on an upright screen, from left
 * to right on a wide one.
 */
export function layoutWay(
  nodes: WayNode[],
  edges: WayEdge[],
  area: Area,
): WayLayout {
  const { down } = area;
  const n = nodes.length;
  const ids = nodes.map((node) => node.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const links = edges.map((e) => [index.get(e.from)!, index.get(e.to)!]);
  const wide = Math.max(...nodes.map((node) => node.width));
  /** From one level to the next: a line is long enough for its figure. */
  const figureWidth = Math.max(0, ...edges.map((e) => e.figure ?? 0));
  const diameter = Math.max(...nodes.map((node) => node.radius * 2));
  const step = down
    ? 84
    : Math.max(124, wide + 24, figureWidth + diameter + 24);
  const grid = down ? 13 : 11;
  /** Beside its symbol on an upright screen, below it on a wide one. */
  const bias = down ? [0, 1, 26, 40] : [30, 34, 0, 3];

  function solve(level: Map<string, number>, apart: number) {
    const along = ids.map((id) => level.get(id)! * step);
    const first = start(ids, edges, level);
    const state: State = {
      across: ids.map(
        (id) =>
          Math.round((first.get(id)! * (down ? 78 : 62) * apart) / grid) * grid,
      ),
      sides: ids.map(() => (down ? 0 : 2)),
    };
    /**
     * About so far away the whole way is seen. It is judged from there: symbols
     * and names keep their size, whatever the zoom.
     */
    const zoom = Math.min(
      1,
      ((down ? area.height : area.width) - 80) /
        (step * Math.max(1, ...level.values())),
    );
    const points: Point[] = ids.map(() => ({ x: 0, y: 0 }));
    const symbols: Rect[] = [],
      names: Rect[] = [];
    /** Gives up as soon as it is no better than `most`. */
    const cost = ({ across, sides }: State, most = Infinity) => {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const p = points[i];
        const { radius, width, height } = nodes[i];
        p.x = (down ? across[i] : along[i]) * zoom;
        p.y = (down ? along[i] : across[i]) * zoom;
        symbols[i] = {
          left: p.x - radius,
          right: p.x + radius,
          top: p.y - radius,
          bottom: p.y + radius,
        };
        names[i] = nameBox(p, sides[i], radius, width, height);
        sum += bias[sides[i]];
      }
      let low = Infinity,
        high = -Infinity;
      for (let i = 0; i < n; i++) {
        const a = names[i],
          s = symbols[i];
        low = Math.min(low, down ? Math.min(a.left, s.left) : a.top);
        high = Math.max(high, down ? Math.max(a.right, s.right) : a.bottom);
        for (let j = i + 1; j < n; j++) {
          let into = Math.max(0, depth(s, symbols[j], 10));
          into += Math.max(0, depth(a, names[j], 6));
          into += Math.max(0, depth(a, symbols[j], 6));
          into += Math.max(0, depth(s, names[j], 6));
          if (into) sum += 400 + 20 * into;
        }
      }
      // What does not fit is seen from further away.
      const room = (down ? area.width : area.height) - 16;
      sum += Math.max(0, high - low - room) * 20;
      for (let e = 0; e < links.length; e++) {
        if (sum >= most) return sum;
        const [f, t] = links[e];
        const a = points[f],
          b = points[t];
        const off = Math.abs(across[f] - across[t]);
        sum += off * 0.22 + (off * off) / 1200;
        // Where a long way stands close, its lines lean to stay visible.
        const seen =
          Math.hypot(a.x - b.x, a.y - b.y) - nodes[f].radius - nodes[t].radius;
        if (seen < visible) sum += (visible - seen) * 12;
        for (let i = 0; i < n; i++) {
          if (i === f || i === t) {
            const inside = within(a, b, names[i], 1);
            if (inside) sum += 130 + 300 * inside;
            continue;
          }
          const name = within(a, b, names[i], 4);
          if (name) sum += 400 + 900 * name;
          const sign = within(a, b, symbols[i], 9);
          if (sign) sum += 400 + 900 * sign;
        }
        for (let o = e + 1; o < links.length; o++) {
          const [g, u] = links[o];
          if (f === g || f === u || t === g || t === u) {
            // Two lines from one place have to part.
            const [m, p, q] =
              f === g ? [f, t, u] : t === u ? [t, f, g] : [-1, 0, 0];
            if (m >= 0) {
              const c = points[m],
                d = points[p],
                h = points[q];
              const angle =
                Math.abs(turn(c, d, h)) /
                (Math.hypot(d.x - c.x, d.y - c.y) *
                  Math.hypot(h.x - c.x, h.y - c.y) || 1);
              if (angle < 0.16) sum += 250 * (1 - angle / 0.16);
            }
            continue;
          }
          if (crossing(a, b, points[g], points[u])) sum += 170;
        }
      }
      return sum;
    };

    let best = cost(state);
    const attempt = (change: () => void, undo: () => void) => {
      change();
      const next = cost(state, best);
      if (next < best - 1e-6) {
        best = next;
        return true;
      }
      undo();
      return false;
    };
    const shifts = [1, -1, 2, -2, 4, -4, 7, -7, 12, -12].map((s) => s * grid);
    const groups: number[][] = [];
    const last = Math.max(...level.values());
    for (let from = 0; from <= last; from++)
      for (let to = from + 1; to <= last; to++)
        groups.push(
          ids.flatMap((id, i) =>
            level.get(id)! >= from && level.get(id)! <= to ? [i] : [],
          ),
        );
    for (let round = 0, moved = true; moved && round < 30; round++) {
      moved = false;
      for (let i = 0; i < n; i++) {
        const { across, sides } = state;
        for (const shift of [0, ...shifts])
          for (const next of [0, 1, 2, 3] as const) {
            const [at, was] = [across[i], sides[i]];
            if (!shift && next === was) continue;
            if (
              attempt(
                () => ([across[i], sides[i]] = [at + shift, next]),
                () => ([across[i], sides[i]] = [at, was]),
              )
            )
              moved = true;
          }
        // Two of the same level change places.
        for (let j = 0; j < i; j++) {
          if (along[i] !== along[j]) continue;
          const swap = () => ([across[i], across[j]] = [across[j], across[i]]);
          if (attempt(swap, swap)) moved = true;
        }
      }
      if (n <= 14)
        for (const group of groups)
          for (const shift of shifts)
            if (
              attempt(
                () => group.forEach((i) => (state.across[i] += shift)),
                () => group.forEach((i) => (state.across[i] -= shift)),
              )
            )
              moved = true;
    }
    return { state, along, best };
  }

  let found: (WayLayout & { cost: number }) | undefined;
  const tried = new Set<string>();
  for (const most of [Infinity, 3, 2, 1])
    for (const late of [false, true]) {
      const early = levelsOf(ids, edges, late);
      const level = most === Infinity ? early : spread(early, most);
      const key = ids.map((id) => level.get(id)).join();
      if (tried.has(key)) continue;
      tried.add(key);
      // From another start a long way finds another arrangement.
      const { state, along, best } = [1, 0.5, 1.6]
        .slice(0, most === Infinity && new Set(level.values()).size > 6 ? 3 : 1)
        .map((apart) => solve(level, apart))
        .reduce((a, b) => (b.best < a.best ? b : a));
      const places = new Map(
        [...ids.keys()]
          .sort(
            (a, b) => along[a] - along[b] || state.across[a] - state.across[b],
          )
          .map((i) => [
            ids[i],
            {
              x: down ? state.across[i] : along[i],
              y: down ? along[i] : state.across[i],
              side: state.sides[i],
            },
          ]),
      );
      const layout = grown(places);
      const cost = best + (1 / layout.zoom - 1) * 900;
      if (!found || cost < found.cost) found = { ...layout, cost };
    }
  const { cost: _, ...layout } = found!;
  return layout;

  /** Larger, until every figure has its place too. */
  function grown(places: WayLayout["places"]) {
    let layout = measured(places, nodes, area);
    const stretch = (x: number, y: number) => {
      const next = new Map(
        [...layout.places].map(([id, p]) => [
          id,
          { ...p, x: p.x * x, y: p.y * y },
        ]),
      );
      layout = measured(next, nodes, area);
    };
    for (
      let round = 0;
      round < 30 && flawsOf(layout.places, nodes, edges).length;
      round++
    ) {
      // Where there is more room left.
      const { left, right, top, bottom } = layout.box;
      // A straight chain has no room to grow across its line: stretching
      // that axis leaves every point unchanged, however much space is free.
      const points = [...layout.places.values()];
      const spreadX = points.some((p) => p.x !== points[0].x);
      const spreadY = points.some((p) => p.y !== points[0].y);
      if (
        spreadX &&
        (!spreadY || (right - left) / area.width < (bottom - top) / area.height)
      )
        stretch(1.1, 1);
      else stretch(1, 1.1);
    }
    // Room that is left is used, up to a readable step.
    const more = Math.min(1.25, roomLeft(layout, area));
    if (more > 1) {
      const before = layout;
      stretch(more, more);
      if (flawsOf(layout.places, nodes, edges).length) layout = before;
    }
    return layout;
  }
}

/** So many times larger, the way still fits into the area. */
const roomLeft = ({ box }: WayLayout, area: Area) =>
  Math.min(
    (area.width - 24) / (box.right - box.left),
    (area.height - 24) / (box.bottom - box.top),
  );

function measured(
  places: WayLayout["places"],
  nodes: WayNode[],
  area: Area,
): WayLayout {
  const middle = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  };
  const box = { ...middle };
  /** What reaches beyond the middles keeps its size, whatever the zoom. */
  let [left, right, top, bottom] = [0, 0, 0, 0];
  for (const p of places.values()) {
    middle.left = Math.min(middle.left, p.x);
    middle.right = Math.max(middle.right, p.x);
    middle.top = Math.min(middle.top, p.y);
    middle.bottom = Math.max(middle.bottom, p.y);
  }
  for (const { id, radius, width, height } of nodes) {
    const p = places.get(id)!;
    const name = nameBox(p, p.side, radius, width, height);
    const whole = {
      left: Math.min(name.left, p.x - radius - 6),
      right: Math.max(name.right, p.x + radius + 6),
      top: Math.min(name.top, p.y - radius - 6),
      bottom: Math.max(name.bottom, p.y + radius + 6),
    };
    left = Math.max(left, middle.left - whole.left);
    right = Math.max(right, whole.right - middle.right);
    top = Math.max(top, middle.top - whole.top);
    bottom = Math.max(bottom, whole.bottom - middle.bottom);
  }
  box.left = middle.left - left;
  box.right = middle.right + right;
  box.top = middle.top - top;
  box.bottom = middle.bottom + bottom;
  const margin = 5;
  const zoom = Math.min(
    1,
    (area.width - 2 * margin - left - right) /
      Math.max(1, middle.right - middle.left),
    (area.height - 2 * margin - top - bottom) /
      Math.max(1, middle.bottom - middle.top),
  );
  return {
    places,
    box,
    zoom: Math.max(0.2, zoom),
    middle: {
      x: (middle.left + middle.right) / 2 + (right - left) / 2 / zoom,
      y: (middle.top + middle.bottom) / 2 + (bottom - top) / 2 / zoom,
    },
  };
}

/** What stands in the way of another at zoom 1. */
function flawsOf(
  places: WayLayout["places"],
  nodes: WayNode[],
  edges: WayEdge[],
) {
  const flaws: string[] = [];
  const boxes = nodes.flatMap(({ id, radius, width, height }) => {
    const p = places.get(id)!;
    return [
      {
        id,
        what: "Zeichen " + id,
        box: {
          left: p.x - radius,
          right: p.x + radius,
          top: p.y - radius,
          bottom: p.y + radius,
        },
      },
      {
        id,
        what: "Name " + id,
        box: nameBox(p, p.side, radius, width, height),
      },
    ];
  });
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1))
      if (a.id !== b.id && depth(a.box, b.box, 0) > 0)
        flaws.push(a.what + " auf " + b.what);
  });
  for (const { from, to } of edges)
    for (const { id, what, box } of boxes)
      if (
        id !== from &&
        id !== to &&
        within(places.get(from)!, places.get(to)!, box)
      )
        flaws.push(`Linie ${from} → ${to} durch ${what}`);
  const taken = boxes.map(({ box }) => box);
  for (const e of [...edges].sort(
    (a, b) => lengthOf(a, places) - lengthOf(b, places),
  )) {
    if (!e.figure) continue;
    const place = figurePlace(
      places.get(e.from)!,
      places.get(e.to)!,
      e.figure,
      (box) =>
        taken.every((t) => depth(t, box, 0) <= 0) &&
        edges.every(
          (o) =>
            o === e || !within(places.get(o.from)!, places.get(o.to)!, box),
        ),
    );
    if (place) taken.push(place.box);
    else flaws.push(`Zahl ${e.from} → ${e.to} ohne Platz`);
  }
  return flaws;
}
const lengthOf = (e: WayEdge, places: Map<string, Point>) => {
  const a = places.get(e.from)!,
    b = places.get(e.to)!;
  return Math.hypot(a.x - b.x, a.y - b.y);
};

/** A compact opening models only its two named ends and mandatory point room.
 * Neither optional names nor figures are removed from the underlying route.
 * Coordinates are opening pixels; an unsuccessful bounded search returns nothing.
 * The caller still has to verify the actual rendered opening.
 */
export function layoutCompactWay(
  nodes: WayNode[],
  edges: WayEdge[],
  area: Area,
  {
    focus,
    destination,
    pointRoom,
  }: { focus: string; destination: string; pointRoom: number },
): WayLayout | undefined {
  const { down, width, height } = area;
  if (
    focus === destination ||
    !nodes.some((n) => n.id === focus) ||
    !nodes.some((n) => n.id === destination) ||
    pointRoom <= 0 ||
    width <= 0 ||
    height <= 0
  )
    return;
  const ids = nodes.map((n) => n.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const links = edges.map((e) => [index.get(e.from)!, index.get(e.to)!]);
  const named = nodes.map((n) => n.id === focus || n.id === destination);
  const radii = nodes.map((n, i) => (named[i] ? n.radius : pointRoom));
  const alongRoom = down ? height : width;
  const level = levelsOf(ids, edges, false);
  const count = Math.max(1, ...level.values());
  const ends = radii.filter((_, i) => named[i]).reduce((a, b) => a + b, 0);
  const step = (alongRoom - ends - 32) / count;
  if (step <= 0) return;
  const along = ids.map((id) => level.get(id)! * step);
  const first = start(ids, edges, level);
  const grid = down ? 13 : 11;
  const bias = down ? [0, 1, 26, 40] : [30, 34, 0, 3];
  const shifts = [1, -1, 2, -2, 4, -4, 7, -7, 12, -12].map((s) => s * grid);
  const preferred: Side = down ? 0 : 2;
  type Score = [number, number, number, number, number];
  const better = (a: Score, b: Score) => {
    for (let i = 0; i < a.length; i++) {
      if (a[i] < b[i] - 1e-6) return true;
      if (a[i] > b[i] + 1e-6) return false;
    }
    return false;
  };
  function distance(p: Point, a: Point, b: Point) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }
  const points = ids.map(() => ({ x: 0, y: 0 }));
  const names: (Rect | undefined)[] = [];
  const bounds: Rect = { left: 0, right: 0, top: 0, bottom: 0 };
  function score({ across, sides }: State, squareClearance = false): Score {
    let foreign = 0,
      through = 0,
      collisions = 0,
      overlap = 0,
      cost = 0;
    bounds.left = bounds.top = Infinity;
    bounds.right = bounds.bottom = -Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const p = points[i],
        r = radii[i];
      p.x = down ? across[i] : along[i];
      p.y = down ? along[i] : across[i];
      const n = nodes[i];
      const name = (names[i] = named[i]
        ? nameBox(p, sides[i], r, n.width, n.height)
        : undefined);
      bounds.left = Math.min(bounds.left, p.x - r - 5, name?.left ?? Infinity);
      bounds.right = Math.max(
        bounds.right,
        p.x + r + 5,
        name?.right ?? -Infinity,
      );
      bounds.top = Math.min(bounds.top, p.y - r - 5, name?.top ?? Infinity);
      bounds.bottom = Math.max(
        bounds.bottom,
        p.y + r + 5,
        name?.bottom ?? -Infinity,
      );
      if (name) cost += bias[sides[i]];
    }
    const obstruction = (into: number) => {
      if (into > 1e-6) {
        collisions++;
        overlap += into;
      }
    };
    for (let i = 0; i < nodes.length; i++) {
      const a = points[i],
        r = radii[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = points[j],
          s = radii[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        obstruction(r + s + 1 - d);
        cost += Math.max(0, r + s + 10 - d) * 12;
        if (names[i]) obstruction(depth(names[i]!, squareFor(b, s), 2));
        if (names[j]) obstruction(depth(names[j]!, squareFor(a, r), 2));
        if (names[i] && names[j]) obstruction(depth(names[i]!, names[j]!, 2));
      }
    }
    const tooWide = Math.max(0, bounds.right - bounds.left - width);
    const tooTall = Math.max(0, bounds.bottom - bounds.top - height);
    obstruction(tooWide);
    obstruction(tooTall);
    for (let e = 0; e < links.length; e++) {
      const [f, t] = links[e],
        a = points[f],
        b = points[t];
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      const shown = length - radii[f] - radii[t];
      obstruction(8 - shown);
      cost += Math.max(0, visible - shown) * 240;
      const off = Math.abs(across[f] - across[t]);
      cost += off * 0.22 + (off * off) / 1200;
      for (let i = 0; i < nodes.length; i++) {
        if (i !== f && i !== t) {
          const d = distance(points[i], a, b);
          const inside =
            squareClearance && stationPassage(a, b, points[i], radii[i]);
          const penetration = squareClearance
            ? inside
              ? (inside[1] - inside[0]) * length
              : 0
            : radii[i] - d;
          // Never trade any penetration of the mandatory point room for
          // attractive lines, names, or a more compact viewport.
          if (penetration > 0) {
            foreign++;
            through += penetration;
          }
          cost += Math.max(0, radii[i] + 8 - d) * 32;
        }
        const name = names[i];
        if (name && within(a, b, name, 1)) {
          cost += 130 + 300 * within(a, b, name, 1);
          if (i !== f && i !== t)
            obstruction(1 + within(a, b, name, 1) * length);
        }
      }
      for (let o = e + 1; o < links.length; o++) {
        const [g, u] = links[o];
        if (f === g || t === u || f === u || t === g) {
          const [m, p, q] =
            f === g ? [f, t, u] : t === u ? [t, f, g] : [-1, 0, 0];
          if (m >= 0) {
            const c = points[m],
              d = points[p],
              h = points[q];
            const angle =
              Math.abs(turn(c, d, h)) /
              (Math.hypot(d.x - c.x, d.y - c.y) *
                Math.hypot(h.x - c.x, h.y - c.y) || 1);
            if (angle < 0.16) cost += 250 * (1 - angle / 0.16);
          }
        } else if (crossing(a, b, points[g], points[u])) cost += 170;
      }
    }
    return [foreign, through, collisions, overlap, cost];
  }
  function squareFor(p: Point, r: number): Rect {
    return { left: p.x - r, right: p.x + r, top: p.y - r, bottom: p.y + r };
  }
  function solve(squareClearance: boolean) {
    let found: { state: State; value: Score } | undefined;
    for (const apart of [1, 0.5, 1.6]) {
      const state: State = {
        across: ids.map(
          (id) =>
            Math.round((first.get(id)! * (down ? 78 : 62) * apart) / grid) *
            grid,
        ),
        sides: ids.map(() => preferred),
      };
      let best = score(state, squareClearance);
      const attempt = (change: () => void, undo: () => void) => {
        change();
        const next = score(state, squareClearance);
        if (better(next, best)) {
          best = next;
          return true;
        }
        undo();
        return false;
      };
      for (let round = 0, moved = true; moved && round < 30; round++) {
        moved = false;
        for (let i = 0; i < nodes.length; i++) {
          const { across, sides } = state;
          for (const shift of [0, ...shifts])
            for (const side of named[i]
              ? ([0, 1, 2, 3] as const)
              : [preferred]) {
              const [at, was] = [across[i], sides[i]];
              if (!shift && side === was) continue;
              if (
                attempt(
                  () => {
                    across[i] = at + shift;
                    sides[i] = side;
                  },
                  () => {
                    across[i] = at;
                    sides[i] = was;
                  },
                )
              )
                moved = true;
            }
          for (let j = 0; j < i; j++) {
            if (along[i] !== along[j]) continue;
            const swap = () => {
              [across[i], across[j]] = [across[j], across[i]];
            };
            if (attempt(swap, swap)) moved = true;
          }
        }
      }
      if (!found || better(best, found.value)) found = { state, value: best };
      if (best[0] === 0 && best[2] === 0) break;
    }
    if (found && !found.value[0] && !found.value[2]) return found;
  }
  // Keep a candidate when it already clears the reserved station rooms.
  let found = solve(false);
  if (found && score(found.state, true)[0]) found = solve(true);
  if (!found) return;
  score(found.state);
  const places = new Map(
    [...ids.keys()]
      .sort(
        (a, b) =>
          along[a] - along[b] ||
          found!.state.across[a] - found!.state.across[b],
      )
      .map((i) => [ids[i], { ...points[i], side: found!.state.sides[i] }]),
  );
  const centerX = (bounds.left + bounds.right) / 2;
  // Keep the centered view unless a small shift brings an endpoint label
  // inside the text allocator's edge without cropping a station.
  const edge = textScreenMargin + 1e-6;
  const left = Math.min(
    ...points.map((point, i) => point.x - radii[i]),
    ...names.flatMap((name) => (name ? [name.left - edge] : [])),
  );
  const right = Math.max(
    ...points.map((point, i) => point.x + radii[i]),
    ...names.flatMap((name) => (name ? [name.right + edge] : [])),
  );
  return {
    places,
    box: { ...bounds },
    zoom: 1,
    middle: {
      x:
        right - left <= width
          ? clamp(centerX, right - width / 2, left + width / 2)
          : centerX,
      y: (bounds.top + bounds.bottom) / 2,
    },
  };
}
