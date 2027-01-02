// The visible body of a growing cloud symbol, at its fixed anchor.
import { gap, type Point, type Rect } from "./point.ts";
import { symbolFrom } from "./sizes.ts";
import { symbolBodyRadius } from "./symbols.ts";

/** The bright part of a cloud star; its light can shine into adjacent light. */
export const cloudCore = 3;

export function cloudSymbolSize(
  at: Point,
  usual: number,
  zoom: number,
  bodies: Iterable<Readonly<Point & { radius: number }>>,
  texts: Iterable<Rect>,
) {
  // Match the painter's beginning of the crossfade. In open space a small
  // gesture already adds visible ink, and a quarter step makes a full sign.
  const wanted = Math.min(
    usual,
    symbolFrom + ((usual - symbolFrom) * (zoom - 1)) / 0.25,
  );
  let room = symbolBodyRadius(wanted);
  for (const body of bodies) room = Math.min(room, gap(at, body) - body.radius);
  for (const { left, right, top, bottom } of texts)
    room = Math.min(
      room,
      Math.hypot(
        Math.max(0, left - at.x, at.x - right),
        Math.max(0, top - at.y, at.y - bottom),
      ),
    );
  const size = room / symbolBodyRadius(1);
  return size > symbolFrom ? size : 0;
}
