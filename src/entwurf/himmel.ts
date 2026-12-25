// Der Sternenhimmel als Galaxie. Keine vorgegebene Form: Die Lage folgt
// allein aus den Verbindungen, wahlweise zieht zusätzlich das Land des Sitzes
// sanft in seine Richtung. Derselbe Bestand ergibt dasselbe Bild.
import type { Graph } from "../atlas.ts";
import { layout, type Point } from "../layout.ts";
import { groups } from "./gruppen.ts";
import { seatOf } from "./sitz.ts";

export type Variant = "verbindungen" | "sitz";
export const variants: Record<Variant, string> = {
  verbindungen: "Verbindungen",
  sitz: "Verbindungen und Sitz",
};

/** A faint cloud where it is dense. */
export type Glow = Point & {
  r: number;
  alpha: number;
  warm?: boolean;
  wide?: true;
};

export type Sky = {
  positions: Map<string, Point>;
  neighbors: Map<string, Set<string>>;
  glows: Glow[];
  box: { left: number; right: number; top: number; bottom: number };
};

const golden = 2.39996;

/** A sun with what orbits it. */
type System = Point & {
  id: string;
  r: number;
  degree: number;
  population: number;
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

function systems(graph: Graph, neighbors: Map<string, Set<string>>) {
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
    // A loose cloud around the sun, denser towards it.
    const places = list.map((moon, i): Point => {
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
      population: 1 + list.length,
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
  const mass = list.map((s) => 1 + s.degree * 0.5);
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
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = x[i] - x[j],
          dy = y[i] - y[j];
        const f = (0.16 * mass[i] * mass[j]) / (dx * dx + dy * dy + 0.05);
        fx[i] += dx * f;
        fy[i] += dy * f;
        fx[j] -= dx * f;
        fy[j] -= dy * f;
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
  return { rms, group };
}

/** Turns the longest stretch of the shape along the longer side of the screen. */
function turn(list: System[], upright: boolean) {
  let xx = 0,
    yy = 0,
    xy = 0;
  for (const s of list) {
    xx += s.x * s.x;
    yy += s.y * s.y;
    xy += s.x * s.y;
  }
  const angle = (upright ? Math.PI / 2 : 0) - 0.5 * Math.atan2(2 * xy, xx - yy);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  for (const s of list) {
    const { x, y } = s;
    s.x = x * cos - y * sin;
    s.y = x * sin + y * cos;
  }
}

/** Mist where the stars crowd. */
function mist(positions: Map<string, Point>, radius: number): Glow[] {
  const points = [...positions.values()];
  const counted = points
    .map((p) => ({
      p,
      n: points.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < radius).length,
    }))
    .sort((a, b) => b.n - a.n);
  const most = counted[0].n;
  const glows: Glow[] = [];
  for (const { p, n } of counted) {
    if (n < 4) break;
    if (glows.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < radius * 0.8))
      continue;
    const dense = n / most;
    glows.push({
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
      glows.some((g) => g.wide && Math.hypot(g.x - p.x, g.y - p.y) < radius * 3)
    )
      continue;
    if (n < 3) break;
    glows.push({
      x: p.x,
      y: p.y,
      r: radius * 5.5,
      alpha: 0.13 + 0.16 * (n / most),
      wide: true,
    });
  }
  return glows;
}

export function sky(graph: Graph, aspect: number, variant: Variant): Sky {
  const { neighbors } = layout(graph);
  const all = systems(graph, neighbors);
  const seats = (s: System) => (variant === "sitz" ? seatOf(s.id) : undefined);
  // Who has no connection at all drifts at the edge.
  const list = all.filter((s) => s.degree > 0);
  const { rms } = arrange(list, neighbors, list.map(seats));
  const upright = aspect < 1;
  // With the seats, north stays up.
  if (variant === "verbindungen") turn(list, upright);
  // Stretched a little, to use the screen.
  const wide = Math.max(...list.map((s) => Math.abs(s.x))),
    high = Math.max(...list.map((s) => Math.abs(s.y)));
  const stretch = Math.min(
    1.45,
    Math.max(0.8, Math.sqrt((aspect * high) / wide)),
  );
  for (const s of list) {
    s.x *= stretch;
    s.y /= stretch;
  }
  // The clouds around the suns as large as there is space between them.
  const own = list.reduce((area, s) => area + s.r * s.r, 0);
  const unit = Math.min(3, Math.sqrt((0.34 * 2.2 * rms * rms) / own));
  for (const s of all) {
    s.r *= unit;
    for (const p of s.places) {
      p.x *= unit;
      p.y *= unit;
    }
  }
  relax(list, 0.45 * unit, 80);
  for (const loose of all.filter((s) => !s.degree)) {
    const seat = seats(loose);
    const angle = seat
      ? Math.atan2(seat.y, seat.x) + 0.5 * scatter(loose.id)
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
    glows: mist(positions, rms * 0.16),
    box: boxOf(positions),
  };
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
