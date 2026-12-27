import { useRef, useState } from "react";
import { sights, type Sight } from "./model.ts";
import type { Aim, Place } from "./picture.ts";

export type View = {
  focus?: string;
  /** Where the map goes with it. */
  aim: Aim;
};
type Stop = { focus?: string; place?: Place };
const overview: View = { aim: "home" };

/** A way opened in one of the calculated views. */
export type Way = { source: string; target: string };

export function useNavigation() {
  const [view, change] = useState(overview);
  /** Where the map stands, and whether it was moved. It lives longer than it. */
  const standing = useRef<{ place: Place; away: boolean }>(undefined);
  function visit(next: View) {
    if (next.aim !== "here") standing.current = undefined;
    change(next);
  }
  const [history, setHistory] = useState<Stop[]>([]);
  /** Stands above the focus, so "Zurück" leaves it first. */
  const [way, setWay] = useState<Way>();
  function focus(id: string) {
    setWay(undefined);
    const { current } = standing;
    if (view.focus !== id || current?.away)
      setHistory([...history, { focus: view.focus, place: current?.place }]);
    visit({ focus: id, aim: "home" });
  }
  function back() {
    if (way) return setWay(undefined);
    const last = history.at(-1);
    visit({ focus: last?.focus, aim: last?.place ?? "home" });
    setHistory(history.slice(0, -1));
  }
  /** Gives up the focus, but stays at its place in the net. */
  function release() {
    setWay(undefined);
    visit({ aim: "here" });
    setHistory([]);
  }
  function reset() {
    setWay(undefined);
    visit({ aim: "home" });
    setHistory([]);
  }
  /** Zooming left the focus, or found the last one again. */
  function zoomed(focus: string | undefined) {
    setWay(undefined);
    visit({ focus, aim: "here" });
  }
  /** What the net around the focus shows. Independent of the history. */
  const [sight, setSight] = useState<Sight>("direct");
  function nextSight() {
    setWay(undefined);
    setSight(sights[(sights.indexOf(sight) + 1) % sights.length]);
  }
  return {
    view,
    standing,
    history,
    focus,
    back,
    release,
    reset,
    zoomed,
    sight,
    nextSight,
    way,
    openWay: setWay,
  };
}
export type Navigation = ReturnType<typeof useNavigation>;
