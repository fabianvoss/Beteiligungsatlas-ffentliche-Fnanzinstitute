import { gap, type Rect } from "../src/point.ts";
import type { ReleasePoint } from "./release-point.ts";
import { completeMapName } from "./selected-name.ts";
import {
  physicalBinding,
  type PhysicalBody,
} from "./synthetic-closeup-bound.ts";

/** Select a binding pair before input, using the browser's measured bodies. */
export function strongestGalaxyBinding(
  bodies: readonly PhysicalBody[],
  low: number,
  high: number,
) {
  const radius = (body: PhysicalBody) =>
    Math.max(
      body.radius,
      Math.hypot(
        Math.max(Math.abs(body.name.left), Math.abs(body.name.right)),
        Math.max(Math.abs(body.name.top), Math.abs(body.name.bottom)),
      ),
    );
  const sizes = bodies.map(radius);
  let strongest: ReturnType<typeof physicalBinding>;
  for (const [i, first] of bodies.entries())
    for (let j = i + 1; j < bodies.length; j++) {
      const second = bodies[j];
      if (gap(first.center, second.center) * low > sizes[i] + sizes[j] + 2)
        continue;
      const pair = physicalBinding(first, second, low, high);
      if (pair && (!strongest || pair.required > strongest.required))
        strongest = pair;
    }
  return strongest;
}

export type GalaxyPoint = {
  point: ReleasePoint;
  label?: Rect & { lines: readonly string[] };
};

/** An unfocused point needs a real mark, complete visible lettering and its own hit. */
export function reachableGalaxyPoint(
  observed: GalaxyPoint | undefined,
  id: string,
  name: string,
) {
  if (!observed?.label) return false;
  const { point, label } = observed;
  const { width, height, foot } = point.screen;
  const floor = height - foot;
  const diameter = point.tiles.find(
    (tile) => tile.kind === point.kind && tile.symbol,
  )?.diameter;
  if (diameter === undefined || !Number.isFinite(diameter) || diameter <= 0)
    return false;
  const radius = diameter / 2;
  return (
    point.id === id &&
    point.rested === true &&
    point.exact === id &&
    point.rounded === id &&
    point.local.x - radius >= 0 &&
    point.local.x + radius <= width &&
    point.local.y - radius >= 0 &&
    point.local.y + radius <= floor &&
    label.left >= 0 &&
    label.top >= 0 &&
    label.right <= width &&
    label.bottom <= floor &&
    !!point.name &&
    completeMapName(label.lines, name)
  );
}
