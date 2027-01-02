import { overlaps, square, type Point, type Rect } from "./point.ts";

type Cloud = Readonly<{
  members: readonly string[];
  heading: Readonly<{ at: Point }>;
}>;
type Cell = Point & { angle: number; reach: number; noise: number };

function chance(seed: number) {
  let n = Math.imul(seed, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  return ((n ^ (n >>> 15)) >>> 0) / 2 ** 32;
}

const separation = 6.5;
// The soft outer glow may overlap. The bright core has kept space.
const starCore = 4;
const clear = (p: Point, blocked: readonly Rect[]) => {
  const core = square(p, starCore);
  return blocked.every((box) => !overlaps(core, box));
};

/** Sample the free rounded area in angular order, so equal numbers of stars
 * receive equal room even when symbols reserve part of the board. */
function cells(
  halfWidth: number,
  depth: number,
  dir: number,
  rim: number,
  sweep: number,
  inner: number,
  step: number,
  blocked: readonly Rect[],
  roundness = 3.2,
) {
  const available: Cell[] = [];
  let index = 0;
  for (let y = 12; y <= depth; y += step)
    for (let x = -halfWidth; x <= halfWidth; x += step) {
      const px = x + (chance(++index) - 0.5) * step;
      const py = y + (chance(index + 137) - 0.5) * step;
      const point = { x: px, y: py * dir };
      const angle = Math.atan2(px, py);
      const reach =
        (Math.abs(px) / halfWidth) ** roundness + (py / depth) ** roundness;
      if (
        Math.abs(px) > halfWidth ||
        py < 12 ||
        py > depth ||
        Math.abs(angle) > sweep ||
        Math.hypot(px, py) < inner ||
        reach > rim ||
        !clear(point, blocked)
      )
        continue;
      available.push({ ...point, angle, reach, noise: chance(index + 271) });
    }
  return available.sort((a, b) => a.angle - b.angle);
}

/** Farthest free point with a preference for the curved interior. Keep
 * the same guaranteed square around every star, including between sectors. */
function scatter(
  pool: readonly Cell[],
  count: number,
  placed: Point[],
  rayGap: number,
  pitch = separation,
) {
  const from = pool[0]?.angle ?? 0;
  const to = pool.at(-1)?.angle ?? from;
  const middle = (from + to) / 2;
  const half = Math.max(0.01, (to - from) / 2);
  const nearest = new Float64Array(pool.length).fill(Infinity);
  const separateFrom = (q: Point) => {
    const angle = Math.atan2(q.x, Math.abs(q.y));
    for (let i = 0; i < pool.length; i++) {
      const dx = Math.abs(pool[i].x - q.x);
      const dy = Math.abs(pool[i].y - q.y);
      nearest[i] = Math.min(
        nearest[i],
        Math.max(dx, dy) < pitch || Math.abs(pool[i].angle - angle) < rayGap
          ? 0
          : dx * dx + dy * dy,
      );
    }
  };
  for (const point of placed) separateFrom(point);
  const bias = pool.map((p) => {
    const angular = ((p.angle - middle) / half) ** 2;
    return (0.75 + 0.5 * p.noise) * (1.3 - 0.35 * angular - 0.38 * p.reach);
  });
  const selected: Point[] = [];
  for (let j = 0; j < count; j++) {
    let best = -1;
    let score = 0;
    for (let i = 0; i < pool.length; i++) {
      const value = Math.min(nearest[i], 18000) * bias[i];
      if (value <= score) continue;
      best = i;
      score = value;
    }
    if (best < 0) return;
    const point = pool[best];
    selected.push({ x: point.x, y: point.y });
    separateFrom(point);
  }
  return selected;
}

/** Small groups under the focus read as knots near their caption. */
function knotCells(pool: readonly Cell[], cloud: Cloud) {
  const { x, y } = cloud.heading.at;
  const target = { x, y: y - 20 };
  const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const center = pool.reduce((best, p) =>
    distance(p, target) < distance(best, target) ? p : best,
  );
  const radius = 10 + 6 * Math.sqrt(cloud.members.length);
  return pool.filter((p) => distance(p, center) <= radius);
}

/** Fit one side around the measured symbols and captions. */
export function shapeClouds(
  clouds: readonly Cloud[],
  width: number,
  depth: number,
  above: boolean,
  blocked: readonly Rect[],
  fixed: readonly Point[],
): Map<string, Point> | undefined {
  const count = clouds.reduce((n, cloud) => n + cloud.members.length, 0);
  if (!count) return new Map();
  const sweep = width < 550 ? 1.54 : 1.4;
  const inner = width < 550 ? 53 : 72;
  // Prefer the same rounded fan with less empty space between its stars.
  const halfWidth = width / 2 - 12;
  const availableDepth = depth - 12;
  // Start with a footprint scaled to its kernels. When the measured marks
  // or neighboring sectors take real room, expand to the available fan.
  const span = 42 + 7.5 * Math.sqrt(count);
  const widthFit = Math.min(halfWidth, span * (width < 550 ? 1 : 1.3));
  const depthFit = Math.min(availableDepth, span * 0.9);
  for (const [rim, lane, reach, rayGap, w, h, roundness] of [
    [1, 5, sweep, 0.0025, widthFit, depthFit, 2.4],
    [
      1,
      4,
      sweep,
      0.0015,
      Math.min(halfWidth, widthFit * 1.5),
      availableDepth,
      2.65,
    ],
    [1, 5, sweep, 0.0025, halfWidth * 0.8, availableDepth * 0.8],
    [1, 5, sweep, 0.0025, halfWidth, availableDepth],
    [1, 3, 1.56, 0.0015, halfWidth, availableDepth],
    [1.32, 0, 1.57, 0.0008, halfWidth, availableDepth],
  ]) {
    const area = cells(
      w,
      h,
      above ? -1 : 1,
      rim,
      reach,
      inner,
      5,
      blocked,
      roundness,
    );
    const result = new Map<string, Point>();
    const placed = [...fixed];
    let used = 0;
    for (const cloud of clouds) {
      const start = Math.floor((area.length * used) / count);
      used += cloud.members.length;
      const end = Math.floor((area.length * used) / count);
      const lo = area[start]?.angle ?? 0;
      const hi = area[end - 1]?.angle ?? lo;
      const pool = area.slice(start, end).filter((p) => {
        const radius = Math.hypot(p.x, p.y);
        return (
          (start === 0 || (p.angle - lo) * radius >= lane) &&
          (end === area.length || (hi - p.angle) * radius >= lane)
        );
      });
      const knot =
        !above && cloud.members.length <= 12 && pool.length
          ? scatter(
              knotCells(pool, cloud),
              cloud.members.length,
              placed,
              rayGap,
            )
          : undefined;
      const stars = knot ?? scatter(pool, cloud.members.length, placed, rayGap);
      if (!stars) break;
      placed.push(...stars);
      cloud.members.forEach((id, i) => result.set(id, stars[i]));
    }
    if (result.size === count) return result;
  }
  // In a very dense sector, raw candidate area can overstate packing
  // capacity. Pack the rounded side jointly, then divide its actual spare
  // positions by angle so that a small sector cannot starve its neighbors.
  const area = cells(
    width / 2 - 12,
    depth - 12,
    above ? -1 : 1,
    1.32,
    1.57,
    inner,
    4,
    blocked,
  );
  const stars = scatter(area, count, [...fixed], 0.0008, 7.2);
  if (!stars) return;
  stars.sort(
    (a, b) => Math.atan2(a.x, Math.abs(a.y)) - Math.atan2(b.x, Math.abs(b.y)),
  );
  let offset = 0;
  return new Map(
    clouds.flatMap(({ members }) =>
      members.map((id) => [id, stars[offset++]] as const),
    ),
  );
}

/** Put a caption beside its own stars, where it clears every painted mark.
 * A caption that cannot be attached unambiguously is omitted in this view. */
export function cloudCaption(
  stars: readonly Point[],
  other: readonly Point[],
  blocked: readonly Rect[],
  half: number,
  board: Rect,
  original: Point,
  guide = false,
  clearCores = false,
): Point | undefined {
  const middle = stars.reduce(
    ({ x, y }, p) => ({ x: x + p.x / stars.length, y: y + p.y / stars.length }),
    { x: 0, y: 0 },
  );
  const radius = 7;
  const ownCores = stars.map((star) => square(star, starCore));
  const otherCores = other.map((star) => square(star, starCore));
  const distance = (point: Point, star: Point) =>
    Math.hypot(
      Math.max(0, Math.abs(point.x - star.x) - half),
      Math.max(0, Math.abs(point.y - star.y) - radius),
    );
  let best: Point | undefined;
  let cost = Infinity;
  const tryPoint = (point: Point) => {
    const { x, y } = point;
    const box = {
      left: x - half,
      right: x + half,
      top: y - radius,
      bottom: y + radius,
    };
    const fromMiddle = Math.hypot(x - middle.x, y - middle.y);
    if (
      fromMiddle * 0.22 >= cost ||
      box.left < board.left ||
      box.right > board.right ||
      box.top < board.top ||
      box.bottom > board.bottom ||
      blocked.some((b) => overlaps(box, b)) ||
      (!clearCores &&
        (ownCores.some((core) => overlaps(box, core)) ||
          otherCores.some((core) => overlaps(box, core))))
    )
      return;
    const toCenter = (star: Point) => Math.hypot(star.x - x, star.y - y);
    const ownCenter = Math.min(...stars.map(toCenter));
    const foreignCenter = Math.min(...other.map(toCenter));
    const own = Math.min(...stars.map((star) => distance(point, star)));
    if (
      guide
        ? ownCenter > Math.max(96, half + 70)
        : ownCenter > foreignCenter || own > 24
    )
      return;
    const cores = clearCores
      ? [...ownCores, ...otherCores].filter((core) => overlaps(box, core))
          .length
      : 0;
    const score =
      fromMiddle * 0.22 +
      own +
      ownCenter * 0.35 +
      Math.max(0, ownCenter - foreignCenter) +
      cores * 10;
    if (score >= cost) return;
    best = point;
    cost = score;
  };
  tryPoint(original);
  for (let y = board.top + radius; y <= board.bottom - radius; y += 5)
    for (let x = board.left + half; x <= board.right - half; x += 6)
      tryPoint({ x, y });
  return best;
}

/** Bend the measured reserve without taking room from any star. */
export function bendReserve(
  clouds: readonly Cloud[],
  positions: ReadonlyMap<string, Point>,
  depth: number,
  width: number,
  above: boolean,
  blocked: readonly Rect[],
): Map<string, Point> {
  const points = new Map(
    clouds.flatMap(({ members }) =>
      members.map((id) => [id, positions.get(id)!] as const),
    ),
  );
  let seed = 0;
  for (const [id, point] of points) {
    const dx = (chance(++seed) - 0.5) * 3;
    const dy = 7 * Math.sin(point.x / 31) + (chance(seed + 496) - 0.5) * 3;
    for (const scale of [1, 0.55, 0.22]) {
      const p = { x: point.x + dx * scale, y: point.y + dy * scale };
      if (
        Math.abs(p.x) > width / 2 - 12 ||
        Math.abs(p.y) > depth - 12 ||
        (above ? p.y >= -8 : p.y <= 8) ||
        blocked.some((box) => overlaps(square(p, 3), box))
      )
        continue;
      let free = true;
      for (const [other, q] of points) {
        if (
          other === id ||
          Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) >= 7.2
        )
          continue;
        free = false;
        break;
      }
      if (!free) continue;
      points.set(id, p);
      break;
    }
  }
  return points;
}

/** Make room for a measured caption by moving only the stars it covers.
 * An attempted reservation never changes the arrangement if a core has no
 * free nearby position within its original radial sector. */
export function clearCaption(
  caption: Rect,
  clouds: readonly Cloud[],
  positions: ReadonlyMap<string, Point>,
  board: Rect,
  blocked: readonly Rect[],
  pinned: ReadonlySet<Point>,
): Map<string, Point> | undefined {
  const angleOf = ({ x, y }: Point) => Math.atan2(x, Math.abs(y));
  const cores = new Map(
    clouds.flatMap(({ members }) =>
      members.map((id) => [id, positions.get(id)!] as const),
    ),
  );
  const moved = new Map<string, Point>();
  for (const { members } of clouds) {
    const angles = members.map((id) => angleOf(cores.get(id)!));
    const lo = Math.min(...angles);
    const hi = Math.max(...angles);
    for (const id of members) {
      const origin = cores.get(id)!;
      if (!overlaps(square(origin, starCore), caption)) continue;
      if (pinned.has(origin)) return;
      let slot: Point | undefined;
      for (let distance = 4; distance <= 32 && !slot; distance += 4) {
        const steps = Math.ceil(distance / 2);
        for (let step = 0; step < steps; step++) {
          const a = (step * Math.PI * 2) / steps;
          const p = {
            x: origin.x + Math.cos(a) * distance,
            y: origin.y + Math.sin(a) * distance,
          };
          const angle = angleOf(p);
          if (
            p.y * origin.y <= 0 ||
            p.x < board.left ||
            p.x > board.right ||
            p.y < board.top ||
            p.y > board.bottom ||
            angle < lo ||
            angle > hi ||
            !clear(p, [caption, ...blocked])
          )
            continue;
          if (
            [...cores].some(
              ([other, q]) =>
                id !== other &&
                (Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <
                  separation ||
                  (q.y * p.y > 0 && Math.abs(angleOf(q) - angle) < 0.001)),
            )
          )
            continue;
          slot = p;
          break;
        }
      }
      if (!slot) return;
      cores.set(id, slot);
      moved.set(id, slot);
    }
  }
  return moved;
}
