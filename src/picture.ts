// The map as one picture with one camera. In the sky an institution always
// stands in the same place, and zooming enlarges it like a photo. Around a
// selection its place depends on the selection and the lines shown. Neither
// zooming nor moving the picture rearranges anything.
import { stepAside, surroundingNet } from "./around.ts";
import type { Graph, Institution } from "./atlas.ts";
import { room, split, type Member } from "./circle.ts";
import { closeUp, sides, spots } from "./closeup.ts";
import {
  clamp,
  gap,
  mix,
  off,
  overlaps,
  phoneWidth,
  smooth,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { figureFont, Lettering, lineHeight, nameFont } from "./lettering.ts";
import { atlas, hyphenated } from "./model.ts";
import {
  boxOf,
  direction,
  neighborsOf,
  separate,
  sky,
  type Sky,
} from "./sky.ts";
import { makeRoom, type Extent } from "./spread.ts";
import { glow, type Sprites } from "./sprites.tsx";
import {
  byWeight,
  fullSize,
  growing,
  hubDegree,
  hubStar,
  symbolFrom,
  symbolFull,
  type Star,
} from "./stars.ts";
import { membersOf, touches, type Line } from "./surroundings.ts";
import { relationshipColors } from "./symbols.ts";
import {
  figurePlace,
  layoutWay,
  nameBox,
  within,
  type Side,
  type WayLayout,
} from "./way-layout.ts";

type Camera = Point & { k: number };

/**
 * What to come back to: a camera independent of the screen, whose zoom counts
 * from the whole sky, and where the texts stood.
 */
export type Place = Point & {
  zoom: number;
  upright: boolean;
  /** They keep their places while one zooms, so the camera alone won't do. */
  texts?: Texts;
};
/** An institution one zooms at, and how far off the fingers it may stand. */
type Grip = { id: string; within: number };
type Texts = {
  /** Of what selection, for around another one they stand elsewhere. */
  of: string;
  /** On which sides of their symbols the names stood. */
  sides: Map<string, number>;
  /** How far along the lines of a way its figures stood, by line id. */
  slots: Map<string, number>;
};

/** What the picture shows. */
type Shown = {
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
/** Where the camera goes with it. */
export type Aim = "opening" | "home" | "here" | Place;

/** An institution as it stands there. */
export type Placed = Point & {
  id: string;
  /** Full symbol or only a point of light. */
  symbol: boolean;
  size: number;
  /** Neither the focus nor one of its neighbors or its way, and not looked at. */
  pale: boolean;
  name?: Rect & { lines: string[]; align: CanvasTextAlign };
};
export type Drawn = {
  line: Line;
  /** The focus is at one end or it is a step of the way, or there is no focus. */
  own: boolean;
  from: Point;
  to: Point;
  /** Where the figure stands, or where a line without one is best tapped. */
  box: Rect;
  figure: boolean;
};
/** What stands in the picture once it has come to rest. */
export type Scene = {
  focus?: string;
  institutions: Placed[];
  lines: Drawn[];
  /** Some neighbors stand without their name, or some of the way without theirs. */
  unnamed: boolean;
  /** Not the whole sky in the middle. */
  away: boolean;
  /** So much is covered at the bottom. */
  foot: number;
};

/** A way as it stands around the focus, in pixels at zoom 1. */
type Way = {
  lines: Line[];
  /** The recorded lines between the same two: drawn once, as part of it. */
  told: Set<Line>;
  sides: Map<string, Side>;
  box: Rect;
  middle: Point;
};
type Selection = {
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
type Row = { text: string; line?: Line };
type Label = Rect & {
  lines: string[];
  rows: Row[];
  align: CanvasTextAlign;
};
type Figure = Rect & { text: string; line: Line };
/** A line that can be opened. */
type Open = { line: Line; own: boolean; from: Point; to: Point };
/**
 * How large the symbol of an institution is drawn, as it grows and shrinks, how
 * far its name has faded in, and on which side that stands.
 */
type Seen = { size: number; label: number; side?: number };
/** An institution as it stands in this frame. */
type Item = Point & {
  id: string;
  alpha: number;
  rank: number;
  /** How much of the net around it is told, when it is not a neighbor. */
  clear: number;
  /** The diameter of its symbol, 0 for a mere star. */
  size: number;
};
/** Where everything stands on the screen, without what still glides there. */
type Standing = {
  /** How far the net has left the sky for its place around the selection. */
  morph: number;
  /** The zoom of that net, and where the selection stands. */
  z: number;
  focus?: Point;
  stand: (id: string) => Point;
};
type Frame = {
  camera: Camera;
  positions: Map<string, Point>;
  items: Item[];
  symbols: Set<Item>;
  labels: Map<Item, Label>;
  names: Rect[];
  figures: Figure[];
  open: Open[];
  clear: Map<string, number>;
  morph: number;
};

const holds = (b: Rect, { x, y }: Point) =>
  x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
/**
 * Compares two lengths. Lines that mirror each other are equally long, and the
 * last digits, which differ with the way there, must not decide.
 */
const byLength = (a: number, b: number) =>
  Math.round(a * 10) - Math.round(b * 10);
/** How far the nearest other point is, by the longer of both directions. */
function distance(p: Point, all: Point[]) {
  let least = Infinity;
  for (const o of all)
    if (o !== p)
      least = Math.min(
        least,
        Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)),
      );
  return least;
}
/** What lines say, to notice whether anything changed. */
const wording = (lines: Line[] = []) => lines.map((l) => l.id + l.name).join();
/** Between which parts of its way a line passes through a rectangle. */
function passage(a: Point, b: Point, r: Rect): [number, number] | undefined {
  let from = 0,
    to = 1;
  for (const [start, way, low, high] of [
    [a.x, b.x - a.x, r.left, r.right],
    [a.y, b.y - a.y, r.top, r.bottom],
  ]) {
    if (Math.abs(way) < 1e-9) {
      if (start < low || start > high) return;
      continue;
    }
    const s = (low - start) / way,
      t = (high - start) / way;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  if (from < to) return [from, to];
}
const crosses = (a: Point, b: Point, r: Rect) => !!passage(a, b, r);
/**
 * The head of an arrow that ends so many pixels before `to`, and before the
 * name there.
 */
function arrow(
  path: Path2D,
  from: Point,
  to: Point,
  clearance: number,
  name?: Rect,
  least = 70,
) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d < least) return;
  const met = name && passage(from, to, name);
  if (met) clearance = Math.max(clearance, d * (1 - met[0]) + 4);
  const ux = (to.x - from.x) / d,
    uy = (to.y - from.y) / d;
  const x = to.x - ux * clearance,
    y = to.y - uy * clearance;
  path.moveTo(x - ux * 7 - uy * 4, y - uy * 7 + ux * 4);
  path.lineTo(x, y);
  path.lineTo(x - ux * 7 + uy * 4, y - uy * 7 - ux * 4);
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const seat = (id: string) => direction(atlas.landsOf(id));
const textOf = ({ lines, rows }: Pick<Label, "lines" | "rows">) =>
  lines.length * lineHeight.name + rows.length * lineHeight.figure;
/** Where the small text under a name stands. */
const rowBox = (label: Label, i: number): Rect => {
  const top =
    label.top + label.lines.length * lineHeight.name + i * lineHeight.figure;
  return { ...label, top, bottom: top + lineHeight.figure };
};
const center = (b: Rect): Point => ({
  x: (b.left + b.right) / 2,
  y: (b.top + b.bottom) / 2,
});
/** The figure of a line, in as many rows as it takes. */
const rowsOf = (line: Line): Row[] => [
  { text: [line.before, line.value].filter(Boolean).join(" "), line },
  ...(line.after ? [{ text: line.after, line }] : []),
];

/** The figure of a line in one row. */
const textFor = (line: Line) =>
  rowsOf(line)
    .map((row) => row.text)
    .join(" ");

/** The height of the line that tells how to see more. */
const hintHeight = 20;
/** From so many times the whole sky on, single lines are told. */
const tellsLines = 4;
/** How wide a name may get in pixels before it breaks. */
const nameWidth = 92;
/** So much closer or further away it counts as zooming, not as a tremble. */
const tremble = 1.05;
/** Up to so many pixels away one still zooms at the same place. */
const reach = 70;
/** A figure takes the color of its line, a little lighter. */
const figureColors = Object.fromEntries(
  Object.entries(relationshipColors).map(([kind, color]) => [
    kind,
    "#" +
      [1, 3, 5]
        .map((i) =>
          Math.round(mix(parseInt(color.slice(i, i + 2), 16), 255, 0.42)),
        )
        .map((v) => v.toString(16).padStart(2, "0"))
        .join(""),
  ]),
);
const loneNote = ["noch ohne erfasste", "Beziehungen"];

export class Picture {
  /** Lines and clouds, and above them symbols and names. */
  private below: CanvasRenderingContext2D;
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private ratio = 1;
  /** So much of the height a note below covers. */
  private foot = 0;
  private gone = false;
  private graph: Graph;
  private byId: Map<string, Institution>;
  private ids: string[];
  private sky!: Sky;
  private aspect = 0;
  /** How far down the page the picture begins. */
  private top = 0;
  private camera: Camera = { x: 0, y: 0, k: 0 };
  private shown: Shown = { recorded: [], own: [] };
  private aim: Aim = "home";
  private selection?: Selection;
  /** Where each institution stands in the open sky, at every zoom. */
  private places = new Map<string, Point>();
  private spread: Rect = { left: 0, right: 0, top: 0, bottom: 0 };
  /** The same, the most important first. */
  private stars: Star[] = [];
  /** A small net has room for every symbol and name from the start. */
  private sparse = false;
  /**
   * From how many times the whole sky on every institution has room for its
   * symbol and name, and the side where the name stands then.
   */
  private close = 1;
  /** Lets every star have the size of its symbol at this zoom. */
  private grow = (_zoom: number) => {};
  private nameSides = new Map<string, number>();
  /** What the open sky was worked out for, and what it is like from close up. */
  private openFor?: { ks: number; narrow: boolean };
  private near?: ReturnType<Picture["closeUp"]>;
  /** The selection was left: only a faint light of it remains. */
  private released = false;
  /** Zooming in on the last selection opens it again. */
  private findable = false;
  /**
   * Where one zooms in, and whether that is at the selection. It is settled
   * once, until one zooms out again or, still in the sky, turns elsewhere.
   */
  private aimed?: { at: Point; selection: boolean };
  /** The least zoom before that is settled, the greatest since. */
  private turned = 0;
  /** What a step of the wheel or a button has still left to zoom, and where. */
  private zooming?: { left: number; on: Point; then: number };
  /** What stays under the fingers while one zooms, and where they are. */
  private grip?: Grip & { at: Point; closer: boolean };
  /** On the way out to the whole sky. */
  private going = false;
  /** 1 while the net stands around the selection, 0 once it is a mere light. */
  private focusing = 0;
  /** How bright the light of the last selection still is. */
  private light = 0;
  private seen = new Map<string, Seen>();
  /** How far along the lines of the way the figures stand, by line id. */
  private slots = new Map<string, number>();
  /** Every way that was arranged, by all that its arrangement depends on. */
  private ways = new Map<string, WayLayout>();
  /** The net around the last selection, also while a way stands in it. */
  private net?: {
    key: string;
    recorded: Line[];
    places: Map<string, Point>;
    net: Map<string, Point>;
  };
  private last?: Frame;
  private tween?: {
    from: Map<string, Point>;
    start: number;
    /** Where the texts are to stand again at the end. */
    texts?: Texts;
  };
  private flight?: {
    from: Camera;
    to: Camera;
    start: number;
    time: number;
    texts: Texts;
  };
  private frame = 0;
  private drawnAt = 0;
  private resting = 0;
  private quiet = true;
  private held = false;
  private sprites?: Sprites;
  private text = new Lettering();

  constructor(
    /** Lights can travel along the lines between the two. */
    below: HTMLCanvasElement,
    above: HTMLCanvasElement,
    /** All institutions with all their relationships. The sky never changes. */
    graph: Graph,
    private report: {
      /** The picture begins to move. */
      moving: () => void;
      /** It has come to rest. */
      rest: (scene: Scene) => void;
      /** The focus was left by zooming out, or found again by zooming in. */
      focused: (id: string | undefined) => void;
    },
  ) {
    this.below = below.getContext("2d")!;
    this.ctx = above.getContext("2d")!;
    this.graph = graph;
    this.byId = new Map(graph.institutions.map((n) => [n.id, n]));
    this.ids = [...this.byId.keys()].sort();
    // WebKit neither loads a font for a canvas nor reports one that is there.
    for (const font of [nameFont, figureFont])
      if (!document.fonts.check(font))
        document.fonts.load(font).then(this.remeasure, () => {});
    document.fonts.addEventListener("loadingdone", this.remeasure);
  }
  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.resting);
    document.fonts.removeEventListener("loadingdone", this.remeasure);
  }
  /** Names take up other room once their font is there. */
  private remeasure = () => {
    if (this.gone) return;
    this.text.forget();
    this.openFor = undefined;
    this.net = undefined;
    if (!this.width) return;
    this.arrange();
    this.rebuild();
    this.draw();
  };
  dress(sprites: Sprites) {
    this.sprites = sprites;
    this.draw();
  }

  /**
   * The screen in pixels, how many of its own make up one of them, and how far
   * down the page it begins.
   */
  resize(
    width: number,
    height: number,
    ratio: number,
    foot = this.foot,
    top = this.top,
  ) {
    if (!width || !height) return;
    const raised = this.top - top;
    const { mid } = this;
    this.top = top;
    const before = this.width && this.fit();
    // A way is arranged anew for the screen, so it opens anew as well.
    const anew = !!this.active?.way && !this.away;
    this.foot = foot;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    for (const { canvas } of [this.below, this.ctx]) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const { aspect } = this;
    this.arrange();
    const slots = new Map(this.slots);
    this.rebuild();
    if (before && aspect === this.aspect && !anew) {
      const by = this.fit() / before;
      this.camera.k *= by;
      // The figures stay where they stand, too.
      this.slots = slots;
      if (this.flight) {
        const { from } = this.flight;
        const to = this.home();
        const texts = this.textsAt(to);
        this.flight = {
          ...this.flight,
          from: { ...from, k: from.k * by },
          to,
          texts,
        };
      } else if (raised && this.grip && !this.active) {
        // Left by zooming, the selection takes a line of the head with it. What
        // is under the finger stays there all the same.
        const { camera } = this;
        const home = this.home();
        const free = Math.max(
          (this.height / 2) * (1 / home.k - 1 / camera.k),
          Math.abs(camera.y - home.y),
        );
        const y = camera.y + (this.mid.y - mid.y - raised) / camera.k;
        camera.y = clamp(y, home.y - free, home.y + free);
      }
    } else this.go(before ? "opening" : this.aim);
    this.draw();
  }

  /** The sky is arranged once for upright and once for wide screens. */
  private arrange() {
    const aspect = this.width > this.height ? 1.8 : 0.75;
    if (aspect !== this.aspect) {
      this.aspect = aspect;
      this.sky = sky(this.graph, aspect, seat);
      this.openFor = undefined;
    }
    this.open();
  }

  /** Where the camera looks. */
  private get mid(): Point {
    return { x: this.width / 2, y: (this.height - this.foot) / 2 };
  }
  private get narrow() {
    return this.width <= phoneWidth;
  }
  private degree(id: string) {
    return this.sky.neighbors.get(id)!.size;
  }

  /** What symbol, name and figure of an institution take up. */
  private extent = (id: string): Extent => {
    const lines = this.nameOf(id);
    const lone = !this.degree(id);
    const wide = Math.max(
      this.text.measure("100,00 %", figureFont),
      ...lines.map((l) => this.text.measure(l)),
      ...(lone ? loneNote.map((l) => this.text.measure(l, figureFont)) : []),
    );
    return {
      half: Math.max(18, (wide + 4) / 2),
      top: 18,
      bottom:
        20 +
        lines.length * lineHeight.name +
        (lone ? 2 : 1) * lineHeight.figure,
    };
  };

  /**
   * Settles where everything stands in the open sky, once for every zoom, and
   * how close one has to come for all symbols and names.
   */
  private open() {
    // Often the height of the map changes without the sky getting any larger.
    const ks = this.fit();
    const { narrow } = this;
    if (this.openFor?.ks === ks && this.openFor.narrow === narrow) return;
    // From close up all needs the same room, however large the whole sky is.
    if (this.openFor?.narrow !== narrow) this.near = undefined;
    this.openFor = { ks, narrow };
    const { positions, box } = this.sky;
    let taken = 0;
    for (const id of positions.keys()) {
      const e = this.extent(id);
      taken += 2 * e.half * (e.top + e.bottom);
    }
    const sky = (box.right - box.left) * (box.bottom - box.top) * ks * ks;
    // Few stand evenly, among many some places are crowded.
    this.sparse = (this.few ? 1.2 : 3) * taken <= Math.max(1, sky);
    if (this.sparse) {
      const room = new Map(
        [...positions].map(([id, p]) => [id, { x: p.x * ks, y: p.y * ks }]),
      );
      makeRoom(room, this.extent);
      this.places = new Map(
        [...room].map(([id, p]) => [id, { x: p.x / ks, y: p.y / ks }]),
      );
      this.stars = byWeight(this.places, (id) => this.degree(id));
      this.close = 1;
      this.nameSides = new Map();
    } else {
      this.near ??= this.closeUp();
      this.places = this.near.places;
      this.stars = this.near.stars;
      this.close = this.near.k / ks;
      this.nameSides = this.near.sides;
    }
    this.spread = boxOf(this.places);
    const { small } = this.sizes;
    // In a sparse sky all are symbols from the start.
    if (this.sparse) for (const star of this.stars) star.size = small;
    this.grow = this.sparse
      ? () => {}
      : growing(this.stars, {
          fit: ks,
          small,
          end: this.closest,
          name: (id) => this.body(id),
          home: (id) => this.nameSides.get(id)!,
        });
  }
  /** What symbol and name of an institution take up in the open sky. */
  private closeUp() {
    const bodies = new Map(this.ids.map((id) => [id, this.body(id)]));
    const near = closeUp(separate(this.sky.positions), bodies);
    return { ...near, stars: byWeight(near.places, (id) => this.degree(id)) };
  }
  private body(id: string) {
    const lines = this.nameOf(id);
    const rows = this.rowsAt(id);
    return {
      radius: fullSize(this.degree(id), this.sizes.small) / 2,
      width: this.widthOf(lines, rows),
      height: textOf({ lines, rows }),
    };
  }
  private nameOf(id: string) {
    return this.text.wrap(hyphenated(this.byId.get(id)!.short), nameWidth);
  }

  /**
   * In multiples of the whole sky: up to where nothing is selected any more and
   * where a selection is a mere light in it, from where on the net stands
   * around it, and where that opens.
   */
  private get zooms() {
    return this.sparse
      ? { left: 1.05, sky: 1.05, net: 1.5, opens: 1.6 }
      : { left: 1.25, sky: 1.6, net: 3, opens: 5 };
  }
  /** How far the net has left the sky for its place around the selection. */
  private morphAt(k: number) {
    const { sky, net } = this.zooms;
    return smooth(Math.log(k / this.fit() / sky) / Math.log(net / sky));
  }

  private get few() {
    return this.graph.institutions.length <= 30;
  }
  /** The zoom at which the whole sky fills the screen. */
  private fit() {
    const { left, right, top, bottom } = this.sky.box;
    const { few } = this;
    // The names of a small net need room at its edge.
    const [x, y] = few ? [this.narrow ? 100 : 220, 130] : [28, 28];
    return Math.min(
      (this.width - x) / Math.max(1, right - left),
      (this.height - y) / Math.max(1, bottom - top),
      few ? 180 : Infinity,
    );
  }
  private middle(): Point {
    const { left, right, top, bottom } = this.sky.box;
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  private home(): Camera {
    return { ...this.middle(), k: this.fit() };
  }
  private detail(k = this.selection!.opens): Camera {
    const { id, k0, way } = this.selection!;
    const { x, y } = this.places.get(id)!;
    if (!way) return { x, y, k };
    // While it folds into the sky, its middle comes to the selection.
    const w = this.morphAt(k) / k0;
    return { x: x + way.middle.x * w, y: y + way.middle.y * w, k };
  }
  private get active() {
    return this.released ? undefined : this.selection;
  }

  private go(aim: Aim) {
    if (aim === "here" && this.camera.k) return;
    this.flight = this.grip = undefined;
    if (typeof aim === "object" && aim.upright === this.aspect < 1) {
      this.camera = {
        x: aim.x,
        y: aim.y,
        k: this.limit(aim.zoom * this.fit()),
      };
      const texts = aim.texts?.of === this.content ? aim.texts : undefined;
      this.settleTexts(texts);
      if (this.tween) this.tween.texts = texts;
    } else this.camera = this.active ? this.detail() : this.home();
    this.aimAnew();
    this.zooming = undefined;
  }

  /** What is selected, with all lines that are its own. */
  private get content() {
    const { active } = this;
    return [active?.id, wording(active?.own), wording(active?.way?.lines)].join(
      " ",
    );
  }
  /** Where the camera and the texts stand, to come back to it. */
  place(): Place {
    const { x, y, k } = this.camera;
    const sides = new Map<string, number>();
    for (const [id, { side }] of this.seen)
      if (side !== undefined) sides.set(id, side);
    return {
      x,
      y,
      zoom: k / this.fit(),
      upright: this.aspect < 1,
      texts: { of: this.content, sides, slots: new Map(this.slots) },
    };
  }
  /** Lets the names look for their sides anew, or all texts stand as told. */
  private settleTexts(texts?: Texts) {
    for (const seen of this.seen.values()) seen.side = undefined;
    if (!texts) return;
    for (const [id, side] of texts.sides) {
      const seen = this.seen.get(id);
      if (seen) seen.side = side;
      else this.seen.set(id, { size: 0, label: 0, side });
    }
    this.slots = new Map(texts.slots);
  }
  /** Whether the picture was moved or zoomed since it opened. */
  get away() {
    if (!this.width) return false;
    const { active, camera } = this;
    const to = active ? this.detail() : this.home();
    return (
      Math.abs(Math.log(camera.k / to.k)) > 0.05 ||
      Math.hypot(camera.x - to.x, camera.y - to.y) * camera.k > 24
    );
  }

  /** Shows something else: everything glides to its new place. */
  show(shown: Shown, aim: Aim) {
    const left = !shown.focus && this.active;
    // Left or found again by zooming, it already shows that.
    const known =
      aim === "here" &&
      !this.going &&
      shown.focus === this.active?.id &&
      shown.recorded === this.shown.recorded &&
      (!shown.focus ||
        (wording(shown.own) === wording(this.selection!.own) &&
          wording(shown.way?.lines) === wording(this.selection!.way?.lines)));
    this.shown = shown;
    this.aim = aim;
    const { mid } = this;
    // A filter can take steps from an open way. All of what is left is shown.
    const shorter =
      aim === "here" &&
      !!shown.way &&
      !!this.active?.way &&
      wording(shown.way.lines) !== wording(this.active.way.lines);
    this.foot = shown.way?.foot ?? shown.foot ?? 0;
    if (!this.width) return;
    // What stands still doesn't move when less or more below it is covered.
    if (aim === "here" && this.camera.k)
      this.camera.y += (this.mid.y - mid.y) / this.camera.k;
    if (known) return this.draw();
    this.settleTexts();
    this.glide();
    if (left && aim === "home") {
      // The net folds back into the sky on the way out.
      this.going = true;
      this.fly(this.home());
      return;
    }
    this.going = false;
    if (shown.focus) this.released = false;
    else if (left) {
      this.released = true;
      this.findable = false;
    }
    this.rebuild();
    if (aim === "home" && !shown.focus) {
      this.tween = undefined;
      this.fly(this.home());
    } else this.go(shorter ? "opening" : aim);
    // However long all of this took, the movement is seen from its beginning.
    if (this.tween) this.tween.start = performance.now();
    this.draw();
  }
  private glide() {
    if (!still() && this.last)
      this.tween = { from: this.last.positions, start: performance.now() };
  }

  private rebuild() {
    this.select();
    this.slots.clear();
    this.lanes.clear();
    this.layLanes(this.shown.recorded);
    this.layLanes(this.selection?.lines ?? []);
  }
  private select() {
    const id = this.shown.focus ?? this.selection?.id;
    if (!id || !this.byId.has(id)) {
      this.selection = undefined;
      this.released = false;
      return;
    }
    // The light of the last selection keeps the lines it had.
    const { own, way: steps } =
      id === this.shown.focus
        ? { own: this.shown.own, way: this.shown.way?.lines }
        : { own: this.selection!.own, way: this.selection!.way?.lines };
    const members = membersOf(this.graph, id, own);
    const { places, net: around } = this.netAround(id, own, members);
    const opens = this.fit() * this.zooms.opens;
    const way = steps && this.wayFrom(id, steps, around);
    const net = way?.net ?? around;
    const k0 = opens / (way?.zoom ?? 1);
    const at = this.places.get(id)!;
    const extent = { ...this.spread };
    for (const p of net.values()) {
      extent.left = Math.min(extent.left, at.x + p.x / k0);
      extent.right = Math.max(extent.right, at.x + p.x / k0);
      extent.top = Math.min(extent.top, at.y + p.y / k0);
      extent.bottom = Math.max(extent.bottom, at.y + p.y / k0);
    }
    const figures = new Map<string, Line[]>();
    for (const line of way ? [] : own) {
      if (!line.value) continue;
      const other = line.source === id ? line.target : line.source;
      figures.set(other, [...(figures.get(other) ?? []), line]);
    }
    this.selection = {
      id,
      own,
      lines: steps ?? own,
      way,
      members:
        way?.members ?? new Map(members.map((m) => [m.id, m.share ?? -1])),
      figures,
      net,
      extent,
      k0,
      opens,
      roomy: way ? 1 : this.roomFor(id, places, figures),
      sides: this.freeSides(id, places),
    };
  }

  /** The neighbors on their circle and all others around them. */
  private netAround(id: string, own: Line[], members: Member[]) {
    const { recorded, foot = 0 } = this.shown;
    const key = [this.width, this.height, id, wording(own)].join(" ");
    // A way stands in the same net that it was opened from.
    if (this.shown.way && this.net?.key === key)
      if (this.net.recorded === recorded) return this.net;
    const space = room(this.width, this.height - foot, members.length);
    const places = split(members, space);
    const net = surroundingNet(
      this.graph.institutions.map((n) => n.id),
      this.around(),
      id,
      places,
      space,
      this.sky.positions,
      this.extent,
    );
    return (this.net = { key, recorded, places, net });
  }

  /** The way in its order. Who stands where it leads makes room for it. */
  private wayFrom(focus: string, lines: Line[], net: Map<string, Point>) {
    const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))];
    const nodes = ids.map((id) => {
      const text = this.nameOf(id);
      return {
        id,
        radius: this.radius(id === focus),
        width: this.widthOf(text, []),
        height: textOf({ lines: text, rows: [] }),
      };
    });
    const edges = lines.map((line) => ({
      from: line.source,
      to: line.target,
      figure: line.value ? this.figureWidth(line) : undefined,
    }));
    const area = {
      width: this.width,
      // Below it stands how to see more, where something is missing.
      height: this.height - this.foot - hintHeight,
      down: this.width <= this.height,
    };
    // A deep way takes a while. Coming back to it, it is known.
    const key = JSON.stringify([nodes, edges, area]);
    const known = this.ways.get(key) ?? layoutWay(nodes, edges, area);
    this.ways.set(key, known);
    const { places, box, zoom, middle } = known;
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
      (this.sizes.small / 2 + 6) / zoom,
    );
    return {
      lines,
      told: new Set(
        this.shown.recorded.filter(({ source, target }) =>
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
      middle: relative(middle),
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
  private figureWidth(line: Line) {
    return this.text.measure(textFor(line), figureFont) + 6;
  }

  /** The lines that lead from one to the next now, filters considered. */
  private around() {
    return neighborsOf({
      institutions: this.graph.institutions,
      relationships: this.shown.recorded,
    });
  }

  private get sizes() {
    return this.narrow ? { small: 28, large: 40 } : { small: 34, large: 48 };
  }
  /** Half a symbol with the ring that the selection has around it. */
  private radius(chosen: boolean) {
    const { small, large } = this.sizes;
    return chosen ? large / 2 + 4 : small / 2;
  }

  private rowsAt(id: string, lines: Line[] = []): Row[] {
    return !lines.length && this.lone(id)
      ? loneNote.map((text) => ({ text }))
      : lines.flatMap(rowsOf);
  }
  /** Whether it has no line, neither recorded nor calculated. */
  private lone(id: string) {
    return (
      !this.degree(id) &&
      !this.shown.own.some((l) => l.source === id || l.target === id)
    );
  }
  /** What a neighbor takes up with its name and figures under its symbol. */
  private under(id: string, rows: Row[]): Extent {
    const lines = this.nameOf(id);
    const { small } = this.sizes;
    return {
      half: Math.max(small / 2 + 1, this.widthOf(lines, rows) / 2),
      top: small / 2 + 1,
      bottom: small / 2 + 3 + textOf({ lines, rows }),
    };
  }
  private widthOf(lines: string[], rows: Row[]) {
    return (
      Math.max(
        ...lines.map((line) => this.text.measure(line)),
        ...rows.map(({ text }) => this.text.measure(text, figureFont)),
      ) + 4
    );
  }

  /** How far one has to come closer for every neighbor to have its name. */
  private roomFor(
    id: string,
    places: Map<string, Point>,
    figures: Map<string, Line[]>,
  ) {
    const own = this.under(id, []);
    const tall = own.bottom + 8;
    const all = [
      { x: 0, y: 0, half: own.half + 2, top: tall, bottom: tall },
      ...[...places].map(([other, p]) => ({
        ...p,
        ...this.under(other, this.rowsAt(other, figures.get(other))),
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

  private freeSides(id: string, places: Map<string, Point>) {
    const middle = { x: 0, y: 0 };
    const lines = this.nameOf(id);
    const w = this.widthOf(lines, []),
      h = textOf({ lines, rows: [] });
    const passed = spots(middle, this.radius(true), w, h).map(([left, top]) => {
      const box = { left, top, right: left + w, bottom: top + h };
      return [...places.values()].filter((p) => crosses(middle, p, box)).length;
    });
    return [2, 3, 0, 1, 4, 5, 6, 7].sort((a, b) => passed[a] - passed[b]);
  }

  /* Camera */

  /** So many times the whole sky one gets in the open sky. */
  private get closest() {
    return this.sparse ? 4 : Math.max(12, this.close * 1.25);
  }
  private limit(k: number) {
    const ks = this.fit();
    const { selection } = this;
    return clamp(
      k,
      ks,
      Math.max(
        ks * this.closest,
        selection ? selection.k0 * Math.max(2.4, selection.roomy * 1.2) : 0,
      ),
    );
  }

  /** Zooms while what is at `from` comes to `to`. */
  move(factor: number, from: Point, to = from) {
    this.zooming = undefined;
    // Dragged, something else can lie under the fingers.
    if (factor === 1) this.grip = undefined;
    this.zoom(factor, from, to);
  }
  /** Zooms by a step of the wheel or a button, gliding there. */
  zoomBy(factor: number, on = this.mid) {
    const { zooming } = this;
    const step = Math.log(factor);
    // A trackpad already comes in small steps.
    if (still() || (!zooming && Math.abs(step) < Math.log(tremble)))
      return this.move(factor, on);
    const left = zooming && zooming.left * step > 0 ? zooming.left : 0;
    this.zooming = {
      left: left + step,
      on,
      then: zooming?.then ?? performance.now(),
    };
    this.draw();
  }
  /** Zooms on by what the last step has left. */
  private approach(now: number) {
    const { zooming } = this;
    if (!zooming) return false;
    const { left, on, then } = zooming;
    const part = left * (1 - Math.exp(-Math.max(0, now - then) / 90));
    const done = Math.abs(left - part) < 0.003;
    zooming.left -= part;
    zooming.then = now;
    if (done) this.zooming = undefined;
    this.zoom(Math.exp(done ? left : part), on, on);
    return true;
  }
  private zoom(factor: number, from: Point, to: Point) {
    if (!this.width) return;
    const { camera, active } = this;
    const before = this.standing(camera);
    if (this.going) {
      // Stopped on the way out: the selection is gone all the same.
      this.going = false;
      this.glide();
      this.release();
    }
    const ks = this.fit();
    const k = this.limit(camera.k * factor);
    this.settle(k, from);
    this.flight = undefined;
    this.draw();
    if (!active && !this.active) {
      // The place under the fingers stays, not the institution aimed at there.
      // It moves away from them with all the rest, and is still the one meant.
      const closer = k > camera.k;
      const { id, within } = this.gripped(from, closer, before.stand);
      this.grip = { id, within: within * (k / camera.k), at: to, closer };
      this.camera = this.enlarged(k, factor < 1, from, to);
      return;
    }
    const { mid } = this;
    let x = camera.x + (from.x - mid.x) / camera.k - (to.x - mid.x) / k;
    let y = camera.y + (from.y - mid.y) / camera.k - (to.y - mid.y) / k;
    if (k !== camera.k || active !== this.active) {
      // What is under the finger stays there while the net around a selection
      // folds into the sky or comes back out of it, as told by one institution.
      const closer = k > camera.k;
      // Stopped on the way out, the selection stays where it is as well.
      const own = this.active ?? (closer ? undefined : active);
      const { id, within } =
        own && (!closer || this.aimed?.selection)
          ? { id: own.id, within: reach }
          : this.gripped(from, closer, before.stand);
      this.grip = { id, within, at: to, closer };
      const a = before.stand(id),
        b = this.standing({ x, y, k }).stand(id);
      x += (b.x - to.x) / k - (a.x - from.x) / camera.k;
      y += (b.y - to.y) / k - (a.y - from.y) / camera.k;
    }
    this.camera = { x, y, k };
    if (!this.active) return;
    const { opens, way, extent } = this.active;
    const pull = (target: Point, t: number) => {
      x = mix(x, target.x, clamp(t));
      y = mix(y, target.y, clamp(t));
    };
    /** How much of the way from one zoom to another this is. */
    const part = (start: number, end: number) =>
      Math.log(k / start) / (Math.log(end / start) || 1);
    if (k < camera.k) {
      // Zooming out first ends with the whole way in the middle.
      if (way && k >= opens) pull(this.detail(k), part(camera.k, opens));
      else {
        // Then with the whole sky, but not before the net folds back into it.
        const start = Math.min(camera.k, ks * this.zooms.net);
        if (k < start) pull(this.middle(), part(start, ks));
      }
    }
    // Zooming in on the selection brings all of it back into the picture.
    else if (this.aimed?.selection && k > camera.k && camera.k < opens)
      pull(this.detail(k), part(camera.k, opens));
    const { left, right, top, bottom } = extent;
    this.camera = { x: clamp(x, left, right), y: clamp(y, top, bottom), k };
  }

  /**
   * The open sky enlarged like a photo: what is under the finger stays there,
   * even where nothing is.
   */
  private enlarged(k: number, out: boolean, from: Point, to: Point): Camera {
    const { camera, mid, spread } = this;
    const home = this.home();
    const along = (
      at: number,
      finger: number,
      moved: number,
      middle: number,
      half: number,
      low: number,
      high: number,
    ) => {
      const next = at + finger * (1 / camera.k - 1 / k);
      if (out) {
        // Zooming out ends with the whole sky. Only once the picture would reach
        // beyond it, all slides back in, even if the fingers slip meanwhile.
        const free = (at: number) => half * (1 / home.k - 1 / at);
        const over = Math.max(0, Math.abs(at - middle) - free(camera.k));
        const left =
          k < camera.k ? Math.log(k / home.k) / Math.log(camera.k / home.k) : 1;
        const most = free(k) + over * left;
        return clamp(next - moved / k, middle - most, middle + most);
      }
      // One can move the picture as far as something stands in its middle.
      return moved
        ? clamp(next - moved / k, Math.min(low, next), Math.max(high, next))
        : next;
    };
    return {
      x: along(
        camera.x,
        from.x - mid.x,
        to.x - from.x,
        home.x,
        this.width / 2,
        spread.left,
        spread.right,
      ),
      y: along(
        camera.y,
        from.y - mid.y,
        to.y - from.y,
        home.y,
        this.height / 2,
        spread.top,
        spread.bottom,
      ),
      k,
    };
  }

  /**
   * Once the institutions stand in the sky, zooming in either opens the last
   * selection again or leaves it, depending on where one zooms in.
   */
  private settle(k: number, on: Point) {
    if (!this.active && !(this.released && this.findable)) return;
    const zoom = k / this.fit();
    const inSky = (zoom: number) => this.morphAt(zoom * this.fit()) < 0.5;
    const { aimed } = this;
    const out = zoom < (aimed ? this.turned / tremble : this.turned);
    // Still in the sky, one may turn to another place. Close by, a selection
    // that one has left stays left.
    const anew = aimed && inSky(zoom) && gap(on, aimed.at) > reach;
    if (anew || (out && (!aimed || !this.released || inSky(zoom))))
      this.aimAnew(zoom);
    if (this.aimed) this.turned = Math.max(this.turned, zoom);
    else if (zoom > this.turned * tremble) {
      // Further out they stand too close to tell which one is meant.
      if (this.released && zoom <= this.zooms.sky) return;
      const wasInSky = inSky(this.turned);
      const selection = this.decide(on, zoom);
      if (selection && this.released) {
        this.released = false;
        this.report.focused(this.selection!.id);
      } else if (!selection && !this.released && wasInSky) {
        this.leave(on);
        this.report.focused(undefined);
      }
    }
  }
  private decide(on: Point, zoom: number) {
    const selection = this.isAt(on);
    this.aimed = { at: on, selection };
    this.turned = zoom;
    return selection;
  }

  private aimAnew(zoom = this.camera.k / this.fit()) {
    this.aimed = undefined;
    this.turned = zoom;
  }
  /** Only a light of the selection remains, until one zooms in at it. */
  private release() {
    this.released = this.findable = true;
    this.aimAnew();
  }
  /** Releases the selection by zooming in here. All glides into the sky. */
  private leave(at: Point) {
    this.glide();
    this.release();
    this.aimed = { at, selection: false };
  }
  /**
   * Whether a point of the screen is at the selection. Another one that hardly
   * stands apart from it cannot be told from it.
   */
  private isAt(on: Point) {
    const { stand } = this.standing(this.camera);
    const { id } = this.selection!;
    const grip = this.gripped(on, true, stand);
    if (grip.id === id) return gap(stand(id), on) < grip.within;
    // A finger is less exact than a mouse.
    const apart = this.narrow ? 30 : 16;
    return gap(stand(id), on) < reach && gap(stand(id), stand(grip.id)) < apart;
  }
  /**
   * The institution at a point of the screen: the one that would be hit there,
   * or else the closest. It stays the same one while the fingers stay and don't
   * turn back, though others may come closer. Otherwise the picture would slip
   * away, or something else open than what one aimed at.
   */
  private gripped(on: Point, closer: boolean, stand: Standing["stand"]): Grip {
    const { grip } = this;
    const far = (id: string) => gap(stand(id), on);
    if (
      grip?.closer === closer &&
      gap(grip.at, on) < 10 &&
      far(grip.id) < grip.within
    )
      return grip;
    const hit = this.hit(on);
    if (hit && "institution" in hit) {
      const id = hit.institution;
      // Its name can stand well beside it, and further so from close up.
      return { id, within: Math.max(reach, 2 * far(id)) };
    }
    let best = Infinity,
      closest = this.ids[0];
    for (const id of this.ids) {
      const d = far(id);
      if (d < best) [best, closest] = [d, id];
    }
    return { id: closest, within: reach };
  }

  private fly(to: Camera) {
    this.zooming = this.grip = undefined;
    this.aimAnew(to.k / this.fit());
    const time = still() ? 1 : 1100;
    this.flight = {
      from: this.camera,
      to,
      start: performance.now(),
      time,
      texts: this.textsAt(to),
    };
    this.draw();
  }
  /** Where the texts stand in the sky when it opens there. */
  private textsAt(camera: Camera): Texts {
    const { released, focusing, tween, seen, slots } = this;
    const now = { released, focusing, tween, seen, slots, camera: this.camera };
    this.released = true;
    this.focusing = 0;
    this.tween = undefined;
    this.seen = new Map();
    this.slots = new Map();
    this.camera = camera;
    this.compose(0);
    const { texts } = this.place();
    Object.assign(this, now);
    return texts!;
  }

  /** Moves the camera on along its flight. */
  private travel(now: number) {
    if (!this.flight) return false;
    const { from, to, start, time, texts } = this.flight;
    if (now - start >= time) {
      this.camera = to;
      this.flight = undefined;
      // What had room on the way depends on how often it was drawn.
      this.settleTexts(texts);
      return false;
    }
    const t = smooth((now - start) / time);
    const k = from.k * (to.k / from.k) ** t;
    // Move as if zooming about one fixed point.
    const way =
      Math.abs(from.k - to.k) < 1e-6
        ? t
        : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
    this.camera = { x: mix(from.x, to.x, way), y: mix(from.y, to.y, way), k };
    return true;
  }

  /* What is where */

  /** What a tap at a point of the picture means. */
  hit(p: Point): { institution: string } | { line: Line } | undefined {
    const { last } = this;
    if (!last) return;
    for (const label of last.labels.values()) {
      const i = label.rows.findIndex(
        ({ line }, i) => line && holds(rowBox(label, i), p),
      );
      if (i >= 0) return { line: label.rows[i].line! };
    }
    const figure = last.figures.find((box) => holds(box, p));
    if (figure) return figure;
    const step = this.onWay(p, last);
    if (step) return step;
    let found: string | undefined;
    let best = 20 ** 2;
    for (const item of last.items) {
      if (item.alpha < 0.2) continue;
      const d = (item.x - p.x) ** 2 + (item.y - p.y) ** 2;
      if (d < best) [best, found] = [d, item.id];
    }
    if (found) return { institution: found };
    for (const [item, label] of last.labels)
      if (holds(label, p)) return { institution: item.id };
    let line: Line | undefined;
    best = 14;
    for (const { from, to, line: other, own } of last.open) {
      // The lines of the selection come first.
      const d = off(p, from, to) + (own ? 0 : 3);
      if (d < best) [best, line] = [d, other];
    }
    line ??= this.paleLine(p, last);
    return line && { line };
  }
  /** The way comes before all that is pale behind it. */
  private onWay(p: Point, { items, labels, open, morph }: Frame) {
    const { active } = this;
    if (!active?.way || morph < 0.5) return;
    const own = items.filter(({ id }) => active.way!.sides.has(id));
    for (const item of own)
      if (Math.hypot(item.x - p.x, item.y - p.y) < 20)
        return { institution: item.id };
    for (const item of own) {
      const label = labels.get(item);
      if (label && holds(label, p)) return { institution: item.id };
    }
    let line: Line | undefined;
    let best = 12;
    for (const { from, to, line: other, own } of open) {
      const d = off(p, from, to);
      if (own && d < best) [best, line] = [d, other];
    }
    return line && { line };
  }
  /** A pale line far from others, so that a tap beside it opens nothing. */
  private paleLine(p: Point, { positions, morph }: Frame) {
    const { active } = this;
    if (!active || morph < 0.9) return;
    const focus = positions.get(active.id)!;
    let found: Line | undefined;
    let best = Infinity,
      next = Infinity;
    for (const line of this.shown.recorded) {
      if (this.isOwn(line, active)) continue;
      const [a, b] = this.ends(line, positions);
      if (!this.visible(a, b) || !this.remote(focus, a, b)) continue;
      const d = off(p, a, b);
      if (d < best) [found, best, next] = [line, d, best];
      else next = Math.min(next, d);
    }
    return best < 7 && next > best + 7 ? found : undefined;
  }

  /** What a pointer on an institution tells, if the picture doesn't. */
  hint(id: string): (Point & { text: string }) | undefined {
    const item = this.last?.items.find((item) => item.id === id);
    if (!item || this.last!.labels.has(item)) return;
    const { short } = this.byId.get(id)!;
    return {
      x: item.x,
      y: item.y,
      text: this.lone(id) ? [short, ...loneNote].join(" ") : short,
    };
  }

  private scene({ items, symbols, labels, figures, open, camera }: Frame) {
    const { active } = this;
    const close =
      this.graph.institutions.length <= 100 ||
      camera.k >= this.fit() * tellsLines;
    const isOwn = (id: string) => id === active?.id || active?.members.has(id);
    const shown = items.filter(
      (item) =>
        labels.has(item) ||
        isOwn(item.id) ||
        // Of the others at the edge at least half is in the picture.
        (this.holds(item) && (symbols.has(item) || (!active && close))),
    );
    // The neighbors follow each other as they do on the circle, or on the way.
    const order = !active
      ? []
      : active.way
        ? [...active.net.keys()]
        : [active.id, ...active.net.keys()];
    if (active) shown.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const figureOf = new Map<Line, Rect>(figures.map((f) => [f.line, f]));
    for (const label of labels.values())
      label.rows.forEach(({ line }, i) => {
        if (!line) return;
        const box = rowBox(label, i),
          known = figureOf.get(line);
        figureOf.set(line, { ...box, top: known?.top ?? box.top });
      });
    const lines: Drawn[] = [];
    const set: Point[] = [];
    for (const { line, own, from, to } of open) {
      const box = figureOf.get(line);
      if (!box) continue;
      lines.push({ line, own, from, to, box, figure: true });
      set.push(center(box));
    }
    // The other lines get a place to tap. Those of the selection choose first,
    // and among them the shorter ones, which have less choice.
    const bare = open
      .filter(({ line }) => !figureOf.has(line))
      .map((o) => ({ ...o, part: this.inside(o) }))
      .sort(
        (a, b) =>
          Number(b.own) - Number(a.own) ||
          byLength(a.part.length, b.part.length),
      )
      .flatMap((o) => {
        const at = this.tapping(o, set);
        // Where others lie this close, there is room once one comes closer.
        if (!at || (!(active && o.own) && distance(at, set) < 3)) return [];
        set.push(at);
        const { part: _, ...open } = o;
        return [{ ...open, at }];
      });
    // None reaches the middle of another, also once the browser has rounded
    // both to whole pixels.
    for (const { at, ...o } of bare) {
      const half = Math.max(1, Math.min(12, distance(at, set) - 2));
      lines.push({ ...o, box: square(at, half), figure: false });
    }
    return {
      focus: active?.id,
      institutions: shown.map((item): Placed => {
        const label = labels.get(item);
        return {
          id: item.id,
          x: item.x,
          y: item.y,
          symbol: symbols.has(item),
          size: symbols.has(item) ? item.size : 24,
          pale: !!active && !isOwn(item.id) && item.clear < 0.5,
          name: label && {
            ...label,
            bottom: label.top + label.lines.length * lineHeight.name,
          },
        };
      }),
      lines,
      unnamed:
        !!active &&
        // Close enough for all, only the edge of the picture cuts names off.
        camera.k < active.roomy * active.k0 * 0.999 &&
        (items.some((item) => isOwn(item.id) && !labels.has(item)) ||
          (!!active.way &&
            open.some((o) => o.own && o.line.value && !figureOf.has(o.line)))),
      away: this.away,
      foot: this.foot,
    };
  }
  /** The part of a line that is in the picture. */
  private inside({ from, to }: Open) {
    let start = 0.07,
      end = 0.93;
    for (const [a, b, size] of [
      [from.x, to.x, this.width],
      [from.y, to.y, this.height],
    ]) {
      if (a === b) continue;
      const [t, u] = [(4 - a) / (b - a), (size - 4 - a) / (b - a)];
      start = Math.max(start, Math.min(t, u));
      end = Math.min(end, Math.max(t, u));
    }
    const length = (end - start) * Math.hypot(to.x - from.x, to.y - from.y);
    return { start, end, length };
  }
  /** Where a tap opens this line and nothing else, clear of the places set. */
  private tapping(
    { line, from, to, part }: Open & { part: { start: number; end: number } },
    set: Point[],
  ) {
    const { start, end } = part;
    if (start > end) return;
    let best = 0;
    let found: Point | undefined;
    // From its middle outward to both ends, and closer still where many lines
    // run side by side.
    for (const [steps, enough] of [
      [26, 13],
      [151, 4],
    ])
      for (let i = 0; i < steps && best <= enough; i++) {
        const way = 0.5 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / steps;
        const t = mix(start, end, way);
        const p = { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) };
        const room = distance(p, set);
        if (room <= best) continue;
        const hit = this.hit(p);
        if (hit && "line" in hit && hit.line === line)
          [best, found] = [room, p];
      }
    return found;
  }

  /* Drawing */

  draw() {
    if (!this.width || this.frame) return;
    if (this.quiet) this.report.moving();
    this.quiet = false;
    clearTimeout(this.resting);
    this.frame = requestAnimationFrame(this.render);
  }
  /** While it is dragged, a pause is no rest: it goes on in a moment. */
  hold(held: boolean) {
    if (held === this.held) return;
    this.held = held;
    if (!held) this.draw();
  }
  private rest = () => {
    if (this.held) return;
    this.quiet = true;
    if (this.last) this.report.rest(this.scene(this.last));
  };

  private render = (now: number) => {
    this.frame = 0;
    const calm = still();
    const step = calm ? 1 : clamp((now - this.drawnAt) / 130, 0.02, 1);
    this.drawnAt = now;
    let moving = this.approach(now) || this.travel(now);
    const { camera, width, height } = this;
    const ks = this.fit();

    // Zoomed out, the focus is left and nothing is selected any more.
    if (this.active && !this.tween && camera.k < ks * this.zooms.left) {
      if (!this.going) this.report.focused(undefined);
      this.going = false;
      this.release();
    }
    const { selection, active } = this;
    const ease = (from: number, to: number) => {
      if (from === to) return to;
      moving = true;
      return calm ? to : from + clamp(to - from, -step / 3, step / 3);
    };
    // The light of the last selection goes out once one zooms in elsewhere, or
    // looks elsewhere after giving it up.
    if (selection) {
      const { x, y } = this.onScreen(this.places.get(selection.id)!);
      const elsewhere =
        this.released &&
        (this.findable
          ? this.aimed?.selection === false
          : camera.k > ks * 2 &&
            Math.hypot(x - this.mid.x, y - this.mid.y) >
              Math.min(width, height) * 0.45);
      this.light = ease(this.light, elsewhere ? 0 : 1);
    } else this.light = 0;
    this.focusing = ease(this.focusing, active ? this.morphAt(camera.k) : 0);

    const frame = this.compose(now);
    if (this.tween) moving = true;
    this.last = frame;
    if (this.paint(frame, step)) moving = true;
    if (moving) this.draw();
    else this.resting = window.setTimeout(this.rest, 90);
  };

  private onScreen({ x, y }: Point, camera = this.camera): Point {
    const { mid } = this;
    return {
      x: (x - camera.x) * camera.k + mid.x,
      y: (y - camera.y) * camera.k + mid.y,
    };
  }

  /** Where everything stands on the screen for a camera, once it has got there. */
  private standing(camera: Camera): Standing {
    const { active } = this;
    const inSky = (id: string) => this.onScreen(this.places.get(id)!, camera);
    if (!active) return { morph: 0, z: 0, stand: inSky };
    const morph = this.morphAt(camera.k);
    const z = camera.k / active.k0;
    const focus = inSky(active.id);
    const stand = (id: string) => {
      const at = inSky(id);
      const to = active.net.get(id)!;
      return {
        x: mix(at.x, focus.x + to.x * z, morph),
        y: mix(at.y, focus.y + to.y * z, morph),
      };
    };
    return { morph, z, focus, stand: morph ? stand : inSky };
  }

  /** Where everything stands in this frame, and what gets symbol and name. */
  private compose(now: number): Frame {
    const { camera, width, height, active } = this;
    const small = Math.min(width, height);
    const { mid } = this;

    const { morph, z, focus, stand } = this.standing(camera);
    let explore = 0;
    if (active && focus) {
      // Away from the selection, what is in the middle gets told. A way stays
      // alone, however close one comes to it.
      const { way } = active;
      const beyond =
        way &&
        Math.hypot(
          Math.max(
            focus.x + way.box.left * z - mid.x,
            0,
            mid.x - focus.x - way.box.right * z,
          ),
          Math.max(
            focus.y + way.box.top * z - mid.y,
            0,
            mid.y - focus.y - way.box.bottom * z,
          ),
        );
      if (way) explore = smooth((beyond! / small - 0.08) / 0.25);
      else
        explore = Math.max(
          smooth(
            (Math.hypot(focus.x - mid.x, focus.y - mid.y) / small - 0.08) /
              0.25,
          ),
          smooth((z - 1.3) / 0.7),
        );
    }

    const positions = new Map(this.ids.map((id) => [id, stand(id)]));
    if (this.tween) {
      const { texts } = this.tween;
      const t = smooth((now - this.tween.start) / 650);
      for (const [id, p] of positions) {
        const from = this.tween.from.get(id);
        if (!from) continue;
        p.x = mix(from.x, p.x, t);
        p.y = mix(from.y, p.y, t);
      }
      // On the way there, other places had room.
      if (t >= 1) {
        this.tween = undefined;
        this.settleTexts(texts);
      }
    }

    // Close enough for all names, nothing in the picture stays pale.
    const all = active
      ? smooth((z / Math.max(1.6, active.roomy) - 0.85) / 0.15)
      : 1;
    // Without a selection, nothing is pale.
    const clear = new Map<string, number>();
    const items: Item[] = [];
    for (const id of this.ids) {
      const p = positions.get(id)!;
      let alpha = 1,
        told = 1;
      const member = active?.members.get(id);
      if (active) {
        const d = Math.hypot(p.x - mid.x, p.y - mid.y) / small;
        told = explore * Math.max(all, 1 - smooth((d - 0.3) / 0.3));
        if (id !== active.id && member === undefined)
          alpha = mix(1, mix(active.way ? 0.28 : 0.36, 1, told), morph);
        clear.set(id, told);
      }
      const edge = 40;
      if (
        p.x < -edge ||
        p.y < -edge ||
        p.x > width + edge ||
        p.y > height + edge
      )
        continue;
      const rank =
        id === active?.id
          ? 1e9
          : member !== undefined
            ? 2e6 + member * 1000 + this.degree(id)
            : this.degree(id) + told * 1000;
      items.push({ id, alpha, rank, clear: told, size: 0, ...p });
    }

    this.grow(camera.k / this.fit());
    // Away from the selection, what one has brought to the middle tells its
    // shares, without a tap.
    let hub: Item | undefined;
    if (active && morph > 0.9 && explore > 0.5) {
      let best = 80;
      for (const item of items) {
        const d = Math.hypot(item.x - mid.x, item.y - mid.y);
        if (active.way?.sides.has(item.id)) continue;
        if (item.id !== active.id && d < best && this.degree(item.id) > 1)
          [hub, best] = [item, d];
      }
    }
    const shares = new Map<string, Line>();
    if (hub) {
      for (const line of this.shown.recorded) {
        const { source, target, value } = line;
        if (source !== hub.id && target !== hub.id) continue;
        const other = source === hub.id ? target : source;
        if (!value || other === active?.id || active?.members.has(other))
          continue;
        if (target === hub.id || !shares.has(other)) shares.set(other, line);
      }
      for (const item of items)
        if (item === hub) item.rank = Math.max(item.rank, 9e5);
        else if (shares.has(item.id)) item.rank = 8e5 + this.degree(item.id);
    }
    // Those of the same rank stay in the order of their ids.
    items.sort((a, b) => b.rank - a.rank);

    const open = this.openLines(positions, clear, morph);
    const { symbols, labels, names, taken, steps } = active
      ? this.letter(
          active,
          items,
          shares,
          hub,
          focus,
          morph,
          z,
          open.filter((o) => active.way && o.own),
        )
      : this.name(items);
    const written = new Set(
      [...labels.values()].flatMap(({ rows }) => rows.map(({ line }) => line)),
    );
    const figures = [...steps, ...this.figures(open, explore, taken, written)];
    return {
      camera,
      positions,
      items,
      symbols,
      labels,
      names,
      figures,
      open,
      clear,
      morph,
    };
  }

  /** So many names of mere stars find a place at this zoom. */
  private budget(zoom: number) {
    return Math.round(((this.width * this.height) / 17000) * zoom ** 1.5);
  }
  /**
   * Gives out names in the open sky: whoever has room, the important first. None
   * covers another or a symbol, except that of the last selection.
   */
  private name(items: Item[]) {
    const { camera, width, height } = this;
    const zoom = camera.k / this.fit();
    const stars = new Map(this.stars.map((s) => [s.id, s]));
    const labels = new Map<Item, Label>();
    const taken: Rect[] = [];
    const names: Rect[] = [];
    const boxes = new Map<Item, Rect>();
    for (const item of items) {
      item.size = stars.get(item.id)!.size;
      if (item.size > symbolFrom) boxes.set(item, square(item, item.size / 2));
    }
    // Left on the way, the last selection still stands there by name.
    const left =
      zoom > this.zooms.sky &&
      items.find(({ id }) => id === this.selection?.id);
    // At first only the largest stars carry names, more with every step closer.
    // Those leave each other's stars free.
    let spare = this.budget(zoom);
    const largest = items.flatMap((o): [Item, Rect][] =>
      this.degree(o.id) >= hubDegree && !boxes.has(o)
        ? [[o, square(o, hubStar)]]
        : [],
    );
    const free = (box: Rect) =>
      box.left >= 2 &&
      box.top >= 2 &&
      box.right <= width - 2 &&
      box.bottom <= height - this.foot - 2 &&
      !taken.some((t) => overlaps(box, t));
    /** Whom a name would cover, or only the first of them. */
    const under = (box: Rect, item: Item, all: boolean) => {
      const found: Item[] = [];
      for (const list of [boxes, largest])
        for (const [other, room] of list) {
          // Slanting beside it, a name reaches into the corner of its own symbol.
          if (other === item || !overlaps(box, room)) continue;
          found.push(other);
          if (!all) return found;
        }
      return found;
    };
    const place = (item: Item, order: number[], over = false) => {
      const radius = Math.max(5, item.size / 2);
      const lines = this.nameOf(item.id),
        rows = this.rowsAt(item.id);
      const w = this.widthOf(lines, rows),
        h = textOf({ lines, rows });
      const all = spots(item, radius, w, h);
      let best: { i: number; label: Label; hidden: Item[] } | undefined;
      for (const i of order) {
        const [left, top, align] = all[i];
        const box = { left, top, right: left + w, bottom: top + h };
        if (!free(box)) continue;
        const hidden = under(box, item, over);
        if (hidden.length && !over) continue;
        if (best && best.hidden.length <= hidden.length) continue;
        best = { i, label: { ...box, lines, rows, align }, hidden };
        if (!hidden.length) break;
      }
      if (!best) return false;
      const { i, label, hidden } = best;
      for (const other of hidden) {
        other.size = 0;
        boxes.delete(other);
      }
      taken.push(label);
      names.push(label);
      labels.set(item, label);
      const seen = this.seen.get(item.id);
      if (seen) seen.side = i;
      else this.seen.set(item.id, { size: 0, label: 0, side: i });
      return true;
    };
    const home = (item: Item) => this.nameSides.get(item.id) ?? sides[0];
    // Close enough, all have their room, whatever else is cut off at the edge.
    const near = zoom >= this.close * 0.999;
    const end = (this.flight ?? this.tween)?.texts?.sides;
    if (near) for (const item of items) place(item, [home(item)]);
    for (const item of new Set(left ? [left, ...items] : items)) {
      if (labels.has(item)) continue;
      const symbol = item.size >= symbolFull;
      if (!symbol) {
        if (item !== left && (spare <= 0 || this.degree(item.id) < 6)) continue;
        // Without its star a name would belong to nobody.
        const star = square(item, 5);
        if (names.some((n) => overlaps(star, n))) continue;
      }
      // Keep the side it has, so that names don't hop around while zooming. The
      // whole sky looks the same wherever one comes from.
      // On the move it rather takes the one it will have in the end.
      const kept = zoom > 1.1 ? this.seen.get(item.id)?.side : undefined;
      // Beside a hub one is kept free for it.
      const { side } = stars.get(item.id)!;
      const order = [
        ...new Set([side, end?.get(item.id), kept, home(item), ...sides]),
      ].filter((side) => side !== undefined);
      let found = place(item, order);
      if (!found && item === left) {
        // It was just the selection, so others make room for its name.
        found = place(item, order, true);
      }
      if (!found || symbol) continue;
      spare--;
      taken.push(square(item, 5));
    }
    const symbols = new Set(items.filter((item) => item.size >= symbolFull));
    taken.push(...boxes.values());
    return { symbols, labels, names, taken, steps: [] };
  }

  /**
   * Gives out symbols and names around a selection: whoever has room, the
   * important first.
   */
  private letter(
    active: Selection,
    items: Item[],
    shares: Map<string, Line>,
    hub: Item | undefined,
    focus: Point | undefined,
    morph: number,
    z: number,
    /** The lines of the way. */
    way: Open[],
  ) {
    const { camera, width, height, narrow } = this;
    const { small, large } = this.sizes;
    const isOwn = (item: Item) =>
      item.id === active.id || active.members.has(item.id);
    const radiusOf = (item: Item) =>
      (item.id === active.id ? large : small) / 2;

    const cell = 48;
    const key = (x: number, y: number) =>
      Math.floor(x / cell) * 4096 + Math.floor(y / cell);
    let grid: Map<number, Item[]> | undefined;
    const cells = () => {
      const cells = new Map<number, Item[]>();
      for (const item of items)
        if (item.alpha > 0.2) {
          const k = key(item.x, item.y);
          const list = cells.get(k);
          if (list) list.push(item);
          else cells.set(k, [item]);
        }
      return cells;
    };
    const near = (
      item: Item,
      reach: number,
      test: (other: Item) => boolean,
    ) => {
      // From afar nobody asks.
      grid ??= cells();
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (const other of grid.get(
            key(item.x + x * cell, item.y + y * cell),
          ) ?? [])
            if (
              other !== item &&
              Math.hypot(other.x - item.x, other.y - item.y) < reach &&
              test(other)
            )
              return true;
      return false;
    };

    const home = (item: Item) => active.way?.sides.get(item.id);
    const rowsFor = (item: Item): Row[] => {
      if (home(item) !== undefined) return [];
      const share = shares.get(item.id);
      return this.rowsAt(
        item.id,
        active.members.has(item.id)
          ? active.figures.get(item.id)
          : share && [share],
      );
    };
    /** Close enough, each has its room under its symbol, whatever else is there. */
    const certain = (item: Item) =>
      morph === 1 &&
      (isOwn(item) ? z >= active.roomy - 1e-6 : z >= 1 && item.clear > 0.5);
    const own = items.filter(isOwn),
      others = items.filter((item) => !isOwn(item));
    const kept = new Map<Item, Rect>();
    for (const item of items) {
      if (!certain(item)) continue;
      const side = home(item);
      if (side !== undefined) {
        const radius = this.radius(item.id === active.id);
        const { half, top, bottom } = this.under(item.id, []);
        kept.set(item, nameBox(item, side, radius, 2 * half, bottom - top - 2));
        continue;
      }
      const { half, top, bottom } = this.under(item.id, rowsFor(item));
      kept.set(item, {
        left: item.x - half,
        right: item.x + half,
        top: item.y - top,
        bottom: item.y + bottom,
      });
    }

    const sizes = new Map(this.stars.map((s) => [s.id, s.size]));
    const symbols = new Set<Item>();
    const labels = new Map<Item, Label>();
    const taken: Rect[] = [];
    const names: Rect[] = [];
    let middle: Item | undefined;
    const symbol = (item: Item) => {
      if (item.alpha <= 0.2) return false;
      const own = isOwn(item);
      // From afar the sky is stars alone.
      if (!own && !this.sparse && camera.k < this.fit() * 1.3) return false;
      // The selection is larger than the others.
      if (
        middle &&
        Math.hypot(middle.x - item.x, middle.y - item.y) < (large + small) / 2
      )
        return false;
      if (near(item, small + 2, (other) => symbols.has(other))) return false;
      const box = square(item, radiusOf(item));
      if (names.some((name) => overlaps(box, name))) return false;
      // A star needs room around it. A neighbor of the selection only needs it
      // among symbols, as does the one that is in the middle.
      if (
        !own &&
        item !== hub &&
        near(item, small * 0.72, (o) => o.alpha >= item.alpha)
      )
        return false;
      symbols.add(item);
      if (item.id === active.id) middle = item;
      taken.push(square(item, radiusOf(item)));
      return true;
    };

    // At first only the largest stars carry names, more with every step closer.
    // Where some go without, a line below says so.
    const floor = height - this.foot - (own.every(certain) ? 2 : hintHeight);
    let spare = this.budget(camera.k / this.fit());
    /** Places the name where it covers nothing. */
    const label = (item: Item, leave = (): Rect[] => []) => {
      const own = isOwn(item);
      if (item.alpha < 0.5 || labels.has(item)) return;
      const told = item === hub || shares.has(item.id);
      const sure = kept.has(item);
      const paired = !own && symbols.has(item) && sure;
      if (!own && !told && !paired) {
        // Around a selection, only what one looks at is told.
        if (morph > 0.5 && item.clear < 0.5) return;
        if (!symbols.has(item) && this.degree(item.id) < 6) return;
        if (spare <= 0) return;
      }
      // Without its star a name would belong to nobody.
      const star = square(item, 5);
      if (!symbols.has(item) && !own && names.some((n) => overlaps(star, n)))
        return;
      // A neighbor shows its name even as a point, if the name finds room.
      const chosen = item.id === active.id;
      const radius = symbols.has(item) ? this.radius(chosen) : 5;
      const rows = rowsFor(item);
      const seen = this.seen.get(item.id);
      const name = hyphenated(this.byId.get(item.id)!.short);
      const avoid = leave();
      /** On which side of its symbol the name stands on the way. */
      const beside = home(item);
      const wraps =
        own && !chosen && !narrow && beside === undefined
          ? [150, nameWidth]
          : [nameWidth];
      for (const wrap of wraps) {
        const lines = this.text.wrap(name, wrap);
        const w = this.widthOf(lines, rows),
          h = textOf({ lines, rows });
        const all = spots(item, radius, w, h);
        let order = this.sidesFor(active, item, focus, morph, paired);
        // Keep the side it has, so that names don't hop around while zooming.
        // On the move it rather takes the one it will have in the end.
        const end = (this.flight ?? this.tween)?.texts?.sides.get(item.id);
        for (const side of [seen?.side, end])
          if (!paired && side !== undefined)
            order = [side, ...order.filter((i) => i !== side)];
        if (sure && !order.includes(2)) order.push(2);
        // On the way a name belongs where nothing passes it.
        if (beside !== undefined)
          order = [beside, ...order.filter((i) => i !== beside)];
        for (const i of order) {
          const [left, top, align] = all[i];
          const box = { left, top, right: left + w, bottom: top + h };
          if (left < 2 || top < 2 || box.right > width - 2) continue;
          if (box.bottom > floor) continue;
          if (taken.some((t) => overlaps(box, t))) continue;
          if (avoid.some((t) => overlaps(box, t))) continue;
          if (
            way.some(
              (o) =>
                (i !== beside || !touches(o.line, item.id)) &&
                crosses(o.from, o.to, box),
            )
          )
            continue;
          // Under its symbol its room is kept, elsewhere it leaves theirs to
          // the others.
          if (sure && (i !== (beside ?? 2) || wrap !== nameWidth)) {
            let covers = false;
            for (const [other, room] of kept)
              if (other !== item && !labels.has(other) && overlaps(box, room)) {
                covers = true;
                break;
              }
            if (covers) continue;
          }
          taken.push(box);
          names.push(box);
          if (!symbols.has(item)) taken.push(star);
          labels.set(item, { ...box, lines, rows, align });
          if (!own && !paired && !shares.has(item.id)) spare--;
          if (seen) seen.side = i;
          else this.seen.set(item.id, { size: 0, label: 0, side: i });
          return;
        }
      }
    };

    // The most important neighbors first get both, symbol and name. A name
    // rather turns a later neighbor into a point than go missing.
    const sure = own.every((item) => kept.has(item));
    const lead = own.slice(
      0,
      sure ? own.length : Math.round((width * height) / 20000),
    );
    if (sure) for (const item of own) symbol(item);
    const points = own.map((o) => ({ o, box: square(o, 9) }));
    const labelOwn = (item: Item) =>
      label(item, () =>
        points.flatMap(({ o, box }) => (o === item ? [] : [box])),
      );
    for (const item of lead) {
      if (!sure) symbol(item);
      labelOwn(item);
    }
    // Neighbors before the rest: nothing pale stands on their names.
    for (const item of own.slice(lead.length)) symbol(item);
    for (const item of own) labelOwn(item);
    // Where only a few are missing, one that stands in the way makes room, if it
    // has another place itself.
    const missing = own.filter((o) => o.alpha >= 0.5 && !labels.has(o));
    if (missing.length <= 8)
      for (const item of missing) {
        const at = this.seen.get(item.id)?.side;
        for (const other of own) {
          const label = labels.get(other);
          if (!label || Math.abs(other.x - item.x) > 200) continue;
          if (Math.abs(other.y - item.y) > 120) continue;
          const before = { taken: [...taken], names: [...names] };
          const side = this.seen.get(other.id)!.side;
          for (const list of [taken, names])
            list.splice(
              list.findIndex(
                (r) => r.left === label.left && r.top === label.top,
              ),
              1,
            );
          labels.delete(other);
          labelOwn(item);
          if (labels.has(item)) labelOwn(other);
          if (labels.has(item) && labels.has(other)) break;
          labels.delete(item);
          labels.set(other, label);
          taken.splice(0, taken.length, ...before.taken);
          names.splice(0, names.length, ...before.names);
          this.seen.get(other.id)!.side = side;
          const seen = this.seen.get(item.id);
          if (seen) seen.side = at;
        }
      }
    const steps = this.stepFigures(way, taken, floor);
    names.push(...steps);
    for (const item of others) if (symbol(item) && kept.has(item)) label(item);
    for (const item of others) label(item);
    for (const item of symbols)
      item.size = isOwn(item)
        ? mix(small, 2 * radiusOf(item), morph)
        : // On the way back into the sky they shrink to what they are there.
          mix(sizes.get(item.id)!, small, morph);
    return { symbols, labels, names, taken, steps };
  }

  /**
   * The figures of a way, on their lines and clear of everything. They stay
   * where they stood, also while the picture moves. Only when one finds no
   * place so, all of them look for one anew.
   */
  private stepFigures(way: Open[], taken: Rect[], floor: number) {
    const length = ({ from, to }: Open) =>
      Math.hypot(from.x - to.x, from.y - to.y);
    // Those with the least choice come first.
    const told = way
      .filter(({ line }) => line.value)
      .sort((a, b) => byLength(length(a), length(b)));
    let places = this.stepPlaces(
      told,
      way,
      taken,
      this.tween?.texts?.slots ?? this.slots,
    );
    for (const order of [told, [...told].reverse()]) {
      if (places.size === told.length) break;
      const anew = this.stepPlaces(order, way, taken);
      if (anew.size > places.size) places = anew;
    }
    const found: Figure[] = [];
    for (const [line, { t, box }] of places) {
      this.slots.set(line.id, t);
      taken.push(box);
      if (
        box.left >= 2 &&
        box.top >= 2 &&
        box.right <= this.width - 2 &&
        box.bottom <= floor
      )
        found.push({ ...box, text: textFor(line), line });
    }
    return found;
  }
  /** Where they stand on their lines, the first ones as they like. */
  private stepPlaces(
    told: Open[],
    way: Open[],
    taken: Rect[],
    slots?: Map<string, number>,
  ) {
    const places = new Map<Line, { t: number; box: Rect }>();
    for (const step of told) {
      const { line, from, to } = step;
      const place = figurePlace(
        from,
        to,
        this.figureWidth(line),
        (box) =>
          !taken.some((t) => overlaps(box, t)) &&
          ![...places.values()].some((p) => overlaps(box, p.box)) &&
          !way.some((o) => o !== step && within(o.from, o.to, box)),
        slots?.get(line.id),
      );
      if (place) places.set(line, place);
    }
    return places;
  }

  /** On which sides of its symbol a name looks for room, the best first. */
  private sidesFor(
    active: Selection,
    item: Item,
    focus: Point | undefined,
    morph: number,
    paired: boolean,
  ) {
    const { narrow } = this;
    if (focus && morph > 0.5) {
      if (active.way?.sides.has(item.id)) return [0, 1, 2, 3, 4, 5, 6, 7];
      if (item.id === active.id) return active.sides;
      if (active.members.has(item.id)) {
        // Outward from the selection.
        const dx = item.x - focus.x,
          dy = item.y - focus.y;
        const order =
          Math.abs(dx) < (narrow ? 45 : 70)
            ? dy < 0
              ? [3, 0, 1, 6, 7, 2]
              : [2, 0, 1, 4, 5, 3]
            : dx > 0
              ? [0, 2, 3, 4, 6, 1, 5, 7]
              : [1, 2, 3, 5, 7, 0, 4, 6];
        return [...order, 8, 9, 10, 11, 12, 13, 14, 15];
      }
    }
    // Under the symbol is where room is made for it.
    return paired ? [2, 0, 1, 3] : [0, 1, 2, 3, 4, 5, 6, 7];
  }

  /** The lines that tell what they are and can be opened. */
  private openLines(
    positions: Map<string, Point>,
    clear: Map<string, number>,
    morph: number,
  ): Open[] {
    const { active, camera } = this;
    const found: Open[] = [];
    const add = (line: Line, own: boolean) => {
      const [from, to] = this.ends(line, positions);
      if (this.visible(from, to)) found.push({ line, own, from, to });
    };
    if (active) {
      if (morph > 0.5) for (const line of active.lines) add(line, true);
      if (morph > 0.9)
        for (const line of this.shown.recorded) {
          const { source, target } = line;
          if (this.isOwn(line, active)) continue;
          if (
            Math.max(clear.get(source)!, clear.get(target)!) > 0.5 ||
            // Between two neighbors a line can be opened from the start.
            (!this.shown.calculated &&
              active.members.has(source) &&
              active.members.has(target))
          )
            add(line, false);
        }
    } else if (this.sparse || camera.k >= this.fit() * tellsLines)
      for (const line of this.shown.recorded) add(line, true);
    return found;
  }

  /** The figures on the lines in the middle of the picture. */
  private figures(
    open: Open[],
    explore: number,
    taken: Rect[],
    written: Set<Line | undefined>,
  ) {
    const { width, height, active, mid } = this;
    const found: Figure[] = [];
    // Right after opening, only the selection tells its shares.
    if (active && explore < 0.5) return found;
    const { sparse } = this;
    const reach = sparse ? Infinity : Math.min(width, height) * 0.4;
    for (const { line, own, from, to } of open) {
      if ((active && own) || !line.value || written.has(line)) continue;
      const text = textFor(line);
      const w = this.figureWidth(line);
      if (Math.hypot(from.x - to.x, from.y - to.y) < (sparse ? 60 : 90))
        continue;
      // Without one of its ends a share tells nothing.
      if (!active && !sparse && !this.holds(from) && !this.holds(to)) continue;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const x = mix(from.x, to.x, t),
          y = mix(from.y, to.y, t);
        if (Math.hypot(x - mid.x, y - mid.y) > reach) continue;
        const box = {
          left: x - w / 2,
          right: x + w / 2,
          top: y - 7,
          bottom: y + 7,
        };
        if (taken.some((t) => overlaps(box, t))) continue;
        // Beside a line of the selection it would be taken for its share.
        if (
          active &&
          open.some((o) => o.own && off({ x, y }, o.from, o.to) < w / 2)
        )
          continue;
        taken.push(box);
        found.push({ ...box, text, line });
        break;
      }
      if (!sparse && found.length >= 10) break;
    }
    return found;
  }

  /** Whether the lines of the selection already tell this one. */
  private isOwn(line: Line, { id, way }: Selection) {
    return way ? way.told.has(line) : touches(line, id);
  }

  /** Lines between the same two run side by side. */
  private lanes = new Map<Line, number>();
  private layLanes(lines: Line[]) {
    const pairs = new Map<string, Line[]>();
    for (const line of lines) {
      const pair = [line.source, line.target].sort().join(" ");
      const list = pairs.get(pair);
      if (list) list.push(line);
      else pairs.set(pair, [line]);
    }
    for (const list of pairs.values())
      if (list.length > 1)
        list.forEach((line, i) => {
          const lane = (i - (list.length - 1) / 2) * 7;
          this.lanes.set(line, line.source < line.target ? lane : -lane);
        });
  }
  private ends(line: Line, positions: Map<string, Point>): [Point, Point] {
    const from = positions.get(line.source)!,
      to = positions.get(line.target)!;
    const lane = this.lanes.get(line);
    if (!lane) return [from, to];
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const x = (-(to.y - from.y) / d) * lane,
      y = ((to.x - from.x) / d) * lane;
    return [
      { x: from.x + x, y: from.y + y },
      { x: to.x + x, y: to.y + y },
    ];
  }
  private holds({ x, y }: Point) {
    return x >= 0 && y >= 0 && x <= this.width && y <= this.height;
  }
  private visible(a: Point, b: Point) {
    return (
      Math.max(a.x, b.x) > 0 &&
      Math.min(a.x, b.x) < this.width &&
      Math.max(a.y, b.y) > 0 &&
      Math.min(a.y, b.y) < this.height
    );
  }

  /** Draws a frame and says whether something still fades in or out. */
  private paint(frame: Frame, step: number) {
    const { below, ctx, width, height, camera, sprites } = this;
    const { items, labels, names, figures, morph } = frame;
    let fading = false;
    const fade = (from: number, to: number, most = step) => {
      if (from === to) return to;
      fading = true;
      return from + clamp(to - from, -most, most);
    };
    const { large } = this.sizes;
    for (const item of items) {
      let state = this.seen.get(item.id);
      if (!state) this.seen.set(item.id, (state = { size: 0, label: 0 }));
      state.size = fade(state.size, item.size, step * large);
      state.label = fade(state.label, labels.has(item) ? 1 : 0);
      if (!state.label) state.side = undefined;
    }

    for (const layer of [below, ctx]) {
      layer.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      layer.clearRect(0, 0, width, height);
    }
    this.lines(frame);
    // No line runs through a name or a figure.
    below.globalCompositeOperation = "destination-out";
    below.fillStyle = "black";
    const erase = (b: Rect, alpha: number) => {
      below.globalAlpha = alpha;
      below.beginPath();
      below.roundRect(b.left, b.top, b.right - b.left, b.bottom - b.top, 4);
      below.fill();
    };
    for (const [item, box] of labels)
      erase(box, item.alpha * this.seen.get(item.id)!.label);
    for (const box of figures) erase(box, 1);
    if (!sprites) {
      below.globalCompositeOperation = "source-over";
      return fading;
    }
    // Clouds where the sky is dense, fading as one comes closer.
    below.globalCompositeOperation = "destination-over";
    const zoom = camera.k / this.fit();
    const haze = this.sparse
      ? 0
      : (1 - morph) * (1 - smooth(Math.log(zoom / 1.5) / Math.log(5)));
    if (haze > 0.01)
      for (const cloud of this.sky.clouds) {
        const p = this.onScreen(cloud);
        const r = cloud.r * camera.k;
        below.globalAlpha = cloud.alpha * haze;
        below.drawImage(
          sprites.clouds[cloud.warm ? 1 : 0],
          p.x - r,
          p.y - r,
          2 * r,
          2 * r,
        );
      }
    // The net fades out at the top and bottom, as it goes on beyond.
    below.globalCompositeOperation = "destination-out";
    below.globalAlpha = 1;
    const rim = 32;
    for (const [edge, inner] of [
      [0, rim],
      [height, height - rim],
    ]) {
      const fade = below.createLinearGradient(0, edge, 0, inner);
      fade.addColorStop(0, "black");
      fade.addColorStop(1, "transparent");
      below.fillStyle = fade;
      below.fillRect(0, Math.min(edge, inner), width, rim);
    }
    below.globalCompositeOperation = "source-over";
    // Coming closer, the stars grow a little.
    const swell = clamp(zoom ** 0.3, 1, 1.8);
    for (let i = items.length - 1; i >= 0; i--)
      this.star(items[i], sprites, morph, names, swell);

    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const write = (text: string, x: number, y: number, color: string) => {
      ctx.strokeStyle = "#06070ce6";
      ctx.lineWidth = 3.5;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    for (const [item, box] of labels) {
      ctx.globalAlpha = item.alpha * this.seen.get(item.id)!.label;
      ctx.textAlign = box.align;
      const x =
        box.align === "left"
          ? box.left + 2
          : box.align === "right"
            ? box.right - 2
            : (box.left + box.right) / 2;
      ctx.font = nameFont;
      box.lines.forEach((line, i) =>
        write(line, x, box.top + (i + 0.5) * lineHeight.name, "#fff"),
      );
      ctx.font = figureFont;
      box.rows.forEach(({ text, line }, i) =>
        write(
          text,
          x,
          center(rowBox(box, i)).y,
          line ? figureColors[line.kind] : "#a9b0c6",
        ),
      );
    }
    ctx.globalAlpha = 1;
    ctx.font = figureFont;
    ctx.textAlign = "center";
    for (const figure of figures) {
      const { x, y } = center(figure);
      write(figure.text, x, y, figureColors[figure.line.kind]);
    }
    return fading;
  }

  private star(
    item: Item,
    sprites: Sprites,
    morph: number,
    names: Rect[],
    swell: number,
  ) {
    const { ctx, active, selection, focusing, width, height } = this;
    const { x, y, id } = item;
    // Nothing is cut off hard at the top and bottom.
    const alpha = item.alpha * smooth(Math.min(y, height - y) / 22);
    const { size } = this.seen.get(id)!;
    // Growing, the light of a star turns into its symbol.
    const symbol = smooth((size - symbolFrom) / (symbolFull - symbolFrom));
    const { kind } = this.byId.get(id)!;
    const chosen = id === selection?.id;
    const own = active && (chosen || active.members.has(id));
    const degree = this.degree(id);
    // In the sky those of the selection are only a little brighter.
    const lit =
      chosen || selection?.members.has(id) ? this.light * (1 - focusing) : 0;
    const dot = 1 - symbol;
    // Around a selection, no pale point stands on a name. The sky shows all.
    const covered = () => {
      if (!active || morph < 0.5) return false;
      const box = square(item, 4);
      return names.some((name) => overlaps(box, name));
    };
    if (dot > 0 && (own || !covered())) {
      const star =
        Math.min(14, 3 + 1.3 * Math.sqrt(degree)) *
        swell *
        clamp(width / 500, 0.95, 1.15) *
        (this.graph.institutions.length > 900 ? 0.8 : 1) *
        (1 + 0.5 * lit);
      const r = own && !chosen ? mix(star, 7, morph) : star;
      const light = sprites.stars.get(kind)!;
      // The less connected shine less from afar.
      ctx.globalAlpha = alpha * dot * (degree <= 1 && !own ? 0.75 : 1);
      ctx.drawImage(light, x - r, y - r, 2 * r, 2 * r);
      if (lit > 0.01) {
        ctx.globalAlpha = lit * dot * 0.8;
        ctx.drawImage(light, x - r, y - r, 2 * r, 2 * r);
      }
    }
    if (symbol > 0) {
      const d = size * glow;
      ctx.globalAlpha = alpha * symbol;
      ctx.drawImage(sprites.symbols.get(kind)!, x - d / 2, y - d / 2, d, d);
    }
    const ring = (radius: number, dash: number[]) => {
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (chosen && focusing > 0) {
      ctx.globalAlpha = focusing;
      ring((size > symbolFrom ? size / 2 : 8) + 4, []);
    } else if (active && id === this.shown.previous) {
      ctx.globalAlpha = 0.6 * alpha;
      ring((size > symbolFrom ? size / 2 : 7) + 4, [3, 4]);
    }
  }

  private lines({ positions, clear, morph, labels }: Frame) {
    const { below: ctx, camera, focusing, light, selection, active } = this;
    const ks = this.fit();
    const near = this.sparse
      ? 1
      : smooth(Math.log(camera.k / ks) / Math.log(7));
    // From afar the lines are so faint that the shape speaks.
    const alphas = {
      base: mix(0.045, this.few ? 0.7 : 0.3, near),
      orbit: mix(0.13, this.few ? 0.7 : 0.36, near),
      pale: 0.13,
      faint: 0.035,
      told: 0.34,
      among: 0.36,
    };
    type Role = keyof typeof alphas;
    const paths = new Map<string, { role: Role; line: Line; path: Path2D }>();
    let among = 0;
    const { small, large } = this.sizes;
    const names = new Map([...labels].map(([{ id }, label]) => [id, label]));
    const focus = selection && positions.get(selection.id)!;
    for (const line of this.shown.recorded) {
      const { source, target } = line;
      // The lines of the selection are drawn on top.
      if (active && this.isOwn(line, active)) continue;
      const [a, b] = this.ends(line, positions);
      if (!this.visible(a, b)) continue;
      let role: Role;
      if (!active || morph < 0.5)
        role =
          this.degree(source) === 1 || this.degree(target) === 1
            ? "orbit"
            : "base";
      else if (
        !this.shown.calculated &&
        active.members.has(source) &&
        active.members.has(target)
      ) {
        role = "among";
        among++;
      } else if (Math.max(clear.get(source)!, clear.get(target)!) > 0.5)
        role = "told";
      // Lines through the middle would cross the names.
      else role = this.remote(focus!, a, b) ? "pale" : "faint";
      const key = role + line.kind;
      let group = paths.get(key);
      if (!group) paths.set(key, (group = { role, line, path: new Path2D() }));
      const { path } = group;
      path.moveTo(a.x, a.y);
      path.lineTo(b.x, b.y);
      // Where one looks closely, lines tell whom they lead to.
      if (
        role === "among" ||
        role === "told" ||
        ((role === "base" || role === "orbit") && near > 0.7)
      ) {
        const size = this.seen.get(target)?.size ?? 0;
        arrow(
          path,
          a,
          b,
          size > symbolFrom ? size / 2 + 3 : 9,
          names.get(target),
        );
      }
    }
    if (among > 12) alphas.among = 0.2;
    ctx.lineWidth = 1;
    for (const { role, line, path } of paths.values()) {
      ctx.globalAlpha = alphas[role];
      ctx.strokeStyle = relationshipColors[line.kind];
      ctx.stroke(path);
    }
    if (!selection) return;

    // The lines of the selection shine, and faintly still after leaving it.
    const alpha = mix(0.65 * light, 0.85, focusing);
    if (alpha < 0.02) return;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = mix(active ? 1.4 : 1.8, selection.way ? 1.6 : 1.2, morph);
    for (const line of selection.lines) {
      const [from, to] = this.ends(line, positions);
      if (!this.visible(from, to)) continue;
      ctx.strokeStyle = relationshipColors[line.kind];
      ctx.setLineDash(
        line.style === "computed"
          ? [6, 4]
          : line.style === "unproven"
            ? [1, 4]
            : [],
      );
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (active && morph > 0.5) {
        const head = new Path2D();
        arrow(
          head,
          from,
          to,
          (line.target === selection.id ? large / 2 + 5 : small / 2) + 2,
          names.get(line.target),
          selection.way && 40,
        );
        ctx.stroke(head);
      }
    }
  }
  /** Whether a line leaves the middle free, where the selection opens. */
  private remote(focus: Point, a: Point, b: Point) {
    const { active, camera } = this;
    if (active?.way) {
      const { left, right, top, bottom } = active.way.box;
      const z = camera.k / active.k0;
      return !crosses(a, b, {
        left: focus.x + left * z,
        right: focus.x + right * z,
        top: focus.y + top * z,
        bottom: focus.y + bottom * z,
      });
    }
    return off(focus, a, b) >= Math.min(this.width, this.height) * 0.3;
  }
}
