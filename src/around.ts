// The net around a selection: every institution stands exactly once, the
// neighbors on the divided circle and all others outside of it, outward from
// those they are connected with. So it can be explored by moving it.
import type { Point } from "./layout.ts";
import type { Room } from "./circle.ts";
import { makeRoom, type Extent } from "./spread.ts";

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
    const inside = Math.hypot(p.x / a, p.y / b);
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
    const cells = new Map<number, typeof list>();
    for (const b of list) {
      const { p } = b;
      const column = Math.floor(p.x / spacing),
        row = Math.floor(p.y / spacing);
      for (let cx = column - 1; cx <= column + 1; cx++)
        for (let cy = row - 1; cy <= row + 1; cy++)
          for (const a of cells.get(cx * 100003 + cy) ?? []) {
            if (a.held && b.held) continue;
            const q = a.p;
            let x = p.x - q.x,
              y = p.y - q.y;
            if (Math.abs(x) >= spacing || Math.abs(y) >= spacing) continue;
            let length = Math.hypot(x, y);
            if (length >= spacing) continue;
            if (!length) [x, y, length] = [0.7, 0.7, 1];
            const push =
              ((spacing - length) / length) * (a.held || b.held ? 1 : 0.5);
            if (!b.held) {
              p.x += x * push;
              p.y += y * push;
            }
            if (!a.held) {
              q.x -= x * push;
              q.y -= y * push;
            }
          }
      const key = column * 100003 + row;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push(b);
    }
    for (const { p, held } of list) if (!held) clear(p);
  }
  // Every one has room for its name. Around the neighbors more, theirs stand
  // beside them.
  // They stand closer than that yet, so all of them first move outward.
  for (const { p, held } of list) {
    if (held) continue;
    const inside = Math.hypot(p.x / a, p.y / b);
    const scale = (1 + (inside - 1) * 1.6) / inside;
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
