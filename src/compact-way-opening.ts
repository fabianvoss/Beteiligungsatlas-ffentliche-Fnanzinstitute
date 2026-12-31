// A proposed compact way is accepted only from the same prospective frame
// that the normal map composes at its real opening. No positions are changed
// here. The native browser checks the subsequent painting and near details.
import { hintHeight, type Item, type Open } from "./frame.ts";
import { figureText, figureWidth, type Line } from "./lines.ts";
import type { Measure } from "./open-sky.ts";
import {
  center,
  gap,
  holds,
  overlaps,
  passage,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { symbolSizes, wayPointRoom } from "./sizes.ts";
import { hit, sceneOf, type Tappable } from "./touch.ts";
import { figurePlace, stepCrossesStation, within } from "./way-layout.ts";

const rounded = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const exact = (frame: Tappable, p: Point, expected: string | Line) =>
  [p, rounded(p)].every((at) => {
    const h = hit(frame, at);
    return (
      !!h &&
      (typeof expected === "string"
        ? "institution" in h && h.institution === expected
        : "line" in h && h.line === expected)
    );
  });
const enclosed = (a: Rect, b: Rect) =>
  a.left >= b.left &&
  a.right <= b.right &&
  a.top >= b.top &&
  a.bottom <= b.bottom;
const areaOf = (frame: Tappable, hint: number): Rect => ({
  left: 0,
  top: 0,
  right: frame.screen.width,
  bottom: frame.screen.height - frame.screen.foot - hint,
});
const radius = (frame: Tappable, item: Item) =>
  frame.symbols.has(item)
    ? item.size / 2 + (item.id === frame.selection?.id ? 4 : 0)
    : wayPointRoom;
const membersOf = (frame: Tappable) =>
  frame.items.filter((item) => frame.selection?.way?.sides.has(item.id));
const masksOf = (frame: Tappable, members: readonly Item[]) => [
  ...frame.labels.values(),
  ...frame.figures,
  ...members.map((item) => square(item, radius(frame, item))),
  ...[...frame.symbols]
    .filter((item) => !members.includes(item))
    .map((item) => square(item, item.size / 2)),
];

/** A piece of the straight line must remain genuinely exposed. */
function strokeVisible({ from, to }: Open, masks: readonly Rect[], area: Rect) {
  const part = passage(from, to, area);
  if (!part) return false;
  const [start, end] = part;
  const length = gap(from, to);
  let covered = start;
  for (const [a, b] of masks
    .flatMap((mask) => {
      const interval = passage(from, to, mask);
      return interval ? [interval] : [];
    })
    .sort((a, b) => a[0] - b[0])) {
    if (b <= covered) continue;
    if ((Math.min(a, end) - covered) * length >= 1) return true;
    covered = Math.max(covered, b);
    if (covered >= end) return false;
  }
  return (end - covered) * length >= 1;
}
function wrongStation(frame: Tappable, line: Open, members: readonly Item[]) {
  return members.some(
    (item) =>
      item.id !== line.line.source &&
      item.id !== line.line.target &&
      stepCrossesStation(line.from, line.to, item, radius(frame, item)),
  );
}

const normalize = (s: string) => s.replace(/[\s\u00ad-]/g, "");
function completeEnd(frame: Tappable, item: Item, area: Rect) {
  const label = frame.labels.get(item),
    name = frame.institutions.get(item.id)?.short;
  const { large, small } = symbolSizes(frame.screen.narrow);
  return (
    frame.symbols.has(item) &&
    item.size === (item.id === frame.selection?.id ? large : small) &&
    !!label &&
    !!name &&
    normalize(label.lines.join("")) === normalize(name) &&
    enclosed(label, area) &&
    exact(frame, center(label), item.id)
  );
}
/** Whole-way alternative only for a concretely incomplete legacy opening.
 * Names/symbols that are merely optional at this zoom do not trigger it. */
export function legacyWayNeedsCompact(frame: Tappable) {
  const net = frame.selection,
    way = net?.way;
  if (
    !net ||
    !way?.destination ||
    way.compact ||
    !frame.active ||
    frame.morph !== 1 ||
    net.opens / net.k0 >= 1
  )
    return false;
  const scene = sceneOf(frame),
    area = areaOf(frame, scene.unnamed ? hintHeight : 0);
  const members = membersOf(frame);
  if (
    members.length !== way.sides.size ||
    members.some(
      (item) =>
        item.alpha < 0.5 ||
        !enclosed(square(item, Math.max(16, radius(frame, item))), area) ||
        !exact(frame, item, item.id),
    )
  )
    return true;
  if (
    [net.id, way.destination].some((id) => {
      const item = members.find((n) => n.id === id);
      return !item || !completeEnd(frame, item, area);
    })
  )
    return true;
  const masks = masksOf(frame, members);
  return way.lines.some((line) => {
    const open = frame.open.find((o) => o.own && o.line === line);
    return (
      !open ||
      !strokeVisible(open, masks, area) ||
      wrongStation(frame, open, members)
    );
  });
}

/** Keep already accessible, exact values first, not merely a larger count. */
export function protectedWayFigures(frame: Tappable) {
  const lines = frame.selection?.way?.lines ?? [];
  return new Set(
    frame.figures
      .filter(
        (f) =>
          lines.includes(f.line) &&
          f.text === figureText(f.line) &&
          holds(areaOf(frame, 0), center(f)) &&
          exact(frame, center(f), f.line),
      )
      .map((f) => f.line.id),
  );
}

/** The candidate must be complete, with every station hittable, every line
 * represented, and exact endpoint names. An unavailable quote or line target
 * must have no actual opening slot; details are independently tested near. */
export function compactWayFits(frame: Tappable, measure: Measure) {
  const net = frame.selection,
    way = net?.way;
  if (
    !net ||
    !way?.compact ||
    !way.destination ||
    !frame.active ||
    frame.morph !== 1
  )
    return false;
  const { width, height } = frame.screen,
    area = areaOf(frame, hintHeight);
  const members = membersOf(frame);
  if (members.length !== way.sides.size) return false;
  const memberIds = new Set(members.map((item) => item.id));
  if (!memberIds.has(net.id) || !memberIds.has(way.destination)) return false;
  for (const item of members) {
    if (
      item.alpha < 0.5 ||
      !enclosed(square(item, radius(frame, item)), area) ||
      !exact(frame, item, item.id)
    )
      return false;
    if (
      (item.id === net.id || item.id === way.destination) &&
      !completeEnd(frame, item, area)
    )
      return false;
  }
  for (const [i, a] of members.entries())
    if (
      members
        .slice(i + 1)
        .some((b) => gap(a, b) < radius(frame, a) + radius(frame, b))
    )
      return false;
  const labels = [...frame.labels].filter(([item]) => memberIds.has(item.id));
  const figures = frame.figures.filter((f) => way.lines.includes(f.line));
  const rooms = [
    ...labels.map(([item, box]) => ({ id: item.id, box })),
    ...figures.map((box) => ({ id: undefined, box })),
  ];
  for (const [i, a] of rooms.entries())
    if (
      !enclosed(a.box, area) ||
      rooms.slice(i + 1).some((b) => overlaps(a.box, b.box)) ||
      members.some(
        (item) =>
          item.id !== a.id &&
          overlaps(a.box, square(item, radius(frame, item))),
      )
    )
      return false;
  const masks = masksOf(frame, members);
  const slotArea = { ...area, left: 2, top: 2, right: width - 2 };
  const isEnd = (id: string) => id === net.id || id === way.destination;
  const bareSlotMasks = members.map((item) =>
    square(item, isEnd(item.id) ? item.size / 2 : wayPointRoom),
  );
  const allSlotMasks = [
    ...frame.labels.values(),
    ...frame.figures,
    ...members.map((item) =>
      square(item, frame.symbols.has(item) ? item.size / 2 : wayPointRoom),
    ),
    ...frame.items
      .filter(
        (item) =>
          !memberIds.has(item.id) &&
          (frame.symbols.has(item) || frame.labels.has(item)),
      )
      .map((item) => square(item, frame.symbols.has(item) ? item.size / 2 : 5)),
  ];
  const protectedSlotMasks = [
    ...bareSlotMasks,
    ...labels.filter(([item]) => isEnd(item.id)).map(([, box]) => box),
    ...figures.filter((f) => way.compact!.protectedFigures.has(f.line.id)),
  ];
  const lines = frame.open.filter((o) => o.own);
  const scene = sceneOf(frame);
  if (lines.length !== way.lines.length) return false;
  for (const line of way.lines) {
    const step = lines.find((o) => o.line === line);
    if (
      !step ||
      !strokeVisible(step, masks, area) ||
      wrongStation(frame, step, members) ||
      (width <= height ? step.from.y >= step.to.y : step.from.x >= step.to.x)
    )
      return false;
    if (
      labels.some(
        ([item, box]) =>
          item.id !== line.source &&
          item.id !== line.target &&
          within(step.from, step.to, box),
      ) ||
      figures.some((f) => f.line !== line && within(step.from, step.to, f))
    )
      return false;
    const advertised = scene.lines.find((o) => o.own && o.line === line);
    if (!advertised || !exact(frame, center(advertised.box), line)) {
      // A line without an advertised target can still be tappable. If not,
      // actual other targets must consume the entire measured opening stroke.
      let found = false,
        blocked = true,
        sampled = false;
      const length = Math.ceil(gap(step.from, step.to));
      for (let i = 0; i <= length; i++) {
        const t = i / Math.max(1, length),
          p = {
            x: step.from.x + (step.to.x - step.from.x) * t,
            y: step.from.y + (step.to.y - step.from.y) * t,
          };
        if (!holds(area, p)) continue;
        sampled = true;
        if (exact(frame, p, line)) {
          found = true;
          break;
        }
        const h = hit(frame, rounded(p));
        if (!h || ("line" in h && h.line === line)) blocked = false;
      }
      if (!found && !(sampled && blocked)) return false;
    }
    if (!line.value) continue;
    const quote = figures.find((f) => f.line === line);
    if (quote) {
      if (quote.text !== figureText(line) || !exact(frame, center(quote), line))
        return false;
    } else {
      // A measurable legal slot would mean that suppressing the quote has
      // merely hidden an available detail. All actual obstacles count.
      if (
        figurePlace(
          step.from,
          step.to,
          figureWidth(line, measure),
          (box) =>
            enclosed(box, slotArea) &&
            (way.compact!.protectedFigures.has(line.id)
              ? protectedSlotMasks
              : allSlotMasks
            ).every((mask) => !overlaps(mask, box)) &&
            lines.every(
              (other) => other === step || !within(other.from, other.to, box),
            ),
        )
      )
        return false;
    }
  }
  return true;
}
