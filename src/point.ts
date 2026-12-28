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
