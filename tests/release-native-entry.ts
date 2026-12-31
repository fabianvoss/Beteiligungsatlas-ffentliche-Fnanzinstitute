// A real painted star need not have an accessible button at this zoom.
import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import type { Sprites } from "../src/sprites.tsx";
import { watchNet } from "./net-observation.ts";
import type { ReleaseZoom } from "./release-native.ts";
import "../src/app.tsx";

let last: ReleaseZoom | undefined;
let picture: Picture | undefined;
const draw = Picture.prototype.draw;
Picture.prototype.draw = function () {
  picture = this;
  return draw.call(this);
};
let pointEvidence: (id: string) => unknown = () => undefined;
const original = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites) return original.call(this, frame, step);
  let result = false;
  const { marks, words } = watchNet(below.canvas, above.canvas, sprites, () => {
    result = original.call(this, frame, step);
  });
  const { width, height, foot } = frame.screen;
  const box = above.canvas.getBoundingClientRect();
  const scale = box.width / width;
  pointEvidence = (id) => {
    const item = frame.items.find((i) => i.id === id);
    if (!item || !picture) return;
    const { x, y } = item;
    const at = { x: box.x + x * scale, y: box.y + y * scale };
    const point = (p: { x: number; y: number }) => picture!.hit(p);
    const exact = point({ x, y });
    const rounded = point({ x: (Math.round(at.x) - box.x) / scale, y: (Math.round(at.y) - box.y) / scale });
    const tiles = marks.get([x, y].map((n) => n.toFixed(3)).join()) ?? [];
    const label = frame.labels.get(item);
    return { id, at, local:{x,y}, canvas:{x:box.x,y:box.y,width:box.width,height:box.height}, screen:{width,height,foot}, alpha:item.alpha, step, exact, rounded, tiles, kind: frame.institutions.get(id)?.kind, label, words: label ? words.filter(w => w.x >= label.left && w.x <= label.right && w.y >= label.top && w.y <= label.bottom) : [], k: frame.camera.k, selected: frame.selection?.id, visible: x >= 0 && x < width && y >= 0 && y < height - foot };
  };
  last = {
    k: frame.camera.k,
    points: frame.items.flatMap(({ id, x, y }) => {
      if (
        x < 0 ||
        x >= width ||
        y < 0 ||
        y >= height - foot ||
        !marks.has([x, y].map((n) => n.toFixed(3)).join())
      )
        return [];
      return [
        {
          id,
          name: frame.institutions.get(id)!.short,
          x: box.x + x * scale,
          y: box.y + y * scale,
        },
      ];
    }),
  };
  return result;
};
declare global {
  interface Window {
    releaseZoom(): ReleaseZoom;
    releasePoint(id: string): unknown;
  }
}
window.releaseZoom = () => {
  if (!last) throw Error("No painted map frame");
  return last;
};

window.releasePoint = (id) => pointEvidence(id);
