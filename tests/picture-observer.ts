import { Picture } from "../src/picture.ts";
import type { Point } from "../src/point.ts";
import type { Frame } from "../src/frame.ts";
import { sceneOf, type Scene } from "../src/touch.ts";

// Capture the Picture the application actually uses, not another simulation.
let live: Picture | undefined;
const resize = Picture.prototype.resize;
Picture.prototype.resize = function (...args) {
  live = this;
  return Reflect.apply(resize, this, args);
};
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};

export type PictureObserver = {
  look: (id: string) => ReturnType<Picture["look"]>;
  hit: (p: Point) => ReturnType<Picture["hit"]>;
  zoom: () => number | undefined;
  screen: () => Frame["screen"] | undefined;
  note: (foot: number) => void;
  hold: (held: boolean) => void;
  move: (factor: number, from: Point, to?: Point) => void;
  frame: () => Frame | undefined;
  scene: () => Scene | undefined;
  opening: () => void;
};

declare global {
  interface Window {
    atlasPicture?: PictureObserver;
  }
}
window.atlasPicture = {
  look: (id) => live?.look(id),
  hit: (p) => live?.hit(p),
  zoom: () => live?.place().zoom,
  screen: () => (live as unknown as { last?: Frame } | undefined)?.last?.screen,
  note: (foot) => {
    const frame = (live as unknown as { last: Frame }).last;
    live!.show({ ...frame.shown, foot }, "here");
  },
  hold: (held) => live!.hold(held),
  move: (factor, from, to) => live!.move(factor, from, to),
  frame: () => (live as unknown as { last?: Frame } | undefined)?.last,
  scene: () => {
    const f = (live as unknown as { last?: Frame } | undefined)?.last;
    return f && sceneOf(f);
  },
  opening: () => {
    const f = (live as unknown as { last: Frame }).last;
    live!.show(f.shown, "opening");
  },
};
