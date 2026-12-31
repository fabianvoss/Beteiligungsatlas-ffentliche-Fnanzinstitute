// Temporary read-only timings of the app's actual Sky construction and resize.
import { Skies, type OpenSky, type Screen } from "../src/open-sky.ts";
import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { nameFont, figureFont } from "../src/lettering.ts";
import type { Sprites } from "../src/sprites.tsx";
import type { Frame } from "../src/frame.ts";

const started = performance.now();
const fontEvents: unknown[] = [];
let shell: number | undefined, firstPaint: number | undefined;
new MutationObserver(() => {
  if (shell === undefined && document.querySelector(".viewport"))
    shell = performance.now();
}).observe(document.documentElement, { childList: true, subtree: true });
const load = document.fonts.load.bind(document.fonts);
let requests = 0;
document.fonts.load = (font, text) => {
  const at = performance.now();
  const id = ++requests;
  fontEvents.push({ id, font, at, kind: "request" });
  const mode = window.fontMode;
  if (id <= 2 && mode === "never") return new Promise(() => {});
  if (id <= 2 && mode === "reject")
    return Promise.reject(Error("Test font rejection"));
  return load(font, text).then(
    (faces) => {
      fontEvents.push({
        id,
        font,
        at: performance.now(),
        kind: "ready",
        elapsed: performance.now() - at,
        faces: faces.length,
      });
      return faces;
    },
    (error) => {
      fontEvents.push({ id, font, at: performance.now(), kind: "reject" });
      throw error;
    },
  );
};
const painted = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const result = painted.call(this, frame, step);
  if (
    (this as unknown as { sprites?: Sprites }).sprites &&
    firstPaint === undefined
  )
    firstPaint = performance.now();
  return result;
};
const readyFonts = () => ({
  name: document.fonts.check(nameFont),
  figure: document.fonts.check(figureFont),
});

const events: {
  kind: string;
  ms: number;
  fit?: number;
  width?: number;
  height?: number;
  reused?: boolean;
  fonts?: ReturnType<typeof readyFonts>;
  start?: number;
}[] = [];
const proto = Skies.prototype as unknown as {
  open(...args: unknown[]): OpenSky;
  for(screen: Screen): OpenSky;
};
const open = proto.open,
  forScreen = proto.for;
const seen = new WeakSet<OpenSky>();
proto.open = function (...args) {
  const start = performance.now();
  const sky = Reflect.apply(open, this, args);
  events.push({
    kind: "open/growing",
    ms: performance.now() - start,
    fit: sky.fit,
  });
  return sky;
};
proto.for = function (screen) {
  const start = performance.now(),
    fonts = readyFonts(),
    sky = Reflect.apply(forScreen, this, [screen]);
  events.push({
    kind: "for",
    ms: performance.now() - start,
    fit: sky.fit,
    width: screen.width,
    height: screen.height,
    reused: seen.has(sky),
    fonts,
    start,
  });
  seen.add(sky);
  return sky;
};
let picture: Picture | undefined;
const resize = Picture.prototype.resize;
Picture.prototype.resize = function (...args) {
  picture = this;
  const start = performance.now();
  const result = Reflect.apply(resize, this, args);
  events.push({
    kind: "resize",
    ms: performance.now() - start,
    width: args[0],
    height: args[1],
  });
  return result;
};
const frame = () => (picture as unknown as { last?: Frame } | undefined)?.last;
function snapshot() {
  const f = frame()!;
  const ids = ["nordlb", "helaba", "lbbw", "bayernlb"];
  return {
    screen: f.screen,
    camera: f.camera,
    fit: f.sky.fit,
    zoom: f.camera.k / f.sky.fit,
    active: f.active,
    places: ids.map((id) => ({
      id,
      world: f.sky.places.get(id),
      point: f.positions.get(id),
      size: f.items.find((i) => i.id === id)?.size,
    })),
    events: events.splice(0),
    startup: {
      started,
      shell,
      firstPaint,
      fontEvents: [...fontEvents],
      fonts: readyFonts(),
    },
    geometry: JSON.stringify({
      world: [...f.sky.places],
      positions: [...f.positions],
      items: f.items,
      symbols: [...f.symbols].map((i) => i.id),
      labels: [...f.labels].map(([i, label]) => [i.id, label]),
      figures: f.figures,
      lines: f.open,
    }),
  };
}
declare global {
  interface Window {
    fontMode?: "never" | "reject";
    perfReady: () => boolean;
    perfSnapshot: typeof snapshot;
  }
}
window.perfReady = () => !!frame() && firstPaint !== undefined;
window.perfSnapshot = snapshot;
