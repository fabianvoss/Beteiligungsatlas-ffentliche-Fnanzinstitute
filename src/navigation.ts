import {
  useState,
  useLayoutEffect,
  useRef,
  type RefObject,
  type PointerEvent,
  type MouseEvent,
} from "react";
import type { Point } from "./layout.ts";
import { sights, type Sight } from "./model.ts";

export type View = Point & {
  focus?: string;
  /** Without a focus, the institution in the middle of the whole net. */
  near?: string;
  zoom: number;
};
const overview: View = { x: 0, y: 0, zoom: 1 };

/** A way opened in one of the calculated views. */
export type Way = { source: string; target: string };

export function useNavigation() {
  const [view, change] = useState(overview);
  const [animate, setAnimate] = useState(false);
  function setView(update: (view: View) => View) {
    setAnimate(false);
    change(update);
  }
  function visit(next: View) {
    setAnimate(true);
    change(next);
  }
  const [history, setHistory] = useState<View[]>([]);
  /** Stands above the focus, so "Zurück" leaves it first. */
  const [way, setWay] = useState<Way>();
  function focus(id: string) {
    setWay(undefined);
    if (view.focus !== id || view.zoom !== 1 || view.x !== 0 || view.y !== 0)
      setHistory([...history, view]);
    visit({ ...overview, focus: id });
  }
  function back() {
    if (way) return setWay(undefined);
    visit(history.at(-1) ?? overview);
    setHistory(history.slice(0, -1));
  }
  /** Gives up the focus, but stays at its place in the net. */
  function release() {
    setWay(undefined);
    const { focus: near, x, y, zoom } = view;
    visit({ near, x, y, zoom });
    setHistory([]);
  }
  function reset() {
    setWay(undefined);
    visit(overview);
    setHistory([]);
  }
  /** What the net around the focus shows. Independent of the history. */
  const [sight, setSight] = useState<Sight>("direct");
  function nextSight() {
    setAnimate(true);
    setWay(undefined);
    setSight(sights[(sights.indexOf(sight) + 1) % sights.length]);
  }
  return {
    view,
    animate,
    setView,
    history,
    focus,
    back,
    release,
    reset,
    sight,
    nextSight,
    way,
    openWay: setWay,
  };
}
export type Navigation = ReturnType<typeof useNavigation>;

function gesture(points: Map<number, Point>) {
  const [a, b = a] = points.values();
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

export function useGestures(
  ref: RefObject<HTMLDivElement | null>,
  navigation: Pick<Navigation, "setView">,
  extent: number,
) {
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const { setView } = navigation;
  const point = (e: { clientX: number; clientY: number }) => {
    const rect = ref.current!.getBoundingClientRect();
    return {
      x: e.clientX - rect.x - rect.width / 2,
      y: e.clientY - rect.y - rect.height / 2,
    };
  };
  function transform(factor: number, from: Point = { x: 0, y: 0 }, to = from) {
    setView((current) => {
      const zoom = Math.max(0.15, Math.min(4 * extent, current.zoom * factor));
      const ratio = zoom / current.zoom;
      return {
        ...current,
        zoom,
        x: to.x + (current.x - from.x) * ratio,
        y: to.y + (current.y - from.y) * ratio,
      };
    });
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    function wheel(event: WheelEvent) {
      event.preventDefault();
      const pixels =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? el.clientHeight
            : 1);
      transform(Math.exp(-pixels * 0.002), point(event));
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [extent]);
  function release(e: PointerEvent) {
    pointers.current.delete(e.pointerId);
  }
  return {
    zoom: transform,
    handlers: {
      onPointerDown(e: PointerEvent) {
        if (e.button !== 0) return;
        const points = pointers.current;
        if (!points.size) dragged.current = false;
        points.set(e.pointerId, point(e));

        if (!(e.target as Element).closest("button,.edge,canvas"))
          e.currentTarget.setPointerCapture(e.pointerId);
        if (points.size > 1) {
          dragged.current = true;
          for (const id of points.keys()) e.currentTarget.setPointerCapture(id);
        }
      },
      onPointerMove(e: PointerEvent) {
        const points = pointers.current;
        const last = points.get(e.pointerId);
        if (!last) return;
        const next = point(e);
        if (
          !dragged.current &&
          Math.hypot(last.x - next.x, last.y - next.y) < 4
        )
          return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragged.current = true;
        const from = gesture(points);
        points.set(e.pointerId, next);
        const to = gesture(points);
        transform(from.distance ? to.distance / from.distance : 1, from, to);
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture(e: PointerEvent) {
        if (e.target === e.currentTarget) release(e);
      },
      onClickCapture(e: MouseEvent) {
        if (dragged.current && e.detail) e.stopPropagation();
      },
    },
  };
}
