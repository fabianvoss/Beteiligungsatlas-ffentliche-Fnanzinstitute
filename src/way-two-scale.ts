// A branched way can be laid out at two scales: on opening all stations and
// steps stay accessible; nearer, the full names and figures have room.
import type { Rect } from "./point.ts";
import {
  nameBox,
  within,
  figurePlace,
  type Side,
  type WayLayout,
} from "./way-layout.ts";

type Node = { id: string; radius: number; width: number; height: number };
type Edge = { from: string; to: string; figure?: number };
type Position = { x: number; y: number; side: Side };
type Area = { width: number; height: number; down: boolean };
const box = (x: number, y: number, w: number, h: number): Rect => ({
  left: x - w / 2,
  right: x + w / 2,
  top: y - h / 2,
  bottom: y + h / 2,
});
const overlap = (a: Rect, b: Rect) =>
  Math.max(
    0,
    Math.min(
      Math.min(a.right, b.right) - Math.max(a.left, b.left),
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
    ) + 1,
  );
const turn = (a: Position, b: Position, c: Position) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** A bounded two-scale search for a shared fan on an upright screen. The
 * original layout is not edited, and the caller validates the result. */
export function twoScaleWay(
  nodes: Node[],
  edges: Edge[],
  area: Area,
  old: WayLayout,
  measure: (places: WayLayout["places"]) => WayLayout,
): WayLayout["places"] | undefined | null {
  const { width: W, height: H } = area;
  if (!area.down) return null;
  const ids = new Map(nodes.map((n, i) => [n.id, i]));
  const links = edges.map((e) => ({
    ...e,
    f: ids.get(e.from)!,
    t: ids.get(e.to)!,
  }));
  const same = new Map<string, number[]>();
  for (let i = 0; i < nodes.length; i++) {
    const incoming = links
      .filter((e) => e.t === i)
      .map((e) => e.f)
      .sort();
    const outgoing = links
      .filter((e) => e.f === i)
      .map((e) => e.t)
      .sort();
    if (incoming.length !== 1 || outgoing.length !== 1) continue;
    const key = JSON.stringify([incoming, outgoing]);
    const group = same.get(key) ?? [];
    group.push(i);
    same.set(key, group);
  }
  const group = [...same.values()].find((g) => g.length >= 4);
  if (!group) return null;
  const prev = nodes.map((n) => old.places.get(n.id)!);
  const layout = (p: Position[]) =>
    new Map(
      nodes
        .map((n, i) => [n.id, p[i]] as const)
        .sort(([, a], [, b]) => a.y - b.y),
    );
  // Start with the shared fan's peers on staggered arcs between the terminals,
  // ordered by the size of their names. Other levels retain their order.
  const levels = [...new Set(prev.map((p) => p.y))].sort((a, b) => a - b);
  let positions = prev.map((p) => ({ ...p }));
  for (const [l, y] of levels.entries()) {
    const row = prev
      .map((_, i) => i)
      .filter((i) => prev[i].y === y)
      .sort((a, b) => prev[a].x - prev[b].x);
    for (const [j, i] of row.entries()) {
      const x = row.length === 1 ? 0 : (j / (row.length - 1) - 0.5) * W * 0.585;
      positions[i] = {
        x,
        y:
          (l / Math.max(1, levels.length - 1) - 0.5) * H * 0.795 +
          (j % 2 ? 10 : -10),
        side: x < 0 ? 1 : 0,
      };
    }
  }
  const root = links.find((e) => e.t === group[0])!.f,
    holding = links.find((e) => e.f === group[0])!.t;
  positions[root] = { x: W * 0.165, y: -H * 0.398, side: 0 };
  positions[holding] = { x: 0, y: H * 0.277, side: 2 };
  for (const e of links.filter((e) => e.f === holding))
    positions[e.t] = { x: W * 0.064, y: H * 0.434, side: 0 };
  group
    .sort((a, b) => nodes[b].height - nodes[a].height)
    .forEach((i, j) => {
      const row = Math.floor(j / 2),
        side = j % 2 ? -1 : 1;
      positions[i] = {
        x: side * (W * 0.369 - row * W * 0.074),
        y: -H * 0.135 + row * H * 0.15,
        side: row % 2 ? 3 : 2,
      };
    });
  positions = positions.map((p) => ({ ...p, x: p.x * 1.9, y: p.y * 1.9 }));
  const copy = (p: Position[]) => p.map((x) => ({ ...x }));
  const crosses = (p: Position[]) =>
    links.reduce(
      (n, e, i) =>
        n +
        links
          .slice(i + 1)
          .filter(
            (o) =>
              new Set([e.f, e.t, o.f, o.t]).size === 4 &&
              turn(p[e.f], p[e.t], p[o.f]) * turn(p[e.f], p[e.t], p[o.t]) < 0 &&
              turn(p[o.f], p[o.t], p[e.f]) * turn(p[o.f], p[o.t], p[e.t]) < 0,
          ).length,
      0,
    );
  const oldCross = crosses(prev);
  const opening = (p: Position[]) => {
    const m = measure(layout(p));
    return {
      z: m.zoom,
      q: p.map((v) => ({
        ...v,
        x: (v.x - m.middle.x) * m.zoom,
        y: (v.y - m.middle.y) * m.zoom,
      })),
    };
  };
  const coverage = (q: Position[]) =>
    links.reduce(
      (sum, e) =>
        sum +
        [e.f, e.t].reduce(
          (a, i) =>
            a +
            within(
              q[e.f],
              q[e.t],
              nameBox(
                q[i],
                q[i].side,
                nodes[i].radius,
                nodes[i].width,
                nodes[i].height,
              ),
            ),
          0,
        ),
      0,
    );
  const oldCoverage = coverage(
    prev.map((p) => ({
      ...p,
      x: (p.x - old.middle.x) * old.zoom,
      y: (p.y - old.middle.y) * old.zoom,
    })),
  );
  let useFigures = false;
  function cost(p: Position[]) {
    const { z, q } = opening(p);
    const signs = p.map((v, i) =>
      box(v.x, v.y, nodes[i].radius * 2, nodes[i].radius * 2),
    );
    const names = p.map((v, i) =>
      nameBox(v, v.side, nodes[i].radius, nodes[i].width, nodes[i].height),
    );
    const boxes = signs.concat(names),
      shown = q.map((v, i) =>
        box(v.x, v.y, nodes[i].radius * 2, nodes[i].radius * 2),
      );
    let val =
      Math.max(0, crosses(p) - oldCross) * 150 +
      1000 * Math.max(0, coverage(q) - oldCoverage);
    if (z < 0.44) val += 500 + 2000 * (0.44 - z);
    for (const [i, s] of shown.entries()) {
      val +=
        60 *
        (Math.max(0, s.right - W / 2 + 2) +
          Math.max(0, -W / 2 + 2 - s.left) +
          Math.max(0, s.bottom - H / 2 + 2) +
          Math.max(0, -H / 2 + 2 - s.top));
      for (const t of shown.slice(i + 1)) {
        const d = overlap(s, t);
        if (d) val += 100 + 50 * d;
      }
    }
    for (const [i, s] of boxes.entries()) {
      val +=
        50 *
        (Math.max(0, s.right - W + 6) +
          Math.max(0, -W + 6 - s.left) +
          Math.max(0, s.bottom - H + 6) +
          Math.max(0, -H + 6 - s.top));
      for (let j = i + 1; j < boxes.length; j++)
        if (i % nodes.length !== j % nodes.length) {
          const d = overlap(s, boxes[j]);
          if (d) val += 100 + 30 * d;
        }
    }
    for (const { f, t } of links) {
      const a = q[f],
        b = q[t],
        nearA = p[f],
        nearB = p[t];
      const seen =
        Math.hypot(a.x - b.x, a.y - b.y) - nodes[f].radius - nodes[t].radius;
      if (seen < 26) val += 100 + 20 * (26 - seen);
      if (b.y < a.y + 3) val += 100 + 20 * (a.y + 3 - b.y);
      if (nearB.y < nearA.y + 8) val += 200 + 30 * (nearA.y + 8 - nearB.y);
      for (let i = 0; i < p.length; i++)
        if (i !== f && i !== t) {
          const v = within(a, b, shown[i], 1);
          if (v) val += 100 + 500 * v;
          for (const s of [signs[i], names[i]]) {
            const v = within(nearA, nearB, s, 1);
            if (v) val += 100 + 500 * v;
          }
        }
    }
    if (!useFigures) return val;
    const taken = [...boxes];
    const length = (e: (typeof links)[number]) =>
      Math.hypot(p[e.f].x - p[e.t].x, p[e.f].y - p[e.t].y);
    for (const e of [...links].sort((a, b) => length(a) - length(b))) {
      if (!e.figure) continue;
      let best = Infinity,
        chosen: Rect | undefined;
      figurePlace(p[e.f], p[e.t], e.figure, (r) => {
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
  let seed = 12345678;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  let score = cost(positions),
    best = score,
    bestP = copy(positions);
  const limit = 6000; // deterministic bounded search; expensive figure scoring only after geometry
  for (let i = 0; i < limit; i++) {
    if (i === 5000) {
      positions = copy(bestP);
      useFigures = true;
      score = cost(positions);
      best = score;
    }
    const idx = (random() * positions.length) | 0,
      q = positions[idx],
      was = { ...q };
    const phase = (i % 3000) / 3000,
      scale = phase < 0.5 ? 35 : 13,
      temperature = 150 * (1 - phase) + 1;
    if (random() < 0.24) q.side = ((random() * 4) | 0) as Side;
    else {
      q.x += (random() - 0.5) * scale * 2;
      q.y += (random() - 0.5) * scale * 2;
    }
    const next = cost(positions);
    if (next <= score || random() < Math.exp((score - next) / temperature)) {
      score = next;
      if (next < best) {
        best = next;
        bestP = copy(positions);
      }
    } else Object.assign(q, was);
    if (i % 3000 === 2999) {
      positions = copy(bestP);
      score = best;
    }
    if (useFigures && best === 0) return layout(bestP);
  }
  return undefined;
}
