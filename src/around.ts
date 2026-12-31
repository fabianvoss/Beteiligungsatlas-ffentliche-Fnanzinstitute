// The net around a selection: every institution stands exactly once, the
// neighbors on the divided circle and all others outside of it, outward from
// those they are connected with. So it can be explored by moving it.
import { off, type Point, type Rect } from "./point.ts";
import type { Room } from "./circle.ts";
import {
  closePairs,
  keepAll,
  makeRoom,
  spotsOf,
  type Extent,
} from "./spread.ts";

/** Room between two institutions that are not neighbors of the selection. */
const spacing = 66;

export function surroundingNet(
  ids: string[],
  neighbors: Map<string, Set<string>>,
  focus: string,
  members: Map<string, Point>,
  space: Room,
  sky: ReadonlyMap<string, Point>,
  extent: (id: string) => Extent,
) {
  const places = new Map<string, Point>([[focus, { x: 0, y: 0 }], ...members]);
  // The clear middle, in which only the selection and its neighbors stand.
  const a = space.a + 74,
    b = space.b + 62;
  const outward = (p: Point) => Math.atan2(p.y / b, p.x / a);

  // Breadth first from the neighbors: who is reached from whom.
  const parent = new Map<string, string>();
  const children = new Map<string, string[]>();
  const weight = new Map<string, number>();
  const queue = [...members.keys()];
  const reached = new Set([focus, ...queue]);
  for (let i = 0; i < queue.length; i++)
    for (const next of [...(neighbors.get(queue[i]) ?? [])].sort()) {
      if (reached.has(next)) continue;
      reached.add(next);
      parent.set(next, queue[i]);
      (
        children.get(queue[i]) ?? children.set(queue[i], []).get(queue[i])!
      ).push(next);
      queue.push(next);
    }
  for (const id of [...queue].reverse()) {
    const up = parent.get(id);
    if (up)
      weight.set(up, (weight.get(up) ?? 0) + 1 + (weight.get(id) ?? 0) * 0.5);
  }

  // Each one first stands behind the one it is reached from, in a fan.
  for (const id of queue) {
    const list = children.get(id);
    if (!list) continue;
    const from = places.get(id)!;
    const out = outward(from);
    list
      .sort((x, y) => (weight.get(y) ?? 0) - (weight.get(x) ?? 0))
      .forEach((child, i) => {
        const row = Math.floor(i / 7);
        const slot = i % 7;
        const angle =
          out + ((slot % 2 ? 1 : -1) * Math.ceil(slot / 2)) / 3.2 + row * 0.12;
        const radius =
          100 + row * 62 + Math.min(120, (weight.get(child) ?? 0) * 8);
        places.set(child, {
          x: from.x + radius * Math.cos(angle),
          y: from.y + radius * Math.sin(angle),
        });
      });
  }
  // What has no way to the selection lies far out, in its direction of the sky.
  const centre = sky.get(focus)!;
  const reach = Math.max(
    a,
    b,
    ...[...places.values()].map((p) => Math.hypot(p.x, p.y)),
  );
  let loose = 0;
  for (const id of ids) {
    if (places.has(id)) continue;
    const at = sky.get(id)!;
    const angle = Math.atan2(at.y - centre.y, at.x - centre.x);
    const radius = reach + 140 + (loose++ % 5) * spacing;
    places.set(id, {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
    });
  }

  // Make room between them and keep the middle clear.
  const clear = (p: Point) => {
    const inside = Math.sqrt((p.x / a) ** 2 + (p.y / b) ** 2);
    if (inside >= 1) return;
    if (!inside) p.y = b;
    else {
      p.x /= inside;
      p.y /= inside;
    }
  };
  const points = ids.map((id) => places.get(id)!);
  const held = Uint8Array.from(ids, (id) =>
    id === focus || members.has(id) ? 1 : 0,
  );
  // Who is held to whom, by their places in the list, and how loosely.
  const index = new Map(ids.map((id, i) => [id, i]));
  const ties = ids.flatMap((id, i) => {
    const up = parent.get(id);
    if (up === undefined) return [];
    const length = 110 + Math.min(140, (weight.get(id) ?? 0) * 8);
    return [{ i, up: index.get(up)!, rest: length }];
  });
  const spots = spotsOf(points);
  const { x, y } = spots;
  const pushApart = (a: number, b: number) => {
    if (held[a] && held[b]) return;
    let dx = x[b] - x[a],
      dy = y[b] - y[a];
    let length = Math.sqrt(dx * dx + dy * dy);
    if (length >= spacing) return;
    if (!length) [dx, dy, length] = [0.7, 0.7, 1];
    const push = ((spacing - length) / length) * (held[a] || held[b] ? 1 : 0.5);
    if (!held[b]) {
      x[b] += dx * push;
      y[b] += dy * push;
    }
    if (!held[a]) {
      x[a] -= dx * push;
      y[a] -= dy * push;
    }
  };
  // Skip the extra linear storage for small selections: even if all
  // held points coincide there are fewer than n/2 pairs to skip.
  const indexed = (members.size + 1) ** 2 > points.length;
  const rounds = 90;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const { i, up, rest } of ties) {
      const length = Math.hypot(x[i] - x[up], y[i] - y[up]) || 1;
      if (length <= rest) continue;
      const pull = ((length - rest) / length) * 0.12 * heat;
      x[i] += (x[up] - x[i]) * pull;
      y[i] += (y[up] - y[i]) * pull;
    }
    closePairs(spots, spacing, pushApart, indexed ? held : undefined);
    keepAll({ x, y, held }, clear);
  }
  // Every one has room for its name. Around the neighbors more, theirs stand
  // beside them.
  // They stand closer than that yet, so all of them first move outward, the
  // further the more there are. With too little of that, they take many rounds
  // to push each other outward.
  const apart = Math.max(1.6, ids.length / 450);
  points.forEach((p, i) => {
    if (held[i]) return;
    const inside = Math.hypot(x[i] / a, y[i] / b);
    const scale = (1 + (inside - 1) * apart) / inside;
    p.x = x[i] * scale;
    p.y = y[i] * scale;
  });
  const pinned = new Set([focus, ...members.keys()]);
  makeRoom(
    places,
    (id) => (pinned.has(id) ? { half: 70, top: 30, bottom: 60 } : extent(id)),
    pinned,
    clear,
  );
  return places;
}

/**
 * Whoever stands where a way leads steps aside, to the nearest place that is
 * free. All others stay where they are.
 */
export function stepAside(
  places: Map<string, Point>,
  /** Who stands on the way. */
  way: Set<string>,
  boxes: Rect[],
  lines: [Point, Point][],
  room: number,
) {
  const near = (p: Point) =>
    boxes.some(
      (b) =>
        p.x > b.left - room &&
        p.x < b.right + room &&
        p.y > b.top - room &&
        p.y < b.bottom + room,
    ) || lines.some(([a, b]) => off(p, a, b) < room);
  const cell = 40;
  const standing = new Map<string, Point[]>();
  const key = (x: number, y: number) =>
    Math.floor(x / cell) + " " + Math.floor(y / cell);
  const settle = (p: Point) => {
    const list = standing.get(key(p.x, p.y));
    if (list) list.push(p);
    else standing.set(key(p.x, p.y), [p]);
  };
  const beside = ({ x, y }: Point) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const o of standing.get(key(x + i * cell, y + j * cell)) ?? [])
          if (Math.hypot(o.x - x, o.y - y) < cell) return true;
    return false;
  };
  const found = new Map(places);
  const moving: string[] = [];
  for (const [id, p] of places)
    if (!way.has(id) && near(p)) moving.push(id);
    else settle(p);
  for (const id of moving) {
    const from = places.get(id)!;
    search: for (let reach = 12; ; reach += 12) {
      const steps = Math.max(8, Math.round(reach / 6));
      for (let i = 0; i < steps; i++) {
        const angle = (2 * Math.PI * i) / steps;
        const p = {
          x: from.x + reach * Math.cos(angle),
          y: from.y + reach * Math.sin(angle),
        };
        if (near(p) || beside(p)) continue;
        found.set(id, p);
        settle(p);
        break search;
      }
    }
  }
  return found;
}
