import { useRef, useState } from "react";
import { sights, type Sight } from "./model.ts";
import type { Aim, Place } from "./picture.ts";

/** A way opened in one of the calculated views. */
type Way = {
  source: string;
  target: string;
  sight: Sight;
};
/** What is chosen: an institution, and maybe a way that stands in its net. */
type Choice = { focus?: string; way?: Way };
export type View = Choice & {
  /** Where the map goes with it. */
  aim: Aim;
};
/** Where "Zurück" leads. A way belongs to the view of the net it stands in. */
type Stop = Choice & { place?: Place };
const overview: View = { aim: "home" };

export function useNavigation() {
  const [view, change] = useState(overview);
  /** Where the map stands, and whether it was moved. It lives longer than it. */
  const standing = useRef<{ place: Place; away: boolean }>(undefined);
  function visit(next: View) {
    left.current = undefined;
    if (view.focus && !next.focus) light.current = view;
    if (next.aim !== "here") standing.current = undefined;
    change(next);
  }
  /** What the net around the focus shows. Only a way brings its own back. */
  const [sight, setSight] = useState<Sight>("direct");
  const [history, setHistory] = useState<Stop[]>([]);
  /** What zooming out left. "Zurück" leads to it from the next focus. */
  const left = useRef<Choice>(undefined);
  /** Whose light still shines in the sky. Zooming in there brings it back. */
  const light = useRef<Choice>(undefined);
  /** The view as a stop to come back to. */
  const stop = ({ focus, way }: Choice, place?: Place): Stop => ({
    focus,
    way,
    place,
  });
  function focus(id: string) {
    const { current } = standing;
    const { current: last } = left;
    if (!view.focus && last) {
      if (last.focus !== id || last.way) setHistory([...history, stop(last)]);
    } else if (view.focus !== id || view.way || current?.away)
      setHistory([...history, stop(view, current?.place)]);
    visit({ focus: id, aim: "home" });
  }
  /** Opens a way in the net around the focus. */
  function openWay({ source, target }: Pick<Way, "source" | "target">) {
    setHistory([...history, stop(view, standing.current?.place)]);
    visit({ focus: view.focus, way: { source, target, sight }, aim: "home" });
  }
  function leaveStop(restoreWay: boolean) {
    const last = history.at(-1);
    const way = restoreWay ? last?.way : undefined;
    visit({ focus: last?.focus, way, aim: last?.place ?? "home" });
    if (way) setSight(way.sight);
    setHistory(history.slice(0, -1));
  }
  function back() {
    leaveStop(true);
  }
  /** Gives up the focus, but stays at its place in the net. */
  function release() {
    visit({ aim: "here" });
    setHistory([]);
  }
  function reset() {
    visit({ aim: "home" });
    setHistory([]);
  }
  /** Zooming left the focus, or found the last one again. */
  function zoomed(focus: string | undefined) {
    if (!focus) {
      visit({ aim: "here" });
      left.current = view;
      return;
    }
    const { current: last } = light;
    const way = last?.focus === focus ? last.way : undefined;
    // "Zurück" leads from a way to the net it stands in.
    if (way && !history.length) setHistory([{ focus }]);
    if (way) setSight(way.sight);
    visit({ focus, way, aim: "here" });
  }
  function nextSight() {
    // In another view, the way is another one.
    if (view.way) leaveStop(false);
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
    openWay,
  };
}
export type Navigation = ReturnType<typeof useNavigation>;
