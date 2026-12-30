// One measured whole-route alternative is allowed only when it actually
// opens the whole original route. Nothing here changes the picture or hit oracle.
import { openingCamera, standing, type Terrain } from "./camera.ts";
import { hintHeight, type Frame, type Open } from "./frame.ts";
import { figureText, figureWidth } from "./lines.ts";
import type { Measure } from "./open-sky.ts";
import {
  center,
  gap,
  overlaps,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { pointRoom, symbolSizes } from "./sizes.ts";
import { visibleStrokeLength } from "./texts.ts";
import { hit, hitReference, sceneOf } from "./touch.ts";
import { figurePlace, within } from "./way-layout.ts";

/** Avoid even compiling a prospective picture for ordinary ways. The old
 * measured layout must actually have a station cut off at its own opening. */
export function clippedWayOpening(terrain: Terrain) {
  const net = terrain.net,
    way = net?.way;
  if (!net || !way?.destination || way.dense || net.opens / net.k0 >= 1)
    return false;
  const { screen } = terrain;
  const { stand } = standing(terrain, openingCamera(terrain));
  return [...way.sides.keys()].some((id) => {
    const p = stand(id);
    return (
      p.x < 16 ||
      p.y < 16 ||
      p.x > screen.width - 16 ||
      p.y > screen.height - screen.foot - 16
    );
  });
}
function exact(frame: Frame, p: Point, id: string, relation: boolean) {
  const rounded = { x: Math.round(p.x), y: Math.round(p.y) };
  return [
    hit(frame, p),
    hit(frame, rounded),
    hitReference(frame, p),
    hitReference(frame, rounded),
  ].every(
    (h) =>
      !!h &&
      (relation
        ? "line" in h && h.line.id === id
        : "institution" in h && h.institution === id),
  );
}
export function protectedWayFigures(frame: Frame): ReadonlySet<string> {
  const lines = new Set(frame.selection?.way?.lines);
  return new Set(
    frame.figures
      .filter(
        (f) =>
          lines.has(f.line) &&
          f.text === figureText(f.line) &&
          exact(frame, center(f), f.line.id, true),
      )
      .map((f) => f.line.id),
  );
}
function crossings(lines: readonly Open[]) {
  const turn = (a: Point, b: Point, p: Point) =>
    (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  let count = 0;
  for (let i = 0; i < lines.length; i++)
    for (const r of lines.slice(i + 1)) {
      const l = lines[i];
      if (
        new Set([l.line.source, l.line.target, r.line.source, r.line.target])
          .size < 4
      )
        continue;
      if (
        turn(l.from, l.to, r.from) * turn(l.from, l.to, r.to) < 0 &&
        turn(r.from, r.to, l.from) * turn(r.from, r.to, l.to) < 0
      )
        count++;
    }
  return count;
}
/** Prove the proposed canonical opening with the actual placed Frame and
 * exact rounded tap oracle. Return only truly unplaceable opening values;
 * undefined rejects the alternative, including a lost optional value which
 * still had a legal slot before any optional label or figure was placed. */
export function denseWayOpeningProof(
  before: Frame,
  frame: Frame,
  measure: Measure,
): readonly string[] | undefined {
  const net = frame.selection,
    way = net?.way;
  if (!net || !way?.dense || frame.morph !== 1 || !frame.active) return;
  const destination = way.dense.destination;
  const members = new Map(
    frame.items
      .filter((item) => way.sides.has(item.id))
      .map((item) => [item.id, item]),
  );
  if (
    members.size !== way.sides.size ||
    !members.has(net.id) ||
    !members.has(destination)
  )
    return;
  const { width, height, foot, narrow } = frame.screen;
  const floor = height - foot;
  const area = { left: 0, top: 0, right: width, bottom: floor };
  const { large, small } = symbolSizes(narrow);
  const isEnd = (id: string) => id === net.id || id === destination;
  const radius = (id: string) => {
    const item = members.get(id)!;
    return frame.symbols.has(item)
      ? item.size / 2 + (id === net.id ? 4 : 0)
      : 7;
  };
  const stations = [...members].map(([id, item]) => ({
    id,
    item,
    radius: radius(id),
    reserve: square(item, frame.symbols.has(item) ? item.size / 2 : pointRoom),
  }));
  const mandatory: Rect[] = stations.map((s) => s.reserve);
  const norm = (s: string) => s.replace(/[\s\u00ad-]/g, "");
  for (const [id, item] of members) {
    const sign = frame.symbols.has(item),
      r = radius(id);
    if (
      item.alpha < 0.5 ||
      item.x < Math.max(16, r) ||
      item.y < Math.max(16, r) ||
      item.x > width - Math.max(16, r) ||
      item.y > floor - Math.max(16, r) ||
      item.y + r > floor - hintHeight ||
      !exact(frame, item, id, false)
    )
      return;
    if (isEnd(id)) {
      const label = frame.labels.get(item),
        short = frame.institutions.get(id)?.short;
      if (
        !sign ||
        item.size !== (id === net.id ? large : small) ||
        !label ||
        !short ||
        norm(label.lines.join("")) !== norm(short) ||
        !exact(frame, center(label), id, false)
      )
        return;
      mandatory.push(label);
    } else if (!sign && item.size !== 0) return;
  }
  for (let i = 0; i < stations.length; i++)
    for (const b of stations.slice(i + 1)) {
      const a = stations[i];
      if (gap(a.item, b.item) < a.radius + b.radius) return;
    }
  const lines = frame.open.filter((o) => o.own);
  const scene = sceneOf(frame),
    drawn = new Map(
      scene.lines.filter((l) => l.own).map((l) => [l.line.id, l]),
    );
  if (
    lines.length !== way.lines.length ||
    drawn.size !== way.lines.length ||
    crossings(lines) > crossings(before.open.filter((o) => o.own))
  )
    return;
  const labels = [...frame.labels].filter(([item]) => members.has(item.id));
  const figures = frame.figures.filter((f) => way.lines.includes(f.line));
  const erased = [
    ...frame.labels.values(),
    ...frame.figures,
    ...(frame.headings ?? []),
  ];
  const rooms = [
    ...labels.map(([item, box]) => ({ id: item.id, box })),
    ...figures.map((box) => ({ id: undefined, box })),
  ];
  for (let i = 0; i < rooms.length; i++) {
    const a = rooms[i];
    if (
      a.box.left < 0 ||
      a.box.top < 0 ||
      a.box.right > width ||
      a.box.bottom > floor - hintHeight ||
      rooms.slice(i + 1).some((b) => overlaps(a.box, b.box)) ||
      stations.some(
        (s) => s.id !== a.id && overlaps(a.box, square(s.item, s.radius)),
      )
    )
      return;
  }
  const deferred: string[] = [];
  for (const line of way.lines) {
    const o = lines.find((o) => o.line === line),
      target = drawn.get(line.id);
    if (
      !o ||
      target?.line !== line ||
      !exact(frame, center(target.box), line.id, true) ||
      visibleStrokeLength(o, area, erased) <= 1e-6 ||
      gap(o.from, o.to) - radius(line.source) - radius(line.target) < 26 ||
      (width <= height ? o.from.y >= o.to.y : o.from.x >= o.to.x)
    )
      return;
    if (
      stations.some(
        (s) =>
          s.id !== line.source &&
          s.id !== line.target &&
          within(o.from, o.to, square(s.item, s.radius)),
      ) ||
      labels.some(
        ([item, box]) =>
          item.id !== line.source &&
          item.id !== line.target &&
          within(o.from, o.to, box),
      ) ||
      figures.some((f) => f.line !== line && within(o.from, o.to, f))
    )
      return;
    if (!line.value) continue;
    const figure = figures.find((f) => f.line === line);
    if (figure) {
      if (
        !target.figure ||
        figure.text !== figureText(line) ||
        !exact(frame, center(figure), line.id, true)
      )
        return;
      continue;
    }
    if (target.figure) return;
    const free = (box: Rect) =>
      box.left >= 2 &&
      box.top >= 2 &&
      box.right <= width - 2 &&
      box.bottom <= floor - hintHeight &&
      mandatory.every((r) => !overlaps(r, box)) &&
      lines.every((other) => other === o || !within(other.from, other.to, box));
    if (figurePlace(o.from, o.to, figureWidth(line, measure), free)) return;
    deferred.push(line.id);
  }
  return deferred;
}
