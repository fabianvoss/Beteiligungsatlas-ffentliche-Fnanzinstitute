import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { ends, type Frame } from "../src/frame.ts";
import { center, gap } from "../src/point.ts";
import { lineHeight } from "../src/lettering.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { watchNet } from "./net-observation.ts";
import "../src/app.tsx";

let picture: Picture | undefined;
const calls: unknown[] = [];
const cameraState = (picture: Picture) => {
  try {
    const { sky, net, screen } = (
      picture as unknown as {
        terrain: {
          sky: { fit: number; closest: number };
          net?: { id: string; k0: number; roomy: number; opens: number };
          screen: unknown;
        };
      }
    ).terrain;
    return {
      fit: sky.fit,
      closest: sky.closest,
      limit: Math.max(
        sky.fit * sky.closest,
        net ? net.k0 * Math.max(2.4, net.roomy * 1.2) : 0,
      ),
      net: net && {
        id: net.id,
        k0: net.k0,
        roomy: net.roomy,
        opens: net.opens,
      },
      screen,
      place: picture.place(),
    };
  } catch {
    return undefined;
  }
};
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  picture = this;
  const result = show.apply(this, args);
  calls.push({
    type: "show",
    focus: args[0].focus,
    aim: args[1],
    state: cameraState(this),
  });
  return result;
};
const resize = Picture.prototype.resize;
Picture.prototype.resize = function (...args) {
  const result = resize.apply(this, args);
  calls.push({ type: "resize", args, state: cameraState(this) });
  return result;
};
let last: { frame: Frame; paint: ReturnType<typeof watchNet> } | undefined;
const paintFrame = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites || !frame.active || !frame.selection)
    return paintFrame.call(this, frame, step);
  let moving = false;
  const paint = watchNet(below.canvas, above.canvas, sprites, () => {
    moving = paintFrame.call(this, frame, step);
  });
  last = { frame, paint };
  return moving;
};

function cloudIntegratedSnapshot() {
  if (!last || !picture) throw Error("No painted selection");
  const { frame, paint } = last;
  if ((picture as unknown as { last: Frame }).last !== frame)
    throw Error("Selection paint is not the final frame");
  const scene = sceneOf(frame);
  const own = frame.selection!.own;
  const members = new Set([
    frame.selection!.id,
    ...frame.selection!.members.keys(),
  ]);
  const points = scene.institutions.filter(({ id }) => members.has(id));
  return {
    focus: scene.focus,
    state: cameraState(picture),
    calls: calls.slice(-20),
    screen: frame.screen,
    camera: frame.camera,
    cloud: !!frame.selection!.clouds,
    headings: (frame.headings ?? [])
      .filter(({ text }) => paint.words.some((w) => w.text === text))
      .map(({ text }) => text),
    points: points.map((p) => ({
      id: p.id,
      realX: p.x,
      realY: p.y,
      x: Math.round(p.x),
      y: Math.round(p.y),
      symbol: p.symbol,
      name: p.name?.lines,
      painted: !!paint.marks
        .get([p.x, p.y].map((n) => n.toFixed(3)).join())
        ?.some(
          (tile) =>
            tile.symbol === p.symbol &&
            tile.kind === frame.institutions.get(p.id)?.kind,
        ),
      namePainted: p.name?.lines.every((text, i) =>
        paint.words.some(
          (w) =>
            w.text === text &&
            gap(w, {
              x:
                p.name!.align === "left"
                  ? p.name!.left + 2
                  : p.name!.align === "right"
                    ? p.name!.right - 2
                    : center(p.name!).x,
              y: p.name!.top + (i + 0.5) * lineHeight.name,
            }) < 1e-6,
        ),
      ),
      exactHit: picture!.hit({ x: p.x, y: p.y }),
      hit: picture!.hit({ x: Math.round(p.x), y: Math.round(p.y) }),
    })),
    nearLines: scene.lines
      .filter((p) => p.own)
      .map((p) => {
        const { x, y } = center(p.box);
        const hit = picture!.hit({ x: Math.round(x), y: Math.round(y) });
        return {
          id: p.line.id,
          neighbor:
            p.line.source === scene.focus ? p.line.target : p.line.source,
          hit: hit && "line" in hit ? hit.line.id : undefined,
        };
      }),
    own: own.length,
    lineIds: own.map((l) => l.id),
    paintedLineIds: own
      .filter((line) => {
        const [from, to] = ends(line, frame);
        return paint.strokes.some(
          (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
        );
      })
      .map((l) => l.id),
    strokes: own.filter((line) => {
      const [from, to] = ends(line, frame);
      return paint.strokes.some(
        (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
      );
    }).length,
  };
}

function cloudImmediate() {
  if (!last || !picture) throw Error("No painted frame");
  const {frame,paint}=last;
  if ((picture as unknown as {last:Frame}).last!==frame) throw Error("stale paint");
  const busy=document.querySelector(".viewport")?.getAttribute("aria-busy");
  const point=frame.items.find(p=>p.id!==frame.selection?.id&&frame.selection?.members.has(p.id)&&!frame.symbols.has(p)&&
    p.x>50&&p.x<frame.screen.width-50&&p.y>50&&p.y<frame.screen.height-80&&
    paint.marks.has([p.x,p.y].map(n=>n.toFixed(3)).join())&&
    (picture!.hit({x:Math.round(p.x),y:Math.round(p.y)}) as {institution?:string}|undefined)?.institution===p.id);
  if (!point) throw Error("No actual painted reachable star");
  return {id:point.id,x:Math.round(point.x),y:Math.round(point.y),busy,camera:frame.camera};
}

declare global {
  interface Window {
    cloudIntegratedSnapshot: typeof cloudIntegratedSnapshot;
    cloudImmediate: typeof cloudImmediate;
  }
}
window.cloudIntegratedSnapshot = cloudIntegratedSnapshot;

window.cloudImmediate=cloudImmediate;
