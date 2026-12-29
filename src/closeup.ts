// How close one has to come for every institution to have its symbol and name.
// Everything keeps its place on the way there. What can be chosen is the side of
// the symbol where a name stands, and at the tightest spots a tiny step aside,
// once and for every zoom.
import type { Point, Rect } from "./point.ts";

/** What symbol and name of an institution take up, in pixels. */
export type Body = { radius: number; width: number; height: number };

/**
 * Where text of this size can stand beside a symbol: its left and top edge and
 * how it is aligned.
 */
export function spots(
  { x, y }: Point,
  radius: number,
  w: number,
  h: number,
): [number, number, CanvasTextAlign][] {
  const gap = radius + 3,
    slant = radius * 0.6;
  return [
    [x + gap, y - h / 2, "left"],
    [x - gap - w, y - h / 2, "right"],
    [x - w / 2, y + gap, "center"],
    [x - w / 2, y - gap - h, "center"],
    [x + slant, y + slant, "left"],
    [x - slant - w, y + slant, "right"],
    [x + slant, y - slant - h, "left"],
    [x - slant - w, y - slant - h, "right"],
    // Between those, where a neighbor would go without a name.
    [x - radius, y + gap, "left"],
    [x + radius - w, y + gap, "right"],
    [x - radius, y - gap - h, "left"],
    [x + radius - w, y - gap - h, "right"],
    [x + gap, y - radius, "left"],
    [x - gap - w, y - radius, "right"],
    [x + gap, y + radius - h, "left"],
    [x - gap - w, y + radius - h, "right"],
  ];
}

/** The sides that a name can take in the sky, the best first. */
export const sides = [2, 0, 1, 3, 4, 5, 6, 7];

/**
 * No name reaches further to the side of its symbol when all have room. A longer
 * one then stands above or below, or the edge of a phone would soon cut it off.
 */
const widest = 138;
/** So much stays free between a name and what is next to it. */
const margin = 1;
/**
 * So far one can step aside for another, in units of the sky. Seen as a whole,
 * that is about a pixel.
 */
const aside = 0.6;
/** Stepping aside, two have room from a scale on that is this much smaller. */
const gain = 1.02;

type Node = {
  p: Point;
  /** How far it can still step aside. */
  left: number;
  symbol: Rect;
  /** Where its name would stand on each side, as seen from its middle. */
  names: Rect[];
  side: number;
  /** The sides its name can take, the best first. */
  sides: number[];
  /** How far its name reaches on any side. */
  reach: { x: number; y: number };
  near: Node[];
};
/** Where one stood and how far it could still step before it was moved. */
type Moved = { node: Node; p: Point; left: number };

/**
 * From which scale on `a`, fixed at `from`, and `b`, fixed at `to`, no longer
 * cover each other, however much closer one comes.
 */
function clearFrom(from: Point, a: Rect, to: Point, b: Rect) {
  const x = to.x - from.x,
    y = to.y - from.y;
  const left = a.left - b.right - margin,
    right = a.right - b.left + margin,
    top = a.top - b.bottom - margin,
    bottom = a.bottom - b.top + margin;
  // They overlap in both directions between these scales.
  let start = 0,
    end = Infinity;
  if (Math.abs(x) >= 1e-9) {
    start = Math.max(start, Math.min(left / x, right / x));
    end = Math.min(end, Math.max(left / x, right / x));
  } else if (left >= 0 || right <= 0) return 0;
  if (Math.abs(y) >= 1e-9) {
    start = Math.max(start, Math.min(top / y, bottom / y));
    end = Math.min(end, Math.max(top / y, bottom / y));
  } else if (top >= 0 || bottom <= 0) return 0;
  return end > start ? end : 0;
}

/**
 * What can cover each other of two, each with its name on one side. `between`
 * names the same three itself, because it runs millions of times.
 */
const parts = (a: Node, i: number, b: Node, j: number): [Rect, Rect][] => [
  [a.names[i], b.names[j]],
  [a.names[i], b.symbol],
  [a.symbol, b.names[j]],
];

/** From which scale on two symbols stand apart that are this far apart. */
const symbolsFrom = (a: Node, b: Node, apart: number) =>
  (a.symbol.right + b.symbol.right + margin) / apart;

/** From which scale on two have room beside each other, each on one side. */
function between(a: Node, i: number, b: Node, j: number) {
  const x = a.p.x - b.p.x,
    y = a.p.y - b.p.y;
  return Math.max(
    symbolsFrom(a, b, Math.sqrt(x * x + y * y)),
    clearFrom(a.p, a.names[i], b.p, b.names[j]),
    clearFrom(a.p, a.names[i], b.p, b.symbol),
    clearFrom(a.p, a.symbol, b.p, b.names[j]),
  );
}

/** Whether two can be in each other's way at this scale at all. */
const meet = (a: Node, b: Node, k: number, closer = 0) =>
  (Math.abs(a.p.x - b.p.x) - closer) * k < a.reach.x + b.reach.x &&
  (Math.abs(a.p.y - b.p.y) - closer) * k < a.reach.y + b.reach.y;

/** The steps by which `b` gets clear of `a` at this scale, the smallest first. */
function stepsFrom(a: Node, b: Node, k: number) {
  const x = b.p.x - a.p.x,
    y = b.p.y - a.p.y;
  // To either side, past the furthest of what is in the way there.
  let [left, right, up, down] = [0, 0, 0, 0];
  for (const [one, other] of [
    ...parts(a, a.side, b, b.side),
    [a.symbol, b.symbol],
  ]) {
    const lowX = (one.left - other.right - margin) / k - x,
      highX = (one.right - other.left + margin) / k - x,
      lowY = (one.top - other.bottom - margin) / k - y,
      highY = (one.bottom - other.top + margin) / k - y;
    if (lowX >= 0 || highX <= 0 || lowY >= 0 || highY <= 0) continue;
    left = Math.min(left, lowX);
    right = Math.max(right, highX);
    up = Math.min(up, lowY);
    down = Math.max(down, highY);
  }
  return [
    { x: left, y: 0 },
    { x: right, y: 0 },
    { x: 0, y: up },
    { x: 0, y: down },
  ].sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
}

/**
 * The scale from which on every institution has room for its symbol and name,
 * on which side its name stands, and where it stands itself. It holds for every
 * closer scale as well.
 */
export function closeUp(places: Map<string, Point>, bodies: Map<string, Body>) {
  const nodes = [...places].map(([id, { x, y }]): Node => {
    const { radius: r, width, height } = bodies.get(id)!;
    const names = spots({ x: 0, y: 0 }, r, width, height)
      .slice(0, sides.length)
      .map(([left, top]) => ({
        left,
        top,
        right: left + width,
        bottom: top + height,
      }));
    return {
      p: { x, y },
      left: aside,
      symbol: { left: -r, right: r, top: -r, bottom: r },
      names,
      side: sides[0],
      sides: sides.filter(
        (i) => Math.max(-names[i].left, names[i].right) <= widest,
      ),
      reach: {
        x: Math.max(...names.map((n) => Math.max(-n.left, n.right))) + margin,
        y: Math.max(...names.map((n) => Math.max(-n.top, n.bottom))) + margin,
      },
      near: [],
    };
  });
  let k = 1e-3;
  // However far they step aside, no smaller scale is enough for all symbols.
  nodes.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = nodes[j];
      const x = a.p.x - b.p.x,
        y = a.p.y - b.p.y;
      const apart = Math.sqrt(x * x + y * y);
      k = Math.max(k, symbolsFrom(a, b, apart + 2 * aside));
    }
  });
  // Only those meet that can be this close at a scale that is already needed.
  nodes.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = nodes[j];
      if (!meet(a, b, k, 2 * aside)) continue;
      a.near.push(b);
      b.near.push(a);
    }
  });
  const need = (a: Node) => {
    let most = 0;
    for (const b of a.near)
      if (meet(a, b, most))
        most = Math.max(most, between(a, a.side, b, b.side));
    return most;
  };
  /**
   * Finds a side for a name on which it has room from before this scale on.
   * Names in its way move as well, and those in theirs.
   */
  const place = (
    a: Node,
    limit: number,
    moved: Map<Node, number>,
    deep: number,
  ): boolean => {
    const before = new Map(moved);
    const from = a.side;
    for (const i of a.sides) {
      const inWay: Node[] = [];
      const free = a.near.every((b) => {
        if (!meet(a, b, limit) || between(a, i, b, b.side) < limit) return true;
        inWay.push(b);
        return inWay.length <= deep && !moved.has(b);
      });
      if (!free) continue;
      a.side = i;
      moved.set(a, from);
      if (inWay.every((b) => !moved.has(b) && place(b, limit, moved, deep - 1)))
        return true;
      for (const [node, side] of moved)
        if (!before.has(node)) {
          node.side = side;
          moved.delete(node);
        }
    }
    return false;
  };
  /** Undoes all steps aside but the first so many. */
  const putBack = (moved: Moved[], keep: number) => {
    while (moved.length > keep) {
      const { node, ...was } = moved.pop()!;
      Object.assign(node, was);
    }
  };
  /**
   * Moves `b` out of the way of `a`, so that they have room from this scale on.
   * Whoever is in its way there moves on as well. Those moved are noted with
   * where they stood.
   */
  const shove = (
    a: Node,
    b: Node,
    limit: number,
    moved: Moved[],
    deep: number,
  ): boolean => {
    const { p, left } = b;
    const mark = moved.length;
    for (const step of stepsFrom(a, b, limit / 1.0001)) {
      const way = Math.hypot(step.x, step.y);
      if (!way || way > left) continue;
      moved.push({ node: b, p, left });
      b.p = { x: p.x + step.x, y: p.y + step.y };
      b.left = left - way;
      // Whoever was in the way before, no less, does not count.
      const inWay = b.near.filter((c) => {
        if (!meet(b, c, limit)) return false;
        const k = between(b, b.side, c, c.side);
        return k > limit && k > between({ ...b, p }, b.side, c, c.side);
      });
      if (
        between(a, a.side, b, b.side) <= limit &&
        inWay.length <= deep &&
        inWay.every((c) => shove(b, c, limit, moved, deep - 1))
      )
        return true;
      putBack(moved, mark);
    }
    return false;
  };
  // Whoever is the last to find room looks for a better side or parts from who
  // is in the way, until that helps no more.
  const needs = new Map(nodes.map((n) => [n, need(n)]));
  for (;;) {
    let last: Node | undefined;
    let most = k;
    for (const [node, own] of needs) if (own > most) [last, most] = [node, own];
    if (!last) break;
    const moved = new Map<Node, number>();
    if (!place(last, most, moved, 3)) {
      const { side } = last;
      const parted: Moved[] = [];
      const clear = last.near.every(
        (b) =>
          between(last, side, b, b.side) < most ||
          shove(last, b, most / gain, parted, 2) ||
          shove(b, last, most / gain, parted, 2),
      );
      if (!clear) {
        putBack(parted, 0);
        k = most;
        break;
      }
      for (const { node } of parted) moved.set(node, node.side);
    }
    for (const node of new Set(
      [...moved.keys()].flatMap((n) => [n, ...n.near]),
    ))
      needs.set(node, need(node));
  }
  const ids = [...places.keys()];
  if (
    typeof window !== "undefined" &&
    Reflect.get(window, "__atlasDiagnosticClosest")
  ) {
    const idOf = new Map(nodes.map((n, i) => [n, ids[i]]));
    const limiting = nodes
      .flatMap((a) =>
        a.near
          .map((b) => ({
            a: idOf.get(a)!,
            b: idOf.get(b)!,
            scale: between(a, a.side, b, b.side),
            aBody: bodies.get(idOf.get(a)!),
            bBody: bodies.get(idOf.get(b)!),
            aSide: a.side,
            bSide: b.side,
            aPosition: a.p,
            bPosition: b.p,
          }))
          .filter((pair) => pair.a < pair.b),
      )
      .sort((a, b) => b.scale - a.scale)
      .slice(0, 8);
    console.log(
      "ATLAS_CLOSEUP_LIMIT " +
        JSON.stringify({ count: ids.length, k, limiting }),
    );
  }
  return {
    k,
    sides: new Map(nodes.map((n, i) => [ids[i], n.side])),
    places: new Map(nodes.map((n, i) => [ids[i], n.p])),
  };
}
