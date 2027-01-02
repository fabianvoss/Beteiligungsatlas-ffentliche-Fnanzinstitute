// A real painted star need not have an accessible button at this zoom.
import { Picture } from "../src/picture.ts";
import { lineHeight } from "../src/lettering.ts";
import { releaseGrid, type ReleasePoint } from "./release-point.ts";
import { Painter } from "../src/paint.ts";
import { hintHeight, loneNote, type Frame } from "../src/frame.ts";
import { spots } from "../src/closeup.ts";
import type { Measure } from "../src/open-sky.ts";
import { gap } from "../src/point.ts";
import { fullSize, symbolSizes } from "../src/sizes.ts";
import type { Sprites } from "../src/sprites.tsx";
import { strongestGalaxyBinding, type GalaxyPoint } from "./galaxy-gesture.ts";
import { observeNet, watchNet } from "./net-observation.ts";
import { releasedNameSpace } from "./released-name-space.ts";
import type { ReleaseZoom } from "./release-native.ts";
import { sceneOf } from "../src/touch.ts";
import { geometryOf, openingWay } from "./way-observation.ts";
import "../src/app.tsx";

type NativeReleaseZoom = ReleaseZoom & { relative: number };
let last: NativeReleaseZoom | undefined;
let lastFrame: Frame | undefined;
let picture: Picture | undefined;
const draw = Picture.prototype.draw;
Picture.prototype.draw = function () {
  picture = this;
  return draw.call(this);
};
let routeEvidence: () => ReturnType<typeof observeRoute> | undefined = () =>
  undefined;

function observeRoute(
  frame: Parameters<Painter["paint"]>[0],
  paint: ReturnType<typeof watchNet>,
) {
  if (!picture || !frame.active || !frame.selection?.way) return;
  if ((picture as unknown as { last: typeof frame }).last !== frame) return;
  const scene = sceneOf(frame);
  const { observation, errors } = openingWay(picture, scene, paint);
  const stations = [...frame.selection.way.sides.keys()].map((id) => {
    const position = frame.positions.get(id)!;
    const station = scene.institutions.find((p) => p.id === id);
    return { ...position, radius: station?.symbol ? station.size / 2 : 7 };
  });
  return {
    geometry: geometryOf(frame),
    observation,
    errors,
    camera: frame.camera,
    screen: {
      ...frame.screen,
      floor:
        frame.screen.height -
        frame.screen.foot -
        (scene.unnamed ? hintHeight : 0),
    },
    bounds: {
      left: Math.min(...stations.map((p) => p.x - p.radius)),
      right: Math.max(...stations.map((p) => p.x + p.radius)),
      top: Math.min(...stations.map((p) => p.y - p.radius)),
      bottom: Math.max(...stations.map((p) => p.y + p.radius)),
    },
  };
}

function observeReleasedName(
  id: string,
  frame: Parameters<Painter["paint"]>[0],
  paint: ReturnType<typeof watchNet>,
) {
  const point = pointEvidence(id);
  if (!picture || !point?.rested || frame.active || frame.morph !== 0) return;
  const [member] = observeNet(
    picture,
    sceneOf(frame),
    paint,
    [],
    [id],
    "released",
  ).members;
  const label = [...frame.labels].find(([item]) => item.id === id)?.[1];
  const { width, height, foot } = frame.screen;
  // The actual written lines must be in the map. A faint background star
  // under the lettering does not cover it in the painter's top layer.
  const name =
    point.name &&
    label &&
    label.left >= 0 &&
    label.top >= 0 &&
    label.right <= width &&
    label.bottom <= height - foot
      ? label.lines
      : undefined;
  const diameter = point.tiles.find(
    (tile) => tile.symbol && tile.kind === point.kind,
  )?.diameter;
  const symbol = diameter && {
    diameter,
    inside:
      point.local.x >= diameter / 2 &&
      point.local.x <= width - diameter / 2 &&
      point.local.y >= diameter / 2 &&
      point.local.y <= height - foot - diameter / 2,
    covering: frame.items.flatMap((item) => {
      if (item.id === id) return [];
      const tiles = paint.marks.get(
        [item.x, item.y].map((n) => n.toFixed(3)).join(),
      );
      const other = tiles?.find(
        (tile) =>
          tile.symbol && tile.kind === frame.institutions.get(item.id)?.kind,
      )?.diameter;
      return other && gap(item, point.local) < (diameter + other) / 2
        ? [item.id]
        : [];
    }),
  };
  const plannedSize =
    point.name && !symbol
      ? frame.sky.at(frame.camera.k / frame.sky.fit).get(id)?.size
      : undefined;
  return {
    point,
    member,
    name,
    symbol: symbol || undefined,
    sizeLimit:
      plannedSize === undefined
        ? undefined
        : {
            planned: plannedSize,
            full: fullSize(
              frame.sky.degree(id),
              symbolSizes(frame.screen.narrow).small,
            ),
          },
    space: point.name
      ? undefined
      : releasedNameSpace(picture, frame, paint, id),
  };
}

let nameEvidence: (id: string) => ReturnType<typeof observeReleasedName> = () =>
  undefined;
let pointEvidence: (id: string) => ReleasePoint | undefined = () => undefined;
type ReleaseGridHit = ReturnType<typeof releaseGrid>[number] & { hit?: string };
let gridEvidence: (id: string) => ReleaseGridHit[] = () => [];
const original = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites) return original.call(this, frame, step);
  let result = false;
  const paint = watchNet(below.canvas, above.canvas, sprites, () => {
    result = original.call(this, frame, step);
  });
  const { marks, words } = paint;
  lastFrame = frame;
  routeEvidence = () => observeRoute(frame, paint);
  nameEvidence = (id) => observeReleasedName(id, frame, paint);
  const { width, height, foot } = frame.screen;
  const box = above.canvas.getBoundingClientRect();
  const scale = box.width / width;
  const identity = (p: { x: number; y: number }) => {
    const hit = picture?.hit(p);
    return hit && "institution" in hit ? hit.institution : undefined;
  };
  const screenIdentity = ({ x, y }: { x: number; y: number }) =>
    identity({ x: (x - box.x) / scale, y: (y - box.y) / scale });
  pointEvidence = (id) => {
    const item = frame.items.find((i) => i.id === id);
    // The production frame positions include even items culled outside the canvas.
    // An absent item may prove only an outside point, never a painted hit.
    const position = item ?? frame.positions.get(id);
    if (!position || !picture) return;
    const { x, y } = position;
    const at = { x: box.x + x * scale, y: box.y + y * scale };
    const exact = identity({ x, y });
    const rounded = screenIdentity({
      x: Math.round(at.x),
      y: Math.round(at.y),
    });
    const label = item && frame.labels.get(item);
    const anchor =
      label &&
      (label.align === "left"
        ? label.left + 2
        : label.align === "right"
          ? label.right - 2
          : (label.left + label.right) / 2);
    const name =
      label &&
      label.lines.every((line, i) =>
        words.some(
          (w) =>
            w.text === line &&
            Math.abs(w.x - anchor!) < 1e-6 &&
            Math.abs(w.y - (label.top + (i + 0.5) * lineHeight.name)) < 1e-6,
        ),
      )
        ? label.lines.join(" ")
        : undefined;
    return {
      id,
      selected: frame.selection?.id,
      at,
      local: { x, y },
      screen: { width, height, foot },
      k: frame.camera.k,
      step,
      rested:
        (picture as unknown as { quiet: boolean; last: typeof frame }).quiet &&
        (picture as unknown as { quiet: boolean; last: typeof frame }).last ===
          frame,
      kind: frame.institutions.get(id)!.kind,
      tiles: item
        ? (marks.get([x, y].map((n) => n.toFixed(3)).join()) ?? [])
        : [],
      exact,
      rounded,
      name,
    };
  };
  gridEvidence = (id) => {
    const point = pointEvidence(id);
    return point
      ? releaseGrid(point.at).map((candidate) => ({
          ...candidate,
          hit: screenIdentity(candidate.at),
        }))
      : [];
  };
  last = {
    k: frame.camera.k,
    relative: frame.camera.k / frame.sky.fit,
    points: frame.items.flatMap(({ id, x, y }) => {
      if (
        x < 0 ||
        x >= width ||
        y < 0 ||
        y >= height - foot ||
        !marks.has([x, y].map((n) => n.toFixed(3)).join())
      )
        return [];
      return [
        {
          id,
          name: frame.institutions.get(id)!.short,
          x: box.x + x * scale,
          y: box.y + y * scale,
        },
      ];
    }),
  };
  return result;
};
declare global {
  interface Window {
    releaseZoom(): NativeReleaseZoom;
    releaseWay(): ReturnType<typeof observeRoute>;
    releasePoint(id: string): ReleasePoint | undefined;
    releaseGridHits(id: string): ReleaseGridHit[];
    releaseName(id: string): ReturnType<typeof observeReleasedName>;
    galaxyPoint(id: string): GalaxyPoint | undefined;
    galaxyBinding(): ReturnType<typeof galaxyBinding>;
    galaxyView(): ReturnType<typeof galaxyView>;
  }
}
window.releaseZoom = () => {
  if (!last) throw Error("No painted map frame");
  return last;
};

window.releasePoint = (id) => pointEvidence(id);
window.releaseGridHits = (id) => gridEvidence(id);

window.releaseName = (id) => nameEvidence(id);

window.releaseWay = () => routeEvidence();

window.galaxyPoint = (id) => {
  const point = pointEvidence(id);
  const item = lastFrame?.items.find((member) => member.id === id);
  const label = point?.name && item ? lastFrame?.labels.get(item) : undefined;
  if (point) return { point, label };
};

function galaxyView() {
  if (!lastFrame) throw Error("No painted galaxy frame");
  const { active, camera, sky } = lastFrame;
  return {
    active,
    camera,
    zoom: camera.k / sky.fit,
    near: sky.near,
    closest: sky.closest,
  };
}
window.galaxyView = galaxyView;

function galaxyBinding() {
  if (!lastFrame || !picture) throw Error("No painted galaxy frame");
  const { sky, screen } = lastFrame;
  const { text } = picture as unknown as { text: Measure };
  const small = symbolSizes(screen.narrow).small;
  const bodies = [...sky.places].map(([id, point]) => {
    const degree = sky.degree(id);
    const radius = fullSize(degree, small) / 2;
    const { width, height } = text.block(
      id,
      degree ? [] : loneNote.map((word) => ({ text: word })),
    );
    const [left, top] = spots({ x: 0, y: 0 }, radius, width, height)[
      sky.sides.get(id)!
    ];
    return {
      id,
      center: { x: point.x * sky.fit, y: point.y * sky.fit },
      radius,
      name: { left, top, right: left + width, bottom: top + height },
    };
  });
  return strongestGalaxyBinding(bodies, Math.max(1, sky.near / 2), sky.closest);
}
window.galaxyBinding = galaxyBinding;
