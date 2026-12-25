// Die drei Formen um eine Auswahl. Alle Maße sind Bildpunkte um die Auswahl bei
// Zoom 1 der Detailansicht.
import type { Point } from "../layout.ts";

export type Form = "A" | "B" | "C";
export const forms: Record<Form, string> = {
  A: "Umlaufbahnen",
  B: "Geteilter Kreis",
  C: "Bündel",
};

export type Member = {
  id: string;
  /** Owner or sponsor of the selection, otherwise its holding. */
  owner: boolean;
  /** For the order, null if open. */
  share: number | null;
  /** Those of one group stand together and form a bundle. */
  group: string;
};
export type Bundle = {
  id: string;
  label: string;
  owner: boolean;
  members: string[];
  at: Point;
  /** From this zoom on it stands open. */
  opens: number;
  /** Where each member stands then. */
  open: Map<string, Point>;
};
export type Shape = { places: Map<string, Point>; bundles: Bundle[] };

type Room = { a: number; b: number; spacing: number };

/** Half axes of the ellipse that uses the picture. Names need room beside it. */
function room(width: number, height: number): Room {
  const narrow = width <= 760;
  const b = Math.max(90, height / 2 - (narrow ? 48 : 38));
  return {
    a: Math.max(
      90,
      Math.min(width / 2 - (narrow ? 50 : 130), narrow ? 170 : b * 2.1),
    ),
    b,
    spacing: narrow ? 40 : 46,
  };
}

/** A point on the ellipse at `u`, the share of its length clockwise from the top. */
function ellipse(a: number, b: number) {
  const steps = 360;
  const lengths = [0];
  const point = (i: number) => {
    const angle = (2 * Math.PI * i) / steps - Math.PI / 2;
    return { x: a * Math.cos(angle), y: b * Math.sin(angle) };
  };
  for (let i = 1; i <= steps; i++) {
    const p = point(i - 1),
      q = point(i);
    lengths.push(lengths[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
  }
  const total = lengths[steps];
  return {
    length: total,
    at(u: number) {
      const wanted = (((u % 1) + 1) % 1) * total;
      let low = 0,
        high = steps;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (lengths[middle] <= wanted) low = middle;
        else high = middle;
      }
      return point(
        low + (wanted - lengths[low]) / (lengths[high] - lengths[low] || 1),
      );
    },
  };
}

const bySize = (x: Member, y: Member) =>
  (y.share ?? -1) - (x.share ?? -1) || x.id.localeCompare(y.id);

/** A: two or three orbits, the highest shares inside. */
function orbits(members: Member[], { a, b, spacing }: Room) {
  const places = new Map<string, Point>();
  const sorted = [...members].sort(bySize);
  const n = sorted.length;
  const sizes =
    n <= 9
      ? [0.86]
      : n <= 24
        ? [0.58, 1]
        : n <= 70
          ? [0.46, 0.73, 1]
          : [0.4, 0.6, 0.8, 1];
  const rings = sizes.map((size) => ellipse(a * size, b * size));
  const total = rings.reduce((sum, r) => sum + r.length, 0);
  let done = 0;
  rings.forEach((ring, i) => {
    const count =
      i === rings.length - 1
        ? n - done
        : Math.min(
            n - done,
            Math.floor(ring.length / spacing),
            Math.round((n * ring.length) / total),
          );
    sorted.slice(done, done + count).forEach((member, k) => {
      places.set(member.id, ring.at((k + (i % 2 ? 0.5 : 0)) / count));
    });
    done += count;
  });
  return places;
}

/** How many arcs lie one behind the other. */
function depth(n: number, { a, b, spacing }: Room) {
  let fits = 0,
    arcs = 0;
  for (const size of [1, 0.76, 0.53, 0.33]) {
    fits += (ellipse(a * size, b * size).length / spacing) * 0.8;
    arcs++;
    if (fits >= n) break;
  }
  return arcs;
}

/**
 * B: owners start at the top, holdings at the bottom. Each side gets as much of
 * the circle as its number needs.
 */
function split<T extends { id: string; owner: boolean }>(
  units: T[],
  space: Room,
) {
  const places = new Map<string, Point & { u: number }>();
  const n = units.length;
  const top = units.filter((u) => u.owner),
    bottom = units.filter((u) => !u.owner);
  const both = top.length && bottom.length;
  const fraction = both
    ? Math.max(0.16, Math.min(0.84, top.length / n))
    : top.length
      ? 1
      : 0;
  const arcs = depth(n, space);
  const sizes = n <= 7 ? [0.86] : [1, 0.76, 0.53, 0.33].slice(0, arcs);
  const rings = sizes.map((size) => ellipse(space.a * size, space.b * size));
  const place = (list: T[], middle: number, part: number) => {
    // A gap between the two sides.
    const used = both ? part - 0.04 : part;
    list.forEach((unit, i) => {
      const u =
        part === 1
          ? middle + i / list.length
          : middle - used / 2 + ((i + 0.5) / list.length) * used;
      const ring = rings[i % rings.length];
      places.set(unit.id, { ...ring.at(u), u });
    });
  };
  place(top, 0, fraction);
  place(bottom, 0.5, 1 - fraction);
  return places;
}

export function shape(
  form: Form,
  members: Member[],
  width: number,
  height: number,
): Shape {
  const space = room(width, height);
  if (form === "A") return { places: orbits(members, space), bundles: [] };
  const groups = new Map<string, Member[]>();
  for (const member of [...members].sort(
    (x, y) => x.group.localeCompare(y.group, "de") || bySize(x, y),
  )) {
    const key = (member.owner ? "o " : "u ") + member.group;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(member);
  }
  const bundled = form === "C" && members.length > 12;
  const units = [...groups].flatMap(([key, list]) =>
    bundled && list.length >= 4
      ? [{ id: "bündel " + key, owner: list[0].owner, list }]
      : list.map((m) => ({ id: m.id, owner: m.owner, list: [m] })),
  );
  const spots = split(units, space);
  const places = new Map<string, Point>();
  const bundles: Bundle[] = [];
  for (const unit of units) {
    const at = spots.get(unit.id)!;
    if (!unit.id.startsWith("bündel ")) {
      places.set(unit.id, at);
      continue;
    }
    const nearest = Math.min(
      Math.hypot(at.x, at.y),
      ...[...spots]
        .filter(([id]) => id !== unit.id)
        .map(([, p]) => Math.hypot(p.x - at.x, p.y - at.y)),
    );
    // A sunflower of the members, on the screen once the bundle stands open.
    const radius = 27 * Math.sqrt(unit.list.length);
    const opens = Math.max(1.7, Math.min(4, (radius * 1.5) / nearest));
    const open = new Map(
      unit.list.map((m, i) => {
        const r = 27 * Math.sqrt(i + 0.5);
        const angle = i * 2.39996;
        return [
          m.id,
          {
            x: at.x + (r * Math.cos(angle)) / opens,
            y: at.y + (r * Math.sin(angle)) / opens,
          },
        ];
      }),
    );
    unit.list.forEach((m) => places.set(m.id, at));
    bundles.push({
      id: unit.id,
      label: `${unit.list[0].group} (${unit.list.length})`,
      owner: unit.owner,
      members: unit.list.map((m) => m.id),
      at,
      opens,
      open,
    });
  }
  return { places, bundles };
}
