// The net around a selection: every institution stands exactly once, the
// neighbors on the divided circle and all others outside of it, outward from
// those they are connected with. So it can be explored by moving it.
import { off, type Point, type Rect } from "./point.ts";
import type { Room } from "./circle.ts";
import { closePairs, makeRoom, type Extent } from "./spread.ts";

/** Room between two institutions that are not neighbors of the selection. */
const spacing = 66;

export function surroundingNet(
  ids: string[],
  neighbors: Map<string, Set<string>>,
  focus: string,
  members: Map<string, Point>,
  space: Room,
  sky: Map<string, Point>,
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
  const list = ids.map((id) => ({
    p: places.get(id)!,
    up: parent.has(id) ? places.get(parent.get(id)!) : undefined,
    length: 110 + Math.min(140, (weight.get(id) ?? 0) * 8),
    held: id === focus || members.has(id),
  }));
  const rounds = 90;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const { p, up, length: rest } of list) {
      if (!up) continue;
      const length = Math.hypot(p.x - up.x, p.y - up.y) || 1;
      if (length <= rest) continue;
      const pull = ((length - rest) / length) * 0.12 * heat;
      p.x += (up.x - p.x) * pull;
      p.y += (up.y - p.y) * pull;
    }
    closePairs(list, spacing, (a, b) => {
      if (a.held && b.held) return;
      const { p } = b,
        q = a.p;
      let x = p.x - q.x,
        y = p.y - q.y;
      let length = Math.sqrt(x * x + y * y);
      if (length >= spacing) return;
      if (!length) [x, y, length] = [0.7, 0.7, 1];
      const push = ((spacing - length) / length) * (a.held || b.held ? 1 : 0.5);
      if (!b.held) {
        p.x += x * push;
        p.y += y * push;
      }
      if (!a.held) {
        q.x -= x * push;
        q.y -= y * push;
      }
    });
    for (const { p, held } of list) if (!held) clear(p);
  }
  // Every one has room for its name. Around the neighbors more, theirs stand
  // beside them.
  // They stand closer than that yet, so all of them first move outward, the
  // further the more there are.
  const apart = Math.max(1.6, ids.length / 600);
  for (const { p, held } of list) {
    if (held) continue;
    const inside = Math.hypot(p.x / a, p.y / b);
    const scale = (1 + (inside - 1) * apart) / inside;
    p.x *= scale;
    p.y *= scale;
  }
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
