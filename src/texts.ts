// The one place that gives out room for names and figures. Whoever puts a
// picture together tells who wants a name and how much that matters; whether
// and where there is room is settled here. Where texts stood before goes in and
// where they stand now comes out: nothing is kept in between. The plan of the sky
// asks here as well, before there is any picture, so what it promises holds.
import { spots } from "./closeup.ts";
import {
  hintHeight,
  ends,
  isOwn,
  type Figure,
  type Frame,
  type Label,
  type Heading,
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
  pointRoom,
  roomUnder,
  symbolFrom,
  symbolFull,
} from "./sizes.ts";
import { figurePlace, within } from "./way-layout.ts";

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
    /** Whether it wants a name at all. */
    name: boolean;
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
  /** The open sky is close enough that its plan promises every name. */
  nearSky?: boolean;
  /** At rest, a documented compact label may rescue a still missing full name. */
  compactSky?: boolean;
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
    /** Measured dense-way intermediate stars, clear of unrelated strokes. */
    lineStars?: ReadonlySet<string>;
    denseWay?: Readonly<{
      protectedFigures: ReadonlySet<string>;
      opening: boolean;
    }>;
    /** Other lines tell their figures as well. */
    figures: boolean;
  }>;
  /** A dense sky gradually unfolds into its selected net. Both requests
   * refer to the same current points, not positions from different frames. */
  unfolding?: Readonly<{ sky: readonly Want[]; part: number }>;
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

export type CompactCandidate = Readonly<{ id: string; label: Label }>;

export type Placed = Readonly<{
  /** Original Board for the final actual-frame guard, only on a tangent proposal. */
  tangentBaseline?: Placed;
  /** Who has its symbol. */
  symbols: ReadonlySet<string>;
  /** Intermediate stars whose point room is reserved for a foreign stroke. */
  lineStarReservations?: ReadonlySet<string>;
  /** How large the symbols still are that make room for a name, here and `also`. */
  shrunk: ReadonlyMap<string, readonly number[]>;
  /** Actual diameters in the unfolding picture, between the two plans. */
  unfoldingSizes?: ReadonlyMap<string, number>;
  /** The names by institution. */
  labels: ReadonlyMap<string, Label>;
  /** Rare alternatives, still to be checked against the actual tap targets. */
  compactCandidates?: readonly CompactCandidate[];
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
/** So much stays free at the edge of the picture. */
const margin = 2;
/** How wide the name of a neighbor may get where there is room. */
const wideName = 150;
/** Last-resort widths for the full selected name (not a way station). */
const focusWidths = [nameWidth, 72, 56, 40];
/** Further out than this many times the whole sky, names don't keep sides. */
export const keepsSides = 1.1;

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
  const lineStars = ground.net?.lineStars;
  if (!ground.net?.way || !lineStars?.size)
    return placeOnBoard(wants, ground, memory, measure);

  // The unchanged Board is the preservation oracle, not the set of geometric
  // candidates. A named or already-star station is never intentionally deferred.
  const baseline = placeOnBoard(
    wants,
    { ...ground, net: { ...ground.net, lineStars: undefined } },
    memory,
    measure,
  );
  const eligible = new Set(
    [...lineStars].filter(
      (id) => baseline.symbols.has(id) && !baseline.labels.has(id),
    ),
  );
  if (!eligible.size) return baseline;
  const candidate = placeOnBoard(
    wants,
    { ...ground, net: { ...ground.net, lineStars: eligible } },
    memory,
    measure,
  );
  if (!candidate.lineStarReservations?.size) return baseline;
  const sameBox = (a: Rect, b: Rect) =>
    a.left === b.left &&
    a.right === b.right &&
    a.top === b.top &&
    a.bottom === b.bottom;
  for (const [id, old] of baseline.labels) {
    const next = candidate.labels.get(id);
    if (
      !next ||
      !sameBox(old, next) ||
      old.align !== next.align ||
      old.lines.length !== next.lines.length ||
      old.lines.some((line, i) => line !== next.lines[i]) ||
      old.rows.length !== next.rows.length ||
      old.rows.some(
        (row, i) =>
          row.text !== next.rows[i].text || row.line !== next.rows[i].line,
      )
    )
      return baseline;
  }
  for (const old of baseline.figures) {
    const next = candidate.figures.find(({ line }) => line === old.line);
    if (!next || !sameBox(old, next) || old.text !== next.text) return baseline;
  }
  for (const id of baseline.symbols)
    if (!candidate.symbols.has(id) && !candidate.lineStarReservations.has(id))
      return baseline;
  return { ...candidate, tangentBaseline: baseline };
}

function placeOnBoard(
  wants: readonly Want[],
  ground: Ground,
  memory: Memory,
  measure: Measure,
): Placed {
  const board = new Board(ground, memory, measure);
  const given = ground.unfolding
    ? unfolding(wants, board)
    : (ground.net ? aroundSelection : inSky)(wants, board);
  const { labels, sides, slots } = board;
  const { steps, ...stars } = given;
  const loose = looseFigures(board);
  const fallback = ownFigures(wants, board, [...steps, ...loose]);
  lateNeighborName(wants, board, stars.symbols, [
    ...steps,
    ...loose,
    ...fallback,
  ]);
  lateSkyNames(wants, board, stars.symbols);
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
              ? halfSymbol(true, ground.screen!.narrow)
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
  const names = [...labels.values(), ...steps, ...fallback, ...headings];
  const figures = [...steps, ...loose, ...fallback];
  const compactCandidates = lateCompactNames(wants, board, stars.symbols);
  return {
    ...stars,
    labels,
    figures,
    ...(headings.length && { headings }),
    names,
    memory: { sides, slots },
    ...(compactCandidates?.length ? { compactCandidates } : {}),
  };
}

/** Rescue a still missing numeric neighbor on a narrow screen without moving
 * symbols or taking away any name, figure or line already given room. */
function lateNeighborName(
  wants: readonly Want[],
  board: Board,
  symbols: ReadonlySet<string>,
  figures: readonly Figure[],
) {
  const { ground, labels, measure, sides } = board;
  if (
    !ground.screen?.narrow ||
    !ground.net ||
    ground.net.way ||
    ground.unfolding ||
    ground.growing
  )
    return;
  const written = new Set([
    ...figures.map(({ line }) => line),
    ...[...labels.values()].flatMap(({ rows }) => rows.map(({ line }) => line)),
  ]);
  const own = new Set(
    ground.open.filter(({ own }) => own).map(({ line }) => line),
  );
  // One bounded attempt for the highest ranked omitted numeric neighbor.
  const want = wants.find((want) => {
    const line = want.rows[0]?.line;
    return (
      want.role === "neighbor" &&
      want.name &&
      symbols.has(want.id) &&
      !labels.has(want.id) &&
      want.rows.length === 1 &&
      line &&
      line.share !== null &&
      line.value &&
      own.has(line) &&
      touches(line, want.id) &&
      !written.has(line) &&
      measure.block(want.id, want.rows).lines.length === 1
    );
  });
  if (!want) return;
  const usual = measure.block(want.id, want.rows);
  const order = [
    ...new Set([...board.order(want, true), 8, 9, 10, 11, 12, 13, 14, 15]),
  ];
  for (const wrap of focusWidths.slice(1)) {
    const block = measure.block(want.id, want.rows, wrap);
    if (block.lines.length <= 1 || block.width >= usual.width) continue;
    const at = labelAt(want, halfSymbol(false, ground.screen.narrow), block);
    for (const side of order) {
      const box = at(side);
      if (!board.inside(box) || !board.free(box)) continue;
      if (
        wants.some((other) => other !== want && overlaps(box, square(other, 9)))
      )
        continue;
      if (
        ground.open.some(
          ({ line, from, to }) =>
            !touches(line, want.id) && crosses(from, to, box),
        )
      )
        continue;
      const prior = sides.get(want.id);
      board.write(want, side, [box]);
      if (prior === undefined) sides.delete(want.id);
      else sides.set(want.id, prior);
      return;
    }
  }
}

/** After every existing name, symbol and figure has its room, rescue a tall
 * full name whose promised side falls past the edge. Never displace anything. */
function lateSkyNames(
  wants: readonly Want[],
  board: Board,
  symbols: ReadonlySet<string>,
) {
  const { ground, measure } = board;
  if (
    !ground.nearSky ||
    !ground.screen ||
    ground.growing ||
    ground.net ||
    ground.unfolding ||
    ground.sparse
  )
    return;
  for (const want of wants) {
    if (
      !want.name ||
      want.role ||
      want.promised === undefined ||
      !symbols.has(want.id) ||
      board.labels.has(want.id)
    )
      continue;
    if (measure.block(want.id, want.rows).height < 84) continue;
    const sides = [
      ...new Set([...board.order(want, true), 8, 9, 10, 11, 12, 13, 14, 15]),
    ];
    const prior = board.sides.get(want.id);
    let found = false;
    for (const wrap of [nameWidth, 106, 120, 138, 150]) {
      const at = labelAt(
        want,
        want.size / 2,
        measure.block(want.id, want.rows, wrap),
      );
      for (const side of sides) {
        const box = at(side);
        if (!board.inside(box) || !board.free(box)) continue;
        if (
          wants.some(
            (other) => other !== want && overlaps(box, square(other, 9)),
          )
        )
          continue;
        if (
          ground.open.some(
            ({ line, from, to }) =>
              !touches(line, want.id) && crosses(from, to, box),
          )
        )
          continue;
        board.write(want, side, [box]);
        // A temporary viewport rescue should not move the ordinary promised name on a later frame.
        if (prior === undefined) board.sides.delete(want.id);
        else board.sides.set(want.id, prior);
        found = true;
        break;
      }
      if (found) break;
    }
  }
}

/** Only after every full-name attempt. Keep the board untouched until the
 * actual frame has proved that adding one candidate preserves its tap targets. */
function lateCompactNames(
  wants: readonly Want[],
  board: Board,
  symbols: ReadonlySet<string>,
): CompactCandidate[] | undefined {
  const { ground, measure } = board;
  if (
    !measure.compactBlock ||
    !ground.compactSky ||
    !ground.nearSky ||
    !ground.screen ||
    ground.growing ||
    ground.net ||
    ground.unfolding ||
    ground.sparse
  )
    return;
  for (const want of wants) {
    if (
      !want.name ||
      want.role ||
      want.promised === undefined ||
      !symbols.has(want.id) ||
      want.rows.some(({ line }) => line) ||
      board.labels.has(want.id)
    )
      continue;
    if (
      !measure.compactBlock(want.id, want.rows) ||
      measure.block(want.id, want.rows).height < 84
    )
      continue;
    const sides = [
      ...new Set([...board.order(want, true), 8, 9, 10, 11, 12, 13, 14, 15]),
    ];
    const candidates: CompactCandidate[] = [];
    const seen = new Set<string>();
    for (const wrap of [nameWidth, 106, 120, 138, 150]) {
      const block = measure.compactBlock(want.id, want.rows, wrap)!;
      const at = labelAt(want, want.size / 2, block);
      for (const side of sides) {
        const box = at(side);
        const key = JSON.stringify(box);
        if (seen.has(key)) continue;
        seen.add(key);
        if (
          !board.inside(box) ||
          !board.free(box) ||
          wants.some(
            (other) => other !== want && overlaps(box, square(other, 9)),
          )
        )
          continue;
        // A foreign tap must not be captured even just beside its stroke.
        const room = {
          left: box.left - 14,
          top: box.top - 14,
          right: box.right + 14,
          bottom: box.bottom + 14,
        };
        if (
          ground.open.some(
            ({ line, from, to }) =>
              !touches(line, want.id) && crosses(from, to, room),
          )
        )
          continue;
        candidates.push({ id: want.id, label: box });
        if (candidates.length === 8) return candidates;
      }
    }
    if (candidates.length) return candidates;
  }
}

type Given = {
  symbols: Set<string>;
  lineStarReservations?: Set<string>;
  shrunk: Map<string, number[]>;
  unfoldingSizes?: Map<string, number>;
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
    const found = new Set<T>();
    for (const cell of cellsOf(room))
      for (const { of } of this.cells.get(cell) ?? []) found.add(of);
    return found;
  }
  /** Whether a candidate from the neighboring cells meets a pure test. */
  someNear(room: Room, test: (of: T) => boolean) {
    for (const cell of cellsOf(room))
      for (const { of } of this.cells.get(cell) ?? [])
        if (test(of)) return true;
    return false;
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

/** Possible name rooms for the chosen point at the center of a net. The
 * layout may make a place free, but only placeTexts decides where it stands. */
export function focusRooms(
  id: string,
  measure: Measure,
  narrow: boolean,
): Rect[] {
  const radius = halfSymbol(true, narrow);
  return focusWidths.flatMap((width) => {
    const at = labelAt({ x: 0, y: 0 }, radius, measure.block(id, [], width));
    return Array.from({ length: 16 }, (_, side) => at(side));
  });
}

/**
 * The open sky: first the names that are promised, then whoever has room, the
 * important first. No name covers another, a symbol or one of the largest stars.
 */
function inSky(all: readonly Want[], board: Board): Given {
  const { ground, measure } = board;
  // Most are mere stars, without a name and in nobody's way.
  const wants = all.filter(
    ({ size, also, degree, role }) =>
      Math.max(size, also?.size ?? 0) > symbolFrom ||
      degree >= starNamed ||
      role === "left",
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
    // It was just the selection, so others make room for its name.
    const over = ground.growing || want.role === "left";
    let best: { side: number; room: Label[]; hidden: Want[] } | undefined;
    const keepChosen = !ground.sparse && want.role === "left";
    const widths = keepChosen ? focusWidths : [nameWidth];
    if (keepChosen)
      for (let side = 8; side < 16; side++)
        if (!order.includes(side)) order.push(side);
    // Only the chosen name may make the largest stars give way, and
    // only after every ordinary room has failed. Their centers remain hit
    // targets; the temporary symbol size is still bounded by real room.
    for (const firstOfAll of keepChosen ? [false, true] : [false]) {
      for (const width of widths) {
        const block = measure.block(want.id, want.rows, width);
        const labelOf = sizes
          .get(want)!
          .map((size, i) =>
            labelAt(at(want, i), Math.max(star, size / 2), block),
          );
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
            (!firstOfAll &&
              least(other) &&
              meet(
                room,
                room.map((_, i) => square(at(other, i), hubStar)),
              ));
          if (hidden.some(firm)) continue;
          if (best && hidden.length) continue;
          best = { side, room, hidden };
          if (!hidden.length) break;
        }
        if (best) break;
      }
      if (best) break;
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
  // What was just the selection keeps its name, whatever is promised there.
  const last = wants.filter(({ role }) => role === "left");
  const free: Want[] = [];
  for (const want of new Set([...last, ...wants])) {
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
      if (board.spare <= 0 || want.degree < starNamed) continue;
      if (board.hides(want)) continue;
    }
    if (place(want)) {
      if (!symbol) board.spare--;
    } else if (hubs.has(want) && !board.trade(want, free, place))
      // The plan leaves a star where there is no room for its name.
      if (ground.growing) shrink(want, [symbolFrom, Infinity]);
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
 * Between the sky and its unfolded net, keep one board of rooms. Both endpoint
 * plans are computed by this module at the current positions. Diameters move
 * continuously between the plans. Names take the new plan at staggered points
 * of the movement, only if they fit among the actual symbols and each other.
 * This avoids switching the complete set of symbols/names at the onset of the
 * movement, when the geometry is still that of the sky.
 */
function unfolding(wants: readonly Want[], board: Board): Given {
  const { ground, measure } = board;
  const { sky, part } = ground.unfolding!;
  const from = new Board(
    { ...ground, net: undefined, unfolding: undefined },
    {
      sides: board.sides,
      slots: board.slots,
    },
    measure,
  );
  const to = new Board(
    { ...ground, unfolding: undefined },
    {
      sides: board.sides,
      slots: board.slots,
    },
    measure,
  );
  const a = inSky(sky, from);
  const b = aroundSelection(wants, to);
  const old = new Map(sky.map((want) => [want.id, want]));
  const sizeOf = new Map(
    wants.map((want) => {
      const start = a.shrunk.get(want.id)?.[0] ?? old.get(want.id)!.size;
      return [
        want.id,
        mix(start, b.symbols.has(want.id) ? want.size : 0, part),
      ];
    }),
  );
  // Both endpoint plans have room. If the interpolation encounters a close
  // pair, both diameters give way continuously and symmetrically.
  const places = new Places<Want>();
  // Only fully grown symbols can limit another diameter. Stars below
  // that threshold neither affect another symbol nor shrink in this pass.
  for (const want of wants)
    if (sizeOf.get(want.id)! >= symbolFull) places.add([square(want, 0)], want);
  const sizes = new Map<string, number>();
  for (const want of wants) {
    const size = sizeOf.get(want.id)!;
    let ratio = 1;
    if (size >= symbolFull)
      for (const other of places.near([square(want, 48)])) {
        if (other === want) continue;
        const sum = size + sizeOf.get(other.id)!;
        ratio = Math.min(ratio, (2 * gap(want, other)) / sum);
      }
    sizes.set(want.id, size * ratio);
  }
  const symbols = new Set<string>();
  for (const want of wants) {
    const size = sizes.get(want.id)!;
    if (size >= symbolFull) symbols.add(want.id);
  }
  // Store symbol rooms separately because a diagonal name may reach into
  // the corner of its own symbol, never another one's.
  const signs = new Places<string>();
  for (const want of wants) {
    const size = sizes.get(want.id)!;
    // From the middle of the unfolding, pale points no longer shine through
    // names (Painter); they no longer reserve a sky-only hub radius.
    const radius = Math.max(
      want.degree >= hubDegree ? hubStar * Math.max(0, 1 - 2 * part) : 0,
      size > symbolFrom ? size / 2 : 0,
    );
    if (radius) signs.add([square(want, radius)], want.id);
  }
  // A neighbor may still be a star, but its point is already a target.
  // Reserve the same room as aroundSelection, independently of diameter.
  const own = wants.filter(
    ({ role }) => role === "chosen" || role === "neighbor",
  );
  const ownPoints = new Places<string>();
  for (const want of own) ownPoints.add([square(want, 9)], want.id);
  const fromOrder = new Map(
    [...new Set([...from.labels.keys(), ...sky.map((w) => w.id)])].map(
      (id, i) => [id, i],
    ),
  );
  const toOrder = new Map(
    [...new Set([...to.labels.keys(), ...wants.map((w) => w.id)])].map(
      (id, i) => [id, i],
    ),
  );
  const order = [...wants].sort(
    (a, b) =>
      (a.role === "chosen"
        ? -1
        : mix(fromOrder.get(a.id)!, toOrder.get(a.id)!, part)) -
      (b.role === "chosen"
        ? -1
        : mix(fromOrder.get(b.id)!, toOrder.get(b.id)!, part)),
  );
  // Introduce changes from the important institutions outward, distributing
  // only the names whose endpoint plans differ over this movement.
  const changed = wants.filter(({ id }) => {
    const a = from.labels.get(id),
      b = to.labels.get(id);
    return (
      !!a !== !!b ||
      (a &&
        b &&
        (from.sides.get(id) !== to.sides.get(id) ||
          a.lines.join("\n") !== b.lines.join("\n") ||
          a.rows.map((r) => r.text).join("\n") !==
            b.rows.map((r) => r.text).join("\n")))
    );
  });
  const switchAt = new Map(
    changed.map(({ id }, i) => [id, (i + 1) / (changed.length + 1)]),
  );
  board.hint = part >= 0.5 ? to.hint : from.hint;
  const way = ground.net!.way ? ground.open.filter((o) => o.own) : [];
  for (const want of order) {
    const first = part >= (switchAt.get(want.id) ?? 0.5) ? to : from;
    const other = first === to ? from : to;
    if (!first.labels.has(want.id) && want.role !== "chosen") continue;
    const size = sizes.get(want.id)!;
    const radius =
      Math.max(star, size / 2) + (want.role === "chosen" ? 4 * part : 0);
    for (const plan of [first, other]) {
      const label = plan.labels.get(want.id),
        side = plan.sides.get(want.id);
      if (!label || side === undefined) continue;
      // Use the chosen plan's actual body (including rows and line breaks);
      // only the changing radius moves it away from its own point.
      const box = labelAt(want, radius, {
        lines: label.lines,
        rows: label.rows,
        width: label.right - label.left,
        height: label.bottom - label.top,
      })(side);
      // The sky plan has no line rows. A plain name cannot intercept a
      // center hit (touch.hit tests centers first), and its already assigned
      // sky room must not disappear as the net begins to unfold. Rooms
      // taken from the net, however, reserve every own point as usual.
      const reserveOwn = plan === to || label.rows.some(({ line }) => line);
      const clearsOwn = (room: Label) =>
        !reserveOwn || !ownPoints.cover([room], (id) => id !== want.id);
      const fitsRoom = (room: Label, atSide = side) =>
        board.inside(room) &&
        board.free(room) &&
        !signs.cover([room], (id) => id !== want.id) &&
        !way.some(
          ({ line, from, to }) =>
            (atSide !== want.first || !touches(line, want.id)) &&
            crosses(from, to, room),
        );
      const fits = (room: Label, atSide = side) =>
        fitsRoom(room, atSide) && clearsOwn(room);
      const apart = Math.hypot(
        Math.max(label.left - want.x, 0, want.x - label.right),
        Math.max(label.top - want.y, 0, want.y - label.bottom),
      );
      let room = fits(box)
        ? box
        : apart >= radius && fits(label)
          ? label
          : undefined;
      let atSide = side;
      // Do not lose a name merely because the interpolated room is now
      // blocked by an own point; try the ordinary legal sides first.
      if (
        !room &&
        !ground.net!.way &&
        ((fitsRoom(box) && !clearsOwn(box)) ||
          (apart >= radius && fitsRoom(label) && !clearsOwn(label)))
      ) {
        const at = labelAt(want, radius, {
          lines: label.lines,
          rows: label.rows,
          width: label.right - label.left,
          height: label.bottom - label.top,
        });
        for (const trySide of board.order(want, true)) {
          const tryRoom = at(trySide);
          if (!fits(tryRoom, trySide)) continue;
          room = tryRoom;
          atSide = trySide;
          break;
        }
      }
      if (!room && want.role === "chosen" && !ground.net!.way) {
        for (const width of focusWidths) {
          const at = labelAt(
            want,
            radius,
            measure.block(want.id, label.rows, width),
          );
          for (const trySide of [
            ...new Set([
              side,
              ...board.order(want, true),
              ...Array.from({ length: 16 }, (_, i) => i),
            ]),
          ]) {
            const tryRoom = at(trySide);
            if (fits(tryRoom, trySide)) {
              room = tryRoom;
              atSide = trySide;
              break;
            }
          }
          if (room) break;
        }
      }
      if (!room) continue;
      board.write(want, atSide, [room]);
      if (!symbols.has(want.id)) board.take([square(want, star)]);
      break;
    }
  }
  for (const want of wants) {
    const size = sizes.get(want.id)!;
    if (size > symbolFrom) board.take([square(want, size / 2)]);
  }
  // A line figure, whether on the way or outside it, must not take a target.
  for (const want of own) board.take([square(want, 9)]);
  return {
    symbols,
    shrunk: new Map(),
    unfoldingSizes: sizes,
    steps: stepFigures(way, board),
  };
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
  const lineStars = ground.net!.way && ground.net!.lineStars;
  const deferred = lineStars ? new Set<Want>() : undefined;
  if (ground.net!.denseWay?.opening)
    for (const want of own)
      if (!want.size) board.take([square(want, pointRoom)]);
  // Where some go without a name, a line below says so.
  if (own.some(({ promised }) => promised === undefined))
    board.hint = hintHeight;

  const all = new Places<Want>();
  for (const want of wants) all.add([square(want, 0)], want);
  const symbols = new Set<Want>();
  const symbol = (want: Want) => {
    if (!want.size) return false;
    // No test reaches further than this; both ask the same static index.
    const nearby = [square(want, 48)];
    // The selection is larger than the others.
    if (
      all.someNear(
        nearby,
        (other) =>
          other !== want &&
          symbols.has(other) &&
          gap(want, other) <
            Math.max(want.size + 2, (other.size + want.size) / 2),
      )
    )
      return false;
    const box = square(want, want.size / 2);
    if (taken.cover([box], ({ text }) => text)) return false;
    // A star needs room around it. A neighbor of the selection only needs it
    // among symbols, as does the one that is in the middle.
    if (
      !isOwn(want) &&
      want.role !== "middle" &&
      all.someNear(
        nearby,
        (other) =>
          other !== want &&
          other.alpha >= want.alpha &&
          gap(want, other) < want.size * 0.72,
      )
    )
      return false;
    if (lineStars && deferred && lineStars.has(want.id)) {
      deferred.add(want);
      return false;
    }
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
    if (!want.name || labels.has(id) || deferred?.has(want)) return;
    const own = isOwn(want);
    const symbol = symbols.has(want);
    /** Beside its symbol, room was made for its name. */
    const paired = !own && symbol && promised !== undefined;
    if (!own && !paired && role !== "middle" && role !== "share") {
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
    // The chosen name is the one name the reader must see. Near an edge or
    // in a dense net, its usual sides may all be blocked. Use the same
    // intermediate positions its neighbors already have, after its usual
    // choices. Way stations keep their measured sides.
    if (role === "chosen" && !ground.net!.way)
      for (let side = 8; side < 16; side++)
        if (!order.includes(side)) order.push(side);
    const avoid = leave();
    const wide = role === "neighbor" && !narrow && first === undefined;
    const widths = wide ? [wideName, nameWidth] : [nameWidth];
    // In a dense ring the focus may still fit in a longer, narrower body.
    // Try that only if its normal body had no place, and remeasure the full
    // name with the same word breaks as everywhere else.
    if (role === "chosen" && !ground.net!.way)
      widths.push(...focusWidths.slice(1));
    for (const wrap of widths) {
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
        board.write(want, side, [box]);
        if (!symbol) board.take([square(want, star)]);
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
  const points = own.map((want) => ({ want, box: square(want, pointRoom) }));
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
  const missing = own.filter(
    (want) => want.name && !labels.has(want.id) && !deferred?.has(want),
  );
  if (missing.length <= 8)
    for (const want of missing)
      board.trade(want, own, (want) => {
        labelOwn(want);
        return labels.has(want.id);
      });
  // The actual point must stay visible and tappable when figures take room.
  // Its previously absent optional name waits until a full glyph can stand;
  // other names already left existing point room. Never reserve a full glyph.
  if (deferred)
    for (const want of deferred) board.take([square(want, pointRoom)]);
  const steps = stepFigures(way, board);
  for (const want of others)
    if (symbol(want) && want.promised !== undefined) label(want);
  for (const want of others) label(want);
  return {
    symbols: new Set([...symbols].map(({ id }) => id)),
    ...(deferred &&
      deferred.size && {
        lineStarReservations: new Set([...deferred].map(({ id }) => id)),
      }),
    shrunk: new Map(),
    steps,
  };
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
  const told = way
    .filter(({ line }) => line.value)
    .sort((a, b) => {
      const protectedFigures = ground.net?.denseWay?.protectedFigures;
      return (
        Number(!!protectedFigures?.has(b.line.id)) -
          Number(!!protectedFigures?.has(a.line.id)) ||
        byLength(length(a), length(b))
      );
    });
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
  const protectedFigures = ground.net?.denseWay?.protectedFigures;
  const retry = protectedFigures
    ? [
        ...told.filter((o) => protectedFigures.has(o.line.id)).reverse(),
        ...told.filter((o) => !protectedFigures.has(o.line.id)).reverse(),
      ]
    : [...told].reverse();
  const kept = (p: ReadonlyMap<Line, unknown>) =>
    [...p.keys()].filter((l) => protectedFigures?.has(l.id)).length;
  for (const order of [told, retry]) {
    if (places.size === told.length) break;
    const anew = placed(order);
    if (
      kept(anew) > kept(places) ||
      (kept(anew) === kept(places) && anew.size > places.size)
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
function looseFigures(board: Board) {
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

/**
 * A neighbor's number usually stands under its name. If that whole body could
 * not find room, try the line itself without taking any previously given room.
 * The still unnamed neighbor keeps its point and the hint below the picture.
 */
function ownFigures(
  wants: readonly Want[],
  board: Board,
  given: readonly Figure[],
) {
  const { ground, labels, measure } = board;
  if (!ground.net || ground.net.way) return [];
  const { open } = ground;
  const written = new Set([
    ...given.map(({ line }) => line),
    ...[...labels.values()].flatMap(({ rows }) => rows.map(({ line }) => line)),
  ]);
  // Only a figure requested under an actual neighbor's name can fall back
  // onto its line. An open own line alone does not request a figure here.
  const requested = new Set(
    wants
      .filter(({ role, name }) => role === "neighbor" && name)
      .flatMap(({ rows }) => rows.map(({ line }) => line)),
  );
  const points = wants
    .filter(({ role }) => role === "chosen" || role === "neighbor")
    .map((want) => square(want, 9));
  const found: Figure[] = [];
  for (const step of open) {
    const { line, own, from, to } = step;
    // A nonnumeric status can stay in its original row, but does not need
    // an extra inline label that interrupts an otherwise visible own line.
    if (
      !own ||
      line.share === null ||
      !line.value ||
      !requested.has(line) ||
      written.has(line)
    )
      continue;
    const place = figurePlace(
      from,
      to,
      figureWidth(line, measure),
      (box) =>
        board.inside(box) &&
        board.free(box) &&
        !points.some((point) => overlaps(point, box)) &&
        !open.some(
          (other) => other !== step && within(other.from, other.to, box),
        ),
    );
    if (!place) continue;
    board.take([place.box], true);
    written.add(line);
    found.push({ ...place.box, text: figureText(line), line });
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

/** An otherwise untappable own ray may receive an actual measured
 * relationship-kind row beside its named, opened neighbor. Re-use the
 * ordinary Board's room oracle with the real finished frame's reservations;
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
  requests: readonly { line: Line; label: Label; text: string }[],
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
  for (const { line, label, text } of requests) {
    const w = measure.row({ text }) + 6,
      h = 14,
      mid = center(label),
      space = 3;
    const at = (x: number, y: number): Rect => ({
      left: x - w / 2,
      right: x + w / 2,
      top: y - h / 2,
      bottom: y + h / 2,
    });
    const options = [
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
    ];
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
