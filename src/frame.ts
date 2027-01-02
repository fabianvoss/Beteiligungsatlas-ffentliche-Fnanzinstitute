// One picture of the map before it is drawn: where everything stands, and all
// that drawing and tapping need to know about it.
import type { Institution } from "./atlas.ts";
import { touches, type Line } from "./lines.ts";
import type { OpenSky, Screen } from "./open-sky.ts";
import { crosses, off, type Point, type Rect } from "./point.ts";
import type { Selection } from "./selection.ts";

export type { Selection };

export type Camera = Point & { k: number };

/** The visual result of a filter. The map only knows institution IDs. */
export type Highlight = {
  chosen: ReadonlySet<string>;
  near: ReadonlySet<string>;
};
export type HighlightRank = "chosen" | "near" | "faded";

export const highlightedLine = (
  { source, target }: Line,
  highlight: Highlight,
) => highlight.chosen.has(source) || highlight.chosen.has(target);

/** What the picture shows. */
export type Shown = {
  /** All recorded lines. */
  recorded: Line[];
  highlight?: Highlight;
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
   * steps, the other end of the actual relationship (if known), and how much
   * of the picture the result below covers.
   */
  way?: { lines: Line[]; foot: number; destination?: string };
};

/** A line of small text under a name, a figure if it belongs to a line. */
export type Row = { text: string; line?: Line };
export type Label = Rect & {
  lines: readonly string[];
  rows: readonly Row[];
  align: CanvasTextAlign;
};
export type Figure = Rect & {
  text: string;
  line: Line;
  /** A real, visible relationship-kind label beside an opened cloud member. */
  marker?: true;
};
/** A non-interactive cloud caption, never an institution or a line. */
export type Heading = Rect & {
  text: string;
  alpha: number;
  color?: string;
  leader?: Point;
};
/** A line that can be opened. */
export type Open = { line: Line; own: boolean; from: Point; to: Point };
/** An institution as it stands in this frame. */
export type Item = Point & {
  id: string;
  alpha: number;
  rank: number;
  highlight?: HighlightRank;
  /** How much of the net around it is told, when it is not a neighbor. */
  clear: number;
  /** The diameter of its symbol, 0 for a mere star. */
  size: number;
  /** Its cloud symbol is already sized for this exact frame. */
  growing?: true;
};

/**
 * All of it is as of this picture, and has to stay so whatever the map is told
 * afterwards. Whoever fills it in copies what the map still changes in place,
 * such as its camera.
 */
export type Frame = Readonly<{
  screen: Screen;
  sky: OpenSky;
  /** All institutions of the map, by id. */
  institutions: ReadonlyMap<string, Institution>;
  shown: Readonly<Shown>;
  /** Only while no selection or way takes precedence. */
  highlight?: Highlight;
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
  /** Who of them gets a symbol, including a growing cloud symbol. */
  symbols: ReadonlySet<Item>;
  labels: ReadonlyMap<Item, Label>;
  /** What no pale star may stand on. */
  names: readonly Rect[];
  figures: readonly Figure[];
  headings?: readonly Heading[];
  /** The lines that can be opened. */
  open: readonly Open[];
  /** How much of the net is told around each institution, if one is chosen. */
  clear: ReadonlyMap<string, number>;
}>;

/** From so many times the whole sky on, single lines are told. */
export const tellsLines = 4;
/** What stands under the name of an institution without any line. */
export const loneNote = ["noch ohne erfasste", "Beziehungen"];
/** The height of the line below the picture that tells how to see more. */
export const hintHeight = 20;

type Chosen = "active" | "selection";
/** What is still chosen, unlike one of which only the light remains. */
export const chosen = ({ active, selection }: Pick<Frame, Chosen>) =>
  active ? selection : undefined;

/** Whether an institution has no line, neither recorded nor calculated. */
export const lone = (
  id: string,
  { shown, sky }: Pick<Frame, "shown"> & { sky: Pick<OpenSky, "degree"> },
) => !sky.degree(id) && !shown.own.some((line) => touches(line, id));

/** Whether the lines of the selection already tell this one. */
export const isOwn = (line: Line, { id, way }: Readonly<Selection>) =>
  way ? way.told.has(line) : touches(line, id);

/** Between which points a line runs, in its lane. */
export function ends(
  line: Line,
  { positions, lanes }: Pick<Frame, "positions" | "lanes">,
): [Point, Point] {
  const from = positions.get(line.source)!,
    to = positions.get(line.target)!;
  const lane = lanes.get(line);
  if (!lane) return [from, to];
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const x = (-(to.y - from.y) / d) * lane,
    y = ((to.x - from.x) / d) * lane;
  return [
    { x: from.x + x, y: from.y + y },
    { x: to.x + x, y: to.y + y },
  ];
}

/** Whether a line between these two can be in the picture. */
export const visible = (a: Point, b: Point, { width, height }: Screen) =>
  Math.max(a.x, b.x) > 0 &&
  Math.min(a.x, b.x) < width &&
  Math.max(a.y, b.y) > 0 &&
  Math.min(a.y, b.y) < height;

/** Whether a line leaves the middle free, where the selection opens. */
export function remote(
  focus: Point,
  a: Point,
  b: Point,
  frame: Pick<Frame, "screen" | "camera" | Chosen>,
) {
  const { width, height } = frame.screen;
  const active = chosen(frame);
  if (active?.way) {
    const { left, right, top, bottom } = active.way.box;
    const z = frame.camera.k / active.k0;
    return !crosses(a, b, {
      left: focus.x + left * z,
      right: focus.x + right * z,
      top: focus.y + top * z,
      bottom: focus.y + bottom * z,
    });
  }
  return off(focus, a, b) >= Math.min(width, height) * 0.3;
}
