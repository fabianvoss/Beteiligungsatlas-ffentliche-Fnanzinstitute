import { ends, type Frame } from "../src/frame.ts";
import { gap, type Point } from "../src/point.ts";
export type PixelWitness = {
  id: string;
  drawn: boolean;
  sampled: number;
  changed: number;
  surviving: number;
  uniqueSurviving: number;
  best?: {
    x: number;
    y: number;
    before: number[];
    after: number[];
    lower: number[];
    upper: number[];
    unique: boolean;
    impactFloor: number;
  };
};
const rgba = (data: ImageData, x: number, y: number) =>
  Array.from(
    data.data.subarray(4 * (y * data.width + x), 4 * (y * data.width + x) + 4),
  );
const premult = (c: number[]) => [
  (c[0] * c[3]) / 255,
  (c[1] * c[3]) / 255,
  (c[2] * c[3]) / 255,
  c[3],
];
const delta = (a: number[], b: number[]) =>
  Math.max(...premult(a).map((v, i) => Math.abs(v - premult(b)[i])));
function dist(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = dx * dx + dy * dy;
  const t = d
    ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d))
    : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
/** Native pixels changed by each actual own stroke, then still visible through
 * the actual final lower/upper canvases. No re-rendering an invented line. */
export function pixelWitness(
  below: CanvasRenderingContext2D,
  above: CanvasRenderingContext2D,
  frame: Frame,
  draw: () => void,
): PixelWitness[] {
  const expected = frame.selection!.own.map((line) => ({
    id: line.id,
    ends: ends(line, frame),
  }));
  type Changed = {
    x: number;
    y: number;
    before: number[];
    after: number[];
    unique: boolean;
    change: number;
  };
  const entries = new Map<string, { sampled: number; changed: Changed[] }>();
  const original = {
    beginPath: below.beginPath,
    moveTo: below.moveTo,
    lineTo: below.lineTo,
    stroke: below.stroke,
  };
  let path: Point[] = [];
  below.beginPath = function () {
    path = [];
    original.beginPath.call(this);
  };
  below.moveTo = function (x, y) {
    path.push({ x, y });
    original.moveTo.call(this, x, y);
  };
  below.lineTo = function (x, y) {
    path.push({ x, y });
    original.lineTo.call(this, x, y);
  };
  below.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    const match =
      !args.length &&
      path.length === 2 &&
      this.globalAlpha > 0 &&
      expected.find(
        (l) =>
          !entries.has(l.id) &&
          gap(l.ends[0], path[0]) < 1e-6 &&
          gap(l.ends[1], path[1]) < 1e-6,
      );
    if (!match) {
      Reflect.apply(original.stroke, this, args);
      return;
    }
    const [a, b] = match.ends,
      d = gap(a, b),
      tf = this.getTransform();
    const scale = tf.a;
    if (tf.b !== 0 || tf.c !== 0 || tf.a !== tf.d || scale <= 0)
      throw Error("unexpected actual canvas scale");
    const points = new Map<string, { x: number; y: number; unique: boolean }>();
    if (d > 0) {
      const n = Math.max(1, Math.ceil(d * scale * 2));
      const nx = (b.y - a.y) / d,
        ny = -(b.x - a.x) / d;
      // Native sampled pixels include the stroke width and antialias fringe.
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        for (const off of [-0.65, 0, 0.65]) {
          const x = Math.floor(
              scale * (a.x + (b.x - a.x) * t + nx * off) + tf.e,
            ),
            y = Math.floor(scale * (a.y + (b.y - a.y) * t + ny * off) + tf.f);
          if (
            x < 0 ||
            x >= this.canvas.width ||
            y < 0 ||
            y >= this.canvas.height
          )
            continue;
          const p = {
            x: (x + 0.5 - tf.e) / scale,
            y: (y + 0.5 - tf.f) / scale,
          };
          if (
            p.x < 0 ||
            p.x >= frame.screen.width ||
            p.y < 0 ||
            p.y >= frame.screen.height - frame.screen.foot
          )
            continue;
          const key = x + "," + y;
          if (points.has(key)) continue;
          const unique =
            gap(p, a) > 4 &&
            gap(p, b) > 4 &&
            expected.every((l) => l.id === match.id || dist(p, ...l.ends) > 2);
          points.set(key, { x, y, unique });
        }
      }
    }
    const samples = [...points.values()];
    if (!samples.length) {
      entries.set(match.id, { sampled: 0, changed: [] });
      Reflect.apply(original.stroke, this, args);
      return;
    }
    const l = Math.min(...samples.map((p) => p.x)),
      r = Math.max(...samples.map((p) => p.x)),
      t = Math.min(...samples.map((p) => p.y)),
      b0 = Math.max(...samples.map((p) => p.y));
    const before = this.getImageData(l, t, r - l + 1, b0 - t + 1);
    Reflect.apply(original.stroke, this, args);
    const after = this.getImageData(l, t, r - l + 1, b0 - t + 1);
    const changed = samples.flatMap(({ x, y, unique }) => {
      const prior = rgba(before, x - l, y - t),
        next = rgba(after, x - l, y - t),
        change = delta(prior, next);
      return change >= 1
        ? [{ x, y, unique, before: prior, after: next, change }]
        : [];
    });
    entries.set(match.id, { sampled: samples.length, changed });
  } as typeof below.stroke;
  try {
    draw();
  } finally {
    Object.assign(below, original);
  }
  const lower = below.getImageData(
      0,
      0,
      below.canvas.width,
      below.canvas.height,
    ),
    upper = above.getImageData(0, 0, above.canvas.width, above.canvas.height);
  if (lower.width !== upper.width || lower.height !== upper.height)
    throw Error("actual canvas sizes differ");
  return expected.map(({ id }) => {
    const captured = entries.get(id);
    const survivors = (captured?.changed ?? []).flatMap((p) => {
      const lo = rgba(lower, p.x, p.y),
        up = rgba(upper, p.x, p.y);
      // A shared lower erase can only retain less than the pixel alpha before
      // erase; alphaFinal/255 bounds that survival conservatively. Upper alpha
      // is a measured actual obstruction, not the sprite's bounding square.
      const impactFloor = p.change * (lo[3] / 255) * (1 - up[3] / 255);
      return impactFloor >= 1
        ? [{ ...p, lower: lo, upper: up, impactFloor }]
        : [];
    });
    const best = [...survivors].sort(
      (a, b) =>
        Number(b.unique) - Number(a.unique) || b.impactFloor - a.impactFloor,
    )[0];
    return {
      id,
      drawn: !!captured,
      sampled: captured?.sampled ?? 0,
      changed: captured?.changed.length ?? 0,
      surviving: survivors.length,
      uniqueSurviving: survivors.filter((p) => p.unique).length,
      best,
    };
  });
}
