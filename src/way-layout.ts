// Wo die Institutionen, Namen, Linien und Prozentzahlen eines Wegs stehen
// (#116), alles in Pixeln ab der linken oberen Ecke. Die Institutionen stehen
// in Stufen, die obere vor allen, an denen sie beteiligt ist. Blöcke aus Symbol
// und Name stehen nur in den Stufen, Linien wechseln die Höhe nur dazwischen:
// So kreuzt keine Linie einen Namen. Gemessen wird mit `measure`, damit die
// Rechnung ohne Browser prüfbar ist.
import type { Point } from "./layout.ts";

export type WayBox = Point & { width: number; height: number };
export type Measure = (text: string, size: number) => number;
export type Direction = "down" | "right";
export type WayName = WayBox & {
  lines: string[];
  align: "left" | "center" | "right";
};
export type WayLine = {
  from: string;
  to: string;
  points: Point[];
  /** Where the figure stands, or else where the line is tapped. */
  figure?: WayBox;
  target?: WayBox;
};
export type WayLayout = {
  direction: Direction;
  /** Whether all is in the picture. If not, it is moved and zoomed. */
  fits: boolean;
  width: number;
  height: number;
  /** The size of a symbol. */
  symbol: number;
  symbols: Map<string, Point>;
  names: Map<string, WayName>;
  lines: WayLine[];
};
type Node = { id: string; name: string };
type Edge = { from: string; to: string; figure?: string };
type Area = { width: number; height: number };

/** Sizes as on the map where many institutions stand close, see style.css. */
export const wayMetrics = (width: number) =>
  width <= 880
    ? { symbol: 36, font: 12, line: 14, figureFont: 11, figure: 16 }
    : { symbol: 44, font: 14, line: 17, figureFont: 12, figure: 17 };
type Metrics = ReturnType<typeof wayMetrics>;

/** A generous estimate of the width of a text in the font of the atlas. */
export const estimateWidth: Measure = (text, size) =>
  [...text].reduce(
    (sum, c) =>
      sum +
      (/[ .,:;'|!()ijlIft\-/]/.test(c)
        ? 0.42
        : /[mwMW%]/.test(c)
          ? 0.95
          : /\p{Lu}/u.test(c)
            ? 0.74
            : 0.61),
    0,
  ) * size;

/** Where the parts of long compounds meet. */
const joints =
  /(?<=Sparkassen|Landes|Beteiligungs|Regional|verbands|Versicherungs|Sicherungs|Kapital|Vermögens|Gebäude|Lebens|Universitäts|Münchhausen|Wirtschafts|Nordwest|Kyffhäuser|Erzgebirgs|Burgenland|Mittel|Nieder|Grubenhagen|Guderhand|Immobilien|Bürgschafts|Kreis|Stadt|Salzland|Ostsee|Braunschweig|Mecklenburg)(?=\p{L}{4})/u;

/** The name in lines of at most `width`, or nothing if a part is wider. */
function wrap(name: string, width: number, size: number, measure: Measure) {
  const lines: string[] = [];
  let line = "";
  for (const [i, word] of name.split(" ").entries()) {
    const spaced = i ? " " : "";
    if (measure(line + spaced + word, size) <= width) {
      line += spaced + word;
      continue;
    }
    // Break after a hyphen or where a compound is joined.
    const parts = word
      .split(/(?<=-)|\u00ad/)
      .flatMap((part) =>
        measure(part, size) <= width ? [part] : part.split(joints),
      );
    if (measure(word, size) <= width) {
      if (line) lines.push(line);
      line = word;
      continue;
    }
    let gap = spaced;
    for (const [j, part] of parts.entries()) {
      const hyphen = j < parts.length - 1 && !part.endsWith("-") ? "-" : "";
      if (measure(line + gap + part + hyphen, size) <= width)
        line += gap + part;
      else {
        if (line) lines.push(gap || line.endsWith("-") ? line : line + "-");
        if (measure(part + hyphen, size) > width) return;
        line = part;
      }
      gap = "";
    }
  }
  return [...lines, line];
}

/** The longest way from the top, cut off where holdings run in a circle. */
function levelsOf(ids: string[], edges: Edge[], late: boolean) {
  const known = new Map<string, number>();
  const level = (id: string, seen: Set<string>): number =>
    known.get(id) ??
    Math.max(
      0,
      ...edges
        .filter((e) => e.to === id && !seen.has(e.from))
        .map((e) => level(e.from, new Set([...seen, id])) + 1),
    );
  for (const id of ids) known.set(id, level(id, new Set()));
  if (late)
    // Whoever is held by others moves down, right above what it holds.
    for (const id of [...ids].sort((a, b) => known.get(b)! - known.get(a)!)) {
      const below = edges.filter((e) => e.from === id).map((e) => e.to);
      if (below.length && edges.some((e) => e.to === id))
        known.set(
          id,
          Math.max(
            known.get(id)!,
            Math.min(...below.map((b) => known.get(b)!)) - 1,
          ),
        );
    }
  return known;
}

/** A place in a level: an institution, or the lane of lines that pass it. */
type Slot = { key: string; id?: string };

/** A level with more than `most` institutions spreads over several. */
function spread(level: Map<string, number>, most: number) {
  if (most === Infinity) return level;
  const byLevel = [...new Set(level.values())]
    .sort((a, b) => a - b)
    .map((l) => [...level.keys()].filter((id) => level.get(id) === l));
  return new Map(
    byLevel
      .flatMap((ids) =>
        Array.from({ length: Math.ceil(ids.length / most) || 1 }, (_, i) =>
          ids.slice(i * most, i * most + most),
        ),
      )
      .flatMap((ids, l) => ids.map((id) => [id, l] as const)),
  );
}

/**
 * The levels with the order within them, in which as few lines as possible
 * cross. Lines to the same end share their lane.
 */
function order(ids: string[], edges: Edge[], late: boolean, most: number) {
  const level = spread(levelsOf(ids, edges, late), most);
  const levels: Slot[][] = Array.from(
    { length: Math.max(...level.values()) + 1 },
    () => [],
  );
  for (const id of ids) levels[level.get(id)!].push({ key: id, id });
  const chains = edges.map((e) => {
    const chain = [e.from];
    for (let l = level.get(e.from)! + 1; l < level.get(e.to)!; l++) {
      const key = "lane " + l + " " + e.to;
      if (!levels[l].some((s) => s.key === key)) levels[l].push({ key });
      chain.push(key);
    }
    return [...chain, e.to];
  });
  const links = levels.map((_, l) =>
    chains.flatMap((chain) =>
      chain
        .slice(1)
        .map((to, i) => [chain[i], to])
        .filter(([from]) => levels[l].some((s) => s.key === from)),
    ),
  );
  const places = () =>
    new Map(
      levels.flatMap((slots) =>
        slots.map((s, i) => [s.key, (i + 0.5) / slots.length]),
      ),
    );
  const crossings = () => {
    const at = places();
    return links.reduce(
      (sum, pairs) =>
        sum +
        pairs.reduce(
          (n, [a, b], i) =>
            n +
            pairs
              .slice(i + 1)
              .filter(
                ([c, d]) =>
                  (at.get(a)! - at.get(c)!) * (at.get(b)! - at.get(d)!) < 0,
              ).length,
          0,
        ),
      0,
    );
  };
  for (let round = 0; round < 4; round++)
    for (const slots of round % 2 ? [...levels].reverse() : levels) {
      const at = places();
      const pull = (key: string) => {
        const others = links
          .flat()
          .flatMap(([a, b]) => (a === key ? [b] : b === key ? [a] : []));
        return others.length
          ? others.reduce((sum, o) => sum + at.get(o)!, 0) / others.length
          : at.get(key)!;
      };
      const pulls = new Map(slots.map((s) => [s.key, pull(s.key)]));
      slots.sort((a, b) => pulls.get(a.key)! - pulls.get(b.key)!);
    }
  for (let best = crossings(), moved = true; best && moved;) {
    moved = false;
    for (const slots of levels)
      for (let i = 1; i < slots.length; i++) {
        [slots[i - 1], slots[i]] = [slots[i], slots[i - 1]];
        const next = crossings();
        if (next < best) [best, moved] = [next, true];
        else [slots[i - 1], slots[i]] = [slots[i], slots[i - 1]];
      }
  }
  return { levels, chains };
}

/** Free room around what stands in the picture. */
const margin = 4;
/** Between the symbol and a name beside it. */
const beside = 6;
/** How much of the width a line that passes a level takes. */
const lane = 14;
const most = { down: { space: 80, gap: 74 }, right: { space: 56, gap: 150 } };

type Choice = {
  direction: Direction;
  /** Names beside the symbols instead of below them. */
  aside: boolean;
  /** The widest a name may be. */
  room: number;
  order: ReturnType<typeof order>;
};

/**
 * One arrangement in the area. If it has to fit, there is none unless it does,
 * otherwise it grows as needed.
 */
function arrange(
  nodes: Node[],
  edges: Edge[],
  choice: Choice,
  area: Area,
  fit: boolean,
  m: Metrics,
  measure: Measure,
): WayLayout | undefined {
  const { direction, aside, room, order } = choice;
  const down = direction === "down";
  const { levels, chains } = order;
  const blocks = new Map<
    string,
    { lines: string[]; name: Area; width: number; height: number }
  >();
  for (const { id, name } of nodes) {
    const lines = wrap(name, room, m.font, measure);
    if (!lines) return;
    const size = {
      width: Math.ceil(Math.max(...lines.map((l) => measure(l, m.font)))) + 2,
      height: lines.length * m.line,
    };
    blocks.set(id, {
      lines,
      name: size,
      width: aside
        ? m.symbol + beside + size.width
        : Math.max(m.symbol, size.width),
      height: aside
        ? Math.max(m.symbol, size.height)
        : m.symbol + 2 + size.height,
    });
  }
  /** Across the levels and along them. */
  const across = ({ id }: Slot) =>
    id ? blocks.get(id)![down ? "width" : "height"] : lane;
  const thick = levels.map((slots) =>
    Math.max(
      0,
      ...slots.map(({ id }) =>
        id ? blocks.get(id)![down ? "height" : "width"] : 0,
      ),
    ),
  );
  const figureWidth = (text: string) =>
    Math.ceil(measure(text, m.figureFont)) + 14;
  const levelOf = new Map(
    levels.flatMap((slots, l) => slots.map((s) => [s.key, l])),
  );
  /** The least room between two levels, for the figures that stand there. */
  const least = levels.slice(1).map((_, l) => {
    if (down) return m.figure + 8;
    const passing = edges.filter(
      (e, i) =>
        e.figure &&
        levelOf.get(chains[i][0])! <= l &&
        levelOf.get(chains[i].at(-1)!)! > l,
    );
    return Math.max(28, ...passing.map((e) => figureWidth(e.figure!) + 16));
  });
  const space = down ? 6 : 8;
  const needAcross = Math.max(
    ...levels.map(
      (slots) =>
        slots.reduce((sum, s) => sum + across(s) + space, -space) + 2 * margin,
    ),
  );
  const needAlong =
    thick.reduce((a, b) => a + b) +
    least.reduce((a, b) => a + b, 0) +
    2 * margin;
  const space1 = area[down ? "width" : "height"];
  const space2 = area[down ? "height" : "width"];
  if (fit && (needAcross > space1 || needAlong > space2)) return;
  const availableAcross = Math.max(needAcross, space1);
  const availableAlong = Math.max(needAlong, space2);
  // The rest of the length goes between the levels, up to a readable step.
  const extra = least.length ? (availableAlong - needAlong) / least.length : 0;
  const gaps = least.map((g) => g + Math.min(extra, most[direction].gap - g));
  const length =
    thick.reduce((a, b) => a + b) + gaps.reduce((a, b) => a + b, 0);
  const starts: number[] = [];
  let start = (availableAlong - length) / 2;
  for (const [l, size] of thick.entries()) {
    starts.push(start);
    start += size + (gaps[l] ?? 0);
  }
  const point = (cross: number, along: number): Point =>
    down ? { x: cross, y: along } : { x: along, y: cross };

  const symbols = new Map<string, Point>();
  const names = new Map<string, WayName>();
  /** Where lines cross a slot: the same place at its start and its end. */
  const cross = new Map<string, number>();
  for (const [l, slots] of levels.entries()) {
    const used = slots.reduce((sum, s) => sum + across(s), 0);
    const between = Math.min(
      most[direction].space,
      (availableAcross - 2 * margin - used) / slots.length,
    );
    const pad = Math.max(space, between);
    const spread = Math.min(
      used + pad * (slots.length - 1),
      availableAcross - 2 * margin,
    );
    const step =
      slots.length > 1 ? (spread - used) / (slots.length - 1) : spread - used;
    let at = (availableAcross - spread) / 2;
    for (const [i, slot] of slots.entries()) {
      const size = across(slot);
      const { id } = slot;
      if (!id) {
        cross.set(slot.key, at + size / 2);
        at += size + step;
        continue;
      }
      const block = blocks.get(id)!;
      // Beside its symbol, a name stands away from the middle.
      const left = aside && slots.length > 1 && i < slots.length / 2 - 0.5;
      const x = down ? at : starts[l] + (thick[l] - block.width) / 2;
      const y = down ? starts[l] : at;
      const symbol = {
        x: aside
          ? left
            ? x + block.width - m.symbol / 2
            : x + m.symbol / 2
          : x + block.width / 2,
        y: aside ? y + block.height / 2 : y + m.symbol / 2,
      };
      // Alone in its level, a symbol stands in the very middle of the way.
      if (down && slots.length === 1 && aside)
        symbol.x = Math.min(
          availableAcross / 2,
          availableAcross - margin - block.width + m.symbol / 2,
        );
      symbols.set(id, symbol);
      names.set(id, {
        ...block.name,
        lines: block.lines,
        align: aside ? (left ? "right" : "left") : "center",
        x: aside
          ? symbol.x +
            (left ? -1 : 1) * (m.symbol / 2 + beside + block.name.width / 2)
          : symbol.x,
        y: aside
          ? symbol.y
          : symbol.y + m.symbol / 2 + 2 + block.name.height / 2,
      });
      cross.set(id, down ? symbol.x : symbol.y);
      at += size + step;
    }
  }

  const rim = m.symbol / 2 + 3;
  const lines: WayLine[] = edges.map((e, i) => {
    const chain = chains[i];
    const from = symbols.get(e.from)!,
      to = symbols.get(e.to)!;
    const first = levelOf.get(e.from)!,
      last = levelOf.get(e.to)!;
    const end = (l: number) => starts[l] + thick[l];
    // A line leaves below a name that stands under its symbol.
    const leave = down
      ? point(
          from.x,
          aside
            ? from.y + rim
            : from.y - m.symbol / 2 + blocks.get(e.from)!.height + 2,
        )
      : point(from.y, from.x + rim);
    const enter = down ? point(to.x, to.y - rim) : point(to.y, to.x - rim);
    // The line only ever runs on, so that the arrow at its end points ahead:
    // the last piece is straight and long enough for it.
    const along = (p: Point) => (down ? p.y : p.x);
    const out = Math.max(end(first), along(leave) + 1);
    const into = Math.min(starts[last], along(enter) - 9);
    const points = [leave, point(cross.get(e.from)!, out)];
    for (const key of chain.slice(1, -1)) {
      const l = levelOf.get(key)!;
      points.push(
        point(cross.get(key)!, starts[l]),
        point(cross.get(key)!, end(l)),
      );
    }
    points.push(point(cross.get(e.to)!, into), enter);
    return { from: e.from, to: e.to, points };
  });

  const width = down ? availableAcross : availableAlong;
  const height = down ? availableAlong : availableAcross;
  const nodeBoxes: WayBox[] = [...names.values()];
  for (const at of symbols.values())
    nodeBoxes.push({ ...at, width: m.symbol, height: m.symbol });
  let taken: WayBox[];
  const free = (box: WayBox) =>
    box.x - box.width / 2 >= 1 &&
    box.x + box.width / 2 <= width - 1 &&
    box.y - box.height / 2 >= 1 &&
    box.y + box.height / 2 <= height - 1 &&
    taken.every(
      (o) =>
        Math.abs(o.x - box.x) >= (o.width + box.width) / 2 + 1 ||
        Math.abs(o.y - box.y) >= (o.height + box.height) / 2 + 1,
    );
  /** Whether another line runs through the box, which leaves a figure unclear. */
  const shared = (box: WayBox, own: number) =>
    lines.some(
      (line, i) =>
        i !== own &&
        line.points.slice(1).some((b, j) => {
          const a = line.points[j];
          return Array.from({ length: 21 }, (_, k) => k / 20).some(
            (t) =>
              Math.abs(a.x + (b.x - a.x) * t - box.x) < box.width / 2 &&
              Math.abs(a.y + (b.y - a.y) * t - box.y) < box.height / 2,
          );
        }),
    );
  const leaving = (id: string) => edges.filter((e) => e.from === id).length;
  const entering = (id: string) => edges.filter((e) => e.to === id).length;
  // Figures choose before the bare places to tap.
  const byNeed = edges
    .map((_, i) => i)
    .sort((a, b) => Number(!edges[a].figure) - Number(!edges[b].figure));
  /** Places all, or names the first line that finds no room for its figure. */
  function place() {
    taken = [...nodeBoxes];
    for (const i of byNeed) {
      const e = edges[i];
      const size = e.figure
        ? { width: figureWidth(e.figure), height: m.figure }
        : { width: 24, height: 24 };
      const { points } = lines[i];
      // Lines that start together are told apart near their ends, and the
      // other way round.
      const usual =
        leaving(e.from) > entering(e.to)
          ? 0.7
          : leaving(e.from) < entering(e.to)
            ? 0.3
            : 0.5;
      // The pieces between the levels come first, they run alone.
      const pieces = points
        .slice(1)
        .map((b, j) => ({
          a: points[j],
          b,
          between: j % 2 === 1,
          long: Math.hypot(b.x - points[j].x, b.y - points[j].y),
        }))
        .sort(
          (p, q) => Number(q.between) - Number(p.between) || q.long - p.long,
        );
      let found: WayBox | undefined;
      // Centred on the line, else moved aside as far as the line still meets it.
      for (const [strict, aside] of [
        [true, 0],
        [true, -0.4],
        [true, 0.4],
        [false, 0],
        [false, -0.4],
        [false, 0.4],
        [false, -0.48],
        [false, 0.48],
      ] as const) {
        for (const { a, b } of pieces) {
          for (let step = 0; step <= 40 && !found; step++) {
            const t = usual + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.025;
            if (t < 0 || t > 1) continue;
            const box = {
              x: a.x + (b.x - a.x) * t + aside * size.width,
              y: a.y + (b.y - a.y) * t,
              ...size,
            };
            if (free(box) && !(strict && shared(box, i))) found = box;
          }
          if (found) break;
        }
        if (found) break;
      }
      if (found) {
        taken.push(found);
        if (e.figure) lines[i].figure = found;
        else lines[i].target = found;
      } else if (e.figure) return i;
    }
  }
  // Whoever found no room chooses first in the next round.
  for (let round = 0; ; round++) {
    const left = place();
    if (left === undefined) break;
    if (round === 4) return;
    byNeed.splice(byNeed.indexOf(left), 1);
    byNeed.unshift(left);
  }
  return {
    direction,
    fits: fit,
    width,
    height,
    symbol: m.symbol,
    symbols,
    names,
    lines,
  };
}

/**
 * The arrangement of a way in the area: from the top down on a phone and from
 * left to right on a wide screen, otherwise the other way round if only that
 * fits. Fits none, the way is larger than the area.
 */
export function layoutWay(
  nodes: Node[],
  edges: Edge[],
  area: Area,
  measure: Measure,
): WayLayout {
  const m = wayMetrics(area.width);
  const narrow = area.width <= 880;
  const ids = nodes.map((n) => n.id);
  // Where a level is too wide, its institutions may stand staggered.
  const orders = [Infinity, 2, 1].flatMap((most) =>
    [false, true].map((late) => order(ids, edges, late, most)),
  );
  const rooms = narrow ? [170, 140, 118, 96, 78, 64] : [180, 150, 124, 100, 84];
  const directions: Direction[] = narrow
    ? ["down", "right"]
    : ["right", "down"];
  const widest = (o: (typeof orders)[number]) =>
    Math.max(...o.levels.map((slots) => slots.filter((s) => s.id).length));
  // All levels as they are before any is spread over several.
  const choices = [0, 2, 4].flatMap((spread) =>
    directions.flatMap((direction) =>
      rooms.flatMap((room) =>
        orders.slice(spread, spread + 2).flatMap((order) =>
          // Beside its symbol a name is clear of the lines only where they run
          // downwards, and where two institutions at most share a level.
          (direction === "down" && widest(order) <= 2
            ? [true, false]
            : [false]
          ).map((aside) => ({ direction, aside, room, order })),
        ),
      ),
    ),
  );
  // The last resort are the smaller symbols of the narrowest map.
  for (const size of narrow ? [m, { ...m, symbol: 32 }] : [m])
    for (const choice of choices) {
      const layout = arrange(nodes, edges, choice, area, true, size, measure);
      if (layout) return layout;
    }
  // Nothing fits: as large as it takes, in the usual direction.
  for (const choice of choices) {
    const layout = arrange(nodes, edges, choice, area, false, m, measure);
    if (layout) return layout;
  }
  throw new Error("Für den Weg gibt es keine Anordnung");
}
