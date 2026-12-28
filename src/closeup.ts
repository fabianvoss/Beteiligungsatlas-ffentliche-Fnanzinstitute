// How close one has to come for every institution to have its symbol and name.
// Everything keeps its place on the way there, so all that can be chosen is the
// side of the symbol where a name stands.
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

/** So much stays free between a name and what is next to it. */
const margin = 1;

type Node = {
  p: Point;
  symbol: Rect;
  /** Where its name would stand on each side, as seen from its middle. */
  names: Rect[];
  side: number;
  near: Node[];
};

/**
 * From which scale on `a`, fixed at `from`, and `b`, fixed at `to`, no longer
 * cover each other, however much closer one comes.
 */
function clearFrom(from: Point, a: Rect, to: Point, b: Rect) {
  // They overlap in both directions between these scales.
  let start = 0,
    end = Infinity;
  for (const [way, low, high] of [
    [to.x - from.x, a.left - b.right, a.right - b.left],
    [to.y - from.y, a.top - b.bottom, a.bottom - b.top],
  ]) {
    const [l, h] = [low - margin, high + margin];
    if (Math.abs(way) < 1e-9) {
      if (l < 0 && h > 0) continue;
      return 0;
    }
    start = Math.max(start, Math.min(l / way, h / way));
    end = Math.min(end, Math.max(l / way, h / way));
  }
  return end > start ? end : 0;
}

/** From which scale on two have room beside each other, each on one side. */
function between(a: Node, i: number, b: Node, j: number) {
  return Math.max(
    clearFrom(a.p, a.names[i], b.p, b.names[j]),
    clearFrom(a.p, a.names[i], b.p, b.symbol),
    clearFrom(a.p, a.symbol, b.p, b.names[j]),
  );
}

/**
 * The scale from which on every institution has room for its symbol and name,
 * and on which side its name stands. It holds for every closer scale as well.
 */
export function closeUp(places: Map<string, Point>, bodies: Map<string, Body>) {
  const nodes = [...places].map(([id, p]): Node => {
    const { radius: r, width, height } = bodies.get(id)!;
    return {
      p,
      symbol: { left: -r, right: r, top: -r, bottom: r },
      names: spots({ x: 0, y: 0 }, r, width, height)
        .slice(0, sides.length)
        .map(([left, top]) => ({
          left,
          top,
          right: left + width,
          bottom: top + height,
        })),
      side: sides[0],
      near: [],
    };
  });
  let k = 1e-3;
  // No symbol covers another, whichever sides the names take.
  nodes.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = nodes[j];
      const apart = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y);
      k = Math.max(k, (a.symbol.right + b.symbol.right + margin) / apart);
    }
  });
  // Only those meet that are this close at a scale that is already needed.
  const reach = 2 * Math.max(0, ...nodes.flatMap((n) => n.names.map(farthest)));
  nodes.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = nodes[j];
      if (Math.abs(a.p.x - b.p.x) * k > reach) continue;
      if (Math.abs(a.p.y - b.p.y) * k > reach) continue;
      a.near.push(b);
      b.near.push(a);
    }
  });
  const need = (a: Node) =>
    Math.max(0, ...a.near.map((b) => between(a, a.side, b, b.side)));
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
    for (const i of sides) {
      const inWay = a.near.filter((b) => between(a, i, b, b.side) >= limit);
      if (inWay.length > deep || inWay.some((b) => moved.has(b))) continue;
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
  // Whoever is the last to find room looks for a better side, until that helps
  // no more.
  const needs = new Map(nodes.map((n) => [n, need(n)]));
  for (;;) {
    let last: Node | undefined;
    let most = k;
    for (const [node, own] of needs) if (own > most) [last, most] = [node, own];
    if (!last) break;
    const moved = new Map<Node, number>();
    if (!place(last, most, moved, 3)) {
      k = most;
      break;
    }
    for (const node of new Set(
      [...moved.keys()].flatMap((n) => [n, ...n.near]),
    ))
      needs.set(node, need(node));
  }
  const ids = [...places.keys()];
  return { k, sides: new Map(nodes.map((n, i) => [ids[i], n.side])) };
}
const farthest = (r: Rect) => Math.max(-r.left, r.right, -r.top, r.bottom);
