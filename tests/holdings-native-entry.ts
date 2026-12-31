import { Painter } from "../src/paint.ts";
import { Picture } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { watchNet, observeNet } from "./net-observation.ts";
import "../src/app.tsx";
let live: Picture | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
const original = Painter.prototype.paint;
let last:
  | {
      frame: Frame;
      paint: ReturnType<typeof watchNet>;
      dashes: { x: number; y: number; a: number; b: number; dash: number[] }[];
    }
  | undefined;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites || !frame.selection) return original.call(this, frame, step);
  let path: { x: number; y: number }[] = [];
  const dashes: {
    x: number;
    y: number;
    a: number;
    b: number;
    dash: number[];
  }[] = [];
  const old = {
    beginPath: below.beginPath,
    moveTo: below.moveTo,
    lineTo: below.lineTo,
    stroke: below.stroke,
  };
  below.beginPath = function () {
    path = [];
    old.beginPath.call(this);
  };
  below.moveTo = function (x, y) {
    path.push({ x, y });
    old.moveTo.call(this, x, y);
  };
  below.lineTo = function (x, y) {
    path.push({ x, y });
    old.lineTo.call(this, x, y);
  };
  below.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    if (!args.length && path.length === 2 && this.globalAlpha > 0)
      dashes.push({
        ...path[0],
        a: path[1].x,
        b: path[1].y,
        dash: this.getLineDash(),
      });
    Reflect.apply(old.stroke, this, args);
  } as typeof below.stroke;
  let result = false;
  try {
    const paint = watchNet(below.canvas, above.canvas, sprites, () => {
      result = original.call(this, frame, step);
    });
    last = { frame, paint, dashes };
  } finally {
    Object.assign(below, old);
  }
  return result;
};
function observed() {
  if (!last || !live) throw Error("no frame");
  const { frame, paint, dashes } = last;
  if ((live as unknown as { last: Frame }).last !== frame)
    throw Error("not final");
  const scene = sceneOf(frame),
    own = frame.open.filter((o) => o.own),
    members = [...new Set(own.flatMap((o) => [o.line.source, o.line.target]))];
  const evidence = observeNet(
    live,
    scene,
    paint,
    own.map((o) => o.line),
    members,
    "opening",
  );
  const zone = document
    .querySelector(".viewport canvas")!
    .getBoundingClientRect();
  return {
    screen: frame.screen,
    camera: frame.camera,
    zone: { x: zone.x, y: zone.y },
    focus: frame.selection?.id,
    lines: own.map((o) => ({
      id: o.line.id,
      source: o.line.source,
      target: o.line.target,
      style: o.line.style,
      quote: o.line.value,
      name: o.line.name,
      from: o.from,
      to: o.to,
      strokes: dashes.filter(
        (d) =>
          Math.hypot(
            d.x - o.from.x,
            d.y - o.from.y,
            d.a - o.to.x,
            d.b - o.to.y,
          ) < 1e-6,
      ),
    })),
    evidence,
  };
}
declare global {
  interface Window {
    holdingsObserved: typeof observed;
  }
}
window.holdingsObserved = observed;
