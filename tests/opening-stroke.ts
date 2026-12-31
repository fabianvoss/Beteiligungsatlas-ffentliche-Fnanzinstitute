import type { Page } from "@playwright/test";
import type { Point, Rect } from "../src/point.ts";
import { settled } from "./controls.ts";

type Disk = Point & { radius: number };
export type StrokeArea = {
  from: Disk;
  to: Disk;
  disks: Disk[];
  boxes: Rect[];
  bounds: Rect;
};
type Row = { at: number; points: Point[] };

/** Use actual symbol/label bounds, not a fixed 30px inset on both sides. */
export function openingStrokeRows(area: StrokeArea): Row[] {
  const { from, to, disks, boxes, bounds } = area;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (!length) return [];
  const ux = (to.x - from.x) / length,
    uy = (to.y - from.y) / length;
  const outside = (p: Point, b: Rect) =>
    p.x < b.left || p.x >= b.right || p.y < b.top || p.y >= b.bottom;
  const free = (p: Point) =>
    !outside(p, bounds) &&
    boxes.every((b) => outside(p, b)) &&
    disks.every((d) => Math.hypot(p.x - d.x, p.y - d.y) > d.radius);
  const rows: Row[] = [];
  for (let at = 0; at < length; at += 0.5) {
    const center = { x: from.x + ux * at, y: from.y + uy * at };
    const points = free(center)
      ? [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]
          .map((side) => ({ x: center.x - uy * side, y: center.y + ux * side }))
          .filter(free)
      : [];
    rows.push({ at, points });
  }
  return rows;
}

/** Preserve the old bright-sample alpha threshold; reject isolated crossings. */
export function summarizeOpeningStroke(
  rows: readonly Row[],
  pixels: readonly (readonly number[][])[],
  color: string,
) {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const strengthAt = rows.map((row, i) => {
    if (pixels[i]?.length !== row.points.length)
      throw Error("Incomplete stroke sample");
    return pixels[i].reduce(
      (best, p) =>
        p.length === 4 && rgb.every((c, i) => Math.abs(c - p[i]) <= 12)
          ? Math.max(best, p[3])
          : best,
      0,
    );
  });
  const bright = strengthAt
    .filter((_, i) => rows[i].points.length)
    .sort((a, b) => b - a);
  const strength = bright[Math.floor(bright.length / 20)] ?? 0;
  const runs: { from: number; to: number }[] = [];
  strengthAt.forEach((s, i) => {
    if (s <= 20) return;
    if (runs.at(-1)?.to === rows[i].at) runs.at(-1)!.to += 0.5;
    else runs.push({ from: rows[i].at, to: rows[i].at + 0.5 });
  });
  const longest = Math.max(0, ...runs.map((run) => run.to - run.from));
  return { strength, longest, runs, eligibleRows: bright.length };
}

/** Pixels from the real rendered lower canvas; labels and symbols are measured
 * on the settled accessible overlay at the same camera. */
export async function visibleOpeningStroke(
  page: Page,
  from: string,
  to: string,
  color: string,
) {
  await settled(page);
  const canvas = page.locator(".viewport canvas").first();
  const area: StrokeArea = await canvas.evaluate(
    (el, names) => {
      const view = el.closest(".viewport")!;
      const b = el.getBoundingClientRect();
      const rect = (r: DOMRect) => ({
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      });
      const disks = [...view.querySelectorAll(".planet")].map((node) => {
        const r = node.getBoundingClientRect();
        return {
          name: node.getAttribute("aria-label"),
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          radius: node.matches(".point") ? 4 : Math.max(r.width, r.height) / 2,
        };
      });
      const node = (name: string) => {
        const matches = disks.filter((d) => d.name === name);
        if (matches.length !== 1)
          throw Error("Unclear stroke endpoint: " + name);
        const { x, y, radius } = matches[0];
        return { x, y, radius };
      };
      return {
        from: node(names[0]),
        to: node(names[1]),
        disks: disks.map(({ x, y, radius }) => ({ x, y, radius })),
        boxes: [
          ...view.querySelectorAll(".planet > span, .quote:not(.unlabeled)"),
        ].map((n) => rect(n.getBoundingClientRect())),
        bounds: {
          left: Math.max(0, b.left),
          top: Math.max(0, b.top),
          right: Math.min(innerWidth, b.right),
          bottom: Math.min(innerHeight, b.bottom),
        },
      };
    },
    [from, to],
  );
  const rows = openingStrokeRows(area);
  const pixels = await canvas.evaluate((el, rows) => {
    const c = el as HTMLCanvasElement;
    const b = c.getBoundingClientRect();
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    return rows.map(({ points }) =>
      points.map((p) => {
        const x = Math.floor(((p.x - b.x) * c.width) / b.width);
        const y = Math.floor(((p.y - b.y) * c.height) / b.height);
        if (x < 0 || y < 0 || x >= c.width || y >= c.height) return [];
        const offset = 4 * (y * c.width + x);
        return [...data.slice(offset, offset + 4)];
      }),
    );
  }, rows);
  const reading = summarizeOpeningStroke(rows, pixels, color);
  return {
    from: area.from,
    to: area.to,
    length: Math.hypot(area.to.x - area.from.x, area.to.y - area.from.y),
    color,
    ...reading,
  };
}
