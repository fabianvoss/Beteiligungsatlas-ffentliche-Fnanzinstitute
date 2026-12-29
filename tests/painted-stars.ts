import type { Point } from "../src/point.ts";

export type Painted = Point & { scaleX: number; scaleY: number };
export type CanvasBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  pixelsWide: number;
  pixelsHigh: number;
};

/** A look is not evidence of paint: only a witnessed draw at that center is. */
export function paintedCenter(
  look: Point,
  drawn: Painted[],
  box: CanvasBox,
): Point | undefined {
  for (const p of drawn) {
    const x = box.x + (p.x * box.width) / box.pixelsWide;
    const y = box.y + (p.y * box.height) / box.pixelsHigh;
    if (
      x < box.x ||
      x >= box.x + box.width ||
      y < box.y ||
      y >= box.y + box.height
    )
      continue;
    const expectedX = box.x + (look.x * p.scaleX * box.width) / box.pixelsWide;
    const expectedY = box.y + (look.y * p.scaleY * box.height) / box.pixelsHigh;
    if (Math.hypot(x - expectedX, y - expectedY) < 0.25) return { x, y };
  }
}

/** Never silently zoom at the middle because the requested star is absent. */
export function anchor(all: Map<string, Point>, name: string): Point {
  const at = all.get(name);
  if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y))
    throw Error(`Required painted anchor missing: ${name}`);
  return at;
}
