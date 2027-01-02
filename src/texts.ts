// The one place that gives out room for names and figures. Whoever puts a
// picture together tells who wants a name and how much that matters; whether
// and where there is room is settled here. Where texts stood before goes in and
// where they stand now comes out: nothing is kept in between. The plan of the sky
// asks here as well, before there is any picture, so what it promises holds.
import { nameGap, spots } from "./closeup.ts";
import { cloudCore, cloudSymbolSize, shareCloudRoom } from "./cloud-symbols.ts";
import {
  hintHeight,
  ends,
  isOwn,
  type Figure,
  type Frame,
  type Heading,
  type Label,
  type Open,
  type Row,
} from "./frame.ts";
import { nameWidth } from "./lettering.ts";
import { figureText, figureWidth, touches, type Line } from "./lines.ts";
import type { Block, Measure, Screen } from "./open-sky.ts";
import {
  byLength,
  center,
  crosses,
  gap,
  holds,
  mix,
  off,
  overlaps,
  passage,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import {
  halfSymbol,
  hubDegree,
  roomUnder,
  symbolFrom,
  symbolFull,
  textScreenMargin as margin,
  wayPointRoom,
  symbolSizes,
} from "./sizes.ts";
import { symbolBodyRadius } from "./symbols.ts";
import {
  figurePlace,
  stepCrossesStation,
  stepHasExposedStroke,
  within,
} from "./way-layout.ts";

/** An institution in the picture that may get a symbol and a name. */
export type Want = Readonly<
  Point & {
    id: string;
    /** With how many others it is connected: few, and a mere star has no name. */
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
    /** The detail given to a cloud neighbor in its opening view. */
    cloudOpening?: "star" | "symbol" | "name";
    /** A locally exceptional share that had no symbol slot at opening. */
    cloudLeader?: true;
    /** Whether it wants a name at all. */
    name: boolean;
    /** In a filtered sky, chosen institutions ask before their neighbors. */
    priority?: 1 | 2;
    /** What stands under its name. */
    rows: readonly Row[];
    /** Where its name may stand, as one of the `spots`, the best first. */
    sides: readonly number[];
    /** The side where its name belongs, rather than where it stood before. */
    first?: number;
    /**
     * The side where the plan has made room for its name, once it has. In the sky
     * that is binding and given out first, only the last selection comes before.
     * Around a selection it merely keeps the room free of others with a promise
     * until its turn has come, and the name may end up on another side.
     */
    promised?: number;
    /**
     * How it stands a step closer. Its name has to have room on the same side
     * from here to there.
     */
    also?: Readonly<Point & { size: number }>;
  }
>;

/** What there is besides those who want a name. */
export type Ground = Readonly<{
  /** Without one there is no edge: the plan of the whole sky. */
  screen?: Screen;
  /**
   * How large the symbols get is still open. Those that come later make room for
   * a name, and who finds none for its own stays a star.
   */
  growing?: boolean;
  /** So many times the whole sky. */
  zoom: number;
  /** So few institutions that all of their lines tell their figures. */
  sparse: boolean;
  /** The lines that tell what they are. */
  open: readonly Open[];
  headings?: readonly Heading[];
  /** If something is chosen: how the net around it stands. */
  net?: Readonly<{
    /** The own lines are a way. No name stands on them. */
    way: boolean;
    /** A cloud keeps the cores of its own stars free of background figures. */
    cloud?: boolean;
    /** The scale relative to the cloud opening while its signs grow or shrink. */
    cloudZoom?: number;
    /** Other lines tell their figures as well. */
    figures: boolean;
    /** Opening of a measured whole-way alternative. */
    compact?: Readonly<{
      destination: string;
      protectedFigures: ReadonlySet<string>;
    }>;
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
  /** How large the symbols still are that make room for a name, here and `also`. */
  shrunk: ReadonlyMap<string, readonly number[]>;
  /** The names by institution. */
  labels: ReadonlyMap<string, Label>;
  figures: readonly Figure[];
  headings?: readonly Heading[];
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
/** So far from its middle a hub takes up room while it is a star. */
const hubStar = 5;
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
  const { labels, sides, slots } = board;
  const { steps, ...stars } = given;
  const protectedCloudPoints = ground.net?.cloud
    ? wants.filter(
        (want) =>
          (want.role === "chosen" || want.role === "neighbor") &&
          !stars.symbols.has(want.id),
      )
    : [];
  const figures = [...steps, ...looseFigures(board, protectedCloudPoints)];
  // A decoration never takes priority from an actual institution, number
  // or relationship target. It receives a measured room from the same Board.
  const headings: Heading[] = [];
  for (const heading of ground.headings ?? []) {
    if (!board.inside(heading) || !board.free(heading)) continue;
    if (
      wants.some((w) =>
        overlaps(
          heading,
          square(
            w,
            w.role === "chosen"
              ? halfSymbol(true, ground.screen?.narrow ?? false)
              : w.size
                ? w.size / 2
                : 3,
          ),
        ),
      )
    )
      continue;
    board.take([heading], true);
    headings.push(heading);
  }
  const names = [...labels.values(), ...steps, ...headings];
  return {
    ...stars,
    labels,
    figures,
    names,
    ...(headings.length && { headings }),
    memory: { sides, slots },
  };
}

type Given = {
  symbols: Set<string>;
  shrunk: Map<string, number[]>;
  /** The figures of a way. */
  steps: Figure[];
};

/** What has been given out so far in this picture. */
class Board {
  readonly ground: Ground;
  readonly measure: Measure;
  /** Where nothing else may stand, and whether that is a text. */
  readonly taken = new Places<{ text: boolean }>();
  readonly labels = new Map<string, Label>();
  /** The room of each name. */
  readonly texts = new Map<string, Room>();
  readonly sides: Map<string, number>;
  readonly slots: Map<string, number>;
  /**
   * So many names there are for those without a role. At first only the largest
   * stars carry one, more with every step closer.
   */
  spare: number;
  /** The height below the picture that a hint needs. */
  hint = 0;
  /** How to take back what was given out, the last at the end. */
  readonly back: (() => void)[] = [];

  constructor(ground: Ground, memory: Memory, measure: Measure) {
    this.ground = ground;
    this.measure = measure;
    this.sides = new Map(memory.sides);
    this.slots = new Map(memory.slots);
    const { width, height } = ground.screen ?? { width: 0, height: 0 };
    this.spare = Math.round(((width * height) / 17000) * ground.zoom ** 1.5);
  }

  /** Whether all of it is in the picture. */
  inside({ left, right, top, bottom }: Rect) {
    if (!this.ground.screen) return true;
    const { width, height, foot } = this.ground.screen;
    return (
      left >= margin &&
      top >= margin &&
      right <= width - margin &&
      bottom <= height - foot - (this.hint || margin)
    );
  }
  free(...room: Room) {
    return !this.taken.cover(room);
  }
  /** Without its star a name would belong to nobody. */
  hides(want: Want) {
    return this.taken.cover([square(want, star)], ({ text }) => text);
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
  take(room: Room, text = false) {
    this.taken.add(room, { text });
    this.back.push(() => this.taken.remove(room));
  }
  write({ id }: Want, side: number, room: readonly Label[]) {
    const { labels, sides, texts } = this;
    const before = sides.get(id);
    this.take(room, true);
    texts.set(id, room);
    labels.set(id, room[0]);
    sides.set(id, side);
    this.back.push(() => {
      labels.delete(id);
      texts.delete(id);
      if (before === undefined) sides.delete(id);
      else sides.set(id, before);
    });
  }
  /**
   * Where a name is missing, one that stands in the way makes room, if it has
   * another place itself.
   */
  trade(
    want: Want,
    others: readonly Want[],
    place: (want: Want) => boolean,
  ): boolean {
    const { back, labels, taken, texts } = this;
    return others.some((other) => {
      const label = labels.get(other.id);
      if (!label || Math.abs(other.x - want.x) > 200) return false;
      if (Math.abs(other.y - want.y) > 120) return false;
      const done = back.length;
      const room = texts.get(other.id)!;
      taken.remove(room);
      labels.delete(other.id);
      texts.delete(other.id);
      back.push(() => {
        taken.add(room, { text: true });
        labels.set(other.id, label);
        texts.set(other.id, room);
      });
      if (place(want) && place(other)) return true;
      while (back.length > done) back.pop()!();
      return false;
    });
  }
}

/** What something takes up, for a plan also a step closer. */
type Room = readonly Rect[];
/**
 * Whether two are in each other's way, here or on the way to a step closer. They
 * are not if one keeps to the same side of the other all along.
 */
function meet(a: Room, b: Room) {
  let [left, right, above, below] = [true, true, true, true];
  /** Moving along, they bend a little towards each other. */
  const bend = a.length > 1 && b.length > 1 ? 0.1 : 0;
  for (let i = 0; i < a.length && i < b.length; i++) {
    left &&= a[i].right <= b[i].left - bend;
    right &&= b[i].right <= a[i].left - bend;
    above &&= a[i].bottom <= b[i].top - bend;
    below &&= b[i].bottom <= a[i].top - bend;
  }
  return !(left || right || above || below);
}

/**
 * The diameters of a symbol that still has room beside a name, here and a step
 * closer, on the same side of it.
 */
function roomBeside(at: readonly Point[], room: readonly Rect[]) {
  // The room of a symbol is a square.
  const x = at.map((p, i) => Math.max(room[i].left - p.x, p.x - room[i].right)),
    y = at.map((p, i) => Math.max(room[i].top - p.y, p.y - room[i].bottom));
  const wider = Math.min(...x) > Math.min(...y) ? x : y;
  return wider.map((apart) => Math.max(0, 2 * apart - 1));
}

/** Rooms by where they are, so that only those nearby are looked at. */
class Places<T> {
  private cells = new Map<number, { room: Room; of: T }[]>();
  add(room: Room, of: T) {
    const entry = { room, of };
    for (const cell of cellsOf(room)) {
      const there = this.cells.get(cell);
      if (there) there.push(entry);
      else this.cells.set(cell, [entry]);
    }
  }
  remove(room: Room) {
    for (const cell of cellsOf(room)) {
      const there = this.cells.get(cell)!;
      there.splice(
        there.findIndex((entry) => entry.room === room),
        1,
      );
    }
  }
  /** Those that can be in the way of this. */
  near(room: Room) {
    const found = cellsOf(room).flatMap((cell) => this.cells.get(cell) ?? []);
    return new Set(found.map(({ of }) => of));
  }
  /** Whether one is in the way of this, among those that count. */
  cover(room: Room, counts: (of: T) => boolean = () => true) {
    return cellsOf(room).some((cell) =>
      this.cells
        .get(cell)
        ?.some((entry) => counts(entry.of) && meet(room, entry.room)),
    );
  }
}
/** Where a room is. All that meets on the way closer shares one of these. */
function cellsOf(room: Room) {
  const size = 100;
  /** Nobody moves further in one step beside another that close. */
  const reach = room.length > 1 ? 10 : 0;
  const [{ left, right, top, bottom }] = room;
  const cells: number[] = [];
  for (
    let x = Math.floor((left - reach) / size);
    x <= (right + reach) / size;
    x++
  )
    for (
      let y = Math.floor((top - reach) / size);
      y <= (bottom + reach) / size;
      y++
    )
      cells.push(x * 1e6 + y);
  return cells;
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
 * The open sky: first the names that are promised, then whoever has room, the
 * important first. No name covers another, a symbol or one of the largest stars.
 */
function inSky(all: readonly Want[], board: Board): Given {
  const { ground, measure } = board;
  // Most are mere stars, without a name and in nobody's way.
  const wants = all.filter(
    ({ size, also, degree, role, priority }) =>
      Math.max(size, also?.size ?? 0) > symbolFrom ||
      degree >= starNamed ||
      role === "left" ||
      priority === 2,
  );
  /** How large the symbols are by now, here and a step closer. */
  const sizes = new Map(
    wants.map((want) => [
      want,
      want.also ? [want.size, want.also.size] : [want.size],
    ]),
  );
  const isSymbol = (want: Want) =>
    sizes.get(want)!.some((size) => size >= symbolFull);
  /** Where one stands, here and a step closer. */
  const at = (want: Want, i: number) => (i ? want.also! : want);
  /** Not even a star of the largest gets covered. */
  const least = ({ degree }: Want) => (degree >= hubDegree ? hubStar : 0);
  /** The room that names leave to one, the same whether it is a symbol yet. */
  const roomOf = (want: Want): Room => {
    const all = sizes.get(want)!;
    const grown = all.some((size) => size > symbolFrom);
    return all.map((size, i) =>
      square(at(want, i), Math.max(least(want), grown ? size / 2 : 0)),
    );
  };
  const stars = new Places<Want>();
  for (const want of wants)
    if (least(want) || sizes.get(want)!.some((size) => size > symbolFrom))
      stars.add(roomOf(want), want);
  const shrink = (want: Want, to: number[]) => {
    const before = sizes.get(want)!;
    sizes.set(
      want,
      before.map((size, i) => Math.min(size, to[i])),
    );
    board.back.push(() => sizes.set(want, before));
  };
  /** Those had their turn. No later name makes them any smaller. */
  const settled = new Set<Want>();
  // The whole sky looks the same wherever one comes from.
  const keeps = ground.zoom > keepsSides;
  const place = (want: Want, order = board.order(want, keeps)) => {
    const block = measure.block(want.id, want.rows);
    const labelOf = sizes
      .get(want)!
      .map((size, i) => labelAt(at(want, i), Math.max(star, size / 2), block));
    // It was just the selection, so others make room for its name.
    const over = ground.growing || want.role === "left";
    let best: { side: number; room: Label[]; hidden: Want[] } | undefined;
    for (const side of order) {
      const room = labelOf.map((of) => of(side));
      if (!board.inside(room[0]) || !board.free(...room)) continue;
      // Slanting beside it, a name reaches into the corner of its own symbol.
      const isOther = (other: Want) => other !== want;
      const hidden = stars.cover(room, isOther)
        ? [...stars.near(room)].filter(
            (other) => isOther(other) && meet(room, roomOf(other)),
          )
        : [];
      const firm = (other: Want) =>
        !over ||
        settled.has(other) ||
        (least(other) &&
          meet(
            room,
            room.map((_, i) => square(at(other, i), hubStar)),
          ));
      if (hidden.some(firm)) continue;
      if (best && hidden.length) continue;
      best = { side, room, hidden };
      if (!hidden.length) break;
    }
    if (!best) return false;
    const { side, room, hidden } = best;
    for (const other of hidden)
      shrink(
        other,
        roomBeside(
          room.map((_, i) => at(other, i)),
          room,
        ),
      );
    board.write(want, side, room);
    if (!isSymbol(want)) board.take([square(want, star)]);
    return true;
  };
  const giveNames = (group: readonly Want[]) => {
    // What was just the selection keeps its name, whatever is promised there.
    const last = group.filter(({ role }) => role === "left");
    const free: Want[] = [];
    for (const want of new Set([...last, ...group])) {
      const { promised } = want;
      const order = promised === undefined ? [] : [promised];
      if (want.role === "left") order.push(...board.order(want, keeps));
      if (order.length && place(want, order)) settled.add(want);
      else free.push(want);
    }
    // Of the rest, those come first that lost what was promised, to the edge or to
    // the last selection.
    const hubs = new Set(
      free.filter((want) => want.degree >= hubDegree && isSymbol(want)),
    );
    for (const want of new Set([...hubs, ...free])) {
      settled.add(want);
      if (!want.name) continue;
      const symbol = isSymbol(want);
      if (!symbol) {
        if (
          board.spare <= 0 ||
          (want.priority !== 2 && want.degree < starNamed)
        )
          continue;
        if (board.hides(want)) continue;
      }
      if (place(want)) {
        if (!symbol) board.spare--;
      } else if (hubs.has(want) && !board.trade(want, free, place))
        // The plan leaves a star where there is no room for its name.
        if (ground.growing) shrink(want, [symbolFrom, Infinity]);
    }
  };
  if (wants.some(({ priority }) => priority !== undefined)) {
    giveNames(wants.filter(({ priority }) => priority === 2));
    giveNames(wants.filter(({ priority }) => priority === 1));
  } else {
    giveNames(wants);
  }
  const shrunk = new Map<string, number[]>();
  for (const [want, [size, closer]] of sizes) {
    if (size < want.size || (want.also && closer < want.also.size))
      shrunk.set(want.id, [size, closer]);
    if (size > symbolFrom) board.take([square(want, size / 2)]);
  }
  const symbols = new Set(wants.filter(isSymbol).map(({ id }) => id));
  return { symbols, shrunk, steps: [] };
}

/**
 * Around a selection: symbols and names for whoever has room, the selection and
 * its neighbors first.
 */
function aroundSelection(wants: readonly Want[], board: Board): Given {
  const { ground, labels, measure, taken } = board;
  const { width, height, narrow } = ground.screen!;
  const isOwn = ({ role }: Want) => role === "chosen" || role === "neighbor";
  const own = wants.filter(isOwn),
    others = wants.filter((want) => !isOwn(want));
  const way = ground.net!.way ? ground.open.filter((o) => o.own) : [];
  const { compact, cloudZoom } = ground.net!;
  const bare =
    narrow && !ground.net!.way
      ? ground.open.filter(
          ({ own, line }) => own && line.recorded && !line.value,
        )
      : [];
  // Where some go without a name, a line below says so.
  if (compact || own.some(({ promised }) => promised === undefined))
    board.hint = hintHeight;

  const all = new Places<Want>();
  for (const want of wants) all.add([square(want, 0)], want);
  const near = (want: Want, test: (other: Want, apart: number) => boolean) =>
    // No test reaches further than this.
    [...all.near([square(want, 48)])].some(
      (other) => other !== want && test(other, gap(want, other)),
    );
  const symbols = new Set<Want>();
  const grown = new Map<string, number[]>();
  const sizeOf = (want: Want) => grown.get(want.id)?.[0] ?? want.size;
  const symbolRoom = (want: Want) =>
    square(
      want,
      compact && want.role === "chosen"
        ? halfSymbol(true, narrow)
        : want.size / 2,
    );
  const symbol = (want: Want) => {
    if (!want.size) return false;
    // The selection is larger than the others.
    const stands = near(
      want,
      (other, apart) =>
        symbols.has(other) &&
        apart < Math.max(want.size + 2, (sizeOf(other) + want.size) / 2),
    );
    if (stands) return false;
    const box = symbolRoom(want);
    if (taken.cover([box], ({ text }) => text)) return false;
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
    board.take([box]);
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
    if (cloudZoom && want.cloudOpening === "star" && sizeOf(want) < symbolFull)
      return;
    const own = isOwn(want);
    const symbol = symbols.has(want);
    if (want.cloudOpening === "symbol" && !symbol) return;
    /** Beside its symbol, room was made for its name. */
    const paired = !own && symbol && promised !== undefined;
    if (!own && !paired && role !== "middle" && role !== "share") {
      if (!symbol && want.degree < starNamed) return;
      if (board.spare <= 0) return;
    }
    if (!symbol && !own && board.hides(want)) return;
    // A neighbor shows its name even as a point, if the name finds room.
    const radius = symbol
      ? grown.has(id)
        ? symbolBodyRadius(sizeOf(want))
        : halfSymbol(role === "chosen", narrow)
      : compact && own
        ? wayPointRoom
        : star;
    const order = paired
      ? [...new Set([first ?? below, below, 0, 1, 3])]
      : board.order(want, true);
    if (promised !== undefined && !order.includes(below)) order.push(below);
    const avoid = leave();
    const wide = role === "neighbor" && !narrow && first === undefined;
    const incident =
      role === "neighbor" && !want.rows.length
        ? bare.filter(
            ({ line, from, to }) =>
              touches(line, id) &&
              board.inside(square(from, 0)) &&
              board.inside(square(to, 0)),
          )
        : [];
    let fallback: { side: number; box: Label } | undefined;
    const write = (side: number, box: Label) => {
      board.write(want, side, [box]);
      if (!symbol) board.take([square(want, star)]);
      if (!own && !paired && role !== "share") board.spare--;
    };
    const counts = [want.rows.length];
    if (want.cloudOpening) {
      // A value and its qualification describe the same relationship. They
      // either fit together or give the room to the name and earlier values.
      for (let count = want.rows.length - 1; count >= 0; count--)
        if (!count || want.rows[count - 1].line !== want.rows[count].line)
          counts.push(count);
    }
    for (const count of counts) {
      const rows =
        count === want.rows.length ? want.rows : want.rows.slice(0, count);
      for (const wrap of wide ? [wideName, nameWidth] : [nameWidth]) {
        const at = labelAt(want, radius, measure.block(id, rows, wrap));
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
          if (incident.some((line) => blocksBareLine(box, line))) {
            fallback ??= { side, box };
            continue;
          }
          write(side, box);
          return;
        }
      }
    }
    if (fallback) {
      const { side, box } = fallback;
      // Use the ordinary label's three-pixel horizontal gap if the only
      // otherwise legal position closes the bare line completely.
      const shift =
        side === 0 || side === 12 || side === 14
          ? -nameGap
          : side === 1 || side === 13 || side === 15
            ? nameGap
            : 0;
      const moved = {
        ...box,
        left: box.left + shift,
        right: box.right + shift,
      };
      if (
        shift &&
        board.inside(moved) &&
        board.free(moved) &&
        !avoid.some((t) => overlaps(moved, t)) &&
        !incident.some((line) => blocksBareLine(moved, line)) &&
        !kept.some(
          ({ want: other, room }) =>
            other !== want && !labels.has(other.id) && overlaps(moved, room),
        )
      )
        write(side, moved);
      else write(side, box);
    }
  };

  // The most important neighbors first get both, symbol and name. A name
  // rather turns a later neighbor into a point than go missing.
  const sure = own.every(({ promised }) => promised !== undefined);
  const lead = own.slice(
    0,
    sure ? own.length : Math.round((width * height) / 20000),
  );
  if (sure && !compact && !cloudZoom) for (const want of own) symbol(want);
  const points = own.map((want) => ({ want, box: square(want, wayPointRoom) }));
  const labelOwn = (own: Want) =>
    label(own, () =>
      points.flatMap(({ want, box }) => (want === own ? [] : [box])),
    );
  if (compact) {
    // Reserve all real stations before any optional label or figure. The two
    // ends have first claim; an intermediate only grows if that cannot cover a
    // mandatory point, a figure, or the straight line of another station.
    const ends = own.filter(
      (w) => w.role === "chosen" || w.id === compact.destination,
    );
    const intermediate = own.filter((w) => !ends.includes(w));
    const reserved = new Map(
      intermediate.map((w) => [w, [square(w, wayPointRoom)]]),
    );
    for (const want of ends) symbol(want);
    for (const room of reserved.values()) board.take(room);
    for (const want of ends) labelOwn(want);
    const steps = stepFigures(way, board);
    const clearOfLines = (want: Want) =>
      way.every(
        ({ line, from, to }) =>
          touches(line, want.id) ||
          !stepCrossesStation(from, to, want, want.size / 2),
      );
    const area = {
      left: 0,
      top: 0,
      right: width,
      bottom: height - ground.screen!.foot - board.hint,
    };
    const keepsIncidentStrokes = (want: Want, box: Rect) => {
      const masks = [
        ...own
          .filter((other) => other !== want)
          .map((other) =>
            symbols.has(other)
              ? symbolRoom(other)
              : square(other, wayPointRoom),
          ),
        ...labels.values(),
        ...steps,
      ];
      const asStar = [...masks, square(want, wayPointRoom)];
      const asSymbol = [...masks, box];
      return way.every(
        (step) =>
          !touches(step.line, want.id) ||
          !stepHasExposedStroke(step, asStar, area) ||
          stepHasExposedStroke(step, asSymbol, area),
      );
    };
    for (const want of intermediate) {
      const room = reserved.get(want)!;
      const box = symbolRoom(want);
      taken.remove(room);
      if (
        !board.inside(box) ||
        !clearOfLines(want) ||
        !board.free(box) ||
        !keepsIncidentStrokes(want, box) ||
        !symbol(want)
      )
        board.take(room);
    }
    for (const want of intermediate) labelOwn(want);
    for (const want of others)
      if (clearOfLines(want) && symbol(want) && want.promised !== undefined)
        label(want);
    for (const want of others) label(want);
    return {
      symbols: new Set([...symbols].map((w) => w.id)),
      shrunk: new Map(),
      steps,
    };
  }
  if (cloudZoom) {
    // Keep the opening detail first. Only the text that actually found a
    // place and the visible bodies constrain the new symbols.
    for (const want of own) symbol(want);
    for (const want of own)
      if (want.role === "chosen" || want.cloudOpening === "name")
        labelOwn(want);
    const usual = symbolSizes(narrow).small;
    const stars = own.filter((want) =>
      cloudZoom < 1
        ? want.cloudOpening && want.size && !symbols.has(want)
        : want.cloudOpening === "star",
    );
    const nearby = (want: Want) =>
      [...all.near([square(want, 48)])].filter(
        (other) => other !== want && isOwn(other),
      );
    const proposed = (want: Want) =>
      cloudSymbolSize(
        want,
        cloudZoom < 1 ? want.size : usual,
        cloudZoom,
        nearby(want).map((other) => ({
          x: other.x,
          y: other.y,
          radius: !symbols.has(other)
            ? cloudCore
            : other.role === "chosen"
              ? halfSymbol(true, narrow)
              : symbolBodyRadius(sizeOf(other)),
        })),
        labels.values(),
      );
    const grow = (want: Want, size: number) => {
      if (!size) return;
      symbols.add(want);
      grown.set(want.id, [size]);
      board.take([square(want, symbolBodyRadius(size))]);
    };
    for (const want of stars) if (want.cloudLeader) grow(want, proposed(want));
    const peers = new Map(
      stars
        .filter((want) => !symbols.has(want))
        .map((want) => [want, proposed(want)]),
    );
    for (const [want, size] of peers) {
      if (!size) continue;
      const competing = nearby(want).flatMap((other) => {
        const size = peers.get(other);
        return size ? [{ x: other.x, y: other.y, size }] : [];
      });
      grow(want, shareCloudRoom(want, size, competing));
    }
  } else {
    for (const want of lead) {
      if (!sure) symbol(want);
      if (want.cloudOpening !== "symbol") labelOwn(want);
    }
    // Neighbors before the rest: nothing pale stands on their names.
    for (const want of own.slice(lead.length)) symbol(want);
  }
  for (const want of own) if (want.cloudOpening !== "symbol") labelOwn(want);
  for (const want of own) if (want.cloudOpening === "symbol") labelOwn(want);
  const missing = own.filter(({ id, name }) => name && !labels.has(id));
  if (missing.length <= 8)
    for (const want of missing)
      board.trade(want, own, (want) => {
        labelOwn(want);
        return labels.has(want.id);
      });
  const steps = stepFigures(way, board);
  for (const want of others)
    if (symbol(want) && want.promised !== undefined) label(want);
  for (const want of others) label(want);
  return {
    symbols: new Set([...symbols].map(({ id }) => id)),
    shrunk: grown,
    steps,
  };
}

/** Whether a name leaves too little line between the endpoint tap areas. */
function blocksBareLine(box: Rect, { from, to }: Open) {
  const part = passage(from, to, box);
  if (!part) return false;
  const length = gap(from, to);
  // Model the existing 20px endpoint tap area; actual hit order is unchanged.
  const start = 20 / length;
  const end = 1 - start;
  const room = Math.max(
    Math.min(part[0], end) - start,
    end - Math.max(part[1], start),
  );
  // Prefer room for several whole pixels, not a fractional gap.
  return end > start && room * length < 3;
}

/**
 * The figures of a way, on their lines and clear of everything. They stay where
 * they stood, also while the picture moves. Only when one finds no place so, all
 * of them look for one anew.
 */
function stepFigures(way: readonly Open[], board: Board) {
  const { ground, measure, slots } = board;
  const length = ({ from, to }: Open) => gap(from, to);
  // Those with the least choice come first.
  const protectedFigures = ground.net?.compact?.protectedFigures;
  const tier = (line: Line) =>
    protectedFigures
      ? Number(protectedFigures.has(line.id)) * 2 +
        Number((line.share ?? -1) >= 5)
      : 0;
  const kept = (places: ReadonlyMap<Line, unknown>) =>
    [...places.keys()].filter((l) => protectedFigures?.has(l.id)).length;
  const material = (places: ReadonlyMap<Line, unknown>) =>
    protectedFigures
      ? [...places.keys()].filter((l) => (l.share ?? -1) >= 5).length
      : 0;
  const told = way
    .filter(({ line }) => line.value)
    .sort(
      (a, b) => tier(b.line) - tier(a.line) || byLength(length(a), length(b)),
    );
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
          (!protectedFigures || board.inside(box)) &&
          ![...places.values()].some((p) => overlaps(box, p.box)) &&
          !way.some((o) => o !== step && within(o.from, o.to, box)),
        slots?.get(line.id),
      );
      if (place) places.set(line, place);
    }
    return places;
  };
  let places = placed(told, ground.goal?.slots ?? slots);
  const retry = protectedFigures
    ? [3, 2, 1, 0].flatMap((level) =>
        told.filter((o) => tier(o.line) === level).reverse(),
      )
    : [...told].reverse();
  for (const order of [told, retry]) {
    if (places.size === told.length) break;
    const anew = placed(order);
    if (
      kept(anew) > kept(places) ||
      (kept(anew) === kept(places) &&
        (material(anew) > material(places) ||
          (material(anew) === material(places) && anew.size > places.size)))
    )
      places = anew;
  }
  const found: Figure[] = [];
  for (const [line, { t, box }] of places) {
    slots.set(line.id, t);
    board.take([box], true);
    if (board.inside(box)) found.push({ ...box, text: figureText(line), line });
  }
  return found;
}

/** The figures on the other lines, in the middle of the picture. */
function looseFigures(board: Board, protectedPoints: readonly Point[] = []) {
  const { ground, labels, measure } = board;
  const { net, open, screen, sparse } = ground;
  const found: Figure[] = [];
  if (!screen) return found;
  const { width, height, foot } = screen;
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
    if (gap(from, to) < (sparse ? 60 : 90)) continue;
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
      if (!board.free(box)) continue;
      if (protectedPoints.some((p) => overlaps(box, square(p, 3)))) continue;
      // Beside a line of the selection it would be taken for its share.
      if (own.some((o) => off({ x, y }, o.from, o.to) < w / 2)) continue;
      board.take([box]);
      found.push({ ...box, text: figureText(line), line });
      break;
    }
    if (!sparse && found.length >= 10) break;
  }
  return found;
}

/** Actual visible segment left after the union of the measured erasure
 * rectangles, rather than considering each rectangle in isolation. */
export function visibleStrokeLength(
  o: Open,
  visible: Rect,
  boxes: readonly Rect[],
) {
  const seen = passage(o.from, o.to, visible);
  if (!seen) return 0;
  const parts = boxes
    .flatMap((box) => {
      const hit = passage(o.from, o.to, box);
      if (!hit) return [];
      const a = Math.max(hit[0], seen[0]),
        b = Math.min(hit[1], seen[1]);
      return a < b ? [[a, b] as const] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  let end = seen[0],
    kept = 0;
  for (const [a, b] of parts) {
    if (a > end) kept += a - end;
    end = Math.max(end, b);
  }
  return (
    (kept + Math.max(0, seen[1] - end)) *
    Math.hypot(o.to.x - o.from.x, o.to.y - o.from.y)
  );
}

/** An own ray may receive a missing value on the line or a marker beside
 * its named neighbor. Re-use the Board with the finished frame's reservations;
 * a marker takes no symbol/name, existing figure or verified target. */
export function reserveCloudFigures(
  frame: Pick<
    Frame,
    | "screen"
    | "selection"
    | "active"
    | "shown"
    | "positions"
    | "lanes"
    | "items"
    | "symbols"
    | "labels"
    | "figures"
    | "headings"
    | "open"
  >,
  measure: Measure,
  requests: readonly {
    line: Line;
    label?: Label;
    along?: Open;
    text: string;
  }[],
  protectedTargets: readonly Point[],
  keepsTargets: (
    figures: readonly Figure[],
    allowWeakBackground: boolean,
  ) => boolean,
): Figure[] {
  const board = new Board(
    {
      screen: frame.screen,
      zoom: 1,
      sparse: false,
      open: frame.open,
      net: { way: false, figures: true },
    },
    { sides: new Map(), slots: new Map() },
    measure,
  );
  // Cloud names can still be deferred; preserve the real Board's bottom
  // hint clearance even if the current viewport happens not to need it.
  board.hint = hintHeight;
  for (const label of frame.labels.values()) board.take([label], true);
  for (const figure of frame.figures) board.take([figure], true);
  for (const heading of frame.headings ?? []) board.take([heading], true);
  for (const item of frame.items) {
    if (item.alpha < 0.2) continue;
    const own =
      item.id === frame.selection?.id || frame.selection?.members.has(item.id);
    const radius = frame.symbols.has(item)
      ? Math.max(
          item.size / 2,
          own
            ? halfSymbol(item.id === frame.selection?.id, frame.screen.narrow)
            : 0,
        )
      : 0;
    board.take([square(item, Math.max(radius, own ? 9 : 3))]);
  }
  const visible = {
    left: 0,
    top: 0,
    right: frame.screen.width,
    bottom: frame.screen.height - frame.screen.foot,
  };
  // Every recorded stroke the Painter can actually draw, also the pale
  // background strokes that don't have an advertised target in this frame.
  const drawn = [...frame.open];
  const known = new Set(drawn.map((o) => o.line));
  for (const line of frame.shown.recorded) {
    if (
      known.has(line) ||
      (frame.active && frame.selection && isOwn(line, frame.selection))
    )
      continue;
    const [from, to] = ends(line, frame);
    if (passage(from, to, visible)) drawn.push({ line, from, to, own: false });
  }
  const erased: Rect[] = [
    ...frame.labels.values(),
    ...frame.figures,
    ...(frame.headings ?? []),
  ];
  const figures: Figure[] = [];
  for (const { line, label, along, text } of requests) {
    const w = measure.row({ text }) + 6,
      h = 14,
      space = 3;
    const at = (x: number, y: number): Rect => ({
      left: x - w / 2,
      right: x + w / 2,
      top: y - h / 2,
      bottom: y + h / 2,
    });
    const options = along
      ? [0.5, 0.4, 0.6, 0.3, 0.7].map((t) =>
          at(
            mix(along.from.x, along.to.x, t),
            mix(along.from.y, along.to.y, t),
          ),
        )
      : [];
    const mid = label && center(label);
    if (label && mid)
      options.push(
        at(mid.x, label.bottom + space + h / 2),
        at(mid.x, label.top - space - h / 2),
        at(label.right + space + w / 2, mid.y),
        at(label.left - space - w / 2, mid.y),
        // Just as with a row above/below, use the actual first/last visual
        // name row on either side. Centering alone can cover an existing
        // neighboring line target in the middle of a multi-row name.
        at(label.right + space + w / 2, label.top + h / 2),
        at(label.right + space + w / 2, label.bottom - h / 2),
        at(label.left - space - w / 2, label.top + h / 2),
        at(label.left - space - w / 2, label.bottom - h / 2),
        at(label.left + w / 2, label.bottom + space + h / 2),
        at(label.right - w / 2, label.bottom + space + h / 2),
        at(label.left + w / 2, label.top - space - h / 2),
        at(label.right - w / 2, label.top - space - h / 2),
      );
    const possible: { box: Rect; affected: number; crossings: number }[] = [];
    for (const box of options) {
      if (!board.inside(box) || !board.free(box)) continue;
      let count = 0;
      for (const o of drawn) {
        if (!passage(o.from, o.to, box)) continue;
        // Consider the union of actual existing erasures and ALL proposed
        // markers. Never newly erase the entire visible part of an own or
        // background stroke, even if each marker alone would leave a sliver.
        if (
          visibleStrokeLength(o, visible, erased) > 1e-6 &&
          visibleStrokeLength(o, visible, [...erased, ...figures, box]) <= 1e-6
        ) {
          count = Infinity;
          break;
        }
        count++;
      }
      if (Number.isFinite(count))
        possible.push({
          box,
          affected: protectedTargets.filter((p) => overlaps(box, square(p, 2)))
            .length,
          crossings: count,
        });
    }
    // A formerly verified transparent bare affordance is not painted text.
    // Prefer not touching its existing center; otherwise only accept a real
    // tentative marker if the caller actually remeasures all protected IDs
    // with the same hit oracle. Never take away a previously valid target.
    possible.sort(
      (a, b) => a.affected - b.affected || a.crossings - b.crossings,
    );
    // First keep every existing real target as before, including the
    // formerly fragile background points. Only if none of these placements
    // works may a still-exact previously fragile unrelated bare target move.
    let chosen: Figure | undefined;
    for (const allowWeakBackground of [false, true]) {
      for (const { box } of possible) {
        const figure: Figure = { ...box, text, line, marker: true };
        if (!keepsTargets([...figures, figure], allowWeakBackground)) continue;
        chosen = figure;
        break;
      }
      if (chosen) break;
    }
    if (chosen) {
      board.take([chosen], true);
      figures.push(chosen);
    }
  }
  return figures;
}
