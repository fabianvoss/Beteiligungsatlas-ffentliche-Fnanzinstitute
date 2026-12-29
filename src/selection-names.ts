// Preserve the previously visible names as a congested selection opens. The
// actual place giver judges both the old and proposed circle; this module
// only looks for local point clearances in the geometry of the circle.
import { split, type Member, type Room } from "./circle.ts";
import { clearChords } from "./circle-clearance.ts";
import { spots } from "./closeup.ts";
import { rowsOf, type Line } from "./lines.ts";
import type { Measure, OpenSky, Screen } from "./open-sky.ts";
import { crosses, gap, off, overlaps, square, type Point } from "./point.ts";
import { halfSymbol, symbolSizes } from "./sizes.ts";
import { focusRooms, placeTexts, type Want } from "./texts.ts";

type Places = Map<string, Point>;

// Several hundred members belong to the separate star-cloud design (#174).
// Preserve the original divided circle until that design is implemented.
const starCloudMembers = 200;

/** Ask the place giver whether the dense ring leaves a room for the name.
 * If not, try moving only points that physically occupy that room, along
 * their own radius, retaining every previously placed neighbor name. */
export function namedCircle(
  id: string,
  members: Member[],
  own: readonly Line[],
  sky: Pick<OpenSky, "degree">,
  space: Room,
  screen: Screen,
  measure: Measure,
  recorded: readonly Line[] = [],
) {
  const circle = split(members, space);
  if (members.length >= starCloudMembers) return circle;
  const chords =
    members.length <= 24
      ? recorded.filter(
          ({ source, target }) => circle.has(source) && circle.has(target),
        )
      : [];
  if (
    members.length <= 24 &&
    !chords.some(
      ({ source, target }) =>
        off({ x: 0, y: 0 }, circle.get(source)!, circle.get(target)!) <=
        symbolSizes(screen.narrow).large / 2 + 8,
    )
  )
    return circle;
  const middle = {
    x: screen.width / 2,
    y: (screen.height - screen.foot) / 2,
  };
  const { small, large } = symbolSizes(screen.narrow);
  const ordered = [...members].sort(
    (a, b) =>
      ((b.share ?? -1) - (a.share ?? -1)) * 1000 +
        sky.degree(b.id) -
        sky.degree(a.id) || (a.id < b.id ? -1 : 1),
  );
  const rows = new Map<string, ReturnType<typeof rowsOf>>();
  for (const line of own)
    if (line.value) {
      const other = line.source === id ? line.target : line.source;
      rows.set(other, [...(rows.get(other) ?? []), ...rowsOf(line)]);
    }
  const placed = (places: Places) => {
    const wants: Want[] = [
      {
        id,
        ...middle,
        role: "chosen",
        size: large,
        alpha: 1,
        degree: sky.degree(id),
        name: true,
        rows: [],
        sides: focusSides(id, places, measure, screen),
      },
    ];
    for (const { id: other } of ordered) {
      const { x, y } = places.get(other)!;
      wants.push({
        id: other,
        x: x + middle.x,
        y: y + middle.y,
        role: "neighbor",
        size: small,
        alpha: 1,
        degree: sky.degree(other),
        name: true,
        rows: rows.get(other) ?? [],
        sides: outwardSides(x, y, screen.narrow),
      });
    }
    return placeTexts(
      wants,
      {
        screen,
        zoom: 5,
        sparse: false,
        open: [],
        net: { way: false, figures: false },
      },
      { sides: new Map(), slots: new Map() },
      measure,
    );
  };
  const before = placed(circle);
  if (members.length <= 24) {
    return clearChords(
      circle,
      chords,
      large / 2 + 8,
      small / 2 + 1,
      halfSymbol(true, screen.narrow),
      middle,
      (candidate) => {
        const after = placed(candidate);
        if (
          ![...before.labels.keys()].every((name) => after.labels.has(name)) ||
          ![...before.symbols].every((symbol) => after.symbols.has(symbol))
        )
          return false;
        // Do not introduce a new line through somebody else's name.
        const through = (
          places: Places,
          labels: ReturnType<typeof placed>["labels"],
          line: Line,
          name: string,
        ) => {
          if (line.source === name || line.target === name) return false;
          const a = places.get(line.source) ?? { x: 0, y: 0 };
          const b = places.get(line.target) ?? { x: 0, y: 0 };
          const label = labels.get(name);
          return (
            !!label &&
            crosses(
              { x: a.x + middle.x, y: a.y + middle.y },
              { x: b.x + middle.x, y: b.y + middle.y },
              label,
            )
          );
        };
        const point = (places: Places, id: string) =>
          places.get(id) ?? { x: 0, y: 0 };
        return [...own, ...chords].every((line) => {
          if (
            ![...after.labels.keys()].every(
              (name) =>
                !through(candidate, after.labels, line, name) ||
                through(circle, before.labels, line, name),
            )
          )
            return false;
          // A newly obstructed line would cease to be independently tappable.
          return [...circle.keys()].every((other) => {
            if (other === line.source || other === line.target) return true;
            const clearance = (places: Places) =>
              off(
                point(places, other),
                point(places, line.source),
                point(places, line.target),
              );
            return (
              clearance(candidate) >= Math.min(clearance(circle), small / 2 + 1)
            );
          });
        });
      },
    );
  }
  if (before.labels.has(id)) {
    // The highest known holdings must not disappear merely because the center
    // already has its name. Try only a tightly local move of a missing leading
    // neighbor. The rest of a dense net still has its honest unnamed hint.
    let current = circle;
    let earlier = before;
    for (const { id: other } of ordered
      .filter(({ share, id }) => share !== null && rows.has(id))
      .slice(0, 2)) {
      if (earlier.labels.has(other)) continue;
      const lines = [
        ...own,
        ...recorded.filter(
          ({ source, target }) => current.has(source) && current.has(target),
        ),
      ];
      for (const q of localPoints(
        current,
        other,
        space,
        middle,
        large,
        small,
      )) {
        if ([...current].some(([name, p]) => name !== other && gap(q, p) < 18))
          continue;
        const candidate = new Map(current);
        candidate.set(other, q);
        const after = placed(candidate);
        if (!after.labels.has(other)) continue;
        if (!keepsNames(earlier, after)) continue;
        if (
          !keepsLines(current, candidate, earlier, after, lines, middle, small)
        )
          continue;
        current = candidate;
        earlier = after;
        break;
      }
    }
    return current;
  }
  const preserves = (candidate: Places) => {
    const labels = placed(candidate).labels;
    return (
      labels.has(id) &&
      [...before.labels.keys()].every((other) => labels.has(other))
    );
  };
  for (const [skip, angle] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [4, 0],
    [8, 0],
    [12, 0],
    [16, 0],
    [-1, 0],
    [-3, 0],
    [-5, 0],
    [-9, 0],
    ...[0.06, -0.06, 0.12, -0.12, 0.2, -0.2].flatMap((a) => [
      [0, a],
      [2, a],
      [4, a],
    ]),
  ])
    for (const box of focusRooms(id, measure, screen.narrow)) {
      const blockers = [...circle].filter(([, p]) =>
        overlaps(box, square(p, 9)),
      );
      if (!blockers.length) continue;
      const candidate = new Map(circle);
      for (const [other] of blockers) candidate.delete(other);
      for (const [other, p] of skip < 0 ? [...blockers].reverse() : blockers) {
        const radial = Math.hypot(p.x / space.a, p.y / space.b);
        const original = Math.atan2(p.y / space.b, p.x / space.a);
        const separation = [...circle.values()].reduce((min, v) => {
          if (
            v === p ||
            Math.abs(Math.hypot(v.x / space.a, v.y / space.b) - radial) > 0.001
          )
            return min;
          const other = Math.atan2(v.y / space.b, v.x / space.a);
          const apart = Math.abs(
            Math.atan2(Math.sin(other - original), Math.cos(other - original)),
          );
          return Math.min(min, apart);
        }, Math.PI);
        const turned =
          original +
          Math.sign(angle) * Math.min(Math.abs(angle), separation * 0.4);
        const ray = angle
          ? {
              x: Math.cos(turned) * space.a * radial,
              y: Math.sin(turned) * space.b * radial,
            }
          : p;
        const distance = Math.hypot(ray.x, ray.y);
        let found: Point | undefined;
        let seen = 0;
        for (let shift = 2; shift <= 100; shift += 2) {
          const q = {
            x: (ray.x * (distance + shift)) / distance,
            y: (ray.y * (distance + shift)) / distance,
          };
          if (Math.abs(q.x) > middle.x - 12 || Math.abs(q.y) > middle.y - 12)
            continue;
          if (
            overlaps(box, square(q, 9)) ||
            [...candidate.values()].some((v) => gap(q, v) < 18)
          )
            continue;
          if (seen++ < (skip < 0 ? -skip - 1 : skip)) continue;
          found = q;
          break;
        }
        if (!found) break;
        candidate.set(other, found);
      }
      if (candidate.size === circle.size) {
        // Restore the original order of the points for surroundingNet.
        const ordered = new Map(
          [...circle.keys()].map((other) => [other, candidate.get(other)!]),
        );
        if (preserves(ordered)) return ordered;
      }
    }
  return circle;
}

/** The small neighborhood of one point, without passing another on its ring. */
function localPoints(
  circle: Places,
  id: string,
  space: Room,
  middle: Point,
  large: number,
  small: number,
) {
  const p = circle.get(id)!;
  const radial = Math.hypot(p.x / space.a, p.y / space.b);
  const original = Math.atan2(p.y / space.b, p.x / space.a);
  const separation = [...circle.values()].reduce((min, v) => {
    if (
      v === p ||
      Math.abs(Math.hypot(v.x / space.a, v.y / space.b) - radial) > 0.001
    )
      return min;
    const angle = Math.atan2(v.y / space.b, v.x / space.a) - original;
    return Math.min(
      min,
      Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))),
    );
  }, Math.PI);
  const points: Point[] = [];
  for (const turn of [0, 0.15, -0.15, 0.3, -0.3, 0.4, -0.4]) {
    const angle = original + turn * separation;
    const ray = {
      x: Math.cos(angle) * space.a * radial,
      y: Math.sin(angle) * space.b * radial,
    };
    const distance = Math.hypot(ray.x, ray.y);
    for (let shift = -small; shift <= small; shift += 4) {
      if (distance + shift < large / 2 + small / 2 + 2) continue;
      const q = {
        x: (ray.x * (distance + shift)) / distance,
        y: (ray.y * (distance + shift)) / distance,
      };
      if (
        gap(p, q) > small ||
        Math.abs(q.x) > middle.x - small / 2 ||
        Math.abs(q.y) > middle.y - small / 2
      )
        continue;
      points.push(q);
    }
  }
  return points.sort((a, b) => gap(a, p) - gap(b, p));
}

type Given = ReturnType<typeof placeTexts>;
const keepsNames = (before: Given, after: Given) =>
  [...before.labels.keys()].every((id) => after.labels.has(id)) &&
  [...before.symbols].every((id) => after.symbols.has(id));

/** A name may gain room, but no other line or symbol loses its room. */
function keepsLines(
  original: Places,
  candidate: Places,
  before: Given,
  after: Given,
  lines: readonly Line[],
  middle: Point,
  small: number,
) {
  const point = (places: Places, id: string) =>
    places.get(id) ?? { x: 0, y: 0 };
  const onScreen = (p: Point) => ({ x: p.x + middle.x, y: p.y + middle.y });
  const through = (
    places: Places,
    labels: Given["labels"],
    line: Line,
    name: string,
  ) => {
    const label = labels.get(name);
    return (
      !!label &&
      crosses(
        onScreen(point(places, line.source)),
        onScreen(point(places, line.target)),
        label,
      )
    );
  };
  return lines.every((line) => {
    const own = (id: string) => id === line.source || id === line.target;
    if (
      ![...after.labels.keys()].every(
        (name) =>
          own(name) ||
          !through(candidate, after.labels, line, name) ||
          through(original, before.labels, line, name),
      )
    )
      return false;
    const clearance = (places: Places, other: string) =>
      off(
        point(places, other),
        point(places, line.source),
        point(places, line.target),
      );
    return [...original.keys()].every(
      (other) =>
        own(other) ||
        clearance(candidate, other) >=
          Math.min(clearance(original, other), small / 2 + 1) - 1e-6,
    );
  });
}

export function focusSides(
  id: string,
  circle: Places,
  measure: Measure,
  { narrow }: Screen,
) {
  const middle = { x: 0, y: 0 };
  const { width: w, height: h } = measure.block(id);
  const radius = halfSymbol(true, narrow);
  const passed = spots(middle, radius, w, h).map(([left, top]) => {
    const box = { left, top, right: left + w, bottom: top + h };
    return [...circle.values()].filter((p) => crosses(middle, p, box)).length;
  });
  return [2, 3, 0, 1, 4, 5, 6, 7].sort((a, b) => passed[a] - passed[b]);
}

/** Which sides of the neighbor face away from the selection (as drawn). */
export function outwardSides(dx: number, dy: number, narrow: boolean) {
  const order =
    Math.abs(dx) < (narrow ? 45 : 70)
      ? dy < 0
        ? [3, 0, 1, 6, 7, 2]
        : [2, 0, 1, 4, 5, 3]
      : dx > 0
        ? [0, 2, 3, 4, 6, 1, 5, 7]
        : [1, 2, 3, 5, 7, 0, 4, 6];
  return [...order, 8, 9, 10, 11, 12, 13, 14, 15];
}
