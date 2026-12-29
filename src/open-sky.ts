// The sky with nothing chosen: where each institution stands at every zoom, how
// large it is, and which side is kept for its name. These are the types that
// the modules of the map agree on (ADR 0012). The map itself still works it out.
import type { Row } from "./frame.ts";
import type { Point, Rect } from "./point.ts";
import type { Cloud } from "./sky.ts";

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
  /** The width of a line of small text, such as a figure. */
  row(row: Row): number;
}>;

/** So few institutions tell all from the start, and need room at the edge. */
export const isFew = (institutions: number) => institutions <= 30;

export type Grown = Readonly<{
  /** The diameter of its symbol, below `symbolFrom` a mere star. */
  size: number;
  /** Where room is kept for its name, as one of the `spots` around it. */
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
  /** On which side the name stands from there on, as one of the `spots`. */
  sides: ReadonlyMap<string, number>;
  /** Few enough that all have that room from the start. */
  sparse: boolean;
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
/** Works out the sky for each screen, and remembers what it can of that. */
export type Skies = {
  for(screen: Screen): OpenSky;
  /** Measures all texts anew, once the font is there. */
  forget(): void;
};
