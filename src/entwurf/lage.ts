// Entwurf zu #143, Wegwerfcode: die beiden festen Lagen. In beiden steht jede
// Institution fest; Zoomen vergrößert nur.
//
// A: der Himmel von heute. Einmal beim Laden werden fast deckungsgleiche Paare
// um höchstens wenige Einheiten getrennt, damit man nicht endlos heranzoomen
// muss. Von weitem sind das wenige Pixel.
//
// B: Konstellationen. Jeder Knotenpunkt steht mit allem, was hauptsächlich an
// ihm hängt, dicht beieinander; der Sitz bestimmt, wo das Ganze liegt.
import type { Graph } from "../atlas.ts";
import { Lettering, lineHeight } from "../lettering.ts";
import { atlas, hyphenated } from "../model.ts";
import type { Point, Rect } from "../point.ts";
import { boxOf, direction, neighborsOf, sky } from "../sky.ts";
import { makeRoom, type Extent } from "../spread.ts";

export type Cloud = Point & {
  r: number;
  alpha: number;
  color: string;
  /** Bleibt als Hauch auch aus der Nähe: hält eine Konstellation zusammen. */
  stays?: boolean;
};

export type Layout = {
  positions: Map<string, Point>;
  clouds: Cloud[];
  box: Rect;
  /** Der Knotenpunkt jeder Institution und ihr Vorgänger auf dem Weg dorthin. */
  head: Map<string, string>;
  parent: Map<string, string>;
  /** Halbmesser einer Konstellation um ihren Knotenpunkt. */
  radius: Map<string, number>;
  /** Wie weit sich für A etwas beim Trennen höchstens bewegt hat. */
  nudged?: number;
};

export const hubDegree = 8;
const golden = 2.39996;
const seatOf = (id: string) => direction(atlas.landsOf(id));

export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/* A */

const cool = "122, 146, 255",
  warm = "255, 208, 160";

export function galaxy(graph: Graph, aspect: number): Layout {
  const today = sky(graph, aspect, seatOf);
  const places = new Map(
    [...today.positions].map(([id, p]) => [id, { x: p.x * 10, y: p.y * 10 }]),
  );
  // Zehntel einer Einheit: getrennt wird, was näher als 1,8 × 1,2 steht.
  makeRoom(places, () => ({ half: 7.5, top: 4.5, bottom: 4.5 }));
  let nudged = 0;
  const positions = new Map(
    [...places].map(([id, p]) => {
      const at = { x: p.x / 10, y: p.y / 10 };
      const before = today.positions.get(id)!;
      nudged = Math.max(nudged, Math.hypot(at.x - before.x, at.y - before.y));
      return [id, at];
    }),
  );
  return {
    positions,
    box: boxOf(positions),
    clouds: today.clouds.map((c) => ({
      x: c.x,
      y: c.y,
      r: c.r,
      alpha: c.alpha,
      color: c.warm ? warm : cool,
    })),
    head: new Map(),
    parent: new Map(),
    radius: new Map(),
    nudged,
  };
}

/* B */

/** Wie eng zwei verbunden sind, 0 bis 1. */
function weight(r: Graph["relationships"][number]) {
  const share = r.bp === null ? undefined : r.bp / 10000;
  if (r.kinds.includes("Kapitalbeteiligung")) return 0.2 + 0.8 * (share ?? 0.4);
  if (r.kinds.includes("Trägerschaft")) return 0.3 + 0.7 * (share ?? 1);
  if (r.kinds.includes("Mitgliedschaft")) return 0.55;
  return 0.35;
}

type Links = Map<string, Map<string, number>>;

function links(graph: Graph): Links {
  const all: Links = new Map(graph.institutions.map((n) => [n.id, new Map()]));
  for (const r of graph.relationships) {
    const w = Math.max(weight(r), all.get(r.source)!.get(r.target) ?? 0);
    all.get(r.source)!.set(r.target, w);
    all.get(r.target)!.set(r.source, w);
  }
  return all;
}

/** Jede Institution an den Knotenpunkt, zu dem der stärkste Weg führt. */
function assign(ids: string[], tie: Links) {
  const degree = (id: string) => tie.get(id)!.size;
  const head = new Map<string, string>(),
    parent = new Map<string, string>();
  type Step = { id: string; head: string; from?: string; strength: number };
  const open: Step[] = ids
    .filter((id) => degree(id) >= hubDegree)
    .map((id) => ({ id, head: id, strength: 2 }));
  const better = (a: Step, b: Step) =>
    b.strength - a.strength ||
    // Bei gleicher Stärke der kleinere, also nähere Knotenpunkt.
    degree(a.head) - degree(b.head) ||
    a.head.localeCompare(b.head) ||
    a.id.localeCompare(b.id);
  const grow = () => {
    while (open.length) {
      open.sort(better);
      const next = open.shift()!;
      if (head.has(next.id)) continue;
      head.set(next.id, next.head);
      if (next.from) parent.set(next.id, next.from);
      for (const [id, w] of tie.get(next.id)!)
        if (!head.has(id))
          open.push({
            id,
            head: next.head,
            from: next.id,
            strength: Math.min(next.strength, 1) * w * 0.9,
          });
    }
  };
  grow();
  // Kleine Netze ohne Knotenpunkt: ihr am besten verbundenes Mitglied.
  for (const id of [...ids].sort(
    (a, b) => degree(b) - degree(a) || a.localeCompare(b),
  ))
    if (degree(id) && !head.has(id)) {
      open.push({ id, head: id, strength: 2 });
      grow();
    }
  return { head, parent };
}

type Island = Point & {
  id: string;
  members: Map<string, Point>;
  r: number;
  seat?: Point;
};

/** Was Symbol und Name in Pixeln bei voller Nähe brauchen. */
function extentOf(graph: Graph, text: Lettering) {
  const short = new Map(graph.institutions.map((n) => [n.id, n.short]));
  return (id: string): Extent => {
    const lines = text.wrap(hyphenated(short.get(id)!), 92);
    const wide = Math.max(...lines.map((l) => text.measure(l)));
    return {
      half: Math.max(20, (wide + 10) / 2),
      top: 22,
      bottom: 24 + lines.length * lineHeight.name,
    };
  };
}

/** Die Mitglieder um ihren Knotenpunkt, Anhängsel hinter ihrem Vorgänger. */
function island(
  id: string,
  members: string[],
  parent: Map<string, string>,
  extent: (id: string) => Extent,
) {
  const children = new Map<string, string[]>();
  for (const m of members) {
    const p = parent.get(m);
    if (p) (children.get(p) ?? children.set(p, []).get(p)!).push(m);
  }
  const size = (m: string): number =>
    1 + (children.get(m) ?? []).reduce((a, c) => a + size(c), 0);
  const places = new Map([[id, { x: 0, y: 0 }]]);
  // Die größten Zweige innen.
  const direct = (children.get(id) ?? []).sort(
    (a, b) => size(b) - size(a) || hash(a) - hash(b),
  );
  const turn = hash(id) * 6;
  direct.forEach((m, i) => {
    const way = 82 * Math.sqrt(i + 1.3) * (0.88 + 0.24 * hash(m + "r"));
    const angle = turn + i * golden + (hash(m) - 0.5) * 0.5;
    places.set(m, {
      x: way * Math.cos(angle) * 1.2,
      y: way * Math.sin(angle) * 0.85,
    });
  });
  const queue = [...direct];
  for (const m of queue) {
    const at = places.get(m)!;
    const out = Math.atan2(at.y, at.x);
    (children.get(m) ?? []).forEach((c, i, all) => {
      const angle = out + (i - (all.length - 1) / 2) * 0.7;
      const way = 85 + 30 * Math.floor(i / 5);
      places.set(c, {
        x: at.x + way * Math.cos(angle) * 1.2,
        y: at.y + way * Math.sin(angle) * 0.85,
      });
      queue.push(c);
    });
  }
  makeRoom(places, extent, new Set([id]));
  const r = Math.max(
    60,
    ...[...places.values()].map((p) => Math.hypot(p.x, p.y) + 55),
  );
  return { places, r };
}

/** Die Konstellationen als Ganzes: Sitz, Verbindungen und dunkler Raum. */
function settle(
  list: Island[],
  ties: { a: number; b: number; w: number }[],
  aspect: number,
) {
  const area = list.reduce((a, s) => a + (s.r + 90) ** 2, 0);
  const spread = Math.sqrt(area) * 0.95;
  const wide = Math.sqrt(aspect);
  const target = list.map((s) => {
    const angle = hash(s.id + "a") * 2 * Math.PI;
    const seat = s.seat;
    // Die Richtung des Sitzes, gestaucht, damit auch die Mitte belegt ist.
    const far = seat ? Math.min(1, Math.hypot(seat.x, seat.y) / 2.2) : 0.9;
    const way = spread * Math.sqrt(far) * 0.85;
    const to = seat ? Math.atan2(seat.y, seat.x) : angle;
    return { x: way * Math.cos(to) * wide, y: (way * Math.sin(to)) / wide };
  });
  list.forEach((s, i) => {
    s.x = target[i].x + 200 * (hash(s.id) - 0.5);
    s.y = target[i].y + 200 * (hash(s.id + "y") - 0.5);
  });
  const part = (rounds: number, pull: boolean) => {
    for (let round = 0; round < rounds; round++) {
      const cool = 1 - round / rounds;
      if (pull) {
        list.forEach((s, i) => {
          s.x += (target[i].x - s.x) * 0.04 * cool;
          s.y += (target[i].y - s.y) * 0.04 * cool;
        });
        for (const { a, b, w } of ties) {
          const dx = list[b].x - list[a].x,
            dy = list[b].y - list[a].y;
          const f = Math.min(0.012, 0.0025 * w) * cool;
          const share = list[a].r / (list[a].r + list[b].r);
          list[a].x += dx * f * (1 - share);
          list[a].y += dy * f * (1 - share);
          list[b].x -= dx * f * share;
          list[b].y -= dy * f * share;
        }
      }
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i],
            b = list[j];
          const dx = b.x - a.x,
            dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const min =
            a.r + b.r + 60 + 0.12 * Math.min(a.r + b.r, 700) - (pull ? 0 : 10);
          if (d >= min) continue;
          const push = ((min - d) / d) * 0.5;
          const share = a.r / (a.r + b.r);
          a.x -= dx * push * (1 - share);
          a.y -= dy * push * (1 - share);
          b.x += dx * push * share;
          b.y += dy * push * share;
        }
    }
  };
  part(300, true);
  // Ein leichter Wirbel: außen weiter gedreht als innen.
  const far = Math.max(...list.map((s) => Math.hypot(s.x / wide, s.y * wide)));
  for (const s of list) {
    const x = s.x / wide,
      y = s.y * wide;
    const angle = 0.9 * (Math.hypot(x, y) / far);
    s.x = (x * Math.cos(angle) - y * Math.sin(angle)) * wide;
    s.y = (x * Math.sin(angle) + y * Math.cos(angle)) / wide;
  }
  part(80, false);
}

export function constellations(
  graph: Graph,
  aspect: number,
  color: (id: string) => string,
): Layout {
  const neighbors = neighborsOf(graph);
  const tie = links(graph);
  const ids = graph.institutions.map((n) => n.id);
  const { head, parent } = assign(ids, tie);
  const members = new Map<string, string[]>();
  for (const id of ids) {
    const h = head.get(id);
    if (h) (members.get(h) ?? members.set(h, []).get(h)!).push(id);
  }
  const extent = extentOf(graph, new Lettering());
  const list: Island[] = [...members].sort().map(([id, all]) => {
    const { places, r } = island(id, all, parent, extent);
    const seats = all.flatMap((m) => seatOf(m) ?? []);
    const own = seatOf(id);
    const mean = (k: "x" | "y") =>
      seats.reduce((a, p) => a + p[k], 0) / seats.length;
    const seat =
      own ?? (seats.length ? { x: mean("x"), y: mean("y") } : undefined);
    return { id, members: places, r, x: 0, y: 0, seat };
  });
  const index = new Map(list.map((s, i) => [s.id, i]));
  const counted = new Map<string, number>();
  for (const { source, target } of graph.relationships) {
    const a = index.get(head.get(source)!)!,
      b = index.get(head.get(target)!)!;
    if (a === b) continue;
    const key = a < b ? a + " " + b : b + " " + a;
    counted.set(key, (counted.get(key) ?? 0) + 1);
  }
  const ties = [...counted].map(([key, w]) => {
    const [a, b] = key.split(" ").map(Number);
    return { a, b, w };
  });
  settle(list, ties, aspect);
  const positions = new Map<string, Point>();
  const radius = new Map<string, number>();
  const clouds: Cloud[] = [];
  for (const s of list) {
    radius.set(s.id, s.r);
    for (const [id, p] of s.members)
      positions.set(id, { x: s.x + p.x, y: s.y + p.y });
    if (s.members.size >= 4)
      clouds.push({
        x: s.x,
        y: s.y,
        r: s.r * 1.25,
        alpha: 0.5,
        color: color(s.id),
        stays: true,
      });
  }
  // Nebelstraßen, wo viele Linien zwei Konstellationen verbinden.
  for (const { a, b, w } of ties) {
    if (w < 2) continue;
    const from = list[a],
      to = list[b];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.floor(length / 260);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      clouds.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        r: 600 + 40 * Math.min(w, 8),
        alpha: Math.min(0.09, 0.02 + 0.006 * w),
        color: cool,
      });
    }
  }
  // Wer keine Verbindung hat, treibt am Rand in Richtung seines Sitzes.
  const reach = Math.max(...list.map((s) => Math.hypot(s.x, s.y) + s.r));
  const loose = ids.filter((id) => !neighbors.get(id)!.size);
  for (const id of loose) {
    const seat = seatOf(id);
    const angle =
      (seat ? Math.atan2(seat.y, seat.x) : hash(id) * 7) + hash(id + "s") - 0.5;
    const way = reach * (0.9 + 0.2 * hash(id + "w"));
    positions.set(id, {
      x: way * Math.cos(angle) * Math.sqrt(aspect),
      y: (way * Math.sin(angle)) / Math.sqrt(aspect),
    });
    head.set(id, id);
  }
  // Ein schwacher Schein fasst alles zu einem Körper zusammen.
  const box = boxOf(positions);
  const whole = Math.max(box.right - box.left, box.bottom - box.top);
  clouds.unshift(
    { x: 0, y: 0, r: whole * 0.6, alpha: 0.2, color: cool },
    { x: 0, y: 0, r: whole * 0.22, alpha: 0.28, color: warm },
  );
  return { positions, box, clouds, head, parent, radius };
}
