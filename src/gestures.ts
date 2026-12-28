// Moving, zooming and tapping a map with mouse, trackpad and fingers.
import type { Point } from "./point.ts";

type Gestures = {
  /** Zoom by a factor while what is at `from` comes to `to`, from the top left. */
  move: (factor: number, from: Point, to: Point) => void;
  /** Zoom by a turn of the wheel, which may come in large steps. */
  turn: (factor: number, on: Point) => void;
  /**
   * What a tap there does. It is asked for as soon as the finger or button goes
   * down, so it is what stood there then, wherever things have gone since.
   * Without it, clicks reach their buttons as usual.
   */
  press?: (at: Point, target: Element) => (() => void) | undefined;
  /** Fingers or the mouse drag the map, or have let go of it. */
  hold?: (held: boolean) => void;
  /** A pointer passes over, or leaves. */
  hover?: (at: Point | undefined) => void;
};

/** How far a finger or the mouse may slip before it moves the map. */
const slack = { mouse: 4, touch: 8 };

export function listen(
  el: HTMLElement,
  { move, turn, press, hold, hover }: Gestures,
): () => void {
  const pointers = new Map<number, Point>();
  /** The press that the next click belongs to. */
  let pressed: { dragged: boolean; tap?: () => void } | undefined;
  /** On the screen, so that a shift of the page doesn't count as movement. */
  const at = (e: PointerEvent): Point => ({ x: e.clientX, y: e.clientY });
  const within = ({ x, y }: Point): Point => {
    const rect = el.getBoundingClientRect();
    return { x: x - rect.x, y: y - rect.y };
  };
  const middle = () => {
    const [a, b = a] = pointers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    hover?.(undefined);
    if (pointers.size && pressed) pressed.dragged = true;
    else
      pressed = {
        dragged: false,
        tap: press?.(within(at(e)), e.target as Element),
      };
    pointers.set(e.pointerId, at(e));
    // A button only gets its click as long as it isn't captured.
    if (press || pointers.size > 1)
      for (const id of pointers.keys()) el.setPointerCapture(id);
  };
  const moved = (e: PointerEvent) => {
    const last = pointers.get(e.pointerId);
    if (!last) {
      if (!e.buttons && e.pointerType !== "touch") hover?.(within(at(e)));
      return;
    }
    const next = at(e);
    const free = e.pointerType === "touch" ? slack.touch : slack.mouse;
    if (
      !pressed!.dragged &&
      Math.hypot(last.x - next.x, last.y - next.y) < free
    )
      return;
    if (!pressed!.dragged) el.setPointerCapture(e.pointerId);
    pressed!.dragged = true;
    hold?.(true);
    const from = middle();
    pointers.set(e.pointerId, next);
    const to = middle();
    move(
      from.distance ? to.distance / from.distance : 1,
      within(from),
      within(to),
    );
  };
  const up = (e: PointerEvent) => {
    if (pointers.delete(e.pointerId) && !pointers.size) hold?.(false);
  };
  const leave = () => hover?.(undefined);
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    hover?.(undefined);
    const unit =
      e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
    // A pinch on a trackpad comes as a wheel with the control key.
    const factor = Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.002));
    const on = within({ x: e.clientX, y: e.clientY });
    turn(factor, on);
  };
  /** A press elsewhere: the next click has nothing to do with the map. */
  const elsewhere = (e: PointerEvent) => {
    if (!el.contains(e.target as Node)) pressed = undefined;
  };
  // Wherever the page has shifted to meanwhile, the click arrives here first.
  // Clicks from a keyboard or a screen reader have no press before them.
  const click = (e: MouseEvent) => {
    const press = pressed;
    pressed = undefined;
    if (!press || !e.detail || (!press.dragged && !press.tap)) return;
    e.stopPropagation();
    e.preventDefault();
    if (!press.dragged) press.tap!();
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", moved);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", leave);
  el.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("pointerdown", elsewhere, true);
  window.addEventListener("click", click, true);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", moved);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("pointerleave", leave);
    el.removeEventListener("wheel", wheel);
    window.removeEventListener("pointerdown", elsewhere, true);
    window.removeEventListener("click", click, true);
  };
}
