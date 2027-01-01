import { sides, spots } from "../src/closeup.ts";
import type { Frame, Item } from "../src/frame.ts";
import type { Grown, Measure } from "../src/open-sky.ts";
import type { Picture } from "../src/picture.ts";
import { square, type Rect } from "../src/point.ts";
import { hubDegree, textScreenMargin } from "../src/sizes.ts";
import type { Want } from "../src/texts.ts";
import type { watchNet } from "./net-observation.ts";

/** These institutions also have a native test with a physical tap. */
export const releasedFocusCases = [
  ["landessparkasse-oldenburg", "Landessparkasse zu Oldenburg"],
  ["stadt-heppenheim", "Heppenheim"],
];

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

export function releasedNameQualification(evidence: {
  painted: boolean;
  visible: boolean;
  stable: boolean;
  inside: boolean;
  blocked: readonly (readonly unknown[])[];
  reached: boolean;
}) {
  return (
    evidence.painted &&
    evidence.visible &&
    evidence.stable &&
    evidence.inside &&
    evidence.blocked.length === 8 &&
    evidence.blocked.every((b) => b.length > 0) &&
    evidence.reached
  );
}

/** Use the settled allocator and the painted frame for all eight name slots. */
export function releasedNameSpace(
  picture: Picture,
  frame: Frame,
  paint: ReturnType<typeof watchNet>,
  id: string,
) {
  if (frame.active || frame.morph !== 0 || frame.selection?.id !== id) return;
  const allocator = picture as unknown as {
    memory: { sides: ReadonlyMap<string, number> };
    coming?: { sides: ReadonlyMap<string, number> };
    text: Measure;
    skyWants(
      items: Item[],
      camera: Frame["camera"],
      grown: ReadonlyMap<string, Grown>,
    ): Want[];
  };
  const want = allocator
    .skyWants(
      [...frame.items],
      frame.camera,
      frame.sky.at(frame.camera.k / frame.sky.fit),
    )
    .find((want) => want.id === id);
  if (
    want?.role !== "left" ||
    want.also ||
    !Number.isFinite(want.size) ||
    want.size < 0
  )
    return;
  const order = new Set([
    want.first,
    want.promised,
    allocator.memory.sides.get(id),
    allocator.coming?.sides.get(id),
    ...want.sides,
    ...sides,
  ]);
  order.delete(undefined);
  if (order.size !== 8) return;

  const { width, height } = allocator.text.block(id, want.rows);
  const rooms = spots(want, Math.max(5, want.size / 2), width, height)
    .slice(0, 8)
    .map(([left, top]) => ({
      left,
      top,
      right: left + width,
      bottom: top + height,
    }));
  const hasMark = (item: Item) =>
    paint.marks
      .get([item.x, item.y].map((n) => n.toFixed(3)).join())
      ?.some(
        (tile) =>
          tile.kind === frame.institutions.get(item.id)?.kind &&
          (tile.diameter ?? 0) > 0,
      ) ?? false;
  const hubs = frame.items
    .filter(
      (item) =>
        item.id !== id &&
        frame.sky.degree(item.id) >= hubDegree &&
        hasMark(item),
    )
    .map((item) => ({ id: item.id, box: square(item, 5) }));
  const outside = frame.screen.height - frame.screen.foot;
  return {
    point: { x: want.x, y: want.y },
    rooms,
    blocked: protectedNameSlots(rooms, hubs),
    painted: frame.items.some((item) => item.id === id && hasMark(item)),
    visible:
      want.x >= 0 &&
      want.x < frame.screen.width &&
      want.y >= 0 &&
      want.y < outside,
    inside: rooms.every(
      (room) =>
        room.left >= textScreenMargin &&
        room.top >= textScreenMargin &&
        room.right <= frame.screen.width - textScreenMargin &&
        room.bottom <= outside - textScreenMargin,
    ),
  };
}
