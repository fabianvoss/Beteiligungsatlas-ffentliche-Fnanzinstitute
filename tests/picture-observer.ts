import { Picture } from "../src/picture.ts";
import type { Point } from "../src/point.ts";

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
};
