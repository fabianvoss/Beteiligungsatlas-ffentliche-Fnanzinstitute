import type { Point } from "../src/point.ts";

export type ReleasePoint = {
  id: string;
  selected?: string;
  at: Point;
  local: Point;
  screen: { width: number; height: number; foot: number };
  k: number;
  step: number;
  rested?: boolean;
  kind: string;
  tiles: readonly { kind: string; symbol: boolean; diameter?: number }[];
  exact?: string;
  rounded?: string;
  name?: string;
};

/** A missing DOM button may result from the remembered point being off screen. */
export function releasePointState(
  point: ReleasePoint | undefined,
  id: string,
  normalMotion = false,
) {
  if (
    !point ||
    point.id !== id ||
    point.selected !== id ||
    (normalMotion ? point.rested !== true : point.step !== 1) ||
    !Number.isFinite(point.step) ||
    point.step <= 0 ||
    point.step > 1 ||
    ![point.at.x, point.at.y, point.local.x, point.local.y, point.k].every(
      Number.isFinite,
    )
  )
    return "invalid";
  const {
    local: { x, y },
    screen: { width, height, foot },
  } = point;
  if (x < 0 || x >= width || y < 0 || y >= height - foot) return "outside";
  if (
    point.exact === id &&
    point.rounded === id &&
    point.tiles.some((t) => t.kind === point.kind && (t.diameter ?? 0) > 0)
  )
    return "ready";
  return "invalid";
}

export function reopenedReleasePoint(
  point: ReleasePoint | undefined,
  id: string,
  name: string,
) {
  return (
    releasePointState(point, id) === "ready" &&
    point?.name === name &&
    point.tiles.some(
      (t) => t.kind === point.kind && t.symbol && (t.diameter ?? 0) > 0,
    )
  );
}

/** The exact visible star may have no name until the user gets closer. */
export function releaseOpeningStar(
  point: ReleasePoint | undefined,
  id: string,
  name: string,
) {
  return (
    releasePointState(point, id) === "ready" &&
    (point?.name === name ||
      (point?.name === undefined &&
        point?.tiles.some(
          (t) => t.kind === point.kind && !t.symbol && (t.diameter ?? 0) > 0,
        ) === true))
  );
}
