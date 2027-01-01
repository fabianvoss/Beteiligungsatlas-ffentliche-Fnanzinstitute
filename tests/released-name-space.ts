import type { Rect } from "../src/point.ts";

/** Conservative: a candidate name slot has a genuinely intersecting protected hub. */
export function protectedNameSlots(
  rooms: readonly Rect[],
  hubs: readonly { id: string; box: Rect }[],
) {
  return rooms.map((room) =>
    hubs.filter(
      ({ box }) =>
        Math.min(room.right, box.right) - Math.max(room.left, box.left) >
          0.001 &&
        Math.min(room.bottom, box.bottom) - Math.max(room.top, box.top) > 0.001,
    ),
  );
}

export function releasedNameQualification(
  evidence: {
    painted: boolean;
    hit: boolean;
    visible: boolean;
    inside: boolean;
    blocked: readonly (readonly unknown[])[];
    reached: boolean;
  },
  nearOnly = false,
) {
  return (
    evidence.painted &&
    (evidence.hit || nearOnly) &&
    evidence.visible &&
    evidence.inside &&
    evidence.blocked.length === 8 &&
    evidence.blocked.every((b) => b.length > 0) &&
    evidence.reached
  );
}
