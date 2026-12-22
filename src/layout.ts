import type { Graph } from "./atlas.ts";
export type Point = { x: number; y: number };
const origin = { x: 0, y: 0 };

function ring(
  ids: string[],
  center: Point,
  radius: number,
  positions: Map<string, Point>,
) {
  ids.forEach((id, i) => {
    const angle =
      2 * Math.PI * ((i + 0.5) / ids.length - 0.25) +
      (ids.length === 2 ? Math.PI / 4 : 0);
    positions.set(id, {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    });
  });
}

// Use undirected adjacency for navigation only. The original edges retain their direction.
export function layout(graph: Graph) {
  const neighbors = new Map(
    graph.institutions.map(({ id }) => [id, new Set<string>()]),
  );
  for (const { source, target } of graph.relationships) {
    neighbors.get(source)!.add(target);
    neighbors.get(target)!.add(source);
  }
  const ids = [...neighbors.keys()].sort(
    (a, b) => neighbors.get(b)!.size - neighbors.get(a)!.size,
  );
  const seen = new Set<string>();
  const components = [];
  for (const root of ids) {
    if (seen.has(root)) continue;
    const points = new Map([[root, origin]]);
    seen.add(root);
    let layer = [root];
    let radius = 0;
    while (layer.length) {
      const next = [];
      for (const id of layer) {
        for (const neighbor of neighbors.get(id)!) {
          if (seen.has(neighbor)) continue;
          seen.add(neighbor);
          next.push(neighbor);
        }
      }
      if (!next.length) break;
      radius = Math.max(radius + 1, next.length / 8);
      ring(next, origin, radius, points);
      layer = next;
    }
    components.push({ points, radius });
  }

  // Space separate components along a golden-angle spiral without
  // creating connections between them. The largest hub stays central.
  const spacing = 1.65 * Math.max(1, ...components.map((c) => c.radius));
  const positions = new Map<string, Point>();
  let extent = 1;
  components.forEach(({ points, radius }, i) => {
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const distance = Math.sqrt(i) * spacing;
    const x = Math.cos(angle) * distance,
      y = Math.sin(angle) * distance;
    extent = Math.max(extent, Math.abs(x) + radius, Math.abs(y) + radius);
    for (const [id, p] of points) positions.set(id, { x: x + p.x, y: y + p.y });
  });
  return { positions, neighbors, extent };
}

export function neighborhood(base: ReturnType<typeof layout>, focus?: string) {
  if (!focus) return base;
  const positions = new Map(base.positions);
  const center = positions.get(focus)!;
  const angle = (id: string) => {
    const p = positions.get(id)!;
    return Math.atan2(p.y - center.y, p.x - center.x);
  };
  const ids = [...base.neighbors.get(focus)!].sort(
    (a, b) => angle(a) - angle(b),
  );
  const extent = Math.max(1, ids.length / 8);
  if (ids.length === 1) {
    const direction = angle(ids[0]);
    positions.set(ids[0], {
      x: center.x + 0.9 * Math.cos(direction),
      y: center.y + 0.9 * Math.sin(direction),
    });
  } else {
    // Preserve circular order, starting at the top, so a change of focus
    // doesn't unnecessarily swap the two sides of the network.
    const start = ids.findIndex((id) => angle(id) >= -Math.PI / 2);
    if (start > 0) ids.push(...ids.splice(0, start));
    if (ids.length === 2) {
      // Leave space between the two neighbors and the center for the
      // relationship between them. An opposite pair would hide that link.
      ids.forEach((id, i) => {
        const angle = Math.PI / 4 + i * (Math.PI / 2);
        positions.set(id, {
          x: center.x + extent * Math.cos(angle),
          y: center.y + extent * Math.sin(angle),
        });
      });
    } else {
      ring(ids, center, extent, positions);
    }
  }
  // Keep the new neighborhood clear. Only move a background institution
  // if it would otherwise obscure a direct neighbor.
  const neighbors = base.neighbors.get(focus)!;
  const nearby = [...positions.keys()].filter((id) => {
    const p = positions.get(id)!;
    return Math.hypot(p.x - center.x, p.y - center.y) < extent + 2;
  });
  const overlaps = (a: Point, b: Point) =>
    Math.hypot(a.x - b.x, a.y - b.y) < 0.48;
  for (const id of nearby) {
    if (id === focus || neighbors.has(id)) continue;
    const point = positions.get(id)!;
    if (!ids.some((n) => overlaps(point, positions.get(n)!))) continue;
    const direction = angle(id);
    for (let i = 1; ; i++) {
      const delta = Math.ceil(i / 2) * 0.5 * (i % 2 ? 1 : -1);
      const candidate = {
        x: point.x + Math.cos(direction) * delta,
        y: point.y + Math.sin(direction) * delta,
      };
      if ([...positions.values()].some((p) => overlaps(candidate, p))) continue;
      positions.set(id, candidate);
      break;
    }
  }
  return { positions, extent };
}
