import { Picture } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import "./all-nets.tsx";
let live: Picture | undefined;
const show = Picture.prototype.show,
  resize = Picture.prototype.resize;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
Picture.prototype.resize = function (...args) {
  live = this;
  return Reflect.apply(resize, this, args);
};
declare global {
  interface Window {
    straubingFrame?: () => unknown;
  }
}
window.straubingFrame = () => {
  const f = (live as unknown as { last: Frame }).last,
    id = f.selection?.id;
  return {
    screen: f.screen,
    active: f.active,
    cloud: !!f.selection?.clouds,
    focus: id,
    own: f.open
      .filter((o) => o.own)
      .map((o) => ({ id: o.line.id, from: o.from, to: o.to })),
    focusLook: id && live!.look(id),
    items: f.items.map((i) => ({
      id: i.id,
      x: i.x,
      y: i.y,
      size: i.size,
      alpha: i.alpha,
      name: f.labels.get(i),
    })),
    figures: f.figures,
    headings: f.headings,
  };
};
