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
import { rowBox, lineHeight } from "../src/lettering.ts";
import { hit, sceneOf } from "../src/touch.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import { figurePlace, within } from "../src/way-layout.ts";
import { figureText, figureWidth, type Line } from "../src/lines.ts";
import "./straubing-near-harness.tsx";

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
function changedFrame(
  f: Frame,
  labels: ReadonlyMap<Item, Label>,
  figures: readonly Figure[] = f.figures,
): Frame {
  // Original Frame and all centers/symbols/lines remain immutable. Remove
  // only old label references and preserve the original non-label names.
  const oldLabelRefs = new Set<Rect>(f.labels.values());
  const existingFig = new Set<Rect>(f.figures);
  return {
    ...f,
    labels,
    figures,
    names: [
      ...f.names.filter((n) => !oldLabelRefs.has(n)),
      ...labels.values(),
      ...figures.filter((x) => !existingFig.has(x)),
    ],
  };
}
function reservations(f: Frame, skip?: Item) {
  return f.items.flatMap((item) => {
    if (item === skip) return [];
    // Same actual Board own-point reservation, actual symbol dimensions,
    // focus ring, named star reserve, and conservative painted pale dot.
    const radius = Math.max(
      ownId(f, item.id) ? 9 : 0,
      f.symbols.has(item)
        ? Math.max(
            item.size / 2,
            halfSymbol(item.id === f.selection!.id, f.screen.narrow),
          )
        : 0,
      item.id === f.selection!.id ? halfSymbol(true, f.screen.narrow) : 0,
      !f.symbols.has(item) && f.labels.has(item) ? 5 : 4,
    );
    return [{ id: item.id, box: square(item, radius) }];
  });
}
function staticBlockers(f: Frame, b: Rect, skip?: Item) {
  return [
    ...reservations(f, skip),
    ...f.figures.map((x) => ({ id: x.line.id, box: x })),
    ...(f.headings ?? []).map((x, i) => ({ id: "heading" + i, box: x })),
  ]
    .filter((x) => overlaps(x.box, b))
    .map((x) => x.id);
}
function clearLabel(f: Frame, b: Label, item: Item) {
  return (
    inside(f, b) &&
    staticBlockers(f, b, item).length === 0 &&
    ![...f.labels].some(([i, l]) => i !== item && overlaps(l, b))
  );
}
function actualRowPresent(next: Frame, item: Item, row: Label["rows"][number]) {
  const l = next.labels.get(item);
  if (l) {
    const i = l.rows.findIndex(
      (x) => x.line === row.line && x.text === row.text,
    );
    if (i >= 0 && row.line)
      return { kind: "row", box: rowBox(l, i), line: row.line, text: row.text };
  }
  const fig = next.figures.find(
    (x) => x.line === row.line && x.text === row.text,
  );
  return fig && { kind: "figure", box: fig, line: fig.line, text: fig.text };
}
function probe() {
  const intern = live as unknown as {
    last: Frame;
    text: Measure;
    painter: Painter;
  };
  const f = intern.last,
    measure = intern.text,
    chosen = f.items.find((i) => i.id === f.selection?.id)!;
  if (
    !chosen ||
    f.selection?.id !== "zv-sparkasse-niederbayern-mitte" ||
    !f.active ||
    f.selection.clouds ||
    f.labels.has(chosen)
  )
    throw Error("Expected exact ordinary actual missing selected frame");
  const old = sceneOf(f),
    oldPaint = paintTrace(intern.painter, f),
    drawn = actualStrokes(f);
  const baselineMissing = traceCoverage(oldPaint, drawn);
  const area = {
    left: 0,
    top: 0,
    right: f.screen.width,
    bottom: f.screen.height - f.screen.foot,
  };
  const erasures = (p: Frame) => [
    ...p.labels.values(),
    ...p.figures,
    ...(p.headings ?? []),
  ];
  const oldErased = erasures(f);
  const positive = drawn.filter(
    (s) => visibleStrokeLength(s, area, oldErased) > 1e-6,
  );
  const oldOwn = f.open.filter((o) => o.own),
    oldByLine = new Map(old.lines.map((l) => [l.line, l]));
  const oldValid = old.lines.filter((l) => isLine(f, center(l.box), l.line));
  const oldCenters = f.items.filter((i) => isItem(f, i, i.id));
  const oldRoundedCenters = f.items.filter((i) => isItem(f, rounded(i), i.id));
  const oldRows = [...f.labels].flatMap(([item, l]) =>
    l.rows
      .map((row, i) => ({ item, row, at: rowBox(l, i) }))
      .filter((x) => !!x.row.line),
  );
  const baseline = {
    screen: f.screen,
    focus: chosen.id,
    focusPoint: point(chosen.x, chosen.y),
    own: oldOwn.map((o) => o.line.id),
    sceneIds: old.lines.map((l) => l.line.id),
    oldExactSceneIds: oldValid.map((l) => l.line.id),
    oldCenters: oldCenters.map((i) => i.id),
    oldRoundedCenters: oldRoundedCenters.map((i) => i.id),
    items: f.items.length,
    actualPaintedCenterCount: new Set(oldPaint.draws.map(key)).size,
    actualStrokeCount: drawn.length,
    oldPositiveStrokes: positive.length,
    actualStrokeCaptureMissing: baselineMissing,
    oldVisibleRows: oldRows.map((x) => ({
      id: x.row.line!.id,
      text: x.row.text,
      item: x.item.id,
      box: x.at,
    })),
    oldFigures: f.figures.map((x) => ({ id: x.line.id, text: x.text, box: x })),
    oldLabels: [...f.labels].map(([i, l]) => ({ id: i.id, label: l })),
  };
  function audit(n: Frame, requireRows = true) {
    const next = sceneOf(n),
      newLines = new Map(next.lines.map((l) => [l.line, l]));
    const lostOldIds = old.lines
      .filter((l) => !newLines.has(l.line))
      .map((l) => l.line.id);
    const oldHitLost = oldValid.flatMap((l) => {
      const p = center(l.box);
      return !isLine(n, p, l.line) ||
        (isLine(f, rounded(p), l.line) && !isLine(n, rounded(p), l.line))
        ? [l.line.id]
        : [];
    });
    const newHitLost = oldValid
      .filter((l) => {
        const a = newLines.get(l.line);
        return !a || !isLine(n, center(a.box), l.line);
      })
      .map((l) => l.line.id);
    const ownLost = oldOwn
      .filter((o) => {
        const a = newLines.get(o.line);
        return (
          !a ||
          !isLine(n, center(a.box), o.line) ||
          (oldByLine.get(o.line) &&
            isLine(f, rounded(center(oldByLine.get(o.line)!.box)), o.line) &&
            !isLine(n, rounded(center(a.box)), o.line))
        );
      })
      .map((o) => o.line.id);
    const centerLost = oldCenters
      .filter((i) => !isItem(n, i, i.id))
      .map((i) => i.id);
    const roundedCenterLost = oldRoundedCenters
      .filter((i) => !isItem(n, rounded(i), i.id))
      .map((i) => i.id);
    const retainedNameLost = [...f.labels].flatMap(([i, l]) =>
      n.labels.get(i) === l &&
      isItem(f, nameCenter(l), i.id) &&
      (!isItem(n, nameCenter(l), i.id) ||
        (isItem(f, rounded(nameCenter(l)), i.id) &&
          !isItem(n, rounded(nameCenter(l)), i.id)))
        ? [i.id]
        : [],
    );
    const rowHitLost = oldRows.flatMap((x) =>
      isLine(f, center(x.at), x.row.line!) &&
      !isLine(n, center(x.at), x.row.line!)
        ? [x.row.line!.id]
        : [],
    );
    const rowMissing = oldRows.flatMap((x) => {
      const p = actualRowPresent(n, x.item, x.row);
      return !p || !isLine(n, center(p.box), p.line) ? [x.row.line!.id] : [];
    });
    const figureLost = f.figures
      .filter(
        (x) =>
          !n.figures.includes(x) ||
          (isLine(f, center(x), x.line) && !isLine(n, center(x), x.line)),
      )
      .map((x) => x.line.id);
    const erased = erasures(n);
    const fullyErased = positive
      .filter((s) => visibleStrokeLength(s, area, erased) <= 1e-6)
      .map((s) => s.line.id);
    const ownErased = drawn
      .filter((s) => s.own && visibleStrokeLength(s, area, erased) <= 1e-6)
      .map((s) => s.line.id);
    const selected = n.labels.get(chosen);
    const selectedHit =
      !!selected &&
      isItem(n, nameCenter(selected), chosen.id) &&
      isItem(n, rounded(nameCenter(selected)), chosen.id);
    const noMove =
      n.items === f.items &&
      n.positions === f.positions &&
      n.symbols === f.symbols &&
      n.open === f.open &&
      n.selection === f.selection;
    return {
      ok:
        noMove &&
        selectedHit &&
        ![
          lostOldIds,
          oldHitLost,
          newHitLost,
          ownLost,
          centerLost,
          roundedCenterLost,
          retainedNameLost,
          rowHitLost,
          figureLost,
          fullyErased,
          ownErased,
          ...(requireRows ? [rowMissing] : []),
        ].some((a) => a.length),
      noMove,
      selectedHit,
      lostOldIds,
      oldHitLost,
      newHitLost,
      ownLost,
      centerLost,
      roundedCenterLost,
      retainedNameLost,
      rowHitLost,
      rowMissing,
      figureLost,
      fullyErased,
      ownErased,
    };
  }
  const measured = new Map<
    string,
    { wraps: number[]; body: ReturnType<Measure["block"]> }
  >();
  for (let wrap = 93; wrap <= 150; wrap++) {
    const body = measure.block(chosen.id, [], wrap),
      k = JSON.stringify([body.lines, body.width, body.height]);
    const old = measured.get(k);
    if (old) old.wraps.push(wrap);
    else measured.set(k, { wraps: [wrap], body });
  }
  const ringTop = chosen.y - halfSymbol(true, f.screen.narrow),
    obstacles = [
      ...reservations(f, chosen),
      ...f.figures.map((x) => ({ id: x.line.id, box: x })),
      ...(f.headings ?? []).map((x, i) => ({ id: "heading" + i, box: x })),
    ];
  const measuredBodies = [...measured.values()].map(({ wraps, body }) => {
    const base = labelAt(chosen, body, halfSymbol(true, f.screen.narrow), 3);
    const xOverlap = obstacles.filter(
      (x) => x.box.left < base.right && base.left < x.box.right,
    );
    const derived = [
      0,
      ...xOverlap
        .map((x) => x.box.bottom - base.top + 1e-6)
        .filter((y) => y > 0 && y <= 2),
    ].sort((a, b) => a - b);
    const maxShift = Math.min(2, ringTop - 1 - base.bottom);
    const detail = derived
      .filter((y) => y <= maxShift + 1e-8)
      .map((dy) => {
        const box = labelAt(
          chosen,
          body,
          halfSymbol(true, f.screen.narrow),
          3,
          dy,
        );
        const vertical = obstacles.filter(
          (o) => o.box.top < box.bottom && box.top < o.box.bottom,
        );
        const left = Math.max(
            2,
            ...vertical
              .filter((x) => x.box.right <= chosen.x)
              .map((x) => x.box.right),
          ),
          right = Math.min(
            f.screen.width - 2,
            ...vertical
              .filter((x) => x.box.left >= chosen.x)
              .map((x) => x.box.left),
          );
        const widthBound = vertical.some(
          (x) => x.box.left < chosen.x && chosen.x < x.box.right,
        )
          ? 0
          : 2 * Math.min(chosen.x - left, right - chosen.x);
        const fixed = staticBlockers(f, box, chosen);
        const removed = [...f.labels].filter(
          ([i, l]) => i !== chosen && overlaps(box, l),
        );
        return {
          dy,
          box,
          widthBound,
          leftBound: left,
          rightBound: right,
          ringGap: ringTop - box.bottom,
          inside: inside(f, box),
          fixed,
          removed: removed.map(([i, l]) => ({
            id: i.id,
            rows: l.rows.map((r) => ({
              text: r.text,
              id: r.line?.id,
              share: r.line?.share,
            })),
          })),
        };
      });
    return { wraps, body, standardBox: base, maxShift, detail };
  });
  const solutions = measuredBodies
    .flatMap((b) =>
      b.detail
        .filter((d) => d.inside && d.ringGap >= 1 - 1e-8 && !d.fixed.length)
        .map((d) => ({ wraps: b.wraps, body: b.body, ...d })),
    )
    .sort((a, b) => a.dy - b.dy || a.wraps[0] - b.wraps[0]);
  const diagnostics: unknown[] = [];
  let winner: { frame: Frame; record: unknown } | undefined;
  for (const pick of solutions) {
    const removed = [...f.labels].filter(
      ([i, l]) => i !== chosen && overlaps(pick.box, l),
    );
    const labels = new Map(
      [...f.labels].filter(([i]) => !removed.some(([j]) => i === j)),
    );
    labels.set(chosen, pick.box);
    const naked = changedFrame(f, labels),
      nakedAudit = audit(naked, false);
    const rehang = removed.map(([item, l]) => {
      const body = {
          width: l.right - l.left,
          height: l.bottom - l.top,
          lines: l.lines,
          rows: l.rows,
        },
        radius = f.symbols.has(item) ? halfSymbol(false, f.screen.narrow) : 5;
      return {
        id: item.id,
        sides: Array.from({ length: 16 }, (_, side) => {
          const box = labelAt(item, body, radius, side);
          const free = clearLabel(naked, box, item);
          if (!free) return { side, free };
          const n = changedFrame(
            f,
            new Map([...naked.labels, [item, box]]),
            naked.figures,
          );
          return {
            side,
            free,
            hit: isItem(n, nameCenter(box), item.id),
            audit: audit(n, false),
          };
        }),
      };
    });
    const slotCounts = new Map<string, unknown>();
    let tested = 0,
      best: ReturnType<typeof audit> | undefined;
    // Same measured figure geometry as ownFigures; also test preservation of
    // an already-visible status row (never a new invented status/marker).
    function figuresFor(n: Frame, item: Item, l: Label): Figure[][] {
      const rows = l.rows.filter((r) => !!r.line);
      if (rows.length !== 1) return rows.length ? [] : [[]];
      const row = rows[0],
        line = row.line!,
        o = f.open.find((x) => x.line === line && x.own);
      if (!o || figureText(line) !== row.text) return [];
      const slots: Figure[] = [];
      figurePlace(o.from, o.to, figureWidth(line, measure), (box) => {
        if (
          inside(n, box) &&
          !staticBlockers(n, box).length &&
          ![...n.labels.values()].some((x) => overlaps(x, box)) &&
          !n.open.some(
            (other) => other !== o && within(other.from, other.to, box),
          )
        )
          slots.push({ ...box, text: row.text, line });
        return false;
      });
      const evidence = {
        id: item.id,
        line: line.id,
        text: row.text,
        status: line.share === null,
        legalSlots: slots.length,
        boxes: slots,
      };
      slotCounts.set(
        JSON.stringify([
          item.id,
          slots.map((s) => [s.left, s.top, s.right, s.bottom]),
        ]),
        evidence,
      );
      return slots.map((x) => [x]);
    }
    function search(n: Frame, i: number): Frame | undefined {
      if (i === removed.length) {
        tested++;
        const a = audit(n);
        if (!best || a.rowMissing.length < best.rowMissing.length) best = a;
        if (a.ok) return n;
        return;
      }
      const [item, l] = removed[i],
        body = {
          width: l.right - l.left,
          height: l.bottom - l.top,
          lines: l.lines,
          rows: l.rows,
        },
        radius = f.symbols.has(item) ? halfSymbol(false, f.screen.narrow) : 5;
      // Rehang full original measured label, no other label may move.
      for (let side = 0; side < 16; side++) {
        const box = labelAt(item, body, radius, side);
        if (!clearLabel(n, box, item)) continue;
        const q = changedFrame(
          f,
          new Map([...n.labels, [item, box]]),
          n.figures,
        );
        if (!isItem(q, nameCenter(box), item.id)) continue;
        const found = search(q, i + 1);
        if (found) return found;
      }
      // Move only the already visible row to an existing figurePlace slot,
      // keeping real line identity, text and exact native measurement.
      for (const fs of figuresFor(n, item, l)) {
        const q = changedFrame(f, n.labels, [...n.figures, ...fs]);
        const found = search(q, i + 1);
        if (found) return found;
      }
    }
    const found = search(naked, 0);
    const report = {
      pick,
      nakedAudit,
      rehang,
      slotCounts: [...slotCounts.values()],
      tested,
      best,
      allRowsPreserved: !!found,
    };
    diagnostics.push(report);
    if (found) {
      winner = { frame: found, record: report };
      break;
    }
  }
  let finalProof: unknown;
  if (winner) {
    const n = winner.frame,
      trace = paintTrace(intern.painter, n),
      afterMissing = traceCoverage(trace, drawn);
    const newDraws = new Set(
      trace.draws.map((x) => JSON.stringify([key(x), x.w, x.h, x.alpha])),
    );
    const lostActualDraws = oldPaint.draws.filter(
      (x) => !newDraws.has(JSON.stringify([key(x), x.w, x.h, x.alpha])),
    );
    const selected = n.labels.get(chosen)!;
    const paintedSelected = selected.lines.every((text, i) =>
      trace.texts.some(
        (x) =>
          x.text === text &&
          Math.abs(x.y - (selected.top + (i + 0.5) * lineHeight.name)) < 1e-6 &&
          x.alpha > 0,
      ),
    );
    const paintedRows = oldRows.map((x) => {
      const p = actualRowPresent(n, x.item, x.row);
      return {
        id: x.row.line!.id,
        text: x.row.text,
        present: !!p,
        painted:
          !!p &&
          trace.texts.some(
            (a) =>
              a.text === p.text &&
              Math.abs(a.y - center(p.box).y) < 1e-6 &&
              a.x >= p.box.left - 1 &&
              a.x <= p.box.right + 1 &&
              a.alpha > 0,
          ),
        kind: p?.kind,
        box: p?.box,
      };
    });
    const paintAt = (
      text: string,
      x: number,
      y: number,
      list: Trace["texts"],
    ) =>
      list.some(
        (a) =>
          a.text === text &&
          Math.abs(a.x - x) < 1e-6 &&
          Math.abs(a.y - y) < 1e-6 &&
          a.alpha > 0,
      );
    const retainedPaintLost = [...f.labels].flatMap(([i, l]) => {
      if (n.labels.get(i) !== l) return [];
      const x =
        l.align === "left"
          ? l.left + 2
          : l.align === "right"
            ? l.right - 2
            : (l.left + l.right) / 2;
      const lines = [
        ...l.lines.map((text, k) => ({
          text,
          y: l.top + (k + 0.5) * lineHeight.name,
        })),
        ...l.rows.map((r, k) => ({ text: r.text, y: center(rowBox(l, k)).y })),
      ];
      return lines
        .filter(
          (z) =>
            paintAt(z.text, x, z.y, oldPaint.texts) &&
            !paintAt(z.text, x, z.y, trace.texts),
        )
        .map((z) => ({ id: i.id, text: z.text }));
    });
    const retainedFigurePaintLost = f.figures
      .filter(
        (z) =>
          paintAt(z.text, center(z).x, center(z).y, oldPaint.texts) &&
          !paintAt(z.text, center(z).x, center(z).y, trace.texts),
      )
      .map((z) => z.line.id);
    const a = audit(n);
    finalProof = {
      ...(winner.record as object),
      audit: a,
      afterMissing,
      lostActualDraws,
      retainedPaintLost,
      retainedFigurePaintLost,
      paintedSelected,
      paintedRows,
      ok:
        a.ok &&
        !baselineMissing.length &&
        !afterMissing.length &&
        !lostActualDraws.length &&
        !retainedPaintLost.length &&
        !retainedFigurePaintLost.length &&
        paintedSelected &&
        paintedRows.every((x) => x.present && x.painted),
      finalFigures: n.figures.map((x) => ({
        id: x.line.id,
        text: x.text,
        box: x,
      })),
      finalLabels: [...n.labels].map(([i, l]) => ({ id: i.id, label: l })),
    };
  }
  return {
    baseline,
    measuredBodies,
    geometryCandidates: solutions.length,
    diagnostics,
    finalProof,
  };
}
declare global {
  interface Window {
    straubingCandidate?: () => ReturnType<typeof probe>;
  }
}
window.straubingCandidate = probe;

// Real production Frame after a public Picture.move in the existing native
// test harness. No prospective frame enters the actual near-recovery proof.
const affected = ["stadt-straubing", "bavariadirekt", "oevx"] as const;
const normal = (s: string) => s.replace(/[\s\u00ad-]/g, "").toLowerCase();
function nearSnapshot() {
  const intern = live as unknown as {
    last: Frame;
    text: Measure;
    painter: Painter;
  };
  const f = intern.last,
    focus = f.selection!.id,
    scene = sceneOf(f);
  const chosen = f.items.find((i) => i.id === focus)!;
  const trace = paintTrace(intern.painter, f);
  const textPaint = (text: string, x: number, y: number) =>
    trace.texts.some(
      (a) =>
        a.text === text &&
        Math.abs(a.x - x) < 1e-6 &&
        Math.abs(a.y - y) < 1e-6 &&
        a.alpha > 0,
    );
  const label = (id: string) => {
    const item = f.items.find((i) => i.id === id),
      l = item && f.labels.get(item);
    if (!item || !l) return { id, present: false };
    const x =
      l.align === "left"
        ? l.left + 2
        : l.align === "right"
          ? l.right - 2
          : (l.left + l.right) / 2;
    const fullName =
      normal(l.lines.join("")) === normal(f.institutions.get(id)!.short);
    const rows = l.rows.map((r, i) => {
      const box = rowBox(l, i),
        q = center(box);
      return {
        id: r.line?.id,
        text: r.text,
        box,
        hit: !!r.line && isLine(f, q, r.line),
        roundedHit: !!r.line && isLine(f, rounded(q), r.line),
        painted: textPaint(r.text, x, q.y),
      };
    });
    return {
      id,
      present: true,
      fullName,
      lines: l.lines,
      box: l,
      inside:
        l.left >= 0 &&
        l.right <= f.screen.width &&
        l.top >= 0 &&
        l.bottom <= f.screen.height - f.screen.foot,
      hit: isItem(f, nameCenter(l), id),
      roundedHit: isItem(f, rounded(nameCenter(l)), id),
      painted: l.lines.every((line, i) =>
        textPaint(line, x, l.top + (i + 0.5) * lineHeight.name),
      ),
      rows,
    };
  };
  const labels = [label(focus), ...affected.map(label)];
  const each = labels.every(
    (l) =>
      l.present && l.fullName && l.inside && l.hit && l.roundedHit && l.painted,
  );
  const expected = [
    [
      "stadt-straubing",
      "total stadt-straubing zv-sparkasse-niederbayern-mitte",
      "20,40 %",
    ],
    [
      "bavariadirekt",
      "total zv-sparkasse-niederbayern-mitte bavariadirekt",
      "offen",
    ],
    ["oevx", "total zv-sparkasse-niederbayern-mitte oevx", "offen"],
  ];
  const rowsRecovered = expected.every(([id, line, text]) =>
    labels
      .find((l) => l.id === id)
      ?.rows?.some(
        (r) =>
          r.id === line &&
          r.text === text &&
          r.hit &&
          r.roundedHit &&
          r.painted,
      ),
  );
  const own = f.open.filter((o) => o.own),
    byLine = new Map(scene.lines.map((x) => [x.line, x]));
  const sceneExact = own
    .filter((o) => {
      const s = byLine.get(o.line);
      return !!s && isLine(f, center(s.box), o.line);
    })
    .map((o) => o.line.id);
  return {
    focus,
    active: f.active,
    cloud: !!f.selection?.clouds,
    screen: f.screen,
    cameraK: f.camera.k,
    placeZoom: live!.place().zoom,
    focusPoint: { x: chosen.x, y: chosen.y },
    own: own.map((o) => o.line.id),
    sceneExact,
    labels,
    bothRecovered: each && rowsRecovered,
    rowsRecovered,
  };
}

// Diagnostic A only: paint the previously measured standard upper candidate
// after removing ONLY intersecting names/rows. Under the existing rules the
// three deferred rows make this explicitly RED; no production implementation.
function deferralDiagnostic() {
  const intern = live as unknown as {
    last: Frame;
    text: Measure;
    painter: Painter;
  };
  const f = intern.last,
    focus = f.items.find((i) => i.id === f.selection!.id)!;
  const old = sceneOf(f),
    oldPaint = paintTrace(intern.painter, f),
    drawn = actualStrokes(f);
  const beforeCoverage = traceCoverage(oldPaint, drawn);
  const area = {
    left: 0,
    top: 0,
    right: f.screen.width,
    bottom: f.screen.height - f.screen.foot,
  };
  const erasures = (p: Frame) => [
    ...p.labels.values(),
    ...p.figures,
    ...(p.headings ?? []),
  ];
  let pick: { wrap: number; box: Label } | undefined;
  for (let wrap = 93; wrap <= 150; wrap++) {
    const box = labelAt(
      focus,
      intern.text.block(focus.id, [], wrap),
      halfSymbol(true, f.screen.narrow),
      3,
    );
    if (
      inside(f, box) &&
      focus.y - halfSymbol(true, f.screen.narrow) - box.bottom >= 1 &&
      !staticBlockers(f, box, focus).length
    ) {
      pick = { wrap, box };
      break;
    }
  }
  if (!pick)
    return {
      possible: false,
      reason: "No source-measured standard upper body",
    };
  const removed = [...f.labels].filter(
    ([i, l]) => i !== focus && overlaps(pick!.box, l),
  );
  const labels = new Map(
    [...f.labels].filter(([i]) => !removed.some(([j]) => i === j)),
  );
  labels.set(focus, pick.box);
  const n = changedFrame(f, labels),
    scene = sceneOf(n),
    trace = paintTrace(intern.painter, n);
  const afterCoverage = traceCoverage(trace, drawn);
  const afterDraws = new Set(
    trace.draws.map((a) => JSON.stringify([key(a), a.w, a.h, a.alpha])),
  );
  const lostPainted = oldPaint.draws.filter(
    (a) => !afterDraws.has(JSON.stringify([key(a), a.w, a.h, a.alpha])),
  );
  const current = new Map(scene.lines.map((s) => [s.line, s])),
    own = f.open.filter((o) => o.own);
  const inViewport = (p: Point) =>
    p.x >= 0 &&
    p.x <= f.screen.width &&
    p.y >= 0 &&
    p.y <= f.screen.height - f.screen.foot;
  const targets = own.map((o) => {
    const l = current.get(o.line);
    if (!l)
      return {
        id: o.line.id,
        scene: false,
        raw: false,
        rounded: false,
        grid: false,
        longitudinal: false,
      };
    const c = center(l.box),
      p = rounded(c),
      exact = (q: Point) => inViewport(q) && isLine(n, q, o.line);
    const grid = Array.from({ length: 9 }, (_, i) =>
      point(p.x + (i % 3) - 1, p.y + Math.floor(i / 3) - 1),
    ).every(exact);
    const dx = o.to.x - o.from.x,
      dy = o.to.y - o.from.y,
      d = Math.hypot(dx, dy);
    const longitudinal =
      l.figure ||
      Array.from({ length: 15 }, (_, i) =>
        point(
          Math.round(p.x + (dx / d) * (i - 7)),
          Math.round(p.y + (dy / d) * (i - 7)),
        ),
      ).every(exact);
    return {
      id: o.line.id,
      scene: true,
      figure: l.figure,
      center: c,
      raw: exact(c),
      rounded: exact(p),
      grid,
      longitudinal,
    };
  });
  const oldLost = old.lines
    .filter(
      (l) =>
        isLine(f, center(l.box), l.line) &&
        (!isLine(n, center(l.box), l.line) ||
          (isLine(f, rounded(center(l.box)), l.line) &&
            !isLine(n, rounded(center(l.box)), l.line))),
    )
    .map((l) => l.line.id);
  const centersLost = f.items
    .filter((i) => isItem(f, i, i.id) && !isItem(n, i, i.id))
    .map((i) => i.id);
  const er = erasures(f),
    nr = erasures(n);
  const lostPositive = drawn
    .filter(
      (s) =>
        visibleStrokeLength(s, area, er) > 1e-6 &&
        visibleStrokeLength(s, area, nr) <= 1e-6,
    )
    .map((s) => s.line.id);
  const ownErased = drawn
    .filter((s) => s.own && visibleStrokeLength(s, area, nr) <= 1e-6)
    .map((s) => s.line.id);
  const deferred = removed.flatMap(([i, l]) =>
    l.rows.map((r) => ({
      neighbor: i.id,
      id: r.line?.id,
      text: r.text,
      originalVisible:
        !!r.line && old.lines.some((s) => s.line === r.line && s.figure),
      prospectiveVisible:
        !!r.line && scene.lines.some((s) => s.line === r.line && s.figure),
    })),
  );
  const selectedPainted = pick.box.lines.every((text, i) =>
    trace.texts.some(
      (a) =>
        a.text === text &&
        Math.abs(a.y - (pick!.box.top + (i + 0.5) * lineHeight.name)) < 1e-6 &&
        a.alpha > 0,
    ),
  );
  const out = {
    possible: true,
    pick,
    targets,
    oldLost,
    centersLost,
    paint: {
      beforeMissing: beforeCoverage,
      afterMissing: afterCoverage,
      lostPainted,
      positiveStrokeLost: lostPositive,
      ownErased,
      selectedPainted,
    },
    deferred,
    strictCurrentRule:
      deferred.every((x) => !x.originalVisible || x.prospectiveVisible) &&
      !oldLost.length,
    allCurrentRobust: targets.every(
      (x) => x.scene && x.raw && x.rounded && x.grid && x.longitudinal,
    ),
  };
  // Undo hypothetical painting; never modify Picture.last or source layout.
  paintTrace(intern.painter, f);
  return out;
}
declare global {
  interface Window {
    straubingNearSnapshot?: () => ReturnType<typeof nearSnapshot>;
    straubingDeferralDiagnostic?: () => ReturnType<typeof deferralDiagnostic>;
  }
}
window.straubingNearSnapshot = nearSnapshot;
window.straubingDeferralDiagnostic = deferralDiagnostic;
