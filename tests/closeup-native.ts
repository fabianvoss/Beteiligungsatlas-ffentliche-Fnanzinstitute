import type { Graph } from "../src/atlas.ts";
import { Lettering } from "../src/lettering.ts";
import { hyphenated } from "../src/model.ts";
import { Skies } from "../src/open-sky.ts";
import { phoneWidth } from "../src/point.ts";
import type { SeatDirection } from "../src/sky.ts";

/** Measure the open sky in the browser, after both Plex fonts have loaded. */
export function measureClosest(
  graph: Graph,
  width: number,
  height: number,
  seat?: SeatDirection,
) {
  const byId = new Map(graph.institutions.map((n) => [n.id, n]));
  const lettering = new Lettering((id) => hyphenated(byId.get(id)!.short));
  const { closest, near } = new Skies(graph, lettering, seat).for({
    width,
    height,
    foot: 0,
    narrow: width <= phoneWidth,
  });
  return { modelClosest: closest, modelNear: near };
}
