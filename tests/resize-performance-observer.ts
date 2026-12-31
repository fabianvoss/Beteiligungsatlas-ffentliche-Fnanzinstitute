// Temporary read-only timings of the app's actual Sky construction and resize.
import { Skies, type OpenSky, type Screen } from "../src/open-sky.ts";
import { Picture } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";

const events: {
  kind: string;
  ms: number;
  fit?: number;
  width?: number;
  height?: number;
  reused?: boolean;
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
    sky = Reflect.apply(forScreen, this, [screen]);
  events.push({
    kind: "for",
    ms: performance.now() - start,
    fit: sky.fit,
    width: screen.width,
    height: screen.height,
    reused: seen.has(sky),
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
    perfReady: () => boolean;
    perfSnapshot: typeof snapshot;
  }
}
window.perfReady = () => !!frame();
window.perfSnapshot = snapshot;
