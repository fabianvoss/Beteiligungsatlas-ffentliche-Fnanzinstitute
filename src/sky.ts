// The sky of all institutions. No shape is given: where each one stands follows
// from the connections, with a gentle pull toward its seat. Without a seat it
// goes the way of those it is connected with.
import type { Graph } from "./atlas.ts";
import { groups } from "./groups.ts";
import type { Point, Rect } from "./point.ts";
import { makeRoom } from "./spread.ts";

/** A faint cloud where it is dense. */
export type Cloud = Point & {
  r: number;
  alpha: number;
  warm?: boolean;
  wide?: true;
};

export type Sky = {
  positions: Map<string, Point>;
  neighbors: Map<string, Set<string>>;
  clouds: Cloud[];
  box: Rect;
};

const golden = 2.39996;

/** Longitude and latitude of roughly the middle of each Land. */
const middles: Record<string, [number, number]> = {
  sh: [9.7, 54.2],
  hh: [10, 53.55],
  hb: [8.8, 53.1],
  ni: [9.2, 52.7],
  mv: [12.5, 53.8],
  be: [13.4, 52.55],
  bb: [13.8, 52.1],
  st: [11.7, 51.9],
  sn: [13.4, 51],
  th: [11, 50.9],
  he: [9, 50.6],
  nw: [7.5, 51.5],
  rp: [7.4, 49.9],
  sl: [7, 49.35],
  bw: [9, 48.6],
  by: [11.5, 48.9],
};
/** The direction in which these Länder lie from the middle of the country. */
export function direction(lands: string[]): Point | undefined {
  const known = lands.flatMap((id) => (middles[id] ? [middles[id]] : []));
  if (!known.length) return;
  const mean = (i: 0 | 1) =>
    known.reduce((sum, at) => sum + at[i], 0) / known.length;
  return projectDirection(mean(0), mean(1));
}

/** Projects the geographic direction from the middle of the country. */
export function projectDirection(longitude: number, latitude: number): Point {
  // A degree of longitude is shorter here than one of latitude.
  return { x: (longitude - 10.2) * 0.63, y: 51.3 - latitude };
}

/** Who is connected with whom, in both directions and in a fixed order. */
export function neighborsOf(graph: {
  institutions: readonly { id: string }[];
  relationships: readonly { source: string; target: string }[];
}) {
  const linked = new Map(
    graph.institutions.map(({ id }) => [id, new Set<string>()]),
  );
  for (const { source, target } of graph.relationships) {
    linked.get(source)!.add(target);
    linked.get(target)!.add(source);
  }
  return new Map(
    [...linked].map(([id, others]) => [id, new Set([...others].sort())]),
  );
}

/** A sun with what orbits it. */
type System = Point & {
  id: string;
  r: number;
  degree: number;
  moons: string[];
  places: Point[];
};

/** A number between 0 and 1 that stays the same for the same text. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** Between -1 and 1, mostly near 0. */
const scatter = (text: string) => hash(text) + hash(text + "~") - 1;

function systems(
  graph: Graph,
  neighbors: Map<string, Set<string>>,
  aspect: number,
) {
  const degree = (id: string) => neighbors.get(id)!.size;
  const moons = new Map<string, string[]>();
  const suns: string[] = [];
  for (const { id } of graph.institutions) {
    const only = degree(id) === 1 ? [...neighbors.get(id)!][0] : undefined;
    // Of a pair on its own, the first is the sun.
    if (only && (degree(only) > 1 || only < id))
      (moons.get(only) ?? moons.set(only, []).get(only)!).push(id);
    else suns.push(id);
  }
  return suns.sort().map((id): System => {
    const list = (moons.get(id) ?? []).sort();
    // A few around a single one stand in a plain circle.
    const plain = suns.length === 1 && list.length <= 12;
    // A loose cloud around the sun, denser towards it.
    const places = list.map((moon, i): Point => {
      if (plain) {
        const angle = ((i + 0.5) / list.length) * 2 * Math.PI;
        const wide = Math.sqrt(aspect);
        return { x: wide * Math.cos(angle), y: Math.sin(angle) / wide };
      }
      const way = 0.55 * Math.sqrt(i + 1.2) * (1 + 0.45 * scatter(moon));
      const angle = i * golden + hash(id) * 6 + scatter(moon + "a");
      return { x: way * Math.cos(angle), y: way * Math.sin(angle) };
    });
    const outer = places.length ? 0.55 * Math.sqrt(places.length + 1) : 0.2;
    return {
      id,
      x: 0,
      y: 0,
      r: outer + 0.1,
      degree: degree(id),
      moons: list,
      places,
    };
  });
}

/** Keeps systems apart, but close to where their shape wants them. */
function relax(list: System[], gap: number, rounds = 60) {
  const target = list.map(({ x, y }) => ({ x, y }));
  const reach = Math.max(...list.map((n) => n.r)) * 2 + gap;
  for (let round = 0; round < rounds; round++) {
    list.forEach((n, i) => {
      n.x += (target[i].x - n.x) * 0.06;
      n.y += (target[i].y - n.y) * 0.06;
    });
    const cells = new Map<number, System[]>();
    for (const b of list) {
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
}

/**
 * Forces after ForceAtlas2 with logarithmic springs: what is closely connected
 * contracts, groups with little between them part, the well connected end up
 * inside, and next to no pull to the middle leaves the outline ragged.
 */
function arrange(
  list: System[],
  neighbors: Map<string, Set<string>>,
  seats: (Point | undefined)[],
) {
  const index = new Map(list.map((s, i) => [s.id, i]));
  const pairs = list.flatMap((s) =>
    [...neighbors.get(s.id)!]
      .filter((id) => id > s.id && index.has(id))
      .map((id): [string, string] => [s.id, id]),
  );
  const group = groups(
    list.map((s) => s.id),
    pairs,
  );
  const n = list.length;
  const x = new Float64Array(n),
    y = new Float64Array(n),
    fx = new Float64Array(n),
    fy = new Float64Array(n);
  // Mass grows with what a system holds together.
  const mass = Float64Array.from(list, (s) => 1 + s.degree * 0.5);
  list.forEach((s, i) => {
    // Members of a group start together.
    const g = group.get(s.id)!;
    const way = 8 * Math.sqrt(g + 0.5);
    x[i] = way * Math.cos(g * golden) + 3 * scatter(s.id);
    y[i] = way * Math.sin(g * golden) + 3 * scatter(s.id + "y");
  });
  const links = pairs.map(([a, b]) => ({
    i: index.get(a)!,
    j: index.get(b)!,
    w: group.get(a) === group.get(b) ? 0.7 : 0.3,
  }));
  const rounds = 500;
  for (let round = 0; round < rounds; round++) {
    fx.fill(0);
    fy.fill(0);
    for (let i = 0; i < n; i++) {
      const xi = x[i],
        yi = y[i],
        heavy = 0.16 * mass[i];
      let sx = fx[i],
        sy = fy[i];
      for (let j = i + 1; j < n; j++) {
        const dx = xi - x[j],
          dy = yi - y[j];
        const f = (heavy * mass[j]) / (dx * dx + dy * dy + 0.05);
        sx += dx * f;
        sy += dy * f;
        fx[j] -= dx * f;
        fy[j] -= dy * f;
      }
      fx[i] = sx;
      fy[i] = sy;
    }
    for (const { i, j, w } of links) {
      const dx = x[j] - x[i],
        dy = y[j] - y[i];
      const d = Math.hypot(dx, dy) || 0.01;
      const f = (w * 2.2 * Math.log(1 + d)) / d;
      fx[i] += dx * f;
      fy[i] += dy * f;
      fx[j] -= dx * f;
      fy[j] -= dy * f;
    }
    let spread = 0;
    for (let i = 0; i < n; i++) spread += x[i] * x[i] + y[i] * y[i];
    spread = Math.sqrt(spread / n);
    const step = 0.9 * (1 - round / rounds) + 0.04;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(x[i], y[i]) || 0.01;
      fx[i] -= (x[i] / d) * 0.09 * mass[i];
      fy[i] -= (y[i] / d) * 0.09 * mass[i];
      const force = Math.hypot(fx[i], fy[i]) || 1;
      const move = Math.min(step, (force / mass[i]) * step);
      x[i] += (fx[i] / force) * move;
      y[i] += (fy[i] / force) * move;
      const seat = seats[i];
      if (seat) {
        // The fewer connections, the more the seat counts.
        const pull = (0.022 / (1 + list[i].degree / 10)) * (step + 0.2);
        x[i] += (seat.x * spread * 0.55 - x[i]) * pull;
        y[i] += (seat.y * spread * 0.55 - y[i]) * pull;
      }
    }
  }
  // Loose ends stay in sight.
  const rms = Math.sqrt(x.reduce((a, v, i) => a + v * v + y[i] * y[i], 0) / n);
  list.forEach((s, i) => {
    const d = Math.hypot(x[i], y[i]);
    const far = 1.7 * rms;
    const pull = d > far ? (far + (d - far) * 0.3) / d : 1;
    s.x = x[i] * pull;
    s.y = y[i] * pull;
  });
  return rms;
}

/** Mist where the stars crowd. */
function mist(positions: Map<string, Point>, radius: number): Cloud[] {
  const points = [...positions.values()];
  const counted = points
    .map((p) => ({
      p,
      n: points.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < radius).length,
    }))
    .sort((a, b) => b.n - a.n);
  const most = counted[0]?.n;
  const clouds: Cloud[] = [];
  for (const { p, n } of counted) {
    if (n < 4) break;
    if (clouds.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < radius * 0.8))
      continue;
    const dense = n / most;
    clouds.push({
      x: p.x,
      y: p.y,
      r: radius * (1.4 + dense),
      alpha: 0.2 + 0.35 * dense,
      warm: dense > 0.6,
    });
  }
  // A wide faint veil joins the crowds into one body.
  for (const { p, n } of counted) {
    if (
      clouds.some(
        (g) => g.wide && Math.hypot(g.x - p.x, g.y - p.y) < radius * 3,
      )
    )
      continue;
    if (n < 3) break;
    clouds.push({
      x: p.x,
      y: p.y,
      r: radius * 5.5,
      alpha: 0.13 + 0.16 * (n / most),
      wide: true,
    });
  }
  return clouds;
}

/** The stable direction of an institution's seat, if one is known. */
export type SeatDirection = (id: string) => Point | undefined;

/** The mean direction of those whose seat is known. */
function meanSeat(ids: Set<string>, seat: SeatDirection) {
  const known = [...ids].flatMap((id) => seat(id) ?? []);
  if (!known.length) return;
  const mean = (axis: "x" | "y") =>
    known.reduce((sum, at) => sum + at[axis], 0) / known.length;
  return { x: mean("x"), y: mean("y") };
}

/** `seat` gives the direction in which an institution has its seat. */
export function sky(graph: Graph, aspect: number, seat: SeatDirection): Sky {
  const neighbors = neighborsOf(graph);
  const all = systems(graph, neighbors, aspect);
  // Who has no connection at all drifts at the edge.
  const list = all.filter((s) => s.degree > 0);
  const rms = list.length
    ? arrange(
        list,
        neighbors,
        list.map((s) => seat(s.id) ?? meanSeat(neighbors.get(s.id)!, seat)),
      )
    : Math.sqrt(all.length);
  const upright = aspect < 1;
  // Stretched a little, to use the screen.
  const wide = Math.max(0.1, ...list.map((s) => Math.abs(s.x))),
    high = Math.max(0.1, ...list.map((s) => Math.abs(s.y)));
  const stretch = Math.min(
    1.45,
    Math.max(0.8, Math.sqrt((aspect * high) / wide)),
  );
  for (const s of list) {
    s.x *= stretch;
    s.y /= stretch;
  }
  // The clouds around the suns as large as there is space between them.
  const own = all.reduce((area, s) => area + s.r * s.r, 0);
  // A single system has no space between.
  const unit =
    list.length === 1
      ? 1
      : Math.min(3, Math.sqrt((0.34 * 2.2 * rms * rms) / own));
  for (const s of all) {
    s.r *= unit;
    for (const p of s.places) {
      p.x *= unit;
      p.y *= unit;
    }
  }
  relax(list, 0.45 * unit, 80);
  for (const loose of all.filter((s) => !s.degree)) {
    const at = seat(loose.id);
    const angle = at
      ? Math.atan2(at.y, at.x) + 0.5 * scatter(loose.id)
      : hash(loose.id) * 2 * Math.PI;
    const way = rms * (1.05 + 0.45 * hash(loose.id + "w"));
    loose.x = way * Math.cos(angle) * (upright ? 0.75 : 1.3);
    loose.y = way * Math.sin(angle) * (upright ? 1.2 : 0.8);
  }
  const positions = new Map<string, Point>();
  for (const { id, x, y, moons, places } of all) {
    positions.set(id, { x, y });
    moons.forEach((moon, i) => {
      positions.set(moon, { x: x + places[i].x, y: y + places[i].y });
    });
  }
  return {
    positions,
    neighbors,
    clouds: mist(positions, rms * 0.16),
    box: boxOf(positions),
  };
}

/**
 * The same sky with everything that stands almost in the same place parted a
 * little, once and for every zoom, or one would never get close enough to tell
 * them apart. From afar that is hardly a pixel. All others stay where they are.
 */
export function separate(positions: Map<string, Point>) {
  // In tenths, as room is made in steps of whole pixels.
  const places = new Map(
    [...positions].map(([id, p]) => [id, { x: p.x * 10, y: p.y * 10 }]),
  );
  // Side by side at least 1.8, or one above the other 1.2, about as a name is
  // wider than high.
  if (places.size)
    makeRoom(places, () => ({ half: 7.5, top: 4.5, bottom: 4.5 }));
  return new Map(
    [...places].map(([id, p]) => [id, { x: p.x / 10, y: p.y / 10 }]),
  );
}

export function boxOf(positions: Map<string, Point>) {
  const xs = [...positions.values()].map((p) => p.x),
    ys = [...positions.values()].map((p) => p.y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}
