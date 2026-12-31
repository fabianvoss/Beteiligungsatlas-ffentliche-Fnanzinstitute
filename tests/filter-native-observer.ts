// Only the test bundle includes this observer. It records the actual Painter
// paths and sprite draw calls, then checks the real Picture hit oracle.
import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { ends, visible, type Frame } from "../src/frame.ts";
import { center, gap, type Point } from "../src/point.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";

type Mark = { at: Point; diameter: number; alpha: number; symbol: boolean };
type Stroke = { from: Point; to: Point; alpha: number };
let live: Picture | undefined;
let last:
  | { frame: Frame; marks: Mark[]; strokes: Stroke[]; words: string[] }
  | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
const paths = new WeakMap<
  Path2D,
  { at?: Point; segments: { from: Point; to: Point }[] }
>();
const move = Path2D.prototype.moveTo,
  line = Path2D.prototype.lineTo;
function traced(path: Path2D) {
  let found = paths.get(path);
  if (!found) paths.set(path, (found = { segments: [] }));
  return found;
}
Path2D.prototype.moveTo = function (x, y) {
  traced(this).at = { x, y };
  move.call(this, x, y);
};
Path2D.prototype.lineTo = function (x, y) {
  const found = traced(this),
    to = { x, y };
  if (found.at) found.segments.push({ from: found.at, to });
  found.at = to;
  line.call(this, x, y);
};
const paint = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites) return paint.call(this, frame, step);
  const marks: Mark[] = [],
    strokes: Stroke[] = [],
    words: string[] = [];
  const tiles = new Map<CanvasImageSource, boolean>();
  for (const tile of sprites.stars.values()) tiles.set(tile, false);
  for (const tile of sprites.symbols.values()) tiles.set(tile, true);
  const stroke = below.stroke,
    draw = above.drawImage,
    fill = above.fillText;
  below.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    const found = paths.get(args[0] as Path2D);
    if (found && this.globalAlpha > 0)
      for (const segment of found.segments)
        strokes.push({ ...segment, alpha: this.globalAlpha });
    Reflect.apply(stroke, this, args);
  } as typeof below.stroke;
  above.drawImage = function (
    this: CanvasRenderingContext2D,
    ...args: unknown[]
  ) {
    const symbol = tiles.get(args[0] as CanvasImageSource);
    if (symbol !== undefined && args.length === 5 && this.globalAlpha > 0) {
      const [, x, y, w, h] = args as [
        CanvasImageSource,
        number,
        number,
        number,
        number,
      ];
      marks.push({
        at: { x: x + w / 2, y: y + h / 2 },
        diameter: Math.min(w, h),
        alpha: this.globalAlpha,
        symbol,
      });
    }
    Reflect.apply(draw, this, args);
  } as typeof above.drawImage;
  above.fillText = function (text, x, y, maxWidth) {
    if (this.globalAlpha > 0.01) words.push(text);
    if (maxWidth === undefined) fill.call(this, text, x, y);
    else fill.call(this, text, x, y, maxWidth);
  };
  try {
    const result = paint.call(this, frame, step);
    last = { frame, marks, strokes, words };
    return result;
  } finally {
    below.stroke = stroke;
    above.drawImage = draw;
    above.fillText = fill;
  }
};
function ready() {
  return (
    !!last && !!live && (live as unknown as { last: Frame }).last === last.frame
  );
}
function snapshot() {
  if (!ready() || !live || !last) throw Error("No settled actual filter paint");
  const { frame, marks, strokes, words } = last;
  const scene = sceneOf(frame);
  const match = (a: Point, b: Point) => gap(a, b) < 0.001;
  const hit = (p: Point) => {
    const found = live!.hit(p);
    return (
      found &&
      ("institution" in found
        ? { institution: found.institution }
        : { line: found.line.id })
    );
  };
  return {
    active: frame.active,
    focus: frame.selection?.id,
    way: !!frame.selection?.way && frame.active,
    highlight: frame.highlight
      ? {
          chosen: [...frame.highlight.chosen].sort(),
          near: [...frame.highlight.near].sort(),
        }
      : undefined,
    screen: frame.screen,
    camera: frame.camera,
    zoom: frame.camera.k / frame.sky.fit,
    positions: [...frame.positions],
    items: frame.items.map((item) => ({
      id: item.id,
      x: item.x,
      y: item.y,
      size: item.size,
      alpha: item.alpha,
      symbol: frame.symbols.has(item),
      labels: frame.labels.get(item)?.lines ?? [],
      marks: marks
        .filter((mark) => match(mark.at, item))
        .map(({ diameter, alpha, symbol }) => ({ diameter, alpha, symbol })),
      hit: hit(item),
    })),
    edges: frame.shown.recorded.map((l) => {
      const [a, b] = ends(l, frame);
      return {
        id: l.id,
        source: l.source,
        target: l.target,
        visible: visible(a, b, frame.screen),
        painted: strokes.some((s) => match(s.from, a) && match(s.to, b)),
        open: frame.open.some((o) => o.line.id === l.id),
        midHit: hit({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
      };
    }),
    controls: scene.lines.map((l) => ({
      id: l.line.id,
      at: center(l.box),
      hit: hit(center(l.box)),
    })),
    words,
  };
}
// Same exact camera movement for the ordinary and highlighted app. Interaction
// itself is covered separately by the native pointer/keyboard tests.
function moveCamera(factor: number, from: Point, to: Point) {
  if (!ready() || !live) throw Error("No settled actual map");
  live.move(factor, from, to);
}
declare global {
  interface Window {
    filterNativeReady: typeof ready;
    filterNativeSnapshot: typeof snapshot;
    filterNativeMove: typeof moveCamera;
  }
}
window.filterNativeReady = ready;
window.filterNativeSnapshot = snapshot;
window.filterNativeMove = moveCamera;
