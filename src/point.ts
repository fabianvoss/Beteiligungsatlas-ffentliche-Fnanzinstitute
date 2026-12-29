/** A place on the map, in the sky or on the screen. */
export type Point = { x: number; y: number };
export type Rect = { left: number; top: number; right: number; bottom: number };
/** Up to this width a screen counts as a phone. The same as in the styles. */
export const phoneWidth = 760;
export const clamp = (v: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
};
export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** The square around a point that reaches this far. */
export const square = ({ x, y }: Point, r: number): Rect => ({
  left: x - r,
  top: y - r,
  right: x + r,
  bottom: y + r,
});
/** How far a point is from a line between two others. */
export function off(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const t = ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1);
  const on = Math.max(0, Math.min(1, t));
  return Math.hypot(a.x + x * on - p.x, a.y + y * on - p.y);
}
/** Whether a point is in a rectangle or on its edge. */
export const holds = (b: Rect, { x, y }: Point) =>
  x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
export const center = (b: Rect): Point => ({
  x: (b.left + b.right) / 2,
  y: (b.top + b.bottom) / 2,
});
/** Between which parts of its way a line passes through a rectangle. */
export function passage(
  a: Point,
  b: Point,
  r: Rect,
): [number, number] | undefined {
  let from = 0,
    to = 1;
  for (const [start, way, low, high] of [
    [a.x, b.x - a.x, r.left, r.right],
    [a.y, b.y - a.y, r.top, r.bottom],
  ]) {
    if (Math.abs(way) < 1e-9) {
      if (start < low || start > high) return;
      continue;
    }
    const s = (low - start) / way,
      t = (high - start) / way;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  if (from < to) return [from, to];
}
export const crosses = (a: Point, b: Point, r: Rect) => !!passage(a, b, r);
/**
 * Compares two lengths. Lines that mirror each other are equally long, and the
 * last digits, which differ with the way there, must not decide.
 */
export const byLength = (a: number, b: number) =>
  Math.round(a * 10) - Math.round(b * 10);
