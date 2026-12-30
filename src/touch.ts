// What a tap on the map means, and which buttons lie over it, told from one
// picture. It asks nothing else, so it works without a browser.
import {
  chosen,
  ends,
  isOwn,
  lone,
  loneNote,
  remote,
  tellsLines,
  visible,
  type Frame,
  type Label,
  type Open,
} from "./frame.ts";
import { lineHeight, rowBox } from "./lettering.ts";
import type { OpenSky, Screen } from "./open-sky.ts";
import {
  byLength,
  center,
  crosses,
  holds,
  mix,
  off,
  overlaps,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import type { Line } from "./lines.ts";

/** All that touching needs to know of a frame. */
export type Tappable = Pick<
  Frame,
  | "screen"
  | "institutions"
  | "shown"
  | "lanes"
  | "camera"
  | "away"
  | "selection"
  | "active"
  | "morph"
  | "positions"
  | "items"
  | "symbols"
  | "labels"
  | "figures"
  | "open"
> & { sky: Pick<OpenSky, "fit" | "degree"> };

/** An institution as it stands there. */
export type Placed = Point & {
  id: string;
  /** Full symbol or only a point of light. */
  symbol: boolean;
  size: number;
  /** Neither the focus nor one of its neighbors or its way, and not looked at. */
  pale: boolean;
  name?: Rect & { lines: readonly string[]; align: CanvasTextAlign };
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

type Hit = { institution: string } | { line: Line };

/** What a tap at a point of the picture means. */
export function hit(frame: Tappable, p: Point): Hit | undefined {
  for (const label of frame.labels.values()) {
    const i = label.rows.findIndex(
      ({ line }, i) => line && holds(rowBox(label, i), p),
    );
    if (i >= 0) return { line: label.rows[i].line! };
  }
  const figure = frame.figures.find((box) => holds(box, p));
  if (figure) return figure;
  const step = onWay(frame, p);
  if (step) return step;
  let found: string | undefined;
  let best = 20 ** 2;
  for (const item of frame.items) {
    if (item.alpha < 0.2) continue;
    const d = (item.x - p.x) ** 2 + (item.y - p.y) ** 2;
    if (d < best) [best, found] = [d, item.id];
  }
  if (found) return { institution: found };
  for (const [item, label] of frame.labels)
    if (holds(label, p)) return { institution: item.id };
  let line: Line | undefined;
  best = 14;
  for (const { from, to, line: other, own } of frame.open) {
    // The lines of the selection come first.
    const d = off(p, from, to) + (own ? 0 : 3);
    if (d < best) [best, line] = [d, other];
  }
  line ??= paleLine(frame, p);
  return line && { line };
}

/** The way comes before all that is pale behind it. */
function onWay(frame: Tappable, p: Point): Hit | undefined {
  const { items, labels, open, morph } = frame;
  const way = chosen(frame)?.way;
  if (!way || morph < 0.5) return;
  const own = items.filter(({ id }) => way.sides.has(id));
  let station: string | undefined;
  let nearest = 20 ** 2;
  for (const item of own) {
    const d = (item.x - p.x) ** 2 + (item.y - p.y) ** 2;
    if (d < nearest) [nearest, station] = [d, item.id];
  }
  if (station !== undefined) return { institution: station };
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
function paleLine(frame: Tappable, p: Point) {
  const active = chosen(frame);
  if (!active || frame.morph < 0.9) return;
  const focus = frame.positions.get(active.id)!;
  let found: Line | undefined;
  let best = Infinity,
    next = Infinity;
  for (const line of frame.shown.recorded) {
    if (isOwn(line, active)) continue;
    const [a, b] = ends(line, frame);
    if (!visible(a, b, frame.screen) || !remote(focus, a, b, frame)) continue;
    const d = off(p, a, b);
    if (d < best) [found, best, next] = [line, d, best];
    else next = Math.min(next, d);
  }
  return best < 7 && next > best + 7 ? found : undefined;
}

/** What a pointer on an institution tells, if the picture doesn't. */
export function hintAt(
  frame: Tappable,
  id: string,
): (Point & { text: string }) | undefined {
  const item = frame.items.find((item) => item.id === id);
  if (!item || frame.labels.has(item)) return;
  const { short } = frame.institutions.get(id)!;
  return {
    x: item.x,
    y: item.y,
    text: lone(id, frame) ? [short, ...loneNote].join(" ") : short,
  };
}

/** What lies over the picture, once it has come to rest. */
export function sceneOf(frame: Tappable): Scene {
  const { items, symbols, labels, figures, open, camera, screen } = frame;
  const { width, height } = screen;
  const picture = { left: 0, top: 0, right: width, bottom: height };
  const active = chosen(frame);
  const close =
    frame.institutions.size <= 100 || camera.k >= frame.sky.fit * tellsLines;
  /** Whether it is chosen or one of its neighbors or its way. */
  const near = (id: string) => id === active?.id || active?.members.has(id);
  const shown = items.filter(
    (item) =>
      labels.has(item) ||
      near(item.id) ||
      // Of the others at the edge at least half is in the picture.
      (holds(picture, item) && (symbols.has(item) || (!active && close))),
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
    .map((o) => ({ ...o, part: inside(o, screen) }))
    .sort(
      (a, b) =>
        Number(b.own) - Number(a.own) || byLength(a.part.length, b.part.length),
    )
    .flatMap((o) => {
      const at = tapping(frame, o, set);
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
        pale: !!active && !near(item.id) && item.clear < 0.5,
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
      (items.some((item) => near(item.id) && !labels.has(item)) ||
        (!!active.way &&
          open.some((o) => o.own && o.line.value && !figureOf.has(o.line)))),
    away: frame.away,
    foot: screen.foot,
  };
}

/** Accept a rare late label only where the actual existing targets survive.
 * Nothing is rearranged, and the same hit oracle is used before and after. */
export function chooseCompact(
  frame: Tappable,
  candidates: readonly { id: string; label: Label }[],
) {
  if (!candidates.length || frame.active || frame.morph > 0) return;
  return chooseName(frame, candidates);
}

/** The static selected name may supersede only colliding plain names. */
export function chooseSelection(
  frame: Tappable,
  candidates: readonly { id: string; label: Label; drop: readonly string[] }[],
) {
  if (!frame.active || frame.morph !== 1 || frame.selection?.way) return;
  return chooseName(
    frame,
    candidates.filter((c) => c.id === frame.selection?.id),
  );
}

function chooseName<
  T extends { id: string; label: Label; drop?: readonly string[] },
>(frame: Tappable, candidates: readonly T[]): T | undefined {
  if (!candidates.length) return;
  const old = sceneOf(frame);
  const targets = [
    ...old.institutions.flatMap((i) =>
      i.name ? [{ p: i }, { p: center(i.name), name: i.id }] : [{ p: i }],
    ),
    ...old.lines.map((l) => ({ p: center(l.box) })),
  ].flatMap((target: { p: Point; name?: string }) => {
    const before = hit(frame, target.p);
    return before ? [{ ...target, before }] : [];
  });
  const same = (a: Hit, b: Hit | undefined) =>
    b &&
    ("line" in a
      ? "line" in b && a.line === b.line
      : "institution" in b && a.institution === b.institution);
  for (const candidate of candidates) {
    const { id, label } = candidate;
    const item = frame.items.find((i) => i.id === id);
    if (!item || frame.labels.has(item)) continue;
    const room = {
      left: label.left - 14,
      top: label.top - 14,
      right: label.right + 14,
      bottom: label.bottom + 14,
    };
    const affected = frame.open.filter(({ from, to }) =>
      crosses(from, to, room),
    );
    if (affected.some(({ line }) => line.source !== id && line.target !== id))
      continue;
    const drop = new Set(candidate.drop ?? []);
    if (
      [...frame.labels].some(
        ([other, former]) =>
          drop.has(other.id) &&
          (former.rows.length || !overlaps(label, former)),
      )
    )
      continue;
    const next = {
      ...frame,
      labels: new Map(
        [...frame.labels]
          .filter(([other]) => !drop.has(other.id))
          .concat([[item, label]]),
      ),
    };
    if (!same({ institution: id }, hit(next, center(label)))) continue;
    if (
      targets.some(
        ({ p, name, before }) =>
          !(
            name &&
            drop.has(name) &&
            "institution" in before &&
            before.institution === name
          ) && !same(before, hit(next, p)),
      )
    )
      continue;
    if (
      drop.size &&
      frame.items.some((p) => {
        const before = hit(frame, p);
        return before && !same(before, hit(next, p));
      })
    )
      continue;
    if (affected.some((o) => !keepsTapRoom(frame, next, o))) continue;
    const newScene = sceneOf(next);
    if (
      drop.size &&
      old.institutions.some(
        (i) => !newScene.institutions.some((other) => other.id === i.id),
      )
    )
      continue;
    const lines = new Set(newScene.lines.map(({ line }) => line));
    if (old.lines.some(({ line }) => !lines.has(line))) continue;
    return candidate;
  }
}

/** A line that loses some pixels to its own name must retain useful room.
 * For an already tiny hit interval, retain at least as much as it had. */
function keepsTapRoom(before: Tappable, after: Tappable, o: Open) {
  const part = inside(o, before.screen);
  if (part.length <= 0) return true;
  const count = Math.min(1000, Math.max(1, Math.ceil(part.length / 2)));
  const unit = part.length / count;
  const longest = (frame: Tappable) => {
    let run = 0,
      best = 0;
    for (let i = 0; i <= count; i++) {
      const t = mix(part.start, part.end, i / count);
      const found = hit(frame, {
        x: mix(o.from.x, o.to.x, t),
        y: mix(o.from.y, o.to.y, t),
      });
      run = found && "line" in found && found.line === o.line ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return Math.max(0, best - 1) * unit;
  };
  return longest(after) >= Math.min(14, longest(before));
}

/** The part of a line that is in the picture. */
function inside({ from, to }: Open, { width, height }: Screen) {
  let start = 0.07,
    end = 0.93;
  for (const [a, b, size] of [
    [from.x, to.x, width],
    [from.y, to.y, height],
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
function tapping(
  frame: Tappable,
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
      const opened = hit(frame, p);
      if (opened && "line" in opened && opened.line === line)
        [best, found] = [room, p];
    }
  return found;
}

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
