import type { Point, Rect } from "../src/point.ts";
import { closestLimit, withinClosestLimit } from "./closeup-policy.ts";

/** Physical label/symbol bodies, relative to their own center; centers are
 * expressed in pixels at one-fold whole-sky zoom, not the model's near scale. */
export type PhysicalBody = {
  id: string;
  center: Point;
  radius: number;
  name: Rect;
};
export type BindingPair = {
  first: PhysicalBody;
  second: PhysicalBody;
  constraint: "names" | "first-name" | "second-name" | "symbols";
  required: number;
};

const margin = 1;
const at = (body: PhysicalBody, zoom: number) => ({
  x: body.center.x * zoom,
  y: body.center.y * zoom,
});
const nameAt = (body: PhysicalBody, zoom: number): Rect => {
  const p = at(body, zoom);
  return {
    left: p.x + body.name.left,
    right: p.x + body.name.right,
    top: p.y + body.name.top,
    bottom: p.y + body.name.bottom,
  };
};
const diskHits = (p: Point, radius: number, label: Rect) => {
  const x = Math.max(label.left - p.x, 0, p.x - label.right);
  const y = Math.max(label.top - p.y, 0, p.y - label.bottom);
  return Math.hypot(x, y) < radius + margin;
};
function collisions(a: PhysicalBody, b: PhysicalBody, zoom: number) {
  const p = at(a, zoom),
    q = at(b, zoom);
  const first = nameAt(a, zoom),
    second = nameAt(b, zoom);
  return {
    names:
      first.left < second.right + margin &&
      first.right + margin > second.left &&
      first.top < second.bottom + margin &&
      first.bottom + margin > second.top,
    "first-name": diskHits(q, b.radius, first),
    "second-name": diskHits(p, a.radius, second),
    symbols: Math.hypot(p.x - q.x, p.y - q.y) < a.radius + b.radius + margin,
  };
}

/** A collision at the old near budget and a clear picture above it supplies
 * an independent lower bound on zoom for these *observed fixed positions*.
 * Each pairwise Minkowski overlap along a zoom ray is a single interval.
 * Bisect its exit in physical pixels instead of copying the layout solver. */
export function physicalBinding(
  first: PhysicalBody,
  second: PhysicalBody,
  low: number,
  high: number,
): BindingPair | undefined {
  if (
    first.id === second.id ||
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    low <= 0 ||
    high <= low
  )
    return undefined;
  const before = collisions(first, second, low);
  const after = collisions(first, second, high);
  let largest: BindingPair | undefined;
  for (const constraint of Object.keys(before) as BindingPair["constraint"][]) {
    if (!before[constraint] || after[constraint]) continue;
    let a = low,
      b = high;
    for (let i = 0; i < 50; i++) {
      const zoom = (a + b) / 2;
      if (collisions(first, second, zoom)[constraint]) a = zoom;
      else b = zoom;
    }
    if (!largest || a > largest.required)
      largest = { first, second, constraint, required: a };
  }
  return largest;
}

export type PhysicalCloseupProof = {
  count: number;
  actualStock: number;
  physicalIds: number;
  binding?: BindingPair;
  witnessed: boolean;
};

/** The ordinary count envelope is unchanged. For a copied stress graph only,
 * a specific browser-painted binding pair may independently justify a deeper
 * near scale. Keep exactly the same 25% camera headroom, not a new multiplier. */
export function justifiedSyntheticClosest(
  zoom: number,
  proof: PhysicalCloseupProof,
) {
  if (withinClosestLimit(zoom, proof.count)) return true;
  if (
    !Number.isFinite(zoom) ||
    proof.count <= proof.actualStock ||
    proof.physicalIds !== proof.count ||
    !proof.witnessed ||
    !proof.binding
  )
    return false;
  const oldNear = closestLimit(proof.count) / 1.25;
  const derived = physicalBinding(
    proof.binding.first,
    proof.binding.second,
    oldNear,
    zoom,
  );
  return (
    !!derived &&
    derived.constraint === proof.binding.constraint &&
    Math.abs(derived.required - proof.binding.required) < 1e-6 &&
    derived.required * 1.25 > closestLimit(proof.count) &&
    zoom <= derived.required * 1.25 + 1e-6
  );
}
