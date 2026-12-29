// One picture of the map before it is drawn: where everything stands, and all
// that drawing and tapping need to know about it.
import type { Institution } from "./atlas.ts";
import type { OpenSky, Screen } from "./open-sky.ts";
import type { Point, Rect } from "./point.ts";
import type { Line } from "./surroundings.ts";
import type { Side } from "./way-layout.ts";

export type Camera = Point & { k: number };

/** What the picture shows. */
export type Shown = {
  /** All recorded lines that no filter hides. */
  recorded: Line[];
  focus?: string;
  /** The lines between the focus and its neighbors in the view shown. */
  own: Line[];
  /** The figures there are calculated, not recorded. */
  calculated?: boolean;
  /** The focus before, which keeps a mark. */
  previous?: string;
  /** So many pixels a note covers at the bottom. */
  foot?: number;
  /**
   * A way between the focus and one of its neighbors stands in the net: its
   * steps, and how much of the picture the result below covers.
   */
  way?: { lines: Line[]; foot: number };
};

/** A way as it stands around the focus, in pixels at zoom 1. */
export type Way = {
  lines: Line[];
  /** The recorded lines between the same two: drawn once, as part of it. */
  told: Set<Line>;
  sides: Map<string, Side>;
  box: Rect;
  middle: Point;
};
export type Selection = {
  id: string;
  /**
   * Its neighbors, or whoever stands on its way. The higher the number, the
   * sooner one gets its name.
   */
  members: Map<string, number>;
  /** The lines to its neighbors. */
  own: Line[];
  /** The lines that shine: those of the way, or else its own. */
  lines: Line[];
  way?: Way;
  /** The lines to each neighbor that carry a figure. */
  figures: Map<string, Line[]>;
  /** Where each institution stands around it, in pixels at zoom 1. */
  net: Map<string, Point>;
  extent: Rect;
  /** The camera's zoom at which every place in the net has its room. */
  k0: number;
  /** The camera's zoom at which it opens: a long way from further away. */
  opens: number;
  /** From this many times that zoom on, every neighbor has room for its name. */
  roomy: number;
  /** The sides of the focus from the one that the fewest lines pass. */
  sides: number[];
};
/** A line of small text under a name, a figure if it belongs to a line. */
export type Row = { text: string; line?: Line };
export type Label = Rect & {
  lines: string[];
  rows: Row[];
  align: CanvasTextAlign;
};
export type Figure = Rect & { text: string; line: Line };
/** A line that can be opened. */
export type Open = { line: Line; own: boolean; from: Point; to: Point };
/** An institution as it stands in this frame. */
export type Item = Point & {
  id: string;
  alpha: number;
  rank: number;
  /** How much of the net around it is told, when it is not a neighbor. */
  clear: number;
  /** The diameter of its symbol, 0 for a mere star. */
  size: number;
};

/**
 * All of it is as of this picture, and has to stay so whatever the map is told
 * afterwards. Whoever fills it in copies what the map still changes in place,
 * such as its camera and lanes.
 */
export type Frame = Readonly<{
  screen: Screen;
  sky: OpenSky;
  /** All institutions of the map, by id. */
  institutions: ReadonlyMap<string, Institution>;
  shown: Readonly<Shown>;
  /** Lines between the same two run side by side, so far beside the middle. */
  lanes: ReadonlyMap<Line, number>;

  camera: Readonly<Camera>;
  /** Whether that is anywhere but where it opened. */
  away: boolean;

  /** What is chosen, or was last: then only its light remains in the sky. */
  selection?: Readonly<Selection>;
  /** Whether it still is chosen. */
  active: boolean;
  /** 1 while the net stands around the selection, 0 once it is a mere light. */
  focusing: number;
  /** How bright the light of the last selection still is. */
  light: number;
  /** How far the net has left the sky for its place around the selection. */
  morph: number;

  /** Where every institution stands, also far outside the picture. */
  positions: ReadonlyMap<string, Point>;
  /** Those in or near the picture, the most important first. */
  items: readonly Item[];
  /** Who of them gets a symbol. */
  symbols: ReadonlySet<Item>;
  labels: ReadonlyMap<Item, Label>;
  /** What no pale star may stand on. */
  names: readonly Rect[];
  figures: readonly Figure[];
  /** The lines that can be opened. */
  open: readonly Open[];
  /** How much of the net is told around each institution, if one is chosen. */
  clear: ReadonlyMap<string, number>;
}>;
