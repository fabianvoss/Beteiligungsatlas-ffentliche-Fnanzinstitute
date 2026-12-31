// A real painted star need not have an accessible button at this zoom.
import { Painter } from "../src/paint.ts";
import type { Sprites } from "../src/sprites.tsx";
import { watchNet } from "./net-observation.ts";
import type { ReleaseZoom } from "./release-native.ts";
import "../src/app.tsx";

let last: ReleaseZoom | undefined;
const original = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites) return original.call(this, frame, step);
  let result = false;
  const { marks } = watchNet(below.canvas, above.canvas, sprites, () => {
    result = original.call(this, frame, step);
  });
  const { width, height, foot } = frame.screen;
  const box = above.canvas.getBoundingClientRect();
  const scale = box.width / width;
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
  }
}
window.releaseZoom = () => {
  if (!last) throw Error("No painted map frame");
  return last;
};
