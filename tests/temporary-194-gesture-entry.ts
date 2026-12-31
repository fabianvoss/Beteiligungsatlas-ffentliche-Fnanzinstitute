// Temporary native diagnosis of the real app and real pointer events, not a harness.
import { Journey, type Terrain } from "../src/camera.ts";
import { Painter } from "../src/paint.ts";
import { type Frame } from "../src/frame.ts";
import "../src/app.tsx";

const events: unknown[] = [];
let last: Frame | undefined;
const view = () =>
  document.querySelector(".viewport")?.getBoundingClientRect().toJSON();
const terrain = (t: Terrain) => ({ fit: t.sky.fit, screen: t.screen });
const camera = (j: Journey) => ({
  ...j.view,
  active: j.active,
  focusing: j.focusing,
});
const zoom = Journey.prototype.zoom;
Journey.prototype.zoom = function (t, factor, from, to) {
  const before = camera(this);
  const result = zoom.call(this, t, factor, from, to);
  events.push({
    type: "zoom",
    factor,
    from,
    to,
    before,
    after: camera(this),
    terrain: terrain(t),
    view: view(),
    result,
  });
  return result;
};
const resized = Journey.prototype.resized;
Journey.prototype.resized = function (before, after, raised) {
  const old = camera(this);
  const result = resized.call(this, before, after, raised);
  events.push({
    type: "resize",
    raised,
    before: old,
    after: camera(this),
    oldTerrain: terrain(before),
    newTerrain: terrain(after),
    view: view(),
    result,
  });
  return result;
};
const paint = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const result = paint.call(this, frame, step);
  last = frame;
  return result;
};
for (const type of [
  "pointerdown",
  "pointermove",
  "pointerup",
  "pointercancel",
] as const)
  document.addEventListener(
    type,
    (e) => {
      const target = e.target as Element;
      events.push({
        type,
        id: e.pointerId,
        pointerType: e.pointerType,
        x: e.clientX,
        y: e.clientY,
        target: target.tagName,
        name: target.getAttribute("aria-label"),
        view: view(),
      });
    },
    true,
  );

function sample(name: string) {
  const frame = last;
  if (!frame) throw Error("No painted frame");
  const ids = [...frame.institutions]
    .filter(([, n]) => n.short === name)
    .map(([id]) => id);
  const origin = view();
  const scale = origin.width / frame.screen.width;
  const points = ids.map((id) => {
    const p = frame.positions.get(id);
    const item = frame.items.find((i) => i.id === id);
    return {
      id,
      position: p,
      absolute: p && { x: origin.x + p.x * scale, y: origin.y + p.y * scale },
      item: item && { size: item.size, alpha: item.alpha },
    };
  });
  return {
    frame: {
      camera: frame.camera,
      active: frame.active,
      morph: frame.morph,
      fit: frame.sky.fit,
      focus: frame.selection?.id,
      screen: frame.screen,
      origin,
      points,
    },
    events: events.splice(0),
  };
}
declare global {
  interface Window {
    gestureSample(name: string): ReturnType<typeof sample>;
  }
}
window.gestureSample = sample;
