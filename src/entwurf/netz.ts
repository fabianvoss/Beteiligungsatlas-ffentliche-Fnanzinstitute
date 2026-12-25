// Das Netz um eine Auswahl: Jede Institution steht genau einmal, die Nachbarn
// auf dem geteilten Kreis, alles Weitere außerhalb davon, von ihnen aus nach
// außen. So lässt es sich durch Verschieben erkunden. Kommt dabei eine andere
// in die Mitte, ordnet sich das Netz um sie (`regroup`).
import type { Point } from "../layout.ts";
import type { Room } from "./formen.ts";
import { makeRoom, type Extent } from "./platz.ts";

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
  const free = ids.filter((id) => id !== focus && !members.has(id));
  const clear = (p: Point) => {
    const inside = Math.hypot(p.x / a, p.y / b);
    if (inside >= 1) return;
    if (!inside) p.y = b;
    else {
      p.x /= inside;
      p.y /= inside;
    }
  };
  const rounds = 90;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const id of free) {
      const up = parent.get(id);
      if (!up) continue;
      const p = places.get(id)!,
        q = places.get(up)!;
      const length = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      const rest = 110 + Math.min(140, (weight.get(id) ?? 0) * 8);
      if (length <= rest) continue;
      const pull = ((length - rest) / length) * 0.12 * heat;
      p.x += (q.x - p.x) * pull;
      p.y += (q.y - p.y) * pull;
    }
    const cells = new Map<number, string[]>();
    for (const id of ids) {
      const p = places.get(id)!;
      const column = Math.floor(p.x / spacing),
        row = Math.floor(p.y / spacing);
      const moves = id !== focus && !members.has(id);
      for (let cx = column - 1; cx <= column + 1; cx++)
        for (let cy = row - 1; cy <= row + 1; cy++)
          for (const other of cells.get(cx * 100003 + cy) ?? []) {
            const q = places.get(other)!;
            const still = other === focus || members.has(other);
            if (!moves && still) continue;
            let x = p.x - q.x,
              y = p.y - q.y;
            let length = Math.hypot(x, y);
            if (length >= spacing) continue;
            if (!length) [x, y, length] = [0.7, 0.7, 1];
            const push =
              ((spacing - length) / length) * (moves && !still ? 0.5 : 1);
            if (moves) {
              p.x += x * push;
              p.y += y * push;
            }
            if (!still) {
              q.x -= x * push;
              q.y -= y * push;
            }
          }
      const key = column * 100003 + row;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push(id);
    }
    for (const id of free) clear(places.get(id)!);
  }
  // Every one has room for its name. Around the neighbors more, theirs stand
  // beside them.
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
 * The net around another institution, out of the net as it stands: its
 * partners take their places around it, the others move out of the middle and
 * otherwise stay where they are.
 */
export function regroup(
  before: Map<string, Point>,
  focus: string,
  members: Map<string, Point>,
  space: Room,
  /** Pixels on the screen for one of the net. */
  zoom: number,
  extent: (id: string) => Extent,
) {
  // Farther out than any partner in every direction, not only off the ellipse.
  const a = Math.max(space.a + 96 / zoom, space.b + 60 / zoom),
    b = Math.max(space.b + 84 / zoom, space.a + 40 / zoom);
  const centre = before.get(focus)!;
  const places = new Map<string, Point>();
  // Only near the middle can anyone come to stand in another's way.
  const near = new Map<string, Point>();
  for (const [id, p] of before) {
    let place = members.get(id) ?? { x: p.x - centre.x, y: p.y - centre.y };
    if (id === focus) place = { x: 0, y: 0 };
    else if (!members.has(id)) {
      // Outward like ripples, which keeps them as far apart as they were: a
      // bare push to the edge would pile them up there.
      const r = Math.hypot(place.x / a, place.y / b);
      const out = Math.hypot(1, r) / (r || 1);
      place = r ? { x: place.x * out, y: place.y * out } : { x: 0, y: b + 1 };
    }
    places.set(id, place);
    if (Math.hypot(place.x / a, place.y / b) < 2) near.set(id, place);
  }
  const clear = (p: Point) => {
    const inside = Math.hypot(p.x / a, p.y / b);
    if (inside >= 1 || !inside) return;
    p.x /= inside;
    p.y /= inside;
  };
  const pinned = new Set([focus, ...members.keys()]);
  makeRoom(
    near,
    (id) => (pinned.has(id) ? { half: 70, top: 30, bottom: 60 } : extent(id)),
    pinned,
    clear,
    40,
  );
  return places;
}
