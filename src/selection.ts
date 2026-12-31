// The net around a selection: where its neighbors, the steps of a way and all
// others stand, and from how close on all of its names have room.
import { stepAside, surroundingNet } from "./around.ts";
import type { Graph } from "./atlas.ts";
import { room, split } from "./circle.ts";
import { spots } from "./closeup.ts";
import { hintHeight } from "./frame.ts";
import { figureWidth, rowsOf, wording, type Line } from "./lines.ts";
import {
  extentOf,
  type Measure,
  type OpenSky,
  type Screen,
} from "./open-sky.ts";
import { crosses, square, type Point, type Rect } from "./point.ts";
import { neighborsOf } from "./sky.ts";
import { halfSymbol, roomUnder, symbolSizes, wayPointRoom } from "./sizes.ts";
import { membersOf } from "./surroundings.ts";
import { denseArrangement } from "./selection-clouds.ts";
import type { Arrangement } from "./star-arrangement.ts";
import {
  layoutCompactWay,
  layoutWay,
  nameBox,
  type Side,
  type WayLayout,
} from "./way-layout.ts";

/** What is to stand in the middle, and with which lines. */
export type Chosen = Readonly<{
  id: string;
  /** The lines between it and its neighbors in the view shown. */
  own: readonly Line[];
  /** So many pixels a note covers at the bottom as long as no way is open. */
  foot: number;
  /** The steps of a way between it and one of its neighbors. */
  way?: readonly Line[];
  /** The other end of the actual relationship opened from the selection. */
  destination?: string;
  /** It was left: only its light remains in the sky. */
  left?: boolean;
}>;

/** A way as it stands around the selection, in pixels at zoom 1. */
export type Way = Readonly<{
  /** The selected relationship's other end, if known on this way. */
  destination?: string;
  /** Opening measured with the complete way and separately reachable details. */
  compact?: Readonly<{
    detailAt: number;
    protectedFigures: ReadonlySet<string>;
  }>;
  lines: readonly Line[];
  /** The recorded lines between the same two: drawn once, as part of it. */
  told: ReadonlySet<Line>;
  /** Who stands on it, and on which sides of them their names. */
  sides: ReadonlyMap<string, Side>;
  box: Rect;
  middle: Point;
}>;
export type Selection = Readonly<{
  id: string;
  /**
   * Its neighbors, or whoever stands on its way. The higher the number, the
   * sooner one gets its name.
   */
  members: ReadonlyMap<string, number>;
  /** The lines to its neighbors. */
  own: readonly Line[];
  /** The lines that shine: those of the way, or else its own. */
  lines: readonly Line[];
  way?: Way;
  /** The measured opening of a dense group, never of a way. */
  clouds?: Arrangement;
  /** The lines to each neighbor that carry a figure. */
  figures: ReadonlyMap<string, readonly Line[]>;
  /** Where each institution stands around it, in pixels at zoom 1. */
  net: ReadonlyMap<string, Point>;
  /** All of that and the sky, in the measure of the sky. */
  extent: Rect;
  /** The camera's zoom at which every place in the net has its room. */
  k0: number;
  /** The camera's zoom at which it opens: a long way from further away. */
  opens: number;
  /** From this many times that zoom on, every neighbor has room for its name. */
  roomy: number;
  /** The sides of the selection from the one that the fewest lines pass. */
  sides: readonly number[];
}>;

type Places = Map<string, Point>;
type Figures = Selection["figures"];

function figuresOf(id: string, lines: readonly Line[]): Figures {
  const figures = new Map<string, Line[]>();
  for (const line of lines) {
    if (!line.value) continue;
    const other = line.source === id ? line.target : line.source;
    figures.set(other, [...(figures.get(other) ?? []), line]);
  }
  return figures;
}

/** Arranges the net around whatever is chosen. */
export class Nets {
  private graph: Graph;
  private measure: Measure;
  /** The net around the last selection, also while a way stands in it. */
  private last?: {
    key: string;
    recorded: readonly Line[];
    left: boolean;
    /** The neighbors alone. */
    circle: Places;
    net: Places;
    clouds?: Arrangement;
  };
  /** Every way that was arranged, by all that its arrangement depends on. */
  private ways = new Map<string, WayLayout>();
  private compactWays = new Map<string, WayLayout | undefined>();

  /** All institutions with all their relationships. */
  constructor(graph: Graph, measure: Measure) {
    this.graph = graph;
    this.measure = measure;
  }

  /** Measures all names anew, once the font is there. */
  forget() {
    // The ways are kept by the measures themselves.
    this.last = undefined;
  }

  around(
    chosen: Chosen,
    /** All recorded lines that no filter hides. */
    recorded: readonly Line[],
    /** The sky on this screen. */
    sky: OpenSky,
    screen: Screen,
    compact?: ReadonlySet<string>,
    /** Same-focus note-only reflow: a former ordinary circle need not move
     * unless the newly measured arrangement really needs clouds. */
    retainOrdinary?: Selection,
  ): Selection {
    const previousCache = this.last;
    const { id, own, way: steps, destination } = chosen;
    const members = membersOf(this.graph, id, own);
    const {
      circle,
      net: around,
      clouds: arrangement,
    } = this.netOf(chosen, recorded, sky, screen);
    const opens = sky.fit * sky.zooms.opens;
    const found =
      steps &&
      this.wayFrom(id, steps, around, recorded, screen, destination, compact);
    const net = found?.net ?? around;
    const clouds = steps ? undefined : arrangement;
    if (retainOrdinary && !retainOrdinary.clouds && !clouds && !steps) {
      this.last = previousCache;
      return retainOrdinary;
    }
    const k0 = opens / (found?.zoom ?? 1);
    const at = sky.places.get(id)!;
    const extent = { ...sky.spread };
    for (const p of net.values()) {
      extent.left = Math.min(extent.left, at.x + p.x / k0);
      extent.right = Math.max(extent.right, at.x + p.x / k0);
      extent.top = Math.min(extent.top, at.y + p.y / k0);
      extent.bottom = Math.max(extent.bottom, at.y + p.y / k0);
    }
    const figures = figuresOf(id, steps ? [] : own);
    return {
      id,
      own,
      lines: steps ?? own,
      way: found?.way,
      ...(clouds && { clouds }),
      members:
        found?.members ?? new Map(members.map((m) => [m.id, m.share ?? -1])),
      figures,
      net,
      extent,
      k0,
      opens,
      roomy: steps
        ? (found?.way.compact?.detailAt ?? 1)
        : clouds
          ? Math.max(
              this.roomFor(id, circle, figures, screen),
              ...[...clouds.opens.values()].map(({ name }) => name),
            )
          : this.roomFor(id, circle, figures, screen),
      sides: this.freeSides(id, circle, screen),
    };
  }

  /** The neighbors on their circle and all others around them. */
  private netOf(
    { id, own, foot, way, left }: Chosen,
    recorded: readonly Line[],
    sky: OpenSky,
    screen: Screen,
  ) {
    const { width, height } = screen;
    const key = [width, height, id, wording(own)].join(" ");
    // An open way stands in the same net that it was opened from, even if that
    // had more or less room above its note. So the key doesn't tell the note.
    // A net laid out after leaving did not have that note, however.
    if (
      way &&
      !left &&
      this.last?.key === key &&
      !this.last.left &&
      !this.last.clouds
    )
      if (this.last.recorded === recorded) return this.last;
    const { institutions } = this.graph;
    const members = membersOf(this.graph, id, own);
    const space = room(width, height - foot, members.length);
    const old = split(members, space);
    const clouds = !way
      ? denseArrangement(
          id,
          members,
          own,
          old,
          { ...screen, foot },
          this.measure,
          () => this.roomFor(id, old, figuresOf(id, own), screen) >= 12,
        )
      : undefined;
    const circle = clouds ? new Map(clouds.at) : old;
    // The surrounding sky must stand outside the whole measured cloud, not
    // only outside the old ellipse. The chosen neighbors themselves stay pinned.
    const outside = clouds
      ? {
          ...space,
          a:
            Math.max(
              space.a,
              ...[...circle.values()].map((p) => Math.abs(p.x)),
            ) * Math.SQRT2,
          b:
            Math.max(
              space.b,
              ...[...circle.values()].map((p) => Math.abs(p.y)),
            ) * Math.SQRT2,
        }
      : space;
    const net = surroundingNet(
      institutions.map((n) => n.id),
      // Who leads to whom now, filters considered.
      neighborsOf({ institutions, relationships: recorded }),
      id,
      circle,
      outside,
      sky.origins,
      (id) => extentOf(id, sky, this.measure),
    );
    return (this.last = { key, recorded, left: !!left, circle, net, clouds });
  }

  /** The way in its order. Who stands where it leads makes room for it. */
  private wayFrom(
    focus: string,
    lines: readonly Line[],
    net: Places,
    recorded: readonly Line[],
    { width, height, foot, narrow }: Screen,
    destination?: string,
    compact?: ReadonlySet<string>,
  ) {
    const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))];
    const nodes = ids.map((id) => {
      const { width, height } = this.measure.block(id);
      return { id, radius: halfSymbol(id === focus, narrow), width, height };
    });
    const edges = lines.map((line) => ({
      from: line.source,
      to: line.target,
      figure: line.value ? figureWidth(line, this.measure) : undefined,
    }));
    const area = {
      width,
      // Below it stands how to see more, where something is missing.
      height: height - foot - hintHeight,
      down: width <= height,
    };
    // A deep way takes a while. Coming back to it, it is known.
    const key = JSON.stringify([nodes, edges, area]);
    const known = this.ways.get(key) ?? layoutWay(nodes, edges, area);
    this.ways.set(key, known);
    const validDestination =
      destination && destination !== focus && ids.includes(destination)
        ? destination
        : undefined;
    const profile =
      compact && validDestination
        ? { focus, destination: validDestination, pointRoom: wayPointRoom }
        : undefined;
    const compactKey = profile && JSON.stringify([nodes, edges, area, profile]);
    if (compactKey && !this.compactWays.has(compactKey))
      this.compactWays.set(
        compactKey,
        layoutCompactWay(nodes, edges, area, profile!),
      );
    const alternative = compactKey
      ? this.compactWays.get(compactKey)
      : undefined;
    const { places, box, zoom, middle } = alternative ?? known;
    const { x, y } = places.get(focus)!;
    const relative = (p: Point) => ({ x: p.x - x, y: p.y - y });
    const order = new Map([...places].map(([id, p]) => [id, relative(p)]));
    const standing = [...order.keys()];
    const boxes = nodes.flatMap(({ id, radius, width, height }) => {
      const p = order.get(id)!;
      const name = nameBox(
        { x: 0, y: 0 },
        places.get(id)!.side,
        radius,
        width,
        height,
      );
      // From further away all this takes up more of the net.
      return [square({ x: 0, y: 0 }, radius), name].map((b) => ({
        left: p.x + b.left / zoom,
        right: p.x + b.right / zoom,
        top: p.y + b.top / zoom,
        bottom: p.y + b.bottom / zoom,
      }));
    });
    const around = stepAside(
      new Map([...order, ...[...net].filter(([id]) => !order.has(id))]),
      new Set(ids),
      boxes,
      lines.map((l) => [order.get(l.source)!, order.get(l.target)!]),
      (symbolSizes(narrow).small / 2 + 6) / zoom,
    );
    const way: Way = {
      ...(validDestination && { destination: validDestination }),
      ...(alternative &&
        compact && { compact: { detailAt: 2, protectedFigures: compact } }),
      lines,
      told: new Set(
        recorded.filter(({ source, target }) =>
          lines.some((l) => l.source === source && l.target === target),
        ),
      ),
      sides: new Map([...places].map(([id, p]) => [id, p.side])),
      box: {
        left: box.left - x,
        right: box.right - x,
        top: box.top - y,
        bottom: box.bottom - y,
      },
      middle: relative(
        alternative ? { ...middle, y: middle.y + hintHeight / 2 } : middle,
      ),
    };
    return {
      way,
      net: around,
      zoom,
      // The first ones come first.
      members: new Map(
        ids
          .filter((id) => id !== focus)
          .map((id) => [id, 100 - standing.indexOf(id)]),
      ),
    };
  }

  /** How far one has to come closer for every neighbor to have its name. */
  private roomFor(
    id: string,
    circle: Places,
    figures: Figures,
    { narrow }: Screen,
  ) {
    const under = (id: string, lines: readonly Line[] = []) =>
      roomUnder(id, lines.flatMap(rowsOf), this.measure, narrow);
    const own = under(id);
    const tall = own.bottom + 8;
    const all = [
      { x: 0, y: 0, half: own.half + 2, top: tall, bottom: tall },
      ...[...circle].map(([other, p]) => ({
        ...p,
        ...under(other, figures.get(other)),
      })),
    ];
    let z = 1;
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) {
        const [up, low] = a.y < b.y ? [a, b] : [b, a];
        z = Math.max(
          z,
          Math.min(
            (a.half + b.half + 3) / Math.abs(a.x - b.x),
            (up.bottom + low.top + 3) / (low.y - up.y),
          ),
        );
      }
    });
    return Math.min(z, 12);
  }

  private freeSides(id: string, circle: Places, { narrow }: Screen) {
    const middle = { x: 0, y: 0 };
    const { width: w, height: h } = this.measure.block(id);
    const radius = halfSymbol(true, narrow);
    const passed = spots(middle, radius, w, h).map(([left, top]) => {
      const box = { left, top, right: left + w, bottom: top + h };
      return [...circle.values()].filter((p) => crosses(middle, p, box)).length;
    });
    return [2, 3, 0, 1, 4, 5, 6, 7].sort((a, b) => passed[a] - passed[b]);
  }
}
