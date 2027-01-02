// The visual measures of an active star cloud. Headings are only wishes for
// the shared place giver; the actual painter and hit oracle share the lanes.
import { categories } from "./symbols.ts";
import type { Frame, Heading } from "./frame.ts";
import type { Line } from "./lines.ts";
import { rowsOf } from "./lines.ts";
import type { Measure } from "./open-sky.ts";
import { overlaps, smooth, square, type Point } from "./point.ts";
import type { Selection } from "./selection.ts";
import { halfSymbol } from "./sizes.ts";
import type { Arrangement } from "./star-arrangement.ts";

type HeadingPlan = {
  leader?: Point;
  at: Point;
  text: string;
  half: number;
  until: number;
  color: string;
};
const planCache = new WeakMap<Arrangement, readonly HeadingPlan[]>();
export function cloudStarRadius(id: string) {
  let n = 0;
  for (let i = 0; i < id.length; i++)
    n = Math.imul(n ^ id.charCodeAt(i), 0x45d9f3b);
  return 4.5 + ((n >>> 0) % 101) / 50;
}

type Glow = { id: string; at: Point; rx: number; ry: number };
const glowCache = new WeakMap<Arrangement, readonly Glow[]>();

export function cloudGlows(plan: Arrangement): readonly Glow[] {
  const cached = glowCache.get(plan);
  if (cached) return cached;
  const glows = plan.clouds.map(({ members, anchors = members }) => {
    const points = anchors.map((id) => plan.at.get(id)!);
    const mean = (axis: keyof Point) =>
      points.reduce((sum, p) => sum + p[axis], 0) / points.length;
    const at = { x: mean("x"), y: mean("y") };
    const radius = (axis: keyof Point) =>
      18 +
      2.5 *
        Math.sqrt(
          points.reduce((sum, p) => sum + (p[axis] - at[axis]) ** 2, 0) /
            points.length,
        );
    return { id: anchors[0], at, rx: radius("x"), ry: radius("y") };
  });
  glowCache.set(plan, glows);
  return glows;
}

export function cloudHeadings(
  selection: Selection,
  focus: Point,
  z: number,
  morph: number,
  measure: Measure,
  narrow: boolean,
  institutions: Frame["institutions"],
): readonly Heading[] {
  const clouds = selection.clouds;
  if (!clouds || morph <= 0.65) return [];
  let plans = planCache.get(clouds);
  if (!plans) {
    const radius = halfSymbol(false, narrow);
    const all = [...clouds.opens].map(([id, opens]) => ({
      p: clouds.at.get(id)!,
      opens,
      block: measure.block(
        id,
        (selection.figures.get(id) ?? []).flatMap(rowsOf),
      ),
    }));
    const visible = clouds.clouds.filter(({ heading }) => !heading.hidden);
    plans = visible.map(
      ({ heading: { text, at, leader }, members, anchors = members }) => {
        const half = measure.row({ text }) / 2 + 2;
        const room = { left: -half, right: half, top: -7, bottom: 7 };
        let until = Math.max(
          ...members.map((id) => clouds.opens.get(id)!.name),
        );
        // At the instant a new symbol/name opens, the relative distances are
        // already at their smallest for that enlarged object. The heading yields
        // BEFORE a competing own reserved block first opens.
        for (const { p, opens, block } of all) {
          const atZoom = (zoom: number) => ({
            x: (p.x - at.x) * zoom,
            y: (p.y - at.y) * zoom,
          });
          if (
            opens.sign > 1 &&
            overlaps(room, square(atZoom(opens.sign), radius))
          )
            until = Math.min(until, opens.sign);
          const point = atZoom(opens.name);
          if (
            opens.name > 1 &&
            overlaps(room, {
              left: point.x - block.width / 2,
              right: point.x + block.width / 2,
              top: point.y + radius + 3,
              bottom: point.y + radius + 3 + block.height,
            })
          )
            until = Math.min(until, opens.name);
        }
        const color = categories[institutions.get(anchors[0])!.kind].color;
        return { text, at, half, until, color, leader };
      },
    );
    planCache.set(clouds, plans);
  }
  return plans.flatMap(({ text, at, half, until, color, leader }) => {
    const alpha =
      smooth((morph - 0.65) / 0.35) * (1 - smooth((z / until - 0.8) / 0.2));
    if (alpha <= 0.01) return [];
    const x = focus.x + at.x * z,
      y = focus.y + at.y * z;
    return [
      {
        text,
        color,
        ...(leader && {
          leader: { x: focus.x + leader.x * z, y: focus.y + leader.y * z },
        }),
        alpha,
        left: x - half,
        right: x + half,
        top: y - 7,
        bottom: y + 7,
      },
    ];
  });
}

const rayCache = new WeakMap<Arrangement, ReadonlyMap<Line, number>>();
/** Different ownership edges occasionally lie on precisely the same ray.
 * Only for such a cloud, give them narrow real parallel lanes, never a new
 * connection or a shared trunk. Ordinary pair lanes are not overwritten. */
export function cloudLanes(
  selection: Selection | undefined,
  base: ReadonlyMap<Line, number>,
  morph: number,
): ReadonlyMap<Line, number> {
  const clouds = selection?.clouds;
  if (!clouds || morph <= 0 || !selection) return base;
  let offsets = rayCache.get(clouds);
  if (!offsets) {
    const groups = new Map<number, Line[]>();
    for (const line of selection.own) {
      const other = line.source === selection.id ? line.target : line.source;
      const p = clouds.at.get(other)!;
      const key = Math.round(Math.atan2(p.y, p.x) * 1e9);
      const group = groups.get(key) ?? [];
      group.push(line);
      groups.set(key, group);
    }
    const result = new Map<Line, number>();
    for (const group of groups.values()) {
      if (group.length < 2 || group.some((line) => base.has(line))) continue;
      group.sort((a, b) => a.id.localeCompare(b.id));
      group.forEach((line, i) => {
        const offset = (i / (group.length - 1) - 0.5) * 5;
        result.set(line, offset * (line.source === selection.id ? 1 : -1));
      });
    }
    offsets = result;
    rayCache.set(clouds, offsets);
  }
  if (!offsets.size) return base;
  const lanes = new Map(base);
  for (const [line, offset] of offsets) lanes.set(line, offset * morph);
  return lanes;
}
