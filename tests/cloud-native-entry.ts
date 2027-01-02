import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { ends, type Frame } from "../src/frame.ts";
import { center, gap } from "../src/point.ts";
import { glow } from "../src/symbols.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { watchNet, paintedCloudMembers } from "./net-observation.ts";
import "../src/app.tsx";

let picture: Picture | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  picture = this;
  return show.apply(this, args);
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

function tileDiameter(
  frame: Frame,
  paint: ReturnType<typeof watchNet>,
  p: { id: string; x: number; y: number },
) {
  const at = [p.x, p.y].map((n) => n.toFixed(3)).join();
  const kind = frame.institutions.get(p.id)!.kind;
  return (
    (paint.marks.get(at)?.find((tile) => tile.symbol && tile.kind === kind)
      ?.diameter ?? 0) / glow
  );
}

function cloudTarget(id: string) {
  if (!last || !picture) throw Error("No painted selection");
  const { frame, paint } = last;
  const item = frame.items.find((p) => p.id === id)!;
  return {
    camera: frame.camera,
    target: {
      x: Math.round(item.x),
      y: Math.round(item.y),
      symbol: frame.symbols.has(item),
      diameter: tileDiameter(frame, paint, item),
      name: frame.labels.get(item)?.lines,
    },
  };
}

function cloudSnapshot() {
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
  const painted = paintedCloudMembers(
    scene.institutions,
    frame.institutions,
    paint.marks,
  );
  return {
    focus: scene.focus,
    camera: frame.camera,
    cloud: !!frame.selection!.clouds,
    headings: (frame.headings ?? [])
      .filter(({ text }) => paint.words.some((w) => w.text === text))
      .map(({ text }) => text),
    points: points.map((p) => ({
      id: p.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      symbol: p.symbol,
      diameter: tileDiameter(frame, paint, p),
      name: p.name?.lines,
      painted: painted.has(p.id),
      exact: picture!.hit(p),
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
    strokes: own.filter((line) => {
      const [from, to] = ends(line, frame);
      return paint.strokes.some(
        (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
      );
    }).length,
  };
}

declare global {
  interface Window {
    cloudSnapshot: typeof cloudSnapshot;
    cloudTarget: typeof cloudTarget;
  }
}
window.cloudSnapshot = cloudSnapshot;
window.cloudTarget = cloudTarget;
