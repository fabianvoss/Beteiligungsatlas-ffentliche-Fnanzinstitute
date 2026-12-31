import { overlaps, square, type Point, type Rect } from "./point.ts";

type Cloud = Readonly<{ members: readonly string[] }>;
type Cell = Point & { angle: number; reach: number; noise: number };

function chance(seed: number) {
  let n = Math.imul(seed, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  return ((n ^ (n >>> 15)) >>> 0) / 2 ** 32;
}

const separation = 8;
const clear = (p: Point, blocked: readonly Rect[]) =>
  blocked.every((box) => !overlaps(square(p, 4), box));

/** Sample the free rounded area in angular order, so equal numbers of stars
 * receive equal room even when symbols reserve part of the board. */
function cells(
  halfWidth: number,
  depth: number,
  dir: number,
  rim: number,
  sweep: number,
  blocked: readonly Rect[],
) {
  const available: Cell[] = [];
  const step = 5;
  let index = 0;
  for (let y = 12; y <= depth; y += step)
    for (let x = -halfWidth; x <= halfWidth; x += step) {
      const px = x + (chance(++index) - 0.5) * step;
      const py = y + (chance(index + 137) - 0.5) * step;
      const point = { x: px, y: py * dir };
      const angle = Math.atan2(px, py);
      const reach = (Math.abs(px) / halfWidth) ** 3.6 + (py / depth) ** 3.6;
      if (
        Math.abs(px) > halfWidth ||
        py < 12 ||
        py > depth ||
        Math.abs(angle) > sweep ||
        Math.hypot(px, py) < 49 ||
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
function scatter(pool: readonly Cell[], count: number, placed: Point[]) {
  const from = pool[0]?.angle ?? 0;
  const to = pool.at(-1)?.angle ?? from;
  const middle = (from + to) / 2;
  const half = Math.max(0.01, (to - from) / 2);
  const nearest = new Float64Array(pool.length).fill(Infinity);
  const separateFrom = (q: Point) => {
    for (let i = 0; i < pool.length; i++) {
      const dx = Math.abs(pool[i].x - q.x);
      const dy = Math.abs(pool[i].y - q.y);
      nearest[i] = Math.min(
        nearest[i],
        Math.max(dx, dy) < separation ? 0 : dx * dx + dy * dy,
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

/** Fit one side around the measured symbols and captions. */
export function shapeClouds(
  clouds: readonly Cloud[],
  width: number,
  depth: number,
  above: boolean,
  blocked: readonly Rect[],
): Map<string, Point> | undefined {
  const count = clouds.reduce((n, cloud) => n + cloud.members.length, 0);
  if (!count) return new Map();
  const sweep = width < 550 ? 1.54 : 1.4;
  for (const [rim, lane, reach] of [
    [1, 7, sweep],
    [1, 3, 1.56],
    [1.32, 0, 1.57],
  ]) {
    const area = cells(
      width / 2 - 12,
      depth - 12,
      above ? -1 : 1,
      rim,
      reach,
      blocked,
    );
    const result = new Map<string, Point>();
    const placed: Point[] = [];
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
      const stars = scatter(pool, cloud.members.length, placed);
      if (!stars) break;
      placed.push(...stars);
      cloud.members.forEach((id, i) => result.set(id, stars[i]));
    }
    if (result.size === count) return result;
  }
}
