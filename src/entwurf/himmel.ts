// Der Sternenhimmel: Wer nur eine Verbindung hat, kreist dicht um seine
// Institution. Zwischen diesen Systemen bleibt Platz. Die Lage folgt allein den
// Verbindungen.
import type { Graph } from "../atlas.ts";
import { layout, type Point } from "../layout.ts";

export type Sky = {
  positions: Map<string, Point>;
  neighbors: Map<string, Set<string>>;
  box: { left: number; right: number; top: number; bottom: number };
};

/** Room between two systems. */
const gap = 0.7;

export function sky(graph: Graph, aspect: number): Sky {
  const base = layout(graph);
  const { neighbors } = base;
  const degree = (id: string) => neighbors.get(id)!.size;
  const moons = new Map<string, string[]>();
  const cores: string[] = [];
  for (const { id } of graph.institutions) {
    const only = degree(id) === 1 ? [...neighbors.get(id)!][0] : undefined;
    // Of a pair on its own, the first is the sun.
    if (only && (degree(only) > 1 || only < id))
      (moons.get(only) ?? moons.set(only, []).get(only)!).push(id);
    else cores.push(id);
  }
  /** The places around a sun, ring by ring, and the radius of the system. */
  const orbits = new Map(
    cores.map((id) => {
      const list = moons.get(id) ?? [];
      const places: Point[] = [];
      let radius = 0.36 + Math.min(0.2, list.length * 0.012);
      for (let done = 0; done < list.length;) {
        const room = Math.floor((2 * Math.PI * radius) / 0.3);
        const here = Math.min(room, list.length - done);
        for (let i = 0; i < here; i++) {
          const angle = (2 * Math.PI * (i + (done ? 0.5 : 0))) / here - 1.2;
          places.push({
            x: radius * Math.cos(angle),
            y: radius * Math.sin(angle),
          });
        }
        done += here;
        radius += 0.28;
      }
      const outer = places.length
        ? Math.hypot(places.at(-1)!.x, places.at(-1)!.y)
        : 0.08;
      return [id, { places, radius: outer + 0.06 }];
    }),
  );
  // Start from the arrangement of the map and let the systems make room.
  const nodes = cores.map((id) => {
    const p = base.positions.get(id)!;
    return {
      id,
      x: p.x * 1.1 * Math.sqrt(aspect),
      y: (p.y * 1.1) / Math.sqrt(aspect),
      r: orbits.get(id)!.radius,
    };
  });
  const index = new Map(nodes.map((n) => [n.id, n]));
  const springs = nodes.flatMap((a) =>
    [...neighbors.get(a.id)!]
      .filter((id) => id > a.id && index.has(id))
      .map((id) => [a, index.get(id)!] as const),
  );
  const rounds = 260;
  const reach = Math.max(...nodes.map((n) => n.r)) * 2 + gap;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const [a, b] of springs) {
      const x = b.x - a.x,
        y = b.y - a.y;
      const length = Math.hypot(x, y) || 1;
      const rest = a.r + b.r + gap;
      if (length <= rest) continue;
      const pull =
        ((length - rest) / length) *
        (0.3 * heat) *
        (1 / Math.min(degree(a.id), degree(b.id)));
      a.x += (x * pull) / 2;
      a.y += (y * pull) / 2;
      b.x -= (x * pull) / 2;
      b.y -= (y * pull) / 2;
    }
    for (const n of nodes) {
      // Gravity, weaker along the longer side of the screen.
      n.x -= (n.x * 0.012 * heat) / aspect;
      n.y -= n.y * 0.012 * heat * aspect;
    }
    const cells = new Map<number, typeof nodes>();
    for (const b of nodes) {
      const column = Math.floor(b.x / reach),
        row = Math.floor(b.y / reach);
      for (let cx = column - 1; cx <= column + 1; cx++)
        for (let cy = row - 1; cy <= row + 1; cy++)
          for (const a of cells.get(cx * 100003 + cy) ?? []) {
            let x = b.x - a.x,
              y = b.y - a.y;
            let length = Math.hypot(x, y);
            const min = a.r + b.r + gap;
            if (length >= min) continue;
            if (!length) [x, y, length] = [0.01, 0.01, 0.014];
            const push = ((min - length) / length) * 0.5;
            // The larger system gives way less.
            const share = a.r / (a.r + b.r);
            a.x -= x * push * (1 - share);
            a.y -= y * push * (1 - share);
            b.x += x * push * share;
            b.y += y * push * share;
          }
      const key = column * 100003 + row;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push(b);
    }
  }
  const positions = new Map<string, Point>();
  for (const { id, x, y } of nodes) {
    positions.set(id, { x, y });
    const { places } = orbits.get(id)!;
    (moons.get(id) ?? []).sort().forEach((moon, i) => {
      positions.set(moon, { x: x + places[i].x, y: y + places[i].y });
    });
  }
  const xs = [...positions.values()].map((p) => p.x),
    ys = [...positions.values()].map((p) => p.y);
  return {
    positions,
    neighbors,
    box: {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    },
  };
}

/** The real institutions and invented ones on top, to see how the sky grows. */
export function inflate(graph: Graph, to = 1300): Graph {
  const institutions = [...graph.institutions];
  const relationships = [...graph.relationships];
  let number = 0;
  for (let copy = 1; institutions.length < to; copy++) {
    const ids = new Set(
      graph.institutions
        .slice(0, to - institutions.length)
        .map((n) => n.id + " " + copy),
    );
    for (const n of graph.institutions)
      if (ids.has(n.id + " " + copy))
        institutions.push({
          id: n.id + " " + copy,
          kind: n.kind,
          short: "Erfunden " + ++number,
        });
    graph.relationships.forEach((r, i) => {
      const source = r.source + " " + copy,
        target = r.target + " " + copy;
      if (!ids.has(source) || !ids.has(target)) return;
      relationships.push({
        ...r,
        id: r.id + " " + copy,
        source,
        // A few lead into the real net.
        target: i % 23 ? target : r.target,
      });
    });
  }
  return { institutions, relationships };
}
