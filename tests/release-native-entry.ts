// A real painted star need not have an accessible button at this zoom.
import { Picture } from "../src/picture.ts";
import { lineHeight } from "../src/lettering.ts";
import type { ReleasePoint } from "./release-point.ts";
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
let pointEvidence: (id: string) => ReleasePoint | undefined = () => undefined;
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
    // The production frame positions include even items culled outside the canvas.
    // An absent item may prove only an outside point, never a painted hit.
    const position = item ?? frame.positions.get(id);
    if (!position || !picture) return;
    const { x, y } = position;
    const at = { x: box.x + x * scale, y: box.y + y * scale };
    const identity = (p: { x: number; y: number }) => {
      const hit = picture!.hit(p);
      return hit && "institution" in hit ? hit.institution : undefined;
    };
    const exact = identity({ x, y });
    const rounded = identity({
      x: (Math.round(at.x) - box.x) / scale,
      y: (Math.round(at.y) - box.y) / scale,
    });
    const label = item && frame.labels.get(item);
    const anchor =
      label &&
      (label.align === "left"
        ? label.left + 2
        : label.align === "right"
          ? label.right - 2
          : (label.left + label.right) / 2);
    const name =
      label &&
      label.lines.every((line, i) =>
        words.some(
          (w) =>
            w.text === line &&
            Math.abs(w.x - anchor!) < 1e-6 &&
            Math.abs(w.y - (label.top + (i + 0.5) * lineHeight.name)) < 1e-6,
        ),
      )
        ? label.lines.join(" ")
        : undefined;
    return {
      id,
      selected: frame.selection?.id,
      at,
      local: { x, y },
      screen: { width, height, foot },
      k: frame.camera.k,
      step,
      rested:
        (picture as unknown as { quiet: boolean; last: typeof frame }).quiet &&
        (picture as unknown as { quiet: boolean; last: typeof frame }).last ===
          frame,
      kind: frame.institutions.get(id)!.kind,
      tiles: item
        ? (marks.get([x, y].map((n) => n.toFixed(3)).join()) ?? [])
        : [],
      exact,
      rounded,
      name,
    };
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
    releasePoint(id: string): ReleasePoint | undefined;
  }
}
window.releaseZoom = () => {
  if (!last) throw Error("No painted map frame");
  return last;
};

window.releasePoint = (id) => pointEvidence(id);
