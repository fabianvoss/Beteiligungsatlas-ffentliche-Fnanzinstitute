// Der Sternenhimmel als Galaxie. Wer nur eine Verbindung hat, kreist dicht um
// seine Institution. Die Gruppen aus den Verbindungen bilden die Arme einer
// Spirale oder einzelne Sternhaufen. Derselbe Bestand ergibt dasselbe Bild.
import type { Graph } from "../atlas.ts";
import { layout, type Point } from "../layout.ts";
import { groups } from "./gruppen.ts";

export type Variant = "spirale" | "haufen";
export const variants: Record<Variant, string> = {
  spirale: "Spirale",
  haufen: "Sternhaufen",
};

/** A faint cloud where it is dense. */
export type Glow = Point & { r: number; alpha: number; warm?: boolean };

export type Sky = {
  positions: Map<string, Point>;
  neighbors: Map<string, Set<string>>;
  glows: Glow[];
  box: { left: number; right: number; top: number; bottom: number };
};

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
    const places: Point[] = [];
    let radius = 0.3 + Math.min(0.2, list.length * 0.012);
    for (let done = 0; done < list.length;) {
      const space = Math.floor((2 * Math.PI * radius) / 0.24);
      const here = Math.min(space, list.length - done);
      for (let i = 0; i < here; i++) {
        const angle =
          (2 * Math.PI * (i + (done ? 0.5 : 0))) / here + hash(id) * 6;
        places.push({
          x: radius * Math.cos(angle),
          y: radius * Math.sin(angle),
        });
      }
      done += here;
      radius += 0.22;
    }
    const outer = places.length
      ? Math.hypot(places.at(-1)!.x, places.at(-1)!.y)
      : 0.08;
    return {
      id,
      x: 0,
      y: 0,
      r: outer + 0.04,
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

/** The groups of systems, the most populous first. */
function communities(
  list: System[],
  neighbors: Map<string, Set<string>>,
  smallest: number,
) {
  const suns = new Set(list.map((s) => s.id));
  const pairs = list.flatMap((s) =>
    [...neighbors.get(s.id)!]
      .filter((id) => id > s.id && suns.has(id))
      .map((id): [string, string] => [s.id, id]),
  );
  const group = groups(
    list.map((s) => s.id),
    pairs,
  );
  const byGroup = new Map<number, System[]>();
  for (const system of list) {
    const g = group.get(system.id)!;
    (byGroup.get(g) ?? byGroup.set(g, []).get(g)!).push(system);
  }
  const size = (c: System[]) => c.reduce((n, s) => n + s.population, 0);
  const all = [...byGroup.values()].sort(
    (a, b) => size(b) - size(a) || a[0].id.localeCompare(b[0].id),
  );
  const large = all.filter((c, i) => i < 3 || size(c) >= smallest);
  // A small group joins the one it has most to do with.
  for (const rest of all.filter((c) => !large.includes(c))) {
    const links = (c: System[]) => {
      const ids = new Set(c.map((s) => s.id));
      return rest.reduce(
        (n, s) =>
          n + [...neighbors.get(s.id)!].filter((id) => ids.has(id)).length,
        0,
      );
    };
    large
      .reduce((a, b) => (links(b) > links(a) || size(b) < size(a) / 4 ? b : a))
      .push(...rest);
  }
  return large;
}

const golden = 2.39996;

/** A bright core and curved arms with dark between them, seen at a slant. */
function spiral(
  list: System[],
  neighbors: Map<string, Set<string>>,
  aspect: number,
): Glow[] {
  const population = list.reduce((n, s) => n + s.population, 0);
  const R = Math.sqrt(list.reduce((area, s) => area + (s.r + 0.16) ** 2, 0));
  const radius = R * 1.9;
  // The most connected make the core.
  const byDegree = [...list].sort(
    (a, b) => b.degree - a.degree || a.id.localeCompare(b.id),
  );
  const core: System[] = [];
  for (let n = 0; n < population * 0.14 && core.length < byDegree.length;) {
    core.push(byDegree[core.length]);
    n += core.at(-1)!.population;
  }
  const inCore = new Set(core);
  const outer = list.filter((s) => !inCore.has(s));
  // The groups fill the arms, so that these weigh about the same.
  const count = 3;
  const arms: System[][][] = Array.from({ length: count }, () => []);
  const weights = new Array<number>(count).fill(0);
  for (const community of communities(outer, neighbors, 6)) {
    const lightest = weights.indexOf(Math.min(...weights));
    arms[lightest].push(community);
    weights[lightest] += community.reduce((n, s) => n + s.population, 0);
  }
  core.forEach((system, i) => {
    const r = radius * 0.23 * Math.sqrt((i + 0.3) / core.length);
    system.x = r * Math.cos(i * golden);
    system.y = r * Math.sin(i * golden);
  });
  const glows: Glow[] = [
    { x: 0, y: 0, r: radius * 0.5, alpha: 0.5, warm: true },
    { x: 0, y: 0, r: radius * 0.22, alpha: 0.6, warm: true },
  ];
  const along = (arm: number, t: number) => {
    const angle = (arm * 2 * Math.PI) / count + 3.9 * Math.sqrt(t) + 0.4;
    const r = radius * (0.17 + 0.9 * t);
    return { angle, r, x: r * Math.cos(angle), y: r * Math.sin(angle) };
  };
  arms.forEach((groups, arm) => {
    const inOrder = groups.flat();
    let before = 0;
    for (const system of inOrder) {
      const t = ((before + system.population / 2) / weights[arm]) ** 0.9;
      before += system.population;
      const spine = along(arm, t);
      // Large ones keep to the spine, small ones stray.
      const stray =
        radius * (0.085 + 0.05 * t) * (system.population > 4 ? 0.5 : 1);
      const across = scatter(system.id) * stray;
      system.x = spine.x + across * Math.cos(spine.angle);
      system.y = spine.y + across * Math.sin(spine.angle);
    }
    for (let i = 0; i < 22; i++) {
      const t = (i + 0.5) / 22;
      glows.push({
        ...along(arm, t),
        r: radius * (0.19 - 0.07 * t),
        alpha: 0.52 - 0.24 * t,
      });
    }
  });
  // Upright on the phone, lying on a wide screen.
  const upright = aspect < 1;
  const turn = upright ? 0.35 : -0.18;
  const tilt = (p: Point) => {
    const x = p.x * Math.cos(turn) - p.y * Math.sin(turn),
      y = p.x * Math.sin(turn) + p.y * Math.cos(turn);
    p.x = upright ? x * 0.66 : x;
    p.y = upright ? y * 1.04 : y * 0.55;
  };
  list.forEach(tilt);
  glows.forEach(tilt);
  relax(list, 0.08, 40);
  return glows;
}

/** The groups as irregular clusters with much dark between them. */
function clusters(
  list: System[],
  neighbors: Map<string, Set<string>>,
  aspect: number,
): Glow[] {
  const placed: (Point & { r: number })[] = [];
  const stretch = Math.sqrt(aspect);
  const glows: Glow[] = [];
  communities(list, neighbors, 12).forEach((community, number) => {
    const members = [...community].sort(
      (a, b) => b.degree - a.degree || a.id.localeCompare(b.id),
    );
    const r =
      Math.sqrt(members.reduce((area, s) => area + (s.r + 0.16) ** 2, 0)) *
      1.25;
    // The first free place on a spiral around the largest.
    let at = { x: 0, y: 0 };
    for (let i = 0; ; i++) {
      const way = 0.22 * Math.sqrt(i) * (1 + number * 0.02);
      const angle = i * 0.7 + number;
      at = {
        x: way * Math.cos(angle) * stretch * 1.5,
        y: (way * Math.sin(angle) * 1.5) / stretch,
      };
      if (
        placed.every(
          (o) => Math.hypot(o.x - at.x, o.y - at.y) > (o.r + r) * 1.22 + 0.5,
        )
      )
        break;
    }
    placed.push({ ...at, r });
    const lean = hash(members[0].id) * Math.PI;
    const long = 1.05 + hash(members[0].id + "l") * 0.3;
    members.forEach((system, i) => {
      // Dense in the middle, loose outside.
      const way =
        r *
        ((i + 0.3) / members.length) ** 0.72 *
        (1 + 0.3 * scatter(system.id));
      const angle = i * golden + scatter(system.id + "a");
      const x = way * Math.cos(angle) * long,
        y = (way * Math.sin(angle)) / long;
      system.x = at.x + x * Math.cos(lean) - y * Math.sin(lean);
      system.y = at.y + x * Math.sin(lean) + y * Math.cos(lean);
    });
    glows.push(
      { ...at, r: r * 1.5, alpha: 0.34 },
      { ...at, r: r * 0.7, alpha: 0.3, warm: number === 0 },
    );
  });
  relax(list, 0.08, 40);
  return glows;
}

export function sky(graph: Graph, aspect: number, variant: Variant): Sky {
  const { neighbors } = layout(graph);
  const all = systems(graph, neighbors);
  // Who has no connection at all drifts at the edge.
  const list = all.filter((s) => s.degree > 0);
  const glows = (variant === "spirale" ? spiral : clusters)(
    list,
    neighbors,
    aspect,
  );
  const width = Math.max(...list.map((s) => Math.abs(s.x))),
    height = Math.max(...list.map((s) => Math.abs(s.y)));
  for (const loose of all.filter((s) => !s.degree)) {
    const angle = hash(loose.id) * 2 * Math.PI;
    loose.x = width * Math.cos(angle);
    loose.y = height * Math.sin(angle);
  }
  const positions = new Map<string, Point>();
  for (const { id, x, y, moons, places } of all) {
    positions.set(id, { x, y });
    moons.forEach((moon, i) => {
      positions.set(moon, { x: x + places[i].x, y: y + places[i].y });
    });
  }
  const xs = [...positions.values()].map((p) => p.x),
    ys = [...positions.values()].map((p) => p.y);
  return {
    positions,
    neighbors,
    glows,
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
