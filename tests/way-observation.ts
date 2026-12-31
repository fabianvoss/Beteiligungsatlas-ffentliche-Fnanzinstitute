// #192: one real, settled frame. All observations are from the same
// Picture and Painter used by the app; no alternative layout is drawn.
import type { Frame } from "../src/frame.ts";
import { hintHeight } from "../src/frame.ts";
import { Lettering } from "../src/lettering.ts";
import { figureText, figureWidth, type Line } from "../src/lines.ts";
import { hyphenated } from "../src/model.ts";
import type { Picture, Scene } from "../src/picture.ts";
import {
  center,
  gap,
  overlaps,
  square,
  type Point,
  type Rect,
} from "../src/point.ts";
import { within } from "../src/way-layout.ts";
import { observeNet, watchNet } from "./net-observation.ts";
import { completeMapName } from "./selected-name.ts";
import {
  reachability,
  compoundShortage,
  type NetObservation,
} from "./net-reachability.ts";

const frameOf = (picture: Picture) =>
  (picture as unknown as { last: Frame }).last;
export const compactOpening = (frame: Frame) => {
  const way = frame.selection?.way;
  return !!way && "compact" in way && !!way.compact;
};
const exact = (picture: Picture, id: string, p: Point) =>
  [p, { x: Math.round(p.x), y: Math.round(p.y) }].every((at) => {
    const h = picture.hit(at);
    return !!h && "institution" in h && h.institution === id;
  });
export const distanceToStroke = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    ),
  );
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};

export function wayObservation(
  picture: Picture,
  scene: Scene,
  paint: ReturnType<typeof watchNet>,
  pose: string,
) {
  const frame = frameOf(picture),
    selection = frame.selection!,
    way = selection.way!;
  const lines = way.lines,
    members = [...way.sides.keys()];
  const observation = observeNet(picture, scene, paint, lines, members, pose);
  for (const seen of observation.members) {
    const n = scene.institutions.find((n) => n.id === seen.id);
    if (seen.name && (!n?.name || !exact(picture, seen.id, center(n.name))))
      seen.name = undefined;
  }
  const expected = {
    members: members.map((id) => ({
      id,
      name: frame.institutions.get(id)!.short,
    })),
    lines: lines.map((line) => ({
      id: line.id,
      quote: line.value ? figureText(line) : undefined,
    })),
  };
  return { observation, expected };
}

/** Evidence for suppressed quotes: every actual nine-slot rectangle, with
 * the obstacles that occupy it. A free actual slot is not a waiver. */
function quoteShortages(
  frame: Frame,
  scene: Scene,
  lines: readonly Line[],
  observation: NetObservation,
) {
  const { width, height, foot } = frame.screen;
  const floor = height - foot - (scene.unnamed ? hintHeight : 2);
  const measure = new Lettering((id) =>
    hyphenated(frame.institutions.get(id)!.short),
  );
  const own = frame.open.filter((o) => o.own);
  const taken: { id: string; box: Rect }[] = [
    ...scene.institutions
      .filter((n) => !n.pale)
      .map((n) => ({
        id: "station:" + n.id,
        box: square(n, n.symbol ? n.size / 2 : 9),
      })),
    ...[...frame.labels].map(([n, box]) => ({ id: "name:" + n.id, box })),
    ...frame.figures.map((box) => ({ id: "quote:" + box.line.id, box })),
  ];
  return lines
    .filter(
      (line) =>
        !!line.value &&
        !observation.lines.some(
          (l) => l.id === line.id && l.quote === figureText(line),
        ),
    )
    .map((line) => {
      const open = own.find((o) => o.line === line);
      const slots = open
        ? [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7].map((t) => {
            const x = open.from.x + (open.to.x - open.from.x) * t,
              y = open.from.y + (open.to.y - open.from.y) * t,
              w = figureWidth(line, measure);
            const box = {
              left: x - w / 2,
              right: x + w / 2,
              top: y - 7,
              bottom: y + 7,
            };
            const by = [
              ...(box.left < 2 ||
              box.top < 2 ||
              box.right > width - 2 ||
              box.bottom > floor
                ? ["edge"]
                : []),
              ...taken.filter((p) => overlaps(p.box, box)).map((p) => p.id),
              ...own
                .filter((o) => o !== open && within(o.from, o.to, box) > 0)
                .map((o) => "line:" + o.line.id),
            ];
            return { t, box, by };
          })
        : [];
      return { id: line.id, slots };
    });
}

export function openingWay(
  picture: Picture,
  scene: Scene,
  paint: ReturnType<typeof watchNet>,
) {
  const frame = frameOf(picture),
    net = frame.selection!,
    way = net.way!;
  const { observation, expected } = wayObservation(
    picture,
    scene,
    paint,
    "opening",
  );
  const errors = [...reachability(expected, [observation]).opening];
  const places = scene.institutions.filter((n) => way.sides.has(n.id));
  const { width, height, foot } = frame.screen,
    floor = height - foot - (scene.unnamed ? hintHeight : 0);
  const radius = (id: string) => {
    const n = places.find((n) => n.id === id)!;
    return n.symbol ? n.size / 2 : 7;
  };
  for (const n of places) {
    const r = radius(n.id);
    if (n.x - r < 0 || n.y - r < 0 || n.x + r > width || n.y + r > floor)
      errors.push("cropped station:" + n.id);
    for (const other of places)
      if (other.id !== n.id && gap(other, n) < r + radius(other.id))
        errors.push("overlapping stations:" + n.id + "/" + other.id);
  }
  for (const id of [net.id, way.destination]) {
    const item = observation.members.find((n) => n.id === id);
    if (
      !id ||
      !item?.painted ||
      !item.hit ||
      !item.symbol ||
      !item.name ||
      !completeMapName(item.name, frame.institutions.get(id)!.short)
    )
      errors.push("endpoint:" + id);
  }
  for (const line of way.lines) {
    const open = frame.open.find((o) => o.own && o.line === line);
    if (!open) continue;
    const stroke = paint.strokes.find(
      (s) => gap(s.from, open.from) < 1e-6 && gap(s.to, open.to) < 1e-6,
    );
    if (!stroke) continue;
    const down = width <= height;
    if (down ? open.from.y >= open.to.y : open.from.x >= open.to.x)
      errors.push("route order:" + line.id);
    for (const [item, label] of frame.labels)
      if (
        way.sides.has(item.id) &&
        item.id !== line.source &&
        item.id !== line.target &&
        within(stroke.from, stroke.to, label) > 0
      )
        errors.push("foreign name:" + line.id + "/" + item.id);
    for (const figure of frame.figures)
      if (figure.line !== line && within(stroke.from, stroke.to, figure) > 0)
        errors.push("foreign quote:" + line.id + "/" + figure.line.id);
    for (const p of places)
      if (
        p.id !== line.source &&
        p.id !== line.target &&
        distanceToStroke(p, stroke.from, stroke.to) <
          radius(p.id) + stroke.width / 2
      )
        errors.push("foreign station:" + line.id + "/" + p.id);
  }
  for (const n of places) {
    const seen = observation.members.find((m) => m.id === n.id);
    if (n.symbol && !seen?.symbol) errors.push("clipped symbol:" + n.id);
    if (
      n.name &&
      (!seen?.name ||
        !completeMapName(seen.name, frame.institutions.get(n.id)!.short))
    )
      errors.push("clipped name:" + n.id);
  }
  for (const figure of frame.figures)
    if (
      way.lines.includes(figure.line) &&
      !observation.lines.some(
        (l) => l.id === figure.line.id && l.quote === figureText(figure.line),
      )
    )
      errors.push("incomplete drawn quote:" + figure.line.id);
  const shortages = quoteShortages(frame, scene, way.lines, observation);
  for (const s of shortages)
    if (!compoundShortage(s.slots))
      errors.push("unresolved quote space:" + s.id);
  return { observation, expected, errors, shortages };
}
export function geometryOf(frame: Frame) {
  const n = frame.selection!,
    w = n.way!;
  return {
    focus: n.id,
    destination: w.destination,
    zoom: n.k0,
    middle: w.middle,
    box: w.box,
    points: [...w.sides].map(([id, side]) => ({ id, side, at: n.net.get(id) })),
    lineIds: w.lines.map((l) => l.id),
  };
}

/** Use the actual camera movement behind a public zoom/drag. Never rewrite a
 * position; after each gesture read the new actual position before moving again. */
export async function visitWay(
  current: () => {
    frame: Frame;
    paint: ReturnType<typeof watchNet>;
    picture: Picture;
    scene: Scene;
  },
  move: (factor: number, from: Point, to?: Point) => void | Promise<void>,
) {
  const first = current(),
    before = openingWay(first.picture, first.scene, first.paint);
  const { picture } = first;
  const { width, height, foot } = first.frame.screen;
  const middle = { x: width / 2, y: (height - foot) / 2 };
  const observations = [before.observation],
    poses = [{ pose: "opening", camera: first.frame.camera }];
  const tally = () => reachability(before.expected, observations);
  const take = () => {
    const { frame, paint, scene } = current();
    const pose = "near-" + observations.length;
    observations.push(wayObservation(picture, scene, paint, pose).observation);
    poses.push({ pose, camera: frame.camera });
  };
  async function bring(target: () => Point | undefined) {
    for (let i = 0; i < 14; i++) {
      const p = target();
      if (!p || gap(p, middle) < 3) break;
      const to = {
        x: Math.max(4, Math.min(width - 4, middle.x - (p.x - middle.x) / 2)),
        y: Math.max(
          4,
          Math.min(height - foot - 4, middle.y - (p.y - middle.y) / 2),
        ),
      };
      const from = {
        x: Math.max(4, Math.min(width - 4, middle.x + (p.x - middle.x) / 2)),
        y: Math.max(
          4,
          Math.min(height - foot - 4, middle.y + (p.y - middle.y) / 2),
        ),
      };
      await move(1, from, to);
      const moved = target();
      if (!moved || gap(moved, p) < 1) break;
    }
  }
  for (const desired of [2.4, 5.7]) {
    let f = current().frame;
    const z = f.camera.k / f.selection!.k0;
    if (desired > z) {
      await move(desired / z, middle);
      take();
    }
    for (const id of tally().pendingMembers) {
      if (!tally().pendingMembers.includes(id)) continue;
      await bring(() => current().frame.positions.get(id));
      take();
    }
    for (const id of tally().pendingLines) {
      if (!tally().pendingLines.includes(id)) continue;
      const line = first.frame.selection!.way!.lines.find((l) => l.id === id)!;
      await bring(() => {
        const f = current().frame,
          a = f.positions.get(line.source)!,
          b = f.positions.get(line.target)!;
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      });
      take();
    }
    if (!tally().pendingMembers.length && !tally().pendingLines.length) break;
  }
  return {
    ...tally(),
    observations,
    poses,
    geometry: geometryOf(current().frame),
  };
}
