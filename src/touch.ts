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
import type { Measure, OpenSky, Screen } from "./open-sky.ts";
import {
  byLength,
  center,
  crosses,
  holds,
  mix,
  off,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { figureText, touches, type Line } from "./lines.ts";
import { halfSymbol, pointRoom, wayStrokeWidth } from "./sizes.ts";
import { reserveCloudFigures, visibleStrokeLength } from "./texts.ts";
import { within } from "./way-layout.ts";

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
  | "headings"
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
  /** Visible text of an actual cloud fallback marker, never a fake figure. */
  marker?: string;
};
/** What stands in the picture once it has come to rest. */
export type Scene = {
  focus?: string;
  institutions: Placed[];
  lines: Drawn[];
  headings?: Frame["headings"];
  /** Some neighbors stand without their name, or some of the way without theirs. */
  unnamed: boolean;
  /** Not the whole sky in the middle. */
  away: boolean;
  /** So much is covered at the bottom. */
  foot: number;
};

type Hit = { institution: string } | { line: Line };

// For a dense cloud the same immutable frame is queried hundreds of times
// while its real near targets are measured. Exclude only geometry that is
// provably too far from the whole queried cell. The original oracle then
// keeps its exact priority, ordering, ties, thresholds and pale-line fallback.
const hitCellSize = 32;
const cloudHitCells = new WeakMap<Tappable, Map<string, Tappable>>();
function hitCell(frame: Tappable, p: Point) {
  let cells = cloudHitCells.get(frame);
  if (!cells) {
    cells = new Map();
    cloudHitCells.set(frame, cells);
  }
  const x = Math.floor(p.x / hitCellSize) * hitCellSize,
    y = Math.floor(p.y / hitCellSize) * hitCellSize,
    key = x + "/" + y;
  const known = cells.get(key);
  if (known) return known;
  const cell = {
    left: x,
    top: y,
    right: x + hitCellSize,
    bottom: y + hitCellSize,
  };
  // Inclusive boundaries: the original holds() includes the edge.
  const meets = (r: Rect, margin = 0) =>
    !(
      r.right < cell.left - margin ||
      r.left > cell.right + margin ||
      r.bottom < cell.top - margin ||
      r.top > cell.bottom + margin
    );
  const mid = center(cell);
  const halfDiagonal = (Math.SQRT2 * hitCellSize) / 2;
  const candidate = ({ from, to }: Open) => {
    // At extreme coordinates retain the exact reference rather than relying
    // on a numerical bound. The actual atlas camera is far inside this range.
    if (
      [from.x, from.y, to.x, to.y].some(
        (n) => !Number.isFinite(n) || Math.abs(n) > 1e8,
      )
    )
      return true;
    if (
      !meets(
        {
          left: Math.min(from.x, to.x),
          right: Math.max(from.x, to.x),
          top: Math.min(from.y, to.y),
          bottom: Math.max(from.y, to.y),
        },
        14.000001,
      )
    )
      return false;
    // Distance to a closed segment is 1-Lipschitz. If its distance from
    // the cell center exceeds 14 + the half diagonal, no point in the
    // cell can pass the original strict <14 test (even for an own line).
    return off(mid, from, to) <= 14 + halfDiagonal + 0.000001;
  };
  const labels = new Map(
    [...frame.labels].filter(
      ([, label]) =>
        meets(label) ||
        label.rows.some(({ line }, i) => !!line && meets(rowBox(label, i))),
    ),
  );
  const narrowed = {
    ...frame,
    items: frame.items.filter((item) => meets(square(item, 20))),
    labels,
    figures: frame.figures.filter((f) => meets(f)),
    headings: frame.headings?.filter((h) => meets(h)),
    open: frame.open.filter(candidate),
  };
  cells.set(key, narrowed);
  return narrowed;
}

/** What a tap at a point of the picture means. */
export function hit(frame: Tappable, p: Point): Hit | undefined {
  const active = chosen(frame);
  if (
    active?.clouds &&
    !active.way &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= 0 &&
    p.x <= frame.screen.width &&
    p.y >= 0 &&
    p.y <= frame.screen.height
  )
    return hitReference(hitCell(frame, p), p);
  return hitReference(frame, p);
}

/** Unchanged ordered oracle; also the exact independent equivalence witness. */
export function hitReference(frame: Tappable, p: Point): Hit | undefined {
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
  if (frame.headings?.some((heading) => holds(heading, p))) return;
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

// A finished Frame is immutable. A cloud marker inspection and the later
// resting overlay may ask for the very same frame; reuse the exact measured
// targets when no actual marker changed its geometry. Ordinary paths remain
// uncached and unchanged.
const cloudScenes = new WeakMap<Tappable, Scene>();
/** What lies over the picture, once it has come to rest. */
export function sceneOf(frame: Tappable): Scene {
  const cloud = !!chosen(frame)?.clouds;
  const cached = cloud && cloudScenes.get(frame);
  if (cached) return cached;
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
  const markers = new Map(
    figures.filter((f) => f.marker).map((f) => [f.line, f.text]),
  );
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
    const marker = markers.get(line);
    lines.push({
      line,
      own,
      from,
      to,
      box,
      figure: true,
      ...(marker && { marker }),
    });
    set.push(center(box));
  }
  // The other lines get a place to tap. Those of the selection choose first,
  // and among them the shorter ones, which have less choice.
  const bare = open
    .filter(({ line }) => !figureOf.has(line))
    .flatMap((o) => {
      const cloud = cloudNeighbor(frame, o);
      if (cloud && !openedCloudNeighbor(frame, cloud)) return [];
      return [
        {
          ...o,
          cloud: !!cloud,
          part: cloud ? physicalPart(frame, o) : inside(o, screen),
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.own) - Number(a.own) || byLength(a.part.length, b.part.length),
    )
    .flatMap((o) => {
      const at = o.cloud ? cloudTapping(frame, o, set) : tapping(frame, o, set);
      // Where others lie this close, there is room once one comes closer.
      if (!at || (!(active && o.own) && distance(at, set) < 3)) return [];
      set.push(at);
      const { part: _, ...open } = o;
      return [{ ...open, at }];
    });
  // None reaches the middle of another, also once the browser has rounded
  // both to whole pixels.
  for (const { at, cloud, ...o } of bare) {
    // At a cloud stroke only advertise the actual measured small robust
    // pointer region, not a larger invisible rectangle over nearby rays.
    const half = cloud ? 1 : Math.max(1, Math.min(12, distance(at, set) - 2));
    lines.push({ ...o, box: square(at, half), figure: false });
  }
  const scene: Scene = {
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
    ...(frame.headings?.length && { headings: frame.headings }),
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
  if (cloud) cloudScenes.set(frame, scene);
  return scene;
}

/** Final fail-closed guard for a proposed tangent-star Board. Both frames were
 * composed at the same actual positions, with unchanged camera and lines. */
export function tangentFrameKeepsTargets(before: Tappable, after: Tappable) {
  const active = chosen(after);
  if (!active?.way || after.morph !== 1) return false;
  const { screen } = after;
  const picture = {
    left: 0,
    top: 0,
    right: screen.width,
    bottom: screen.height - screen.foot,
  };
  const own = (id: string) => id === active.id || active.members.has(id);
  const old = sceneOf(before);
  const next = sceneOf(after);
  const same = (expected: Hit, actual: Hit | undefined) =>
    !!actual &&
    ("institution" in expected
      ? "institution" in actual && expected.institution === actual.institution
      : "line" in actual && expected.line === actual.line);
  const points = (p: Point) => [p, { x: Math.round(p.x), y: Math.round(p.y) }];
  const exact = (frame: Tappable, p: Point, expected: Hit) =>
    same(expected, hit(frame, p)) && same(expected, hitReference(frame, p));
  const targets = (scene: Scene) => [
    ...scene.institutions
      .filter((item) => own(item.id))
      .flatMap((item) => [
        ...(holds(picture, item)
          ? [{ p: item, expected: { institution: item.id } }]
          : []),
        ...(item.name
          ? [{ p: center(item.name), expected: { institution: item.id } }]
          : []),
      ]),
    ...scene.lines
      .filter((line) => line.own)
      .map((line) => ({ p: center(line.box), expected: { line: line.line } })),
  ];
  for (const { p, expected } of targets(old))
    for (const point of points(p))
      if (exact(before, point, expected) && !exact(after, point, expected))
        return false;
  for (const { p, expected } of targets(next))
    if (points(p).some((point) => !exact(after, point, expected))) return false;

  const oldSymbols = new Set([...before.symbols].map(({ id }) => id));
  const oldNames = new Set([...before.labels.keys()].map(({ id }) => id));
  const oldFigures = new Set(before.figures.map(({ line }) => line));
  const route = active.lines.map((line) => {
    const [from, to] = ends(line, after);
    return { line, from, to, own: true };
  });
  const atOpening = !after.away && after.camera.k <= active.opens + 1e-6;
  if (atOpening) {
    const destination = after.shown.way?.destination;
    if (!destination) return false;
    for (const id of [active.id, destination]) {
      const item = next.institutions.find((item) => item.id === id);
      if (!item?.symbol || !item.name) return false;
    }
    for (const id of active.net.keys()) {
      if (!own(id)) continue;
      const item = next.institutions.find((item) => item.id === id);
      if (
        !item ||
        item.pale ||
        item.x < 16 ||
        item.y < 16 ||
        item.x > picture.right - 16 ||
        item.y > picture.bottom - 16
      )
        return false;
    }
  }
  for (const o of route) {
    const { line, from, to } = o;
    if (
      atOpening &&
      !next.lines.some((drawn) => drawn.own && drawn.line === line)
    )
      return false;
    for (const item of after.items) {
      const symbol = after.symbols.has(item);
      if (
        item.alpha < 0.2 ||
        (!own(item.id) && !(symbol && !oldSymbols.has(item.id))) ||
        touches(line, item.id)
      )
        continue;
      if (
        within(
          from,
          to,
          square(item, symbol ? item.size / 2 : pointRoom),
          wayStrokeWidth / 2,
        )
      )
        return false;
    }
    for (const [item, label] of after.labels)
      if (
        (own(item.id) || !oldNames.has(item.id)) &&
        !touches(line, item.id) &&
        within(from, to, label)
      )
        return false;
    for (const figure of after.figures)
      if (
        figure.line !== line &&
        (route.some((o) => o.line === figure.line) ||
          !oldFigures.has(figure.line)) &&
        within(from, to, figure)
      )
        return false;
  }
  for (const heading of before.headings ?? [])
    if (
      !after.headings?.some(
        (next) =>
          next.text === heading.text &&
          next.alpha === heading.alpha &&
          next.left === heading.left &&
          next.right === heading.right &&
          next.top === heading.top &&
          next.bottom === heading.bottom,
      )
    )
      return false;

  // Check actual visible segments, including the Painter's unadvertised pale
  // recorded strokes, only where a new erasure can change their visibility.
  const erasures = (frame: Tappable): Rect[] => [
    ...frame.labels.values(),
    ...frame.figures,
    ...(frame.headings ?? []),
    ...frame.items.flatMap((item) =>
      item.alpha < 0.2
        ? []
        : frame.symbols.has(item)
          ? [square(item, item.size / 2)]
          : own(item.id)
            ? [square(item, 7)]
            : [],
    ),
  ];
  const previous = erasures(before);
  const current = erasures(after);
  const key = ({ left, top, right, bottom }: Rect) =>
    [left, top, right, bottom].join("/");
  const previousKeys = new Set(previous.map(key));
  const added = current.filter((box) => !previousKeys.has(key(box)));
  if (!added.length) return true;
  const drawn = [...route];
  for (const line of after.shown.recorded) {
    if (isOwn(line, active)) continue;
    const [from, to] = ends(line, after);
    if (visible(from, to, screen)) drawn.push({ line, from, to, own: false });
  }
  for (const o of drawn)
    if (
      added.some((box) => within(o.from, o.to, box)) &&
      visibleStrokeLength(o, picture, previous) > 1e-6 &&
      visibleStrokeLength(o, picture, current) <= 1e-6
    )
      return false;
  return true;
}

/** Accept a rare late label only where the actual existing targets survive.
 * Nothing is rearranged, and the same hit oracle is used before and after. */
export function chooseCompact(
  frame: Tappable,
  candidates: readonly { id: string; label: Label }[],
) {
  if (!candidates.length || frame.active || frame.morph > 0) return;
  const old = sceneOf(frame);
  const targets = [
    ...old.institutions.flatMap((i) => (i.name ? [i, center(i.name)] : [i])),
    ...old.lines.map((l) => center(l.box)),
  ].flatMap((p) => {
    const before = hit(frame, p);
    return before ? [{ p, before }] : [];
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
    const next = {
      ...frame,
      labels: new Map([...frame.labels, [item, label]]),
    };
    if (!same({ institution: id }, hit(next, center(label)))) continue;
    if (targets.some(({ p, before }) => !same(before, hit(next, p)))) continue;
    if (affected.some((o) => !keepsTapRoom(frame, next, o))) continue;
    const lines = new Set(sceneOf(next).lines.map(({ line }) => line));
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

/** At a resting cloud frame, request a real visible marker only for an
 * opened named neighbor whose own line has no independently robust scene
 * target. The original hit oracle and all strokes stay unchanged. */
export function cloudRelationFigures(
  frame: Tappable,
  measure: Measure,
): Frame["figures"] {
  if (!chosen(frame)?.clouds || frame.morph < 0.99) return [];
  const candidates = frame.open.flatMap((o) => {
    const cloud = cloudNeighbor(frame, o);
    if (!cloud || !openedCloudNeighbor(frame, cloud)) return [];
    const item = frame.items.find((i) => i.id === cloud.id)!;
    const label = frame.labels.get(item);
    if (!label) return [];
    return [
      {
        line: o.line,
        label,
        text: o.line.value ? figureText(o.line) : o.line.kind,
      },
    ];
  });
  if (!candidates.length) return [];
  const targets = sceneOf(frame).lines;
  const given = new Set(targets.map((t) => t.line));
  const requests = candidates.filter((r) => !given.has(r.line));
  if (!requests.length) return [];
  const protectedTargets = targets.flatMap((target) => {
    const p = center(target.box),
      found = hit(frame, p);
    return found && "line" in found && found.line === target.line
      ? [{ target, p, robust: robustTarget(frame, target) }]
      : [];
  });
  const checked = new Map<string, { strict: boolean; weak: boolean }>();
  const keepsTargets = (
    figures: Frame["figures"],
    allowWeakBackground: boolean,
  ) => {
    const key = figures
      .map((f) => [f.line.id, f.left, f.top, f.right, f.bottom].join("/"))
      .join(";");
    const known = checked.get(key);
    if (known) return allowWeakBackground ? known.weak : known.strict;
    let strict = true,
      weak = true;
    const next = { ...frame, figures: [...frame.figures, ...figures] };
    const after = new Map(sceneOf(next).lines.map((t) => [t.line, t]));
    for (const old of protectedTargets) {
      const changed = after.get(old.target.line);
      if (!changed) {
        strict = weak = false;
        break;
      }
      const p = center(changed.box),
        found = hit(next, p);
      if (!found || !("line" in found) || found.line !== old.target.line) {
        strict = weak = false;
        break;
      }
      const moved = Math.hypot(p.x - old.p.x, p.y - old.p.y) > 1e-6;
      const own = old.target.own || touches(old.target.line, chosen(frame)!.id);
      // The selected relationship and every already robust target keep
      // genuine practical reach. Only an unrelated, formerly fragile,
      // transparent background affordance may move to another still-exact
      // center when no strict placement exists; its visible stroke cannot
      // be wholly erased (the actual Board checks the erasure union).
      if ((own || old.robust || moved) && !robustTarget(next, changed)) {
        strict = false;
        if (own || old.robust || old.target.figure || changed.figure || !moved)
          weak = false;
      }
    }
    if (
      !figures.every((f) => {
        const target = after.get(f.line);
        return !!target && robustTarget(next, target);
      })
    )
      strict = weak = false;
    checked.set(key, { strict, weak });
    return allowWeakBackground ? weak : strict;
  };
  return reserveCloudFigures(
    frame,
    measure,
    requests,
    protectedTargets.map((t) => t.p),
    keepsTargets,
  );
}

/** Cloud-own lines remain individually drawn and physically hit-tested at
 * every zoom. Only a genuinely opened, visible endpoint may advertise its
 * own independently measured bare target. Ordinary nets and ways are not
 * subject to this gate. */
function cloudNeighbor(frame: Tappable, { line, own }: Open) {
  const active = chosen(frame);
  if (!own || !active?.clouds || active.way) return;
  const id = line.source === active.id ? line.target : line.source;
  const opening = active.clouds.opens.get(id);
  if (opening) return { id, opening };
}
function openedCloudNeighbor(
  frame: Tappable,
  cloud: NonNullable<ReturnType<typeof cloudNeighbor>>,
) {
  const selection = chosen(frame)!;
  const item = frame.items.find((i) => i.id === cloud.id);
  return (
    frame.morph >= 0.99 &&
    frame.camera.k / selection.k0 + 1e-6 >= cloud.opening.sign &&
    !!item &&
    frame.symbols.has(item) &&
    item.x >= 0 &&
    item.x <= frame.screen.width &&
    item.y >= 0 &&
    item.y <= frame.screen.height - frame.screen.foot
  );
}

/** Physical usable screen, not a fraction of a possibly kilometers-long ray.
 * Only for cloud-owned lines. Endpoint room is in actual pixels, including
 * both the normal institution hit radius and the selected ring. */
function physicalPart(frame: Tappable, { from, to, line }: Open) {
  const { width, height, foot, narrow } = frame.screen;
  const focus = chosen(frame)!.id;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (!length) return { start: 1, end: 0, length: 0 };
  const clearance = (id: string) =>
    Math.max(21, halfSymbol(id === focus, narrow) + 3);
  let start = clearance(line.source) / length,
    end = 1 - clearance(line.target) / length;
  for (const [a, b, size] of [
    [from.x, to.x, width],
    [from.y, to.y, height - foot],
  ]) {
    if (a === b) {
      if (a < 4 || a > size - 4) return { start: 1, end: 0, length: 0 };
      continue;
    }
    const t = (4 - a) / (b - a),
      u = (size - 4 - a) / (b - a);
    start = Math.max(start, Math.min(t, u));
    end = Math.min(end, Math.max(t, u));
  }
  return { start, end, length: Math.max(0, (end - start) * length) };
}

/** No synthetic nearest result: ask the identical real hit oracle at every
 * integer neighbor of the candidate and a longitudinal interval on its own
 * actual stroke. Fractional DOM or native pointer rounding cannot exchange
 * that center for an adjacent ray. */
function robustTarget(frame: Tappable, target: Drawn) {
  const middle = center(target.box),
    p = { x: Math.round(middle.x), y: Math.round(middle.y) };
  return target.figure
    ? robustPoint(frame, target.line, p)
    : robustCloudTap(frame, target, p);
}
function robustPoint(frame: Tappable, line: Line, p: Point) {
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++) {
      const q = { x: p.x + x, y: p.y + y };
      if (
        q.x < 0 ||
        q.x > frame.screen.width ||
        q.y < 0 ||
        q.y > frame.screen.height - frame.screen.foot
      )
        return false;
      const found = hit(frame, q);
      if (!found || !("line" in found) || found.line !== line) return false;
    }
  return true;
}
function robustCloudTap(frame: Tappable, o: Open, p: Point) {
  const exact = (q: Point) => {
    if (
      q.x < 0 ||
      q.x > frame.screen.width ||
      q.y < 0 ||
      q.y > frame.screen.height - frame.screen.foot
    )
      return false;
    const found = hit(frame, q);
    return !!found && "line" in found && found.line === o.line;
  };
  if (!robustPoint(frame, o.line, p)) return false;
  const dx = o.to.x - o.from.x,
    dy = o.to.y - o.from.y,
    d = Math.hypot(dx, dy);
  for (let i = -7; i <= 7; i++)
    if (
      !exact({
        x: Math.round(p.x + (dx / d) * i),
        y: Math.round(p.y + (dy / d) * i),
      })
    )
      return false;
  return true;
}
function cloudTapping(
  frame: Tappable,
  o: Open & { part: ReturnType<typeof physicalPart> },
  set: Point[],
) {
  const { start, end, length } = o.part;
  if (length < 14) return;
  // Visit the actual visible stroke from the middle outward, at most one
  // physical pixel between consecutive samples, selecting a real pointer
  // lattice point. Usually the first few samples suffice.
  const steps = Math.max(1, Math.ceil(length));
  const tried = new Set<string>();
  for (let i = 0; i <= steps; i++) {
    const t = mix(
      start,
      end,
      Math.max(
        0,
        Math.min(1, 0.5 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / steps),
      ),
    );
    const p = {
      x: Math.round(mix(o.from.x, o.to.x, t)),
      y: Math.round(mix(o.from.y, o.to.y, t)),
    };
    const key = p.x + "/" + p.y;
    if (tried.has(key)) continue;
    tried.add(key);
    if (distance(p, set) < 3) continue;
    if (robustCloudTap(frame, o, p)) return p;
  }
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
