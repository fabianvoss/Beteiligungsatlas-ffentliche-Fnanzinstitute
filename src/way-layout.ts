// Where the institutions of a way stand on the map: in steps, the owner before
// all it holds a share in. Every line is straight. Whoever a line passes by
// makes room for it to the side, so that no line needs a detour.
//
// All measures are map pixels at zoom 1. There, everything has its room. A long
// way takes as much of the map as it needs, and is seen from further away.
import type { Point, Rect } from "./point.ts";
import { denseWay, sharedThreeHubFan } from "./way-dense-layout.ts";
import { twoScaleWay } from "./way-two-scale.ts";
import { figureFaults } from "./way-figures.ts";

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
  const alternatives: (WayLayout & { cost: number })[] = [];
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
      alternatives.push({ ...layout, cost });
      if (!found || cost < found.cost) found = { ...layout, cost };
    }
  const { cost: _, ...layout } = found!;
  if (sound(layout)) return layout;
  if (edges.length < n || n < 5 || n > 14) return layout;
  // The stable search already evaluated other level arrangements. Use a valid
  // one before spending another scoring pass on alternate screen positions.
  for (const { cost: _, ...candidate } of alternatives.sort(
    (a, b) => a.cost - b.cost,
  )) {
    if (sound(candidate) && noWorse(candidate, layout)) return candidate;
  }

  // A candidate is a replacement only after its complete geometry has been
  // checked in the actual frame. A failed search leaves the stable way intact.
  if (sharedThreeHubFan(edges)) return keepVisibleAtClamp(layout);
  // The actual focus carries a larger ring than its peers. For a wide fan
  // with an insufficient opening zoom, optimize two scales rather than
  // requiring every text at opening, then repeating an expensive search.
  const focusRing = nodes.some(
    (n) => n.radius > Math.min(...nodes.map((n) => n.radius)),
  );
  // At least eight successive levels make a genuinely long path. If its
  // stations and steps already fit on opening, and all names and figures
  // have room nearer, retain this known layout instead of trying to pack
  // every figure into the opening viewport. The renderer already shows the
  // hint for labels that need a closer look.
  if (
    Math.max(...levelsOf(ids, edges, false).values()) >= 8 &&
    twoScaleSound(layout)
  )
    return layout;
  if (layout.zoom < 0.44 && focusRing) {
    const alternate = twoScaleWay(nodes, edges, area, layout, (places) =>
      measured(places, nodes, area),
    );
    if (alternate) {
      const candidate = measured(alternate, nodes, area);
      if (twoScaleSound(candidate)) return candidate;
    }
    if (alternate !== null) return layout;
  }
  const alternative = denseWay(nodes, edges, area, layout);
  if (alternative) {
    const candidate = measured(alternative, nodes, area);
    if (sound(candidate) && noWorse(candidate, layout)) return candidate;
  }
  return layout;

  function keepVisibleAtClamp(candidate: WayLayout): WayLayout {
    if (candidate.zoom !== 0.2) return candidate;
    const old = measured(candidate.places, nodes, area, true);
    // Translation does not alter the nine-slot choice, only whether its box
    // is inside the current frame. Protect everything that previously fit
    // while moving as far towards the corrected center as possible.
    const at = displayedPlaces(candidate);
    const occupied = nodes.flatMap((n) => {
      const p = at.get(n.id)!;
      return [
        {
          left: p.x - n.radius,
          right: p.x + n.radius,
          top: p.y - n.radius,
          bottom: p.y + n.radius,
        },
        nameBox(p, p.side, n.radius, n.width, n.height),
      ];
    });
    const frame = (middle: Point): Rect => ({
      left: middle.x * 0.2 - area.width / 2 + 2,
      right: middle.x * 0.2 + area.width / 2 - 2,
      top: middle.y * 0.2 - area.height / 2 + 2,
      bottom: middle.y * 0.2 + area.height / 2 - 2,
    });
    const inside = (b: Rect, f: Rect) =>
      b.left >= f.left &&
      b.right <= f.right &&
      b.top >= f.top &&
      b.bottom <= f.bottom;
    const originalFrame = frame(old.middle);
    const visible = occupied.filter((b) => inside(b, originalFrame));
    const originalFaults = new Set(
      figureFaults(at, edges, occupied, originalFrame),
    );
    for (let i = 8; i > 0; i--) {
      const middle = {
        x: old.middle.x + ((candidate.middle.x - old.middle.x) * i) / 8,
        y: old.middle.y + ((candidate.middle.y - old.middle.y) * i) / 8,
      };
      const f = frame(middle);
      if (
        visible.every((b) => inside(b, f)) &&
        figureFaults(at, edges, occupied, f).every((v) => originalFaults.has(v))
      )
        return { ...candidate, middle };
    }
    return old;
  }

  function twoScaleSound(candidate: WayLayout) {
    const at = displayedPlaces(candidate),
      mid = {
        x: candidate.middle.x * candidate.zoom,
        y: candidate.middle.y * candidate.zoom,
      };
    const signs = nodes.map((n) => {
      const p = at.get(n.id)!;
      return {
        id: n.id,
        box: {
          left: p.x - n.radius,
          right: p.x + n.radius,
          top: p.y - n.radius,
          bottom: p.y + n.radius,
        },
      };
    });
    const clear = signs.every(
      (s, i) =>
        s.box.left >= mid.x - area.width / 2 + 2 &&
        s.box.right <= mid.x + area.width / 2 - 2 &&
        s.box.top >= mid.y - area.height / 2 + 2 &&
        s.box.bottom <= mid.y + area.height / 2 - 2 &&
        signs.slice(i + 1).every((t) => depth(s.box, t.box, 0) <= 0) &&
        edges.every(
          (e) =>
            e.from === s.id ||
            e.to === s.id ||
            !within(at.get(e.from)!, at.get(e.to)!, s.box),
        ),
    );
    return (
      candidate.zoom >= 0.44 &&
      clear &&
      !flawsOf(candidate.places, nodes, edges).length &&
      noWorse(candidate, layout)
    );
  }
  function sound(candidate: WayLayout) {
    if (candidate.zoom < 0.44 || flawsOf(candidate.places, nodes, edges).length)
      return false;
    const displayed = displayedPlaces(candidate);
    const middle = {
      x: candidate.middle.x * candidate.zoom,
      y: candidate.middle.y * candidate.zoom,
    };
    // The area already excludes the foot and hint. The text board keeps
    // two pixels free at the viewport edge; use the same inset here.
    const inset = 2;
    const frame = {
      left: middle.x - area.width / 2 + inset,
      right: middle.x + area.width / 2 - inset,
      top: middle.y - area.height / 2 + inset,
      bottom: middle.y + area.height / 2 - inset,
    };
    if (flawsOf(displayed, nodes, edges, frame).length) return false;
    for (const { id, radius, width, height } of nodes) {
      const p = displayed.get(id)!;
      const name = nameBox(p, p.side, radius, width, height);
      if (
        Math.min(name.left, p.x - radius) < frame.left ||
        Math.max(name.right, p.x + radius) > frame.right ||
        Math.min(name.top, p.y - radius) < frame.top ||
        Math.max(name.bottom, p.y + radius) > frame.bottom
      )
        return false;
    }
    return true;
  }
  function noWorse(candidate: WayLayout, baseline: WayLayout) {
    const at = displayedPlaces(candidate),
      before = displayedPlaces(baseline);
    const countCrossings = (places: WayLayout["places"]) =>
      edges.reduce(
        (sum, e, i) =>
          sum +
          edges
            .slice(i + 1)
            .filter(
              (o) =>
                e.from !== o.from &&
                e.from !== o.to &&
                e.to !== o.from &&
                e.to !== o.to &&
                crossing(
                  places.get(e.from)!,
                  places.get(e.to)!,
                  places.get(o.from)!,
                  places.get(o.to)!,
                ),
            ).length,
        0,
      );
    if (countCrossings(at) > countCrossings(before)) return false;
    const covered = (places: WayLayout["places"]) =>
      edges.reduce(
        (sum, e) =>
          sum +
          [e.from, e.to].reduce((v, id) => {
            const node = nodes[index.get(id)!],
              p = places.get(id)!;
            return (
              v +
              within(
                places.get(e.from)!,
                places.get(e.to)!,
                nameBox(p, p.side, node.radius, node.width, node.height),
              )
            );
          }, 0),
        0,
      );
    if (covered(at) > covered(before)) return false;
    return edges.every(({ from, to }) => {
      const a = at.get(from)!,
        b = at.get(to)!;
      return (
        (down ? b.y > a.y : b.x > a.x) &&
        Math.hypot(b.x - a.x, b.y - a.y) -
          nodes[index.get(from)!].radius -
          nodes[index.get(to)!].radius >=
          visible
      );
    });
  }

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
  originalCenter = false,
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
  const rawZoom = Math.min(
    1,
    (area.width - 2 * margin - left - right) /
      Math.max(1, middle.right - middle.left),
    (area.height - 2 * margin - top - bottom) /
      Math.max(1, middle.bottom - middle.top),
  );
  if (rawZoom >= 0.2 || originalCenter) {
    return {
      places,
      box,
      zoom: Math.max(0.2, rawZoom),
      middle: {
        x: (middle.left + middle.right) / 2 + (right - left) / 2 / rawZoom,
        y: (middle.top + middle.bottom) / 2 + (bottom - top) / 2 / rawZoom,
      },
    };
  }
  const zoom = 0.2;
  // Centre on the actual displayed extents. A name that is still inside
  // the outermost points at zoom 1 can project beyond them when zoomed out.
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const { id, radius, width, height } of nodes) {
    const p = places.get(id)!;
    const x = p.x * zoom,
      y = p.y * zoom;
    const name = nameBox({ x, y }, p.side, radius, width, height);
    l = Math.min(l, name.left, x - radius - 6);
    r = Math.max(r, name.right, x + radius + 6);
    t = Math.min(t, name.top, y - radius - 6);
    b = Math.max(b, name.bottom, y + radius + 6);
  }
  return {
    places,
    box,
    zoom,
    middle: { x: (l + r) / 2 / zoom, y: (t + b) / 2 / zoom },
  };
}

/** Physical signs, names, figures do not shrink with the positions. */
function displayedPlaces({ places, zoom }: WayLayout): WayLayout["places"] {
  return new Map(
    [...places].map(([id, p]) => [id, { ...p, x: p.x * zoom, y: p.y * zoom }]),
  );
}

/** What stands in the way of another at the given positions. */
function flawsOf(
  places: WayLayout["places"],
  nodes: WayNode[],
  edges: WayEdge[],
  frame?: Rect,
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
  flaws.push(
    ...figureFaults(
      places,
      edges,
      boxes.map(({ box }) => box),
      frame,
    ),
  );
  return flaws;
}
