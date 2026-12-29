import type { Rect } from "./point.ts";
import {
  figurePlace,
  nameBox,
  within,
  type Side,
  type WayLayout,
} from "./way-layout.ts";
type Node = { id: string; radius: number; width: number; height: number };
type Edge = { from: string; to: string; figure?: number };
type Area = { width: number; height: number; down: boolean };
type Position = { x: number; y: number; side: Side };
/** The current alternate search cannot resolve four or more peers each
 * linked to the same two owners and the same holding. Leave those ways to
 * the stable solver rather than spending another fruitless search (#192).
 * This is a dispatch condition, not a proof that the geometry cannot fit. */
export function sharedThreeHubFan(edges: readonly Edge[]) {
  const incoming = new Map<string, Set<string>>();
  const outgoing = new Map<string, Set<string>>();
  for (const { from, to } of edges) {
    if (!incoming.has(to)) incoming.set(to, new Set());
    if (!outgoing.has(from)) outgoing.set(from, new Set());
    incoming.get(to)!.add(from);
    outgoing.get(from)!.add(to);
  }
  const groups = new Map<string, number>();
  for (const [id, owners] of incoming) {
    const holdings = outgoing.get(id);
    if (owners.size !== 2 || holdings?.size !== 1) continue;
    if (new Set([...owners, ...holdings]).size !== 3) continue;
    const key = JSON.stringify([[...owners].sort(), [...holdings].sort()]);
    const count = (groups.get(key) ?? 0) + 1;
    if (count >= 4) return true;
    groups.set(key, count);
  }
  return false;
}

// An alternative ordering for dense ways. The search uses screen pixels, so
// symbols and names do not shrink. Its result is only offered if constrained
// by the caller's independent geometry oracle.
const depth = (a: Rect, b: Rect, g = 0) =>
  Math.min(
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  ) + g;
const box = (x: number, y: number, w: number, h: number) => ({
  left: x - w / 2,
  right: x + w / 2,
  top: y - h / 2,
  bottom: y + h / 2,
});
const overlap = (a: Rect, b: Rect) => Math.max(0, depth(a, b, 1));
export function denseWay(
  nodes: Node[],
  edges: Edge[],
  area: Area,
  seedLayout: WayLayout,
): WayLayout["places"] | undefined {
  const { width: W, height: H, down } = area;
  // Figure placement checks every line against up to nine candidate positions.
  // Limit that work, not milliseconds, so the same graph always stops at the
  // same point, even when many lines make each scoring pass expensive.
  const workPerScore =
    nodes.length ** 2 + edges.length * nodes.length + 9 * edges.length ** 2;
  const initialPasses = 6000;
  // A fixed estimate of work (~11.8m pair units), not a precise count of
  // operations: each figure slot can check several occupied boxes.
  const operationBudget = initialPasses * 1971;
  const max = Math.floor(operationBudget / workPerScore);
  let seed = 12345678;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const links = edges.map((e) => ({
    ...e,
    f: index.get(e.from)!,
    t: index.get(e.to)!,
  }));
  const prev = seedLayout;
  const ps = [...prev.places.values()];
  const mid = {
    x: (Math.min(...ps.map((p) => p.x)) + Math.max(...ps.map((p) => p.x))) / 2,
    y: (Math.min(...ps.map((p) => p.y)) + Math.max(...ps.map((p) => p.y))) / 2,
  };
  let positions = nodes.map((n) => {
    const p = prev.places.get(n.id)!;
    return {
      x: (p.x - mid.x) * prev.zoom,
      y: (p.y - mid.y) * prev.zoom,
      side: p.side,
    };
  });
  const copy = (p: Position[]) => p.map((x) => ({ ...x }));
  function crossings(p: Position[]) {
    const turn = (a: Position, b: Position, c: Position) =>
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    let count = 0;
    for (let j = 0; j < links.length; j++) {
      const e = links[j];
      for (let k = j + 1; k < links.length; k++) {
        const o = links[k];
        if (new Set([e.f, e.t, o.f, o.t]).size < 4) continue;
        const [a, b, c, d] = [p[e.f], p[e.t], p[o.f], p[o.t]];
        if (
          turn(a, b, c) * turn(a, b, d) < 0 &&
          turn(c, d, a) * turn(c, d, b) < 0
        )
          count++;
      }
    }
    return count;
  }
  const maxCrossings = crossings(positions);
  const coveredEnds = (p: Position[]) =>
    links.reduce(
      (sum, e) =>
        sum +
        [e.f, e.t].reduce(
          (a, i) =>
            a +
            within(
              p[e.f],
              p[e.t],
              nameBox(
                p[i],
                p[i].side,
                nodes[i].radius,
                nodes[i].width,
                nodes[i].height,
              ),
            ),
          0,
        ),
      0,
    );
  const maxCoveredEnds = coveredEnds(positions);
  let endWeight = 20;
  const goal = () => maxCrossings * 2 + endWeight * maxCoveredEnds;
  function cost(p: Position[]) {
    const signs = p.map((q, i) =>
        box(q.x, q.y, nodes[i].radius * 2, nodes[i].radius * 2),
      ),
      names = p.map((q, i) =>
        nameBox(q, q.side, nodes[i].radius, nodes[i].width, nodes[i].height),
      );
    const boxes = signs.concat(names);
    let val = 0;
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i];
      val +=
        50 *
        (Math.max(0, a.right - W / 2 + 6) +
          Math.max(0, -W / 2 + 6 - a.left) +
          Math.max(0, a.bottom - H / 2 + 6) +
          Math.max(0, -H / 2 + 6 - a.top));
      for (let j = i + 1; j < boxes.length; j++) {
        if (i % nodes.length === j % nodes.length) continue;
        const dep = overlap(a, boxes[j]);
        if (dep) val += 100 + dep * 30;
      }
    }
    for (const { f, t } of links) {
      const a = p[f],
        b = p[t];
      const forward = down ? b.y - a.y : b.x - a.x;
      if (forward < 8) val += 200 + (8 - forward) * 30;
      const seen =
        Math.hypot(a.x - b.x, a.y - b.y) - nodes[f].radius - nodes[t].radius;
      if (seen < 26) val += 200 + (26 - seen) * 12;
      for (let i = 0; i < p.length; i++) {
        if (i === f || i === t) continue;
        for (const b0 of [signs[i], names[i]]) {
          const hit = within(a, b, b0, 1);
          if (hit) val += 100 + 500 * hit;
        }
      }
    }
    val += crossings(p) * 2 + endWeight * coveredEnds(p);
    const taken = [...boxes];
    const sorted = [...links].sort(
      (a, b) =>
        Math.hypot(p[a.f].x - p[a.t].x, p[a.f].y - p[a.t].y) -
        Math.hypot(p[b.f].x - p[b.t].x, p[b.f].y - p[b.t].y),
    );
    for (const e of sorted) {
      if (!e.figure) continue;
      const a = p[e.f],
        b = p[e.t];
      let best = Infinity,
        chosen: Rect | undefined;
      figurePlace(a, b, e.figure, (r) => {
        let bad = 0;
        for (const k of taken) bad += overlap(k, r) * 12;
        for (const o of links)
          if (o !== e) {
            const hit = within(p[o.f], p[o.t], r);
            if (hit) bad += 20 + 100 * hit;
          }
        if (bad < best) {
          best = bad;
          chosen = r;
        }
        return !bad;
      });
      if (best) val += 100 + best;
      else if (chosen) taken.push(chosen);
    }
    return val;
  }
  let score = cost(positions),
    best = score,
    bestP = copy(positions);
  const acceptable = (p: Position[], score: number) =>
    score <= goal() &&
    crossings(p) <= maxCrossings &&
    coveredEnds(p) <= maxCoveredEnds &&
    score - crossings(p) * 2 - endWeight * coveredEnds(p) < 1e-8;
  let accepted: Position[] | undefined = acceptable(positions, score)
    ? copy(positions)
    : undefined;
  for (let i = 0; i < max && !accepted; i++) {
    if (i === initialPasses) {
      endWeight = 100;
      positions = copy(bestP);
      score = cost(positions);
      best = score;
    }
    const idx = (rand() * positions.length) | 0,
      q = positions[idx],
      old = { ...q };
    const phase = (i % 3000) / 3000,
      scale = i >= initialPasses ? (i % 2 ? 7 : 22) : phase < 0.5 ? 18 : 7,
      temperature =
        i >= initialPasses ? 4 * (1 - phase) + 1 : 80 * (1 - phase) + 1;
    if (rand() < 0.24) q.side = ((rand() * 4) | 0) as Side;
    else {
      q.x += (rand() - 0.5) * scale * 2;
      q.y += (rand() - 0.5) * scale * 2;
    }
    const next = cost(positions);
    if (next <= score || rand() < Math.exp((score - next) / temperature)) {
      score = next;
      if (acceptable(positions, next)) accepted = copy(positions);
      if (next < best) {
        best = next;
        bestP = copy(positions);
      }
    } else Object.assign(q, old);
    if (i % 3000 === 2999) {
      positions = copy(bestP);
      score = best;
    }
  }
  if (!accepted) return undefined;
  return new Map(
    nodes
      .map((n, i): [string, Position] => [n.id, accepted[i]])
      .sort(([, u], [, v]) => (down ? u.y - v.y : u.x - v.x)),
  );
}
