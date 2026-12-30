import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import {
  ends,
  isOwn,
  visible,
  hintHeight,
  type Frame,
  type Item,
  type Label,
  type Figure,
  type Open,
} from "../src/frame.ts";
import type { Measure } from "../src/open-sky.ts";
import { spots } from "../src/closeup.ts";
import { halfSymbol } from "../src/sizes.ts";
import {
  center,
  overlaps,
  square,
  type Point,
  type Rect,
} from "../src/point.ts";
import { rowBox, lineHeight, nameWidth } from "../src/lettering.ts";
import { hit, sceneOf } from "../src/touch.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import { figurePlace, within } from "../src/way-layout.ts";
import { figureText, figureWidth, type Line } from "../src/lines.ts";
import "./kulmbach-harness.tsx";

let live: Picture | undefined;
const show = Picture.prototype.show,
  resize = Picture.prototype.resize;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
Picture.prototype.resize = function (...args) {
  live = this;
  return Reflect.apply(resize, this, args);
};

type Segment = { from: Point; to: Point };
type Trace = {
  segments: Segment[];
  draws: { x: number; y: number; w: number; h: number; alpha: number }[];
  texts: { text: string; x: number; y: number; alpha: number }[];
};
type PathTrace = { last?: Point; segments: Segment[] };
const point = (x: number, y: number): Point => ({ x, y });
const key = (p: Point) => [p.x, p.y].map((n) => n.toFixed(6)).join(",");
const segmentKey = (s: Segment) => key(s.from) + "→" + key(s.to);
const rounded = (p: Point) => point(Math.round(p.x), Math.round(p.y));
const isLine = (f: Frame, p: Point, l: Line) => {
  const h = hit(f, p);
  return !!h && "line" in h && h.line === l;
};
const isItem = (f: Frame, p: Point, id: string) => {
  const h = hit(f, p);
  return !!h && "institution" in h && h.institution === id;
};
const inside = (f: Frame, b: Rect) =>
  b.left >= 2 &&
  b.right <= f.screen.width - 2 &&
  b.top >= 2 &&
  b.bottom <= f.screen.height - f.screen.foot - hintHeight;
const nameCenter = (l: Label) =>
  center({ ...l, bottom: l.top + l.lines.length * lineHeight.name });
const ownId = (f: Frame, id: string) =>
  f.selection?.id === id || !!f.selection?.members.has(id);

// Real native Painter invocation, intercepting the actual main and Path2D
// stroke requests and native symbol/text draw calls, never mocking Canvas.
function paintTrace(painter: Painter, f: Frame): Trace {
  const { below, above } = painter as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
  };
  const trace: Trace = { segments: [], draws: [], texts: [] };
  let path: PathTrace = { segments: [] };
  const paths = new WeakMap<Path2D, PathTrace>();
  const pathOf = (p: Path2D) => {
    let r = paths.get(p);
    if (!r) paths.set(p, (r = { segments: [] }));
    return r;
  };
  const append = (state: PathTrace, x: number, y: number) => {
    const to = point(x, y);
    if (state.last) state.segments.push({ from: state.last, to });
    state.last = to;
  };
  const orig = {
    begin: below.beginPath,
    move: below.moveTo,
    line: below.lineTo,
    stroke: below.stroke,
    pmove: Path2D.prototype.moveTo,
    pline: Path2D.prototype.lineTo,
    draw: above.drawImage,
    text: above.fillText,
  };
  below.beginPath = function () {
    path = { segments: [] };
    return Reflect.apply(orig.begin, this, []);
  };
  below.moveTo = function (x, y) {
    path.last = point(x, y);
    return Reflect.apply(orig.move, this, [x, y]);
  };
  below.lineTo = function (x, y) {
    append(path, x, y);
    return Reflect.apply(orig.line, this, [x, y]);
  };
  Path2D.prototype.moveTo = function (x, y) {
    pathOf(this).last = point(x, y);
    return Reflect.apply(orig.pmove, this, [x, y]);
  };
  Path2D.prototype.lineTo = function (x, y) {
    append(pathOf(this), x, y);
    return Reflect.apply(orig.pline, this, [x, y]);
  };
  below.stroke = function (...args: unknown[]) {
    const s = args[0] instanceof Path2D ? paths.get(args[0]) : path;
    if (s && this.globalAlpha > 0) trace.segments.push(...s.segments);
    return Reflect.apply(orig.stroke, this, args);
  } as typeof below.stroke;
  above.drawImage = function (...args: unknown[]) {
    if (args.length === 5 && this.globalAlpha > 0) {
      const [, x, y, w, h] = args as [unknown, number, number, number, number];
      trace.draws.push({
        x: x + w / 2,
        y: y + h / 2,
        w,
        h,
        alpha: this.globalAlpha,
      });
    }
    return Reflect.apply(orig.draw, this, args);
  } as typeof above.drawImage;
  above.fillText = function (text, x, y, ...rest: number[]) {
    if (this.globalAlpha > 0)
      trace.texts.push({ text, x, y, alpha: this.globalAlpha });
    return Reflect.apply(orig.text, this, [text, x, y, ...rest]);
  };
  try {
    painter.paint(f, 1);
  } finally {
    below.beginPath = orig.begin;
    below.moveTo = orig.move;
    below.lineTo = orig.line;
    below.stroke = orig.stroke;
    Path2D.prototype.moveTo = orig.pmove;
    Path2D.prototype.lineTo = orig.pline;
    above.drawImage = orig.draw;
    above.fillText = orig.text;
  }
  return trace;
}
function actualStrokes(f: Frame): Open[] {
  const a = f.selection!;
  const background = f.shown.recorded.flatMap((line) => {
    if (f.active && isOwn(line, a)) return [];
    const [from, to] = ends(line, f);
    return visible(from, to, f.screen) ? [{ line, from, to, own: false }] : [];
  });
  return [
    ...background,
    ...a.lines.flatMap((line) => {
      const [from, to] = ends(line, f);
      return visible(from, to, f.screen) ? [{ line, from, to, own: true }] : [];
    }),
  ];
}
function traceCoverage(trace: Trace, drawn: Open[]) {
  const counts = new Map<string, number>();
  for (const s of trace.segments)
    counts.set(segmentKey(s), (counts.get(segmentKey(s)) ?? 0) + 1);
  return drawn.flatMap((s) => {
    const k = segmentKey(s),
      n = counts.get(k) ?? 0;
    if (!n) return [s.line.id];
    counts.set(k, n - 1);
    return [];
  });
}
function labelAt(
  item: Item,
  body: {
    width: number;
    height: number;
    lines: readonly string[];
    rows: Label["rows"];
  },
  radius: number,
  side: number,
  dy = 0,
): Label {
  const [left, y, align] = spots(item, radius, body.width, body.height)[side],
    top = y + dy;
  return {
    left,
    top,
    right: left + body.width,
    bottom: top + body.height,
    lines: body.lines,
    rows: body.rows,
    align,
  };
}

const id = "zv-sparkasse-kulmbach-kronach";
const normalize = (s: string) => s.replace(/[\s\u00ad-]/g, "").toLowerCase();
const hasHit = (p: Point, line: Line) => {
  const h = live!.hit(p);
  return !!h && "line" in h && h.line === line;
};
const hasItem = (p: Point, id: string) => {
  const h = live!.hit(p);
  return !!h && "institution" in h && h.institution === id;
};
function actual() {
  const intern = live as unknown as {
    last: Frame;
    text: Measure;
    painter: Painter;
  };
  const f = intern.last;
  const scene = sceneOf(f);
  const own = f.open.filter((o) => o.own);
  const chosen = f.items.find((i) => i.id === id);
  const paint = paintTrace(intern.painter, f);
  const textPaint = (text: string, x: number, y: number) =>
    paint.texts.some(
      (p) =>
        p.text === text &&
        Math.abs(p.x - x) < 1e-6 &&
        Math.abs(p.y - y) < 1e-6 &&
        p.alpha > 0,
    );
  const labels = [...f.labels].map(([item, l]) => {
    const x =
      l.align === "left"
        ? l.left + 2
        : l.align === "right"
          ? l.right - 2
          : (l.left + l.right) / 2;
    const p = nameCenter(l);
    return {
      id: item.id,
      box: l,
      lines: l.lines,
      full:
        normalize(l.lines.join("")) ===
        normalize(f.institutions.get(item.id)!.short),
      raw: hasItem(p, item.id),
      rounded: hasItem(rounded(p), item.id),
      painted: l.lines.every((text, i) =>
        textPaint(text, x, l.top + (i + 0.5) * lineHeight.name),
      ),
      rows: l.rows.flatMap((r, i) => {
        if (!r.line) return [];
        const b = rowBox(l, i),
          q = center(b);
        return [
          {
            id: r.line.id,
            text: r.text,
            item: item.id,
            kind: "row",
            box: b,
            raw: hasHit(q, r.line),
            rounded: hasHit(rounded(q), r.line),
            painted: textPaint(r.text, x, q.y),
          },
        ];
      }),
    };
  });
  const figures = f.figures.map((g) => {
    const p = center(g);
    return {
      id: g.line.id,
      text: g.text,
      item: null,
      kind: "figure",
      box: g,
      raw: hasHit(p, g.line),
      rounded: hasHit(rounded(p), g.line),
      painted: textPaint(g.text, p.x, p.y),
    };
  });
  const rows = [...labels.flatMap((l) => l.rows), ...figures];
  const current = scene.lines
    .filter((s) => s.own)
    .map((l) => {
      const p = center(l.box);
      return {
        id: l.line.id,
        p,
        raw: hasHit(p, l.line),
        rounded: hasHit(rounded(p), l.line),
        figure: l.figure,
      };
    });
  const centers = f.items.map((i) => ({
    id: i.id,
    x: i.x,
    y: i.y,
    size: i.size,
    symbol: f.symbols.has(i),
    own: ownId(f, i.id),
    raw: hasItem(i, i.id),
    rounded: hasItem(rounded(i), i.id),
  }));
  const area = {
    left: 0,
    top: 0,
    right: f.screen.width,
    bottom: f.screen.height - f.screen.foot,
  };
  const erasures = [...f.labels.values(), ...f.figures, ...(f.headings ?? [])];
  const drawn = actualStrokes(f);
  const missing = traceCoverage(paint, drawn);
  const hiddenOwn = drawn
    .filter((s) => s.own && visibleStrokeLength(s, area, erasures) <= 1e-6)
    .map((s) => s.line.id);
  const selected = labels.find((l) => l.id === id);
  return {
    focus: f.selection?.id,
    active: f.active,
    cloud: !!f.selection?.clouds,
    way: !!f.selection?.way,
    screen: f.screen,
    unnamed: scene.unnamed,
    zoom: live!.place().zoom,
    focusPoint: chosen && point(chosen.x, chosen.y),
    own: own.map((o) => o.line.id),
    sceneIds: current.map((l) => l.id),
    sceneInstitutions: scene.institutions.map((i) => i.id),
    current,
    centers,
    rows,
    labels,
    selected,
    selectedFull:
      !!selected &&
      selected.full &&
      selected.raw &&
      selected.rounded &&
      selected.painted,
    actualDrawnCenters: new Set(paint.draws.map(key)).size,
    actualStrokeCount: drawn.length,
    positiveStrokes: drawn.filter(
      (s) => visibleStrokeLength(s, area, erasures) > 1e-6,
    ).length,
    missingStrokes: missing,
    hiddenOwn,
    originalRim: scene.institutions
      .filter((i) => ownId(f, i.id))
      .every(
        (i) =>
          i.x >= 12 &&
          i.y >= 12 &&
          i.x <= f.screen.width - 12 &&
          i.y <= f.screen.height - f.screen.foot - 12,
      ),
  };
}
function candidates() {
  const intern = live as unknown as {
    last: Frame;
    text: Measure;
    painter: Painter;
  };
  const f = intern.last,
    measure = intern.text,
    chosen = f.items.find((i) => i.id === id)!;
  const scene = sceneOf(f);
  // Exact production focus widths, plus additional measured distinct legal
  // widths (same font/word breaking, no invented text).
  const widths = [
    nameWidth,
    72,
    56,
    40,
    ...Array.from({ length: 58 }, (_, i) => 93 + i),
  ];
  const bodies = new Map<
    string,
    { wraps: number[]; body: ReturnType<Measure["block"]> }
  >();
  for (const wrap of widths) {
    const b = measure.block(id, [], wrap);
    const k = JSON.stringify([b.lines, b.width, b.height]);
    const old = bodies.get(k);
    if (old) old.wraps.push(wrap);
    else bodies.set(k, { wraps: [wrap], body: b });
  }
  const radius = f.symbols.has(chosen) ? halfSymbol(true, f.screen.narrow) : 5;
  const fixed = f.items
    .filter((i) => i !== chosen)
    .map((i) => ({
      id: i.id,
      box: square(
        i,
        Math.max(ownId(f, i.id) ? 9 : 1, f.symbols.has(i) ? i.size / 2 : 0),
      ),
      own: ownId(f, i.id),
      symbol: f.symbols.has(i),
    }));
  const rim = {
    left: 2,
    top: 2,
    right: f.screen.width - 2,
    bottom: f.screen.height - f.screen.foot - (scene.unnamed ? hintHeight : 2),
  };
  const list = [...bodies.values()].flatMap(({ wraps, body }) =>
    Array.from({ length: 16 }, (_, side) => {
      const box = labelAt(chosen, body, radius, side);
      const inside =
        box.left >= rim.left &&
        box.top >= rim.top &&
        box.right <= rim.right &&
        box.bottom <= rim.bottom;
      const symbols = fixed
        .filter((x) => overlaps(box, x.box))
        .map((x) => x.id);
      const labels = [...f.labels]
        .filter(([i, l]) => i !== chosen && overlaps(l, box))
        .map(([i, l]) => ({
          id: i.id,
          rows: l.rows.flatMap((r) =>
            r.line ? [{ id: r.line.id, text: r.text, item: i.id }] : [],
          ),
        }));
      const figures = f.figures
        .filter((g) => overlaps(g, box))
        .map((g) => ({ id: g.line.id, text: g.text, item: null }));
      const headings = (f.headings ?? [])
        .filter((g) => overlaps(g, box))
        .map((g) => g.text);
      return {
        wraps,
        body: { width: body.width, height: body.height, lines: body.lines },
        side,
        box,
        inside,
        symbols,
        labels,
        figures,
        headings,
      };
    }),
  );
  const geometricallyPossible = list.filter(
    (c) => c.inside && !c.symbols.length && !c.headings.length,
  );
  const free = geometricallyPossible.filter(
    (c) => !c.labels.length && !c.figures.length,
  );
  const nameOnly = geometricallyPossible.filter(
    (c) =>
      c.labels.length &&
      c.labels.every((l) => !l.rows.length) &&
      !c.figures.length,
  );
  const affected = [
    ...new Map(
      geometricallyPossible
        .flatMap((c) => [...c.labels.flatMap((l) => l.rows), ...c.figures])
        .map((r) => [r.id, r]),
    ).values(),
  ];
  return {
    rim,
    measuredDistinct: bodies.size,
    production: list.filter((c) =>
      c.wraps.some((w) => [nameWidth, 72, 56, 40].includes(w)),
    ),
    allCandidates: list.length,
    blockedRim: list.filter((c) => !c.inside).length,
    blockedFixed: list.filter(
      (c) => c.inside && (c.symbols.length || c.headings.length),
    ).length,
    geometricallyPossible,
    free,
    nameOnly,
    affected,
  };
}
declare global {
  interface Window {
    kulmbachSnapshot?: () => ReturnType<typeof actual>;
    kulmbachCandidates?: () => ReturnType<typeof candidates>;
  }
}
window.kulmbachSnapshot = actual;
window.kulmbachCandidates = candidates;
