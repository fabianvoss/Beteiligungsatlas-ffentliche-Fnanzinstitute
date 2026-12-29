import type { Point } from "../src/point.ts";
import type { hit } from "../src/touch.ts";

/** Keep the raster's two edge probes; a small hittable star can fall between
 * all of its 9-pixel grid points. Only in that case, try its actual center. */
export function regainProbes(
  spots: Point[],
  id: string,
  center: () => Point | undefined,
  hitAt: (at: Point) => ReturnType<typeof hit>,
): Point[] {
  if (spots.length) return [...new Set([spots[0], spots.at(-1)!])];
  const at = center();
  if (!at) return [];
  const found = hitAt(at);
  return found && "institution" in found && found.institution === id
    ? [at]
    : [];
}
