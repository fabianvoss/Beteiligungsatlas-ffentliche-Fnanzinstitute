import type { Graph } from "./atlas.ts";
export type Point = { x: number; y: number };
const origin = { x: 0, y: 0 };

function ring(
  ids: string[],
  center: Point,
  radius: number,
  positions: Map<string, Point>,
  /** The first place, in shares of the full circle. */
  start = -0.25,
) {
  ids.forEach((id, i) => {
    const angle = 2 * Math.PI * ((i + 0.5) / ids.length + start);
    positions.set(id, {
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    });
  });
}

// Closest two institutions may come, in layout units. It keeps their dots
// apart on the narrowest overview.
export const spacing = 0.45;
// Unconnected institutions stand a little wider so that a row stays tappable.
const loneSpacing = 0.6;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function spiral(i: number, step: number): Point {
  const radius = step * Math.sqrt(i);
  return {
    x: radius * Math.cos(i * goldenAngle),
    y: radius * Math.sin(i * goldenAngle),
  };
}

// Visits every pair closer than `reach`, and some a little farther apart,
// without comparing all points of a large atlas with each other.
function eachPair<P extends Point>(
  points: P[],
  reach: number,
  visit: (a: P, b: P, j: number) => void,
) {
  const cells = new Map<number, P[]>();
  points.forEach((b, j) => {
    const column = Math.floor(b.x / reach),
      row = Math.floor(b.y / reach);
    for (let x = column - 1; x <= column + 1; x++)
      for (let y = row - 1; y <= row + 1; y++)
        for (const a of cells.get(x * 100003 + y) ?? []) visit(a, b, j);
    const cell = cells.get(column * 100003 + row);
    if (cell) cell.push(b);
    else cells.set(column * 100003 + row, [b]);
  });
}

// Connected institutions attract each other like springs and all others
// repel. The start depends only on the graph itself, so the same data
// always yields the same arrangement.
function simulate(ids: string[], neighbors: Map<string, Set<string>>) {
  const degree = (id: string) => neighbors.get(id)!.size;
  // Start along a spiral, breadth first from the best connected, so that
  // neighbors begin close to each other.
  const order: string[] = [];
  const seen = new Set<string>();
  for (const root of [...ids].sort((a, b) => degree(b) - degree(a))) {
    if (seen.has(root)) continue;
    seen.add(root);
    for (let i = order.push(root) - 1; i < order.length; i++)
      for (const next of [...neighbors.get(order[i])!].sort(compare)) {
        if (seen.has(next)) continue;
        seen.add(next);
        order.push(next);
      }
  }
  const nodes = order.map((id, i) => ({
    id,
    degree: degree(id),
    ...spiral(i, 0.8),
    vx: 0,
    vy: 0,
  }));
  const index = new Map(order.map((id, i) => [id, i]));
  const springs = nodes.flatMap((a, i) =>
    [...neighbors.get(a.id)!].sort(compare).flatMap((id) => {
      const j = index.get(id)!;
      return j > i ? [[a, nodes[j]]] : [];
    }),
  );
  // Fewer rounds for large atlases keep the start quick. There, only nearby
  // institutions repel each other.
  const rounds = nodes.length > 400 ? 200 : 500;
  const reach = nodes.length > 1500 ? 3 : 1e9;
  for (let round = 0; round < rounds; round++) {
    const heat = (1 - round / rounds) ** 1.4 + 0.01;
    eachPair(nodes, reach, (a, b) => {
      const x = a.x - b.x,
        y = a.y - b.y;
      const push = Math.min(2, (0.18 * heat) / (x * x + y * y + 0.01));
      a.vx += x * push;
      a.vy += y * push;
      b.vx -= x * push;
      b.vy -= y * push;
    });
    for (const [a, b] of springs) {
      const x = b.x - a.x,
        y = b.y - a.y;
      const length = Math.hypot(x, y) || 1;
      // A hub barely moves toward a single partner, and two hubs pull each
      // other only loosely. This lets each cluster keep its own space.
      const pull =
        (((length - 1) / length) * 0.35 * heat) / Math.min(a.degree, b.degree);
      const share = a.degree / (a.degree + b.degree);
      a.vx += x * pull * (1 - share);
      a.vy += y * pull * (1 - share);
      b.vx -= x * pull * share;
      b.vy -= y * pull * share;
    }
    for (const node of nodes) {
      node.vx = (node.vx - node.x * 0.008 * heat) * 0.6;
      node.vy = (node.vy - node.y * 0.008 * heat) * 0.6;
      node.x += node.vx;
      node.y += node.vy;
    }
  }
  return nodes;
}

function separate(points: Point[]) {
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    eachPair(points, spacing, (a, b, j) => {
      let x = b.x - a.x,
        y = b.y - a.y;
      let length = Math.hypot(x, y);
      if (length >= spacing) return;
      if (!length) {
        ({ x, y } = spiral(j + 1, 0.01));
        length = Math.hypot(x, y);
      }
      const push = (spacing * 1.02 - length) / 2 / length;
      a.x -= x * push;
      a.y -= y * push;
      b.x += x * push;
      b.y += y * push;
      moved = true;
    });
    if (!moved) return;
  }
  // Crowded spots that are still left: move to the nearest free place.
  points.forEach((point, i) => {
    const home = { x: point.x, y: point.y };
    for (let k = 1; ; k++) {
      let free = true;
      for (let j = 0; j < i && free; j++)
        free =
          Math.hypot(points[j].x - point.x, points[j].y - point.y) >= spacing;
      if (free) return;
      const step = spiral(k, spacing / 3);
      point.x = home.x + step.x;
      point.y = home.y + step.y;
    }
  });
}

// Use undirected adjacency for navigation only. The original edges retain
// their direction. Positions lie within `extent` of the center, except when
// there are too many unconnected institutions to fit below the network.
export function layout(graph: Graph) {
  const neighbors = new Map(
    graph.institutions.map(({ id }) => [id, new Set<string>()]),
  );
  for (const { source, target } of graph.relationships) {
    neighbors.get(source)!.add(target);
    neighbors.get(target)!.add(source);
  }
  const ids = [...neighbors.keys()].sort(compare);
  const linked = ids.filter((id) => neighbors.get(id)!.size);
  const lone = ids.filter((id) => !neighbors.get(id)!.size);
  // The overview grows with the number of connected institutions only.
  // Unconnected ones must not shrink it.
  let extent = Math.max(1, Math.sqrt((linked.length || lone.length) / 6));
  const columns = Math.floor((2 * extent) / loneSpacing) + 1;
  const rows = Math.ceil(lone.length / columns);
  // Room for the unconnected institutions and their caption at the bottom.
  const top = -extent;
  const bottom = !lone.length
    ? extent
    : Math.max(0, extent * 0.9 - 0.8 - (rows - 1) * loneSpacing);
  const positions = new Map<string, Point>();
  let floor = -0.5;

  if (linked.length) {
    const nodes = simulate(linked, neighbors);
    const range = (values: number[]) => {
      const min = values.reduce((a, b) => Math.min(a, b)),
        max = values.reduce((a, b) => Math.max(a, b));
      return { middle: (min + max) / 2, half: (max - min) / 2 || 1 };
    };
    const x = range(nodes.map((n) => n.x)),
      y = range(nodes.map((n) => n.y));
    // Fill the available box, but don't distort the clusters much.
    // Leave room at the sides for the names beside the outermost ones.
    let sx = (0.9 * extent) / x.half,
      sy = (bottom - top) / 2 / y.half;
    const limit = 1.3 * Math.min(sx, sy);
    sx = Math.min(sx, limit);
    sy = Math.min(sy, limit);
    const points = nodes.map((n) => ({
      x: (n.x - x.middle) * sx,
      y: (top + bottom) / 2 + (n.y - y.middle) * sy,
    }));
    separate(points);
    floor = 0;
    nodes.forEach(({ id }, i) => {
      positions.set(id, points[i]);
      floor = Math.max(floor, points[i].y);
    });
  }
  lone.forEach((id, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, lone.length - row * columns);
    positions.set(id, {
      x: ((i % columns) - (inRow - 1) / 2) * loneSpacing,
      y: linked.length
        ? floor + 0.8 + row * loneSpacing
        : (row - (rows - 1) / 2) * loneSpacing,
    });
  });
  for (const id of linked) {
    const p = positions.get(id)!;
    extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
  }
  // How close the closest two institutions came, as far as it matters for
  // drawing them.
  let gap = 2;
  eachPair([...positions.values()], gap, (a, b) => {
    gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y));
  });
  return { positions, neighbors, extent, gap };
}

/** The institutions of a focused net instead of the direct neighbors. */
export type Circle = {
  above: string[];
  below: string[];
  links: [string, string][];
};

// Members of a chain stand next to each other, so that the lines between
// them run along the ring and not across it.
function arrange(
  { above, below, links }: Circle,
  angle: (id: string) => number,
) {
  const side = (ids: string[], direction: number) =>
    [...ids].sort(
      (a, b) => direction * (Math.cos(angle(a)) - Math.cos(angle(b))),
    );
  const order = [...side(above, 1), ...side(below, -1)];
  const count = order.length;
  const length = () => {
    const place = new Map(order.map((id, i) => [id, i]));
    let sum = 0;
    for (const [a, b] of links) {
      const i = place.get(a),
        j = place.get(b);
      if (i === undefined || j === undefined) continue;
      const steps = Math.abs(i - j);
      sum += Math.min(steps, count - steps);
    }
    return sum;
  };
  let shortest = length();
  for (let improved = count <= 60; improved;) {
    improved = false;
    for (let i = 0; i < count; i++) {
      const end = i < above.length ? above.length : count;
      for (let j = i + 1; j < end; j++) {
        [order[i], order[j]] = [order[j], order[i]];
        const next = length();
        if (next < shortest) {
          shortest = next;
          improved = true;
        } else [order[i], order[j]] = [order[j], order[i]];
      }
    }
  }
  return order;
}

export function neighborhood(
  base: ReturnType<typeof layout>,
  focus?: string,
  circle?: Circle,
) {
  if (!focus) return base;
  const positions = new Map(base.positions);
  const center = positions.get(focus)!;
  const angle = (id: string) => {
    const p = positions.get(id)!;
    return Math.atan2(p.y - center.y, p.x - center.x);
  };
  const ids = circle
    ? arrange(circle, angle)
    : [...base.neighbors.get(focus)!].sort((a, b) => angle(a) - angle(b));
  const extent = Math.max(1, ids.length / 8);
  if (ids.length === 1) {
    const direction = !circle
      ? angle(ids[0])
      : ((circle.above.length ? -1 : 1) * Math.PI) / 2;
    positions.set(ids[0], {
      x: center.x + 0.9 * Math.cos(direction),
      y: center.y + 0.9 * Math.sin(direction),
    });
  } else {
    // Preserve circular order, starting at the top, so a change of focus
    // doesn't unnecessarily swap the two sides of the network.
    const start = circle ? 0 : ids.findIndex((id) => angle(id) >= -Math.PI / 2);
    if (start > 0) ids.push(...ids.splice(0, start));
    if (ids.length === 2) {
      // Leave space between the two neighbors and the center for the
      // relationship between them. An opposite pair would hide that link.
      const first = !circle?.above.length ? 1 : circle.below.length ? -1 : -3;
      ids.forEach((id, i) => {
        const angle = first * (Math.PI / 4) + i * (Math.PI / 2);
        positions.set(id, {
          x: center.x + extent * Math.cos(angle),
          y: center.y + extent * Math.sin(angle),
        });
      });
    } else {
      // The place to the right of the center always remains free for its
      // name. The holders gather around the top.
      const { length } = ids;
      const start =
        circle && Math.round(0.75 * length - circle.above.length / 2) / length;
      ring(ids, center, extent, positions, start);
    }
  }
  // Keep the new neighborhood clear. Background institutions move outward
  // along their direction: all of them out of a ring of three or more, and
  // otherwise only those in the way of a symbol or its name.
  const neighbors = new Set(ids);
  const shown = [focus, ...ids].map((id) => positions.get(id)!);
  const covers = (p: Point) =>
    shown.some((s) => Math.abs(p.x - s.x) < 0.6 && Math.abs(p.y - s.y) < 0.45);
  const clear = ids.length < 3 && !circle ? 0 : extent + 0.4;
  const distance = (p: Point) => Math.hypot(p.x - center.x, p.y - center.y);
  const placed = [...shown];
  const background = [...positions]
    .filter(([id]) => id !== focus && !neighbors.has(id))
    .sort((a, b) => distance(a[1]) - distance(b[1]));
  const moving = [];
  for (const [id, point] of background) {
    if (distance(point) < clear || covers(point))
      moving.push([id, point] as const);
    else placed.push(point);
  }
  for (const [id, point] of moving) {
    const direction = angle(id);
    const radius = Math.max(distance(point), clear + distance(point) * 0.3);
    for (let i = 0; ; i++) {
      const candidate = {
        x: center.x + Math.cos(direction) * (radius + i * 0.15),
        y: center.y + Math.sin(direction) * (radius + i * 0.15),
      };
      if (
        covers(candidate) ||
        placed.some(
          (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) < spacing,
        )
      )
        continue;
      positions.set(id, candidate);
      placed.push(candidate);
      break;
    }
  }
  return { positions, extent };
}

// Institutions from this number of connections on stand out in the overview.
const hub = 3;
export function emphasis(degree: number) {
  return degree < hub
    ? 1
    : Math.min(2.4, 1 + (Math.sqrt(degree) - Math.SQRT2) * 0.6);
}

// Names for the overview in screen pixels: the best connected first, each
// below, above or beside its institution, and only where no other name or
// hub is in the way.
export function hubLabels(
  nodes: (Point & { id: string; degree: number })[],
  width: number,
  measure: (id: string) => number,
) {
  const height = 16;
  const hubs = nodes
    .filter((node) => node.degree >= hub)
    .sort((a, b) => b.degree - a.degree || compare(a.id, b.id));
  const dot = ({ x, y, degree }: (typeof nodes)[number]) => {
    const size = 7 * emphasis(degree);
    return { x, y, width: size, height: size };
  };
  const taken = hubs.map(dot);
  const others = nodes.filter((node) => node.degree < hub).map(dot);
  const labels: (Point & { id: string })[] = [];
  for (const node of hubs) {
    if (labels.length === 60) break;
    const length = measure(node.id);
    const gap = 4 * emphasis(node.degree) + height / 2;
    const half = length / 2;
    const inside = (x: number) => Math.min(width - half, Math.max(half, x));
    const spots = [
      { x: inside(node.x), y: node.y + gap },
      { x: inside(node.x), y: node.y - gap },
      { x: node.x + half + gap, y: node.y },
      { x: node.x - half - gap, y: node.y },
    ].filter(({ x }) => x >= half && x <= width - half);
    const free =
      (boxes: typeof taken) =>
      ({ x, y }: Point) =>
        boxes.every(
          (box) =>
            Math.abs(box.x - x) >= (box.width + length) / 2 ||
            Math.abs(box.y - y) >= (box.height + height) / 2,
        );
    // Rather cover no institution at all, but a small one may give way.
    const spot =
      spots.find((p) => free(taken)(p) && free(others)(p)) ??
      spots.find(free(taken));
    if (!spot) continue;
    taken.push({ ...spot, width: length, height });
    labels.push({ id: node.id, ...spot });
  }
  return labels;
}

type Box = Point & { width: number; height: number };
const covered = (a: Box, b: Box) =>
  Math.max(0, (a.width + b.width) / 2 - Math.abs(a.x - b.x)) *
  Math.max(0, (a.height + b.height) / 2 - Math.abs(a.y - b.y));

/**
 * Places for figures that each may move along their own line. A figure keeps
 * its preferred share of the line unless it would cover an earlier figure or a
 * symbol there; then it takes the nearest free share, or else the least covered.
 */
export function spread(
  figures: {
    id: string;
    share: number;
    at: (share: number) => Point;
    width: number;
    height: number;
  }[],
  symbols: Box[],
) {
  const taken = [...symbols];
  return new Map(
    figures.map(({ id, share, at, width, height }) => {
      let best: Box | undefined,
        least = Infinity;
      for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
        const next = share + step * 0.06;
        if (step && (next < 0.25 || next > 0.82)) continue;
        const box = { ...at(next), width, height };
        const sum = taken.reduce((sum, other) => sum + covered(box, other), 0);
        if (sum < least) [best, least] = [box, sum];
        if (!sum) break;
      }
      taken.push(best!);
      return [id, { x: best!.x, y: best!.y }];
    }),
  );
}
