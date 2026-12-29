// The one place that gives out room for names and figures. Whoever puts a
// picture together tells who wants a name and how much that matters; whether
// and where there is room is settled here. Where texts stood before goes in and
// where they stand now comes out: nothing is kept in between.
//
// The open sky and the net around a selection still have rules of their own,
// `inSky` and `aroundSelection`.
import { spots } from "./closeup.ts";
import {
  hintHeight,
  type Figure,
  type Label,
  type Open,
  type Row,
} from "./frame.ts";
import { nameWidth } from "./lettering.ts";
import { figureText, figureWidth, touches, type Line } from "./lines.ts";
import type { Block, Measure, Screen } from "./open-sky.ts";
import {
  byLength,
  crosses,
  holds,
  mix,
  off,
  overlaps,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { roomUnder } from "./selection.ts";
import {
  halfSymbol,
  hubDegree,
  hubStar,
  symbolFrom,
  symbolFull,
} from "./stars.ts";
import { figurePlace, within } from "./way-layout.ts";

/** An institution in the picture that may get a symbol and a name. */
export type Want = Readonly<
  Point & {
    id: string;
    /** With how many others it is connected. Without a symbol, few go nameless. */
    degree: number;
    /**
     * Who gets a name before all others that have none of these roles:
     * - `chosen`, `neighbor`: the selection and those of its net or way.
     * - `share`: its share in what one has brought to the middle is told.
     * - `middle`: what one has brought there.
     * - `left`: the last selection, on the way out into the sky. If need be,
     *   others make room for its name.
     */
    role?: "chosen" | "neighbor" | "share" | "middle" | "left";
    /** How clearly it stands there, from 0 to 1. */
    alpha: number;
    /**
     * The diameter of its symbol. In the sky it has that in any case and is a
     * star while it is small, around a selection it has it if there is room.
     * 0 for a mere star.
     */
    size: number;
    /** Whether it wants a name at all. */
    name: boolean;
    /** What stands under its name. */
    rows: readonly Row[];
    /** Where its name may stand, as one of the `spots`, the best first. */
    sides: readonly number[];
    /** The side where its name belongs, rather than where it stood before. */
    first?: number;
    /** The side where the plan has made room for its name, once it has. */
    promised?: number;
  }
>;

/** What there is besides those who want a name. */
export type Ground = Readonly<{
  screen: Screen;
  /** So many times the whole sky. */
  zoom: number;
  /** So few institutions that all of their lines tell their figures. */
  sparse: boolean;
  /** The lines that tell what they are. */
  open: readonly Open[];
  /** If something is chosen: how the net around it stands. */
  net?: Readonly<{
    /** The own lines are a way. No name stands on them. */
    way: boolean;
    /** Other lines tell their figures as well. */
    figures: boolean;
  }>;
  /** While the picture moves: where the texts will stand in the end. */
  goal?: Partial<Memory>;
}>;

/** Where the texts stood last. Nobody changes it, each picture has its own. */
export type Memory = Readonly<{
  /** On which sides of their symbols the names stood. */
  sides: ReadonlyMap<string, number>;
  /** How far along the lines of a way its figures stood, by line id. */
  slots: ReadonlyMap<string, number>;
}>;

export type Placed = Readonly<{
  /** Who has its symbol. */
  symbols: ReadonlySet<string>;
  /** Who gave up its symbol for the name of the last selection. */
  covered: ReadonlySet<string>;
  /** The names by institution. */
  labels: ReadonlyMap<string, Label>;
  figures: readonly Figure[];
  /** Names and figures that no star may shine through. */
  names: readonly Rect[];
  memory: Memory;
}>;

/** Under its symbol, as one of the `spots`, is where room is made for a name. */
const below = 2;
/** From so many connections on, a mere star can carry its name. */
const starNamed = 6;
/** So far from its middle a mere star takes up room beside its name. */
const star = 5;
/** So much stays free at the edge of the picture. */
const margin = 2;
/** How wide the name of a neighbor may get where there is room. */
const wideName = 150;
/** Further out than this many times the whole sky, names don't keep sides. */
const keepsSides = 1.1;

/**
 * Gives out names, symbols and figures. Those who come first in the list choose
 * first. The same input always gives the same picture.
 */
export function placeTexts(
  wants: readonly Want[],
  ground: Ground,
  memory: Memory,
  measure: Measure,
): Placed {
  const board = new Board(ground, memory, measure);
  const given = (ground.net ? aroundSelection : inSky)(wants, board);
  const figures = [...given.steps, ...looseFigures(board)];
  const { labels, names, sides, slots } = board;
  const { symbols, covered } = given;
  return { symbols, covered, labels, figures, names, memory: { sides, slots } };
}

type Given = {
  symbols: Set<string>;
  covered: Set<string>;
  /** The figures of a way. */
  steps: Figure[];
};

/** What has been given out so far in this picture. */
class Board {
  readonly ground: Ground;
  readonly measure: Measure;
  /** Where nothing else may stand. */
  readonly taken: Rect[] = [];
  readonly names: Rect[] = [];
  readonly labels = new Map<string, Label>();
  readonly sides: Map<string, number>;
  readonly slots: Map<string, number>;
  /**
   * So many names there are for those without a role. At first only the largest
   * stars carry one, more with every step closer.
   */
  spare: number;
  /** The height below the picture that a hint needs. */
  hint = 0;

  constructor(ground: Ground, memory: Memory, measure: Measure) {
    this.ground = ground;
    this.measure = measure;
    this.sides = new Map(memory.sides);
    this.slots = new Map(memory.slots);
    const { width, height } = ground.screen;
    this.spare = Math.round(((width * height) / 17000) * ground.zoom ** 1.5);
  }

  /** Whether all of it is in the picture. */
  inside({ left, right, top, bottom }: Rect) {
    const { width, height, foot } = this.ground.screen;
    return (
      left >= margin &&
      top >= margin &&
      right <= width - margin &&
      bottom <= height - foot - (this.hint || margin)
    );
  }
  free(box: Rect) {
    return !this.taken.some((t) => overlaps(box, t));
  }
  /** Without its star a name would belong to nobody. */
  hides(want: Want) {
    const box = square(want, star);
    return this.names.some((name) => overlaps(box, name));
  }
  /**
   * The sides to try. A name keeps the one it has, so that it doesn't hop around
   * while one zooms. On the move it rather takes the one it will have in the end.
   */
  order({ id, first, sides }: Want, keeps: boolean) {
    const end = this.ground.goal?.sides?.get(id);
    const kept = keeps ? this.sides.get(id) : undefined;
    return [...new Set([first, end, kept, ...sides])].filter(
      (side) => side !== undefined,
    );
  }
  write({ id }: Want, side: number, label: Label) {
    this.taken.push(label);
    this.names.push(label);
    this.labels.set(id, label);
    this.sides.set(id, side);
  }
}

/** Tells where a name stands on each side of its symbol. */
function labelAt(
  at: Point,
  radius: number,
  { lines, rows, width, height }: Block,
) {
  const all = spots(at, radius, width, height);
  return (side: number): Label => {
    const [left, top, align] = all[side];
    const right = left + width,
      bottom = top + height;
    return { left, top, right, bottom, lines, rows, align };
  };
}

/**
 * The open sky: whoever has room, the important first. No name covers another or
 * a symbol, except that of the last selection.
 */
function inSky(wants: readonly Want[], board: Board): Given {
  const { ground, labels, measure, taken } = board;
  const covered = new Set<string>();
  const boxes = new Map<Want, Rect>();
  // The largest stars leave each other free.
  const largest = new Map<Want, Rect>();
  for (const want of wants)
    if (want.size > symbolFrom) boxes.set(want, square(want, want.size / 2));
    else if (want.degree >= hubDegree) largest.set(want, square(want, hubStar));
  const sizeOf = ({ id, size }: Want) => (covered.has(id) ? 0 : size);
  /** Whom a name would cover, or only the first of them. */
  const under = (box: Rect, want: Want, all: boolean) => {
    const found: Want[] = [];
    for (const list of [boxes, largest])
      for (const [other, room] of list) {
        // Slanting beside it, a name reaches into the corner of its own symbol.
        if (other === want || !overlaps(box, room)) continue;
        found.push(other);
        if (!all) return found;
      }
    return found;
  };
  const place = (want: Want, order: readonly number[], over = false) => {
    const radius = Math.max(star, sizeOf(want) / 2);
    const at = labelAt(want, radius, measure.block(want.id, want.rows));
    let best: { side: number; box: Label; hidden: Want[] } | undefined;
    for (const side of order) {
      const box = at(side);
      if (!board.inside(box) || !board.free(box)) continue;
      const hidden = under(box, want, over);
      if (hidden.length && !over) continue;
      if (best && best.hidden.length <= hidden.length) continue;
      best = { side, box, hidden };
      if (!hidden.length) break;
    }
    if (!best) return false;
    for (const other of best.hidden) {
      covered.add(other.id);
      boxes.delete(other);
    }
    board.write(want, best.side, best.box);
    return true;
  };
  // Close enough, all have their room, whatever else is cut off at the edge.
  for (const want of wants)
    if (want.promised !== undefined) place(want, [want.promised]);
  const left = wants.find(({ role }) => role === "left");
  for (const want of new Set(left ? [left, ...wants] : wants)) {
    if (labels.has(want.id)) continue;
    const symbol = sizeOf(want) >= symbolFull;
    if (!symbol) {
      if (want !== left && (board.spare <= 0 || want.degree < starNamed))
        continue;
      if (board.hides(want)) continue;
    }
    // The whole sky looks the same wherever one comes from.
    const order = board.order(want, ground.zoom > keepsSides);
    // It was just the selection, so others make room for its name.
    const found =
      place(want, order) || (want === left && place(want, order, true));
    if (!found || symbol) continue;
    board.spare--;
    taken.push(square(want, star));
  }
  taken.push(...boxes.values());
  const symbols = wants.filter((want) => sizeOf(want) >= symbolFull);
  return { symbols: new Set(symbols.map(({ id }) => id)), covered, steps: [] };
}

/**
 * Around a selection: symbols and names for whoever has room, the selection and
 * its neighbors first.
 */
function aroundSelection(wants: readonly Want[], board: Board): Given {
  const { ground, labels, measure, names, sides, taken } = board;
  const { width, height, narrow } = ground.screen;
  const isOwn = ({ role }: Want) => role === "chosen" || role === "neighbor";
  const own = wants.filter(isOwn),
    others = wants.filter((want) => !isOwn(want));
  const way = ground.net!.way ? ground.open.filter((o) => o.own) : [];
  // Where some go without a name, a line below says so.
  if (own.some(({ promised }) => promised === undefined))
    board.hint = hintHeight;

  const near = nearby(wants);
  const symbols = new Set<Want>();
  const symbol = (want: Want) => {
    if (!want.size) return false;
    // The selection is larger than the others.
    const stands = near(
      want,
      (other, apart) =>
        symbols.has(other) &&
        apart < Math.max(want.size + 2, (other.size + want.size) / 2),
    );
    if (stands) return false;
    const box = square(want, want.size / 2);
    if (names.some((name) => overlaps(box, name))) return false;
    // A star needs room around it. A neighbor of the selection only needs it
    // among symbols, as does the one that is in the middle.
    if (
      !isOwn(want) &&
      want.role !== "middle" &&
      near(
        want,
        (other, apart) => apart < want.size * 0.72 && other.alpha >= want.alpha,
      )
    )
      return false;
    symbols.add(want);
    taken.push(box);
    return true;
  };

  /** The room that is kept for a name until it stands. */
  const kept: { want: Want; room: Rect }[] = [];
  for (const want of wants) {
    const { id, x, y, rows, first, promised, role } = want;
    if (promised === undefined) continue;
    const { half, top, bottom } = roomUnder(id, rows, measure, narrow);
    if (first === undefined)
      kept.push({
        want,
        room: {
          left: x - half,
          right: x + half,
          top: y - top,
          bottom: y + bottom,
        },
      });
    else {
      const radius = halfSymbol(role === "chosen", narrow);
      const w = 2 * half,
        h = bottom - top - 2;
      const [left, up] = spots(want, radius, w, h)[promised];
      const room = { left, top: up, right: left + w, bottom: up + h };
      kept.push({ want, room });
    }
  }

  /** Places the name where it covers nothing. */
  const label = (want: Want, leave: () => Rect[] = () => []) => {
    const { id, role, first, promised } = want;
    if (!want.name || labels.has(id)) return;
    const own = isOwn(want);
    const symbol = symbols.has(want);
    /** Beside its symbol, room was made for its name. */
    const paired = !own && symbol && promised !== undefined;
    if (!own && !paired && role !== "middle" && role !== "share") {
      // Around a selection, only what one looks at is told.
      if (!symbol && want.degree < starNamed) return;
      if (board.spare <= 0) return;
    }
    if (!symbol && !own && board.hides(want)) return;
    // A neighbor shows its name even as a point, if the name finds room.
    const radius = symbol ? halfSymbol(role === "chosen", narrow) : star;
    const order = paired
      ? [...new Set([first ?? below, below, 0, 1, 3])]
      : board.order(want, true);
    if (promised !== undefined && !order.includes(below)) order.push(below);
    const avoid = leave();
    const wide = role === "neighbor" && !narrow && first === undefined;
    for (const wrap of wide ? [wideName, nameWidth] : [nameWidth]) {
      const at = labelAt(want, radius, measure.block(id, want.rows, wrap));
      for (const side of order) {
        const box = at(side);
        if (!board.inside(box) || !board.free(box)) continue;
        if (avoid.some((t) => overlaps(box, t))) continue;
        // On the way a name belongs where nothing passes it.
        const passed = way.some(
          ({ line, from, to }) =>
            (side !== first || !touches(line, id)) && crosses(from, to, box),
        );
        if (passed) continue;
        // Where it was promised its room is kept, elsewhere it leaves theirs to
        // the others.
        if (
          promised !== undefined &&
          (side !== promised || wrap !== nameWidth) &&
          kept.some(
            ({ want: other, room }) =>
              other !== want && !labels.has(other.id) && overlaps(box, room),
          )
        )
          continue;
        board.write(want, side, box);
        if (!symbol) taken.push(square(want, star));
        if (!own && !paired && role !== "share") board.spare--;
        return;
      }
    }
  };

  // The most important neighbors first get both, symbol and name. A name
  // rather turns a later neighbor into a point than go missing.
  const sure = own.every(({ promised }) => promised !== undefined);
  const lead = own.slice(
    0,
    sure ? own.length : Math.round((width * height) / 20000),
  );
  if (sure) for (const want of own) symbol(want);
  const points = own.map((want) => ({ want, box: square(want, 9) }));
  const labelOwn = (own: Want) =>
    label(own, () =>
      points.flatMap(({ want, box }) => (want === own ? [] : [box])),
    );
  for (const want of lead) {
    if (!sure) symbol(want);
    labelOwn(want);
  }
  // Neighbors before the rest: nothing pale stands on their names.
  for (const want of own.slice(lead.length)) symbol(want);
  for (const want of own) labelOwn(want);
  // Where only a few are missing, one that stands in the way makes room, if it
  // has another place itself.
  const missing = own.filter(({ id, name }) => name && !labels.has(id));
  if (missing.length <= 8)
    for (const want of missing) {
      const at = sides.get(want.id);
      for (const other of own) {
        const label = labels.get(other.id);
        if (!label || Math.abs(other.x - want.x) > 200) continue;
        if (Math.abs(other.y - want.y) > 120) continue;
        const before = { taken: [...taken], names: [...names] };
        const side = sides.get(other.id)!;
        for (const list of [taken, names])
          list.splice(
            list.findIndex((r) => r.left === label.left && r.top === label.top),
            1,
          );
        labels.delete(other.id);
        labelOwn(want);
        if (labels.has(want.id)) labelOwn(other);
        if (labels.has(want.id) && labels.has(other.id)) break;
        labels.delete(want.id);
        labels.set(other.id, label);
        taken.splice(0, taken.length, ...before.taken);
        names.splice(0, names.length, ...before.names);
        sides.set(other.id, side);
        if (at === undefined) sides.delete(want.id);
        else sides.set(want.id, at);
      }
    }
  const steps = stepFigures(way, board);
  names.push(...steps);
  for (const want of others)
    if (symbol(want) && want.promised !== undefined) label(want);
  for (const want of others) label(want);
  return {
    symbols: new Set([...symbols].map(({ id }) => id)),
    covered: new Set(),
    steps,
  };
}

/** Asks for others close to one, without going through all of them. */
function nearby(wants: readonly Want[]) {
  // No test reaches further than this.
  const cell = 48;
  const key = (x: number, y: number) =>
    Math.floor(x / cell) * 4096 + Math.floor(y / cell);
  let grid: Map<number, Want[]> | undefined;
  const cells = () => {
    const cells = new Map<number, Want[]>();
    for (const want of wants) {
      const k = key(want.x, want.y);
      const list = cells.get(k);
      if (list) list.push(want);
      else cells.set(k, [want]);
    }
    return cells;
  };
  return (want: Want, test: (other: Want, apart: number) => boolean) => {
    // From afar nobody asks.
    grid ??= cells();
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (const other of grid.get(
          key(want.x + x * cell, want.y + y * cell),
        ) ?? [])
          if (
            other !== want &&
            test(other, Math.hypot(other.x - want.x, other.y - want.y))
          )
            return true;
    return false;
  };
}

/**
 * The figures of a way, on their lines and clear of everything. They stay where
 * they stood, also while the picture moves. Only when one finds no place so, all
 * of them look for one anew.
 */
function stepFigures(way: readonly Open[], board: Board) {
  const { ground, measure, slots, taken } = board;
  const length = ({ from, to }: Open) =>
    Math.hypot(from.x - to.x, from.y - to.y);
  // Those with the least choice come first.
  const told = way
    .filter(({ line }) => line.value)
    .sort((a, b) => byLength(length(a), length(b)));
  /** Where they stand on their lines, the first ones as they like. */
  const placed = (told: Open[], slots?: ReadonlyMap<string, number>) => {
    const places = new Map<Line, { t: number; box: Rect }>();
    for (const step of told) {
      const { line, from, to } = step;
      const place = figurePlace(
        from,
        to,
        figureWidth(line, measure),
        (box) =>
          board.free(box) &&
          ![...places.values()].some((p) => overlaps(box, p.box)) &&
          !way.some((o) => o !== step && within(o.from, o.to, box)),
        slots?.get(line.id),
      );
      if (place) places.set(line, place);
    }
    return places;
  };
  let places = placed(told, ground.goal?.slots ?? slots);
  for (const order of [told, [...told].reverse()]) {
    if (places.size === told.length) break;
    const anew = placed(order);
    if (anew.size > places.size) places = anew;
  }
  const found: Figure[] = [];
  for (const [line, { t, box }] of places) {
    slots.set(line.id, t);
    taken.push(box);
    if (board.inside(box)) found.push({ ...box, text: figureText(line), line });
  }
  return found;
}

/** The figures on the other lines, in the middle of the picture. */
function looseFigures({ ground, labels, measure, taken }: Board) {
  const { net, open, screen, sparse } = ground;
  const { width, height, foot } = screen;
  const found: Figure[] = [];
  // Right after opening, only the selection tells its shares.
  if (net && !net.figures) return found;
  const own = net ? open.filter((o) => o.own) : [];
  const written = new Set(
    [...labels.values()].flatMap(({ rows }) => rows.map(({ line }) => line)),
  );
  const mid = { x: width / 2, y: (height - foot) / 2 };
  const picture = { left: 0, top: 0, right: width, bottom: height };
  const reach = sparse ? Infinity : Math.min(width, height) * 0.4;
  for (const { line, own: ours, from, to } of open) {
    if ((net && ours) || !line.value || written.has(line)) continue;
    const w = figureWidth(line, measure);
    if (Math.hypot(from.x - to.x, from.y - to.y) < (sparse ? 60 : 90)) continue;
    // Without one of its ends a share tells nothing.
    if (!net && !sparse && !holds(picture, from) && !holds(picture, to))
      continue;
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
      if (own.some((o) => off({ x, y }, o.from, o.to) < w / 2)) continue;
      taken.push(box);
      found.push({ ...box, text: figureText(line), line });
      break;
    }
    if (!sparse && found.length >= 10) break;
  }
  return found;
}
