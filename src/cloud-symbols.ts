// The visible body of a growing cloud symbol, at its fixed anchor.
import { gap, type Point, type Rect } from "./point.ts";
import { symbolFrom } from "./sizes.ts";
import { symbolBodyRadius } from "./symbols.ts";

/** The bright part of a cloud star; its light can shine into adjacent light. */
export const cloudCore = 3;
/** Relative zoom where a growing cloud symbol can reach its usual size. */
export const cloudFullAt = 1.25;

export function cloudSymbolSize(
  at: Point,
  usual: number,
  zoom: number,
  bodies: Iterable<Readonly<Point & { radius: number }>>,
  texts: Iterable<Rect>,
) {
  // Coming closer, begin at the painter's crossfade. On the way out the
  // caller already knows the size to keep wherever there is room.
  const wanted =
    zoom < 1
      ? usual
      : Math.min(
          usual,
          symbolFrom + ((usual - symbolFrom) * (zoom - 1)) / (cloudFullAt - 1),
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
  return diameter(room);
}

/** Two symbols growing together each keep their share of the current gap.
 * If one is already limited by a body or text, the other can use the rest. */
export function shareCloudRoom(
  at: Point,
  size: number,
  peers: Iterable<Readonly<Point & { size: number }>>,
) {
  let room = symbolBodyRadius(size);
  for (const peer of peers) {
    const apart = gap(at, peer);
    room = Math.min(
      room,
      Math.max(apart / 2, apart - symbolBodyRadius(peer.size)),
    );
  }
  return diameter(room);
}

function diameter(radius: number) {
  const size = radius / symbolBodyRadius(1);
  return size > symbolFrom ? size : 0;
}
