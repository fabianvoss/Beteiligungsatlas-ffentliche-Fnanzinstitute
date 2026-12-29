// The sky with nothing chosen: where each institution stands at every zoom, how
// large it is, and which side is kept for its name.
import type { Graph } from "./atlas.ts";
import { closeUp } from "./closeup.ts";
import { loneNote, type Row } from "./frame.ts";
import { atlas } from "./model.ts";
import type { Point, Rect } from "./point.ts";
import { fullSize, symbolSizes } from "./sizes.ts";
import {
  boxOf,
  direction,
  separate,
  sky as arrange,
  type Cloud,
  type Sky,
} from "./sky.ts";
import { makeRoom, type Extent } from "./spread.ts";
import { byWeight, growing } from "./stars.ts";

/** The part of the page that the map has, in pixels. */
export type Screen = Readonly<{
  width: number;
  height: number;
  /** So much of the height a note below covers. */
  foot: number;
  /** Everything is a little smaller there. */
  narrow: boolean;
}>;

/** A name in its lines with the small text below it, and the room it takes. */
export type Block = Readonly<{
  lines: readonly string[];
  rows: readonly Row[];
  width: number;
  height: number;
}>;
/** How much room texts take, told by the browser or by an estimate. */
export type Measure = Readonly<{
  /** The name of an institution, broken where it gets wider than `wrap`. */
  block(id: string, rows?: readonly Row[], wrap?: number): Block;
  compactBlock?(
    id: string,
    rows?: readonly Row[],
    wrap?: number,
  ): Block | undefined;
  /** The width of a line of small text, such as a figure. */
  row(row: Row): number;
}>;

export type Grown = Readonly<{
  /** The diameter of its symbol, below `symbolFrom` a mere star. */
  size: number;
  /** Where its name is sure to have room, as one of the `spots` around it. */
  side?: number;
}>;
export type OpenSky = Readonly<{
  /** Where each institution stands, the same at every zoom. */
  places: ReadonlyMap<string, Point>;
  /**
   * Where it would stand without making room for the others. A net around a
   * selection starts from there.
   */
  origins: ReadonlyMap<string, Point>;
  /** All places are in here. */
  spread: Rect;
  /** Where the camera looks to see all of it. */
  middle: Point;
  clouds: readonly Cloud[];
  /** The camera's zoom at which the whole sky fills the screen. */
  fit: number;

  /* From here on, zooms are multiples of the whole sky. */

  /** No closer than this. */
  closest: number;
  /** From here on, everyone has room for symbol and name. */
  near: number;
  /** On which side the name likes to stand, and does from there on. */
  sides: ReadonlyMap<string, number>;
  /** Few enough that all have that room from the start. */
  sparse: boolean;
  /** So few that they need room at the edge, and their lines stand out. */
  few: boolean;
  /**
   * Up to where nothing is selected any more and where a selection is a mere
   * light in it, from where on the net stands around it, and where that opens.
   */
  zooms: Readonly<{ left: number; sky: number; net: number; opens: number }>;
  /** With how many others an institution is connected. */
  degree(id: string): number;
  /** Changes nothing: asked twice, it tells the same. */
  at(zoom: number): ReadonlyMap<string, Grown>;
}>;

const seat = (id: string) => direction(atlas.landsOf(id));
/** What stands under a name, as far as the sky keeps room for it. */
const figure: Row[] = [{ text: "100,00 %" }];
const note: Row[] = loneNote.map((text) => ({ text }));

/** What symbol, name and figure of an institution take up. */
export function extentOf(
  id: string,
  { degree }: Pick<OpenSky, "degree">,
  measure: Measure,
): Extent {
  const { width, height } = measure.block(id, degree(id) ? figure : note);
  return { half: Math.max(18, width / 2), top: 18, bottom: 20 + height };
}

/** The camera can go slightly closer than the scale that already makes room for all names. */
export const closestZoom = (near: number) => Math.max(12, near * 1.25);

/** Works out the sky for each screen, and remembers what it can of that. */
export class Skies {
  private graph: Graph;
  private measure: Measure;
  /** Arranged once for upright and once for wide screens. */
  private shape?: Sky & { upright: boolean };
  /** From close up all needs the same room, however large the whole sky is. */
  private near?: ReturnType<Skies["closeUp"]>;
  /** The three most recently requested exact scales, including rotations.
   * Keep the shared close-up geometry with each so that an earlier scale can
   * be used again without recreating either the shape or the font rooms. */
  private recent: {
    shape: Sky & { upright: boolean };
    narrow: boolean;
    near?: ReturnType<Skies["closeUp"]>;
    sky: OpenSky;
  }[] = [];

  /** All institutions with all their relationships. */
  constructor(graph: Graph, measure: Measure) {
    this.graph = graph;
    this.measure = measure;
  }

  /** Measures all texts anew, once the font is there. */
  forget() {
    this.near = undefined;
    this.recent = [];
  }

  for(screen: Screen): OpenSky {
    const upright = screen.width <= screen.height;
    if (this.shape?.upright !== upright) {
      this.shape = this.recent.find(({ shape }) => shape.upright === upright)
        ?.shape ?? {
        ...arrange(this.graph, upright ? 0.75 : 1.8, seat),
        upright,
      };
    }
    const shape = this.shape;
    const { narrow } = screen;
    // Often the height of the map changes without the sky getting any larger.
    // The physical scale matters, not a bucket of approximately equal fits.
    const fit = this.fit(shape, screen);
    const sameShape = (entry: (typeof this.recent)[number]) =>
      entry.shape === shape && entry.narrow === narrow;
    const index = this.recent.findIndex(
      (entry) => sameShape(entry) && entry.sky.fit === fit,
    );
    if (index >= 0) {
      const [entry] = this.recent.splice(index, 1);
      this.recent.unshift(entry);
      this.near = entry.near;
      return entry.sky;
    }
    this.near = this.recent.find(
      (entry) => sameShape(entry) && entry.near,
    )?.near;
    const sky = this.open(shape, fit, narrow);
    this.recent.unshift({ shape, narrow, sky, near: this.near });
    this.recent.splice(3);
    return sky;
  }

  private get few() {
    return this.graph.institutions.length <= 30;
  }
  private fit({ box }: Sky, { width, height, narrow }: Screen) {
    const { left, right, top, bottom } = box;
    const { few } = this;
    // The names of a small net need room at its edge.
    const [x, y] = few ? [narrow ? 100 : 220, 130] : [28, 28];
    return Math.min(
      (width - x) / Math.max(1, right - left),
      (height - y) / Math.max(1, bottom - top),
      few ? 180 : Infinity,
    );
  }

  /** Settles where everything stands, and how it grows. */
  private open(shape: Sky, fit: number, narrow: boolean): OpenSky {
    const { positions, neighbors, box, clouds } = shape;
    const degree = (id: string) => neighbors.get(id)!.size;
    const extent = (id: string) => extentOf(id, { degree }, this.measure);
    const { small } = symbolSizes(narrow);
    const { left, right, top, bottom } = box;
    let taken = 0;
    for (const id of positions.keys()) {
      const e = extent(id);
      taken += 2 * e.half * (e.top + e.bottom);
    }
    const room = (right - left) * (bottom - top) * fit * fit;
    // Few stand evenly, among many some places are crowded.
    const sparse = (this.few ? 1.2 : 3) * taken <= Math.max(1, room);
    const same = {
      origins: positions,
      middle: { x: (left + right) / 2, y: (top + bottom) / 2 },
      clouds,
      fit,
      sparse,
      few: this.few,
      degree,
    };
    if (sparse) {
      const pixels = new Map(
        [...positions].map(([id, p]) => [id, { x: p.x * fit, y: p.y * fit }]),
      );
      makeRoom(pixels, extent);
      const places = new Map(
        [...pixels].map(([id, p]) => [id, { x: p.x / fit, y: p.y / fit }]),
      );
      // All are symbols from the start.
      const all = new Map(
        [...places.keys()].map((id) => [id, { size: small }]),
      );
      return {
        ...same,
        places,
        spread: boxOf(places),
        closest: 4,
        near: 1,
        sides: new Map(),
        zooms: { left: 1.05, sky: 1.05, net: 1.5, opens: 1.6 },
        at: () => all,
      };
    }
    this.near ??= this.closeUp(positions, degree, small);
    const { k, places, sides, stars, bodies } = this.near;
    const near = k / fit;
    const closest = closestZoom(near);
    const grow = growing(stars, {
      fit,
      small,
      end: closest,
      name: (id) => bodies.get(id)!,
      home: (id) => sides.get(id)!,
    });
    return {
      ...same,
      places,
      spread: boxOf(places),
      closest,
      near,
      sides,
      zooms: { left: 1.25, sky: 1.6, net: 3, opens: 5 },
      at: (zoom) => {
        // The stars are only where it is worked out. Nobody else sees them.
        grow(zoom);
        // Close enough, each has its room on the side it has in the end.
        const all = zoom >= near * 0.999;
        return new Map(
          stars.map(({ id, size, side }) => [
            id,
            { size, side: all ? sides.get(id) : side },
          ]),
        );
      },
    };
  }

  /** What it is like from close up, where all have their symbol and name. */
  private closeUp(
    positions: Map<string, Point>,
    degree: (id: string) => number,
    small: number,
  ) {
    const bodies = new Map(
      [...positions.keys()].map((id) => {
        const { width, height } = this.measure.block(
          id,
          degree(id) ? [] : note,
        );
        const radius = fullSize(degree(id), small) / 2;
        return [id, { radius, width, height }];
      }),
    );
    const near = closeUp(separate(positions), bodies);
    return { ...near, bodies, stars: byWeight(near.places, degree) };
  }
}
