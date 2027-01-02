// Observe the actual app's Painter, not a harness with a fixed result height.
import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { hintHeight, type Frame } from "../src/frame.ts";
import type { Measure } from "../src/open-sky.ts";
import { figureWidth } from "../src/lines.ts";
import { halfSymbol } from "../src/sizes.ts";
import { gap, type Point } from "../src/point.ts";
import { layoutWay } from "../src/way-layout.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { watchNet } from "./net-observation.ts";
import { geometryOf, openingWay, visitWay } from "./way-observation.ts";

let live: Picture | undefined;
let last: { frame: Frame; paint: ReturnType<typeof watchNet> } | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
const original = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites || !frame.active || !frame.selection?.way)
    return original.call(this, frame, step);
  let result = false;
  const paint = watchNet(below.canvas, above.canvas, sprites, () => {
    result = original.call(this, frame, step);
  });
  last = { frame, paint };
  return result;
};
function current() {
  if (!last || !live) throw Error("No actual painted route");
  const { frame, paint } = last;
  if ((live as unknown as { last: Frame }).last !== frame)
    throw Error("Route paint is not the final frame");
  if (!frame.active || !frame.selection?.way)
    throw Error("Route is no longer active");
  return { frame, paint, picture: live, scene: sceneOf(frame) };
}
function snapshot() {
  const { frame, paint, picture, scene } = current();
  const audit = openingWay(picture, scene, paint);
  return {
    ...audit,
    screen: frame.screen,
    camera: frame.camera,
    geometry: geometryOf(frame),
    stations: scene.institutions.filter((n) =>
      frame.selection!.way!.sides.has(n.id),
    ),
    compact:
      "compact" in frame.selection!.way! && !!frame.selection!.way!.compact,
  };
}

function lineWitnesses(points: readonly { id: string; at: Point }[]) {
  const { frame, paint, picture } = current();
  return points.map(({ id, at }) => {
    const open = frame.open.find((step) => step.own && step.line.id === id);
    const stroke =
      open &&
      paint.strokes.find(
        (s) => gap(s.from, open.from) < 1e-6 && gap(s.to, open.to) < 1e-6,
      );
    const hit = picture.hit(at);
    return {
      id,
      at,
      stroke,
      hit: hit && "line" in hit ? hit.line.id : undefined,
      relationship: hit && "line" in hit ? hit.line.recorded : undefined,
    };
  });
}
function ordinaryGeometry() {
  const { frame, picture } = current(),
    n = frame.selection!,
    w = n.way!;
  const { width, height, foot, narrow } = frame.screen;
  const measure = (picture as unknown as { text: Measure }).text;
  const nodes = [...new Set(w.lines.flatMap((l) => [l.source, l.target]))].map(
    (id) => ({
      id,
      radius: halfSymbol(id === n.id, narrow),
      ...measure.block(id),
    }),
  );
  const edges = w.lines.map((l) => ({
    from: l.source,
    to: l.target,
    figure: l.value ? figureWidth(l, measure) : undefined,
  }));
  const legacy = layoutWay(nodes, edges, {
    width,
    height: height - foot - hintHeight,
    down: width <= height,
  });
  const at = legacy.places.get(n.id)!;
  return {
    middle: { x: legacy.middle.x - at.x, y: legacy.middle.y - at.y },
    box: {
      left: legacy.box.left - at.x,
      right: legacy.box.right - at.x,
      top: legacy.box.top - at.y,
      bottom: legacy.box.bottom - at.y,
    },
    points: [...legacy.places].map(([id, p]) => ({
      id,
      side: p.side,
      at: { x: p.x - at.x, y: p.y - at.y },
    })),
    zoom: legacy.zoom,
    actualZoom: frame.camera.k / n.k0,
  };
}
const tick = async () => {
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
};
function near() {
  return visitWay(current, async (factor, from, to) => {
    current().picture.move(factor, from, to);
    await tick();
  });
}
declare global {
  interface Window {
    nativeWaySnapshot: typeof snapshot;
    nativeWayLineWitnesses: typeof lineWitnesses;
    nativeOrdinaryGeometry: typeof ordinaryGeometry;
    nativeWayNear: typeof near;
    nativeWayFocus: () => string | undefined;
  }
}
window.nativeWaySnapshot = snapshot;
window.nativeWayLineWitnesses = lineWitnesses;
window.nativeOrdinaryGeometry = ordinaryGeometry;
window.nativeWayNear = near;
window.nativeWayFocus = () =>
  (live as unknown as { last?: Frame } | undefined)?.last?.selection?.id;
