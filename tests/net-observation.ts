// Inspect the final actual canvas paint, not just the map's accessible buttons.
import type { Frame } from "../src/frame.ts";
import { rowBox, lineHeight } from "../src/lettering.ts";
import type { Line } from "../src/lines.ts";
import type { Picture, Scene } from "../src/picture.ts";
import {
  center,
  gap,
  overlaps,
  square,
  type Point,
  type Rect,
} from "../src/point.ts";
import type { Sprites } from "../src/sprites.tsx";
import { symbolBodyRadius } from "../src/symbols.ts";
import type { NetObservation } from "./net-reachability.ts";
import { visibleLength, type Stroke } from "./physical-way.ts";

const rounded = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) });
const key = (p: Point) => [p.x, p.y].map((n) => n.toFixed(3)).join();
const inside = (a: Rect, b: Rect) =>
  a.left >= b.left &&
  a.right <= b.right &&
  a.top >= b.top &&
  a.bottom <= b.bottom;

type Tile = { kind: string; symbol: boolean; diameter?: number };
type PaintedStroke = Stroke & { dash: number[] };
/** The canvas and its final full render are a public output of Picture. */
export function watchNet(
  below: HTMLCanvasElement,
  above: HTMLCanvasElement,
  sprites: Sprites,
  draw: () => void,
  omitStroke?: (stroke: PaintedStroke) => boolean,
) {
  const strokes: PaintedStroke[] = [];
  const marks = new Map<string, Tile[]>();
  const words: (Point & { text: string })[] = [];
  const bottom = below.getContext("2d")!;
  const top = above.getContext("2d")!;
  const original = {
    clearRect: bottom.clearRect,
    beginPath: bottom.beginPath,
    moveTo: bottom.moveTo,
    lineTo: bottom.lineTo,
    stroke: bottom.stroke,
  };
  const topOriginal = {
    clearRect: top.clearRect,
    drawImage: top.drawImage,
    fillText: top.fillText,
  };
  const tiles = new Map<HTMLCanvasElement, Tile>();
  for (const [kind, tile] of sprites.stars)
    tiles.set(tile, { kind, symbol: false });
  for (const [kind, tile] of sprites.symbols)
    tiles.set(tile, { kind, symbol: true });
  let path: Point[] = [];
  bottom.clearRect = function (...args) {
    strokes.length = 0;
    original.clearRect.apply(this, args);
  };
  bottom.beginPath = function () {
    path = [];
    original.beginPath.call(this);
  };
  bottom.moveTo = function (x, y) {
    path.push({ x, y });
    original.moveTo.call(this, x, y);
  };
  bottom.lineTo = function (x, y) {
    path.push({ x, y });
    original.lineTo.call(this, x, y);
  };
  bottom.stroke = function (
    this: CanvasRenderingContext2D,
    ...args: unknown[]
  ) {
    if (!args.length && path.length === 2 && this.globalAlpha > 0) {
      const stroke = {
        from: path[0],
        to: path[1],
        width: this.lineWidth,
        dash: this.getLineDash(),
      };
      if (omitStroke?.(stroke)) return;
      strokes.push(stroke);
    }
    Reflect.apply(original.stroke, this, args);
  } as typeof bottom.stroke;
  top.clearRect = function (...args) {
    marks.clear();
    words.length = 0;
    topOriginal.clearRect.apply(this, args);
  };
  top.drawImage = function (
    this: CanvasRenderingContext2D,
    ...args: unknown[]
  ) {
    const tile = tiles.get(args[0] as HTMLCanvasElement);
    if (args.length === 5 && tile && this.globalAlpha > 0.3) {
      const [, x, y, w, h] = args as [
        HTMLCanvasElement,
        number,
        number,
        number,
        number,
      ];
      if (w > 0 && h > 0) {
        const at = key({ x: x + w / 2, y: y + h / 2 });
        marks.set(at, [
          ...(marks.get(at) ?? []),
          { ...tile, diameter: Math.min(w, h) },
        ]);
      }
    }
    Reflect.apply(topOriginal.drawImage, this, args);
  } as typeof top.drawImage;
  top.fillText = function (text, x, y, maxWidth) {
    if (this.globalAlpha > 0.3) words.push({ text, x, y });
    if (maxWidth === undefined) topOriginal.fillText.call(this, text, x, y);
    else topOriginal.fillText.call(this, text, x, y, maxWidth);
  };
  try {
    draw();
  } finally {
    Object.assign(bottom, original);
    Object.assign(top, topOriginal);
  }
  return { strokes, marks, words };
}

/** A conservative label rectangle can cover pixels the glyphs have not painted. */
export function compositedStrokePixels(
  below: HTMLCanvasElement,
  above: HTMLCanvasElement,
  sprites: Sprites,
  stroke: PaintedStroke,
  frame: { width: number; height: number; foot: number },
  redraw: () => void,
) {
  const scale = below.width / frame.width;
  const margin = (stroke.width / 2 + 1) * scale;
  const { from, to } = stroke;
  const left = Math.max(0, Math.floor(Math.min(from.x, to.x) * scale - margin));
  const top = Math.max(0, Math.floor(Math.min(from.y, to.y) * scale - margin));
  const right = Math.min(
    below.width,
    Math.ceil(Math.max(from.x, to.x) * scale + margin),
  );
  const bottom = Math.min(
    Math.floor((frame.height - frame.foot) * scale),
    Math.ceil(Math.max(from.y, to.y) * scale + margin),
  );
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return 0;
  const crop = document.createElement("canvas");
  crop.width = width;
  crop.height = height;
  const context = crop.getContext("2d")!;
  const pixels = () => {
    context.clearRect(0, 0, width, height);
    for (const canvas of [below, above])
      context.drawImage(canvas, left, top, width, height, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  };
  const before = pixels();
  let omitted = 0;
  let without: Uint8ClampedArray;
  try {
    watchNet(below, above, sprites, redraw, (candidate) => {
      if (
        gap(candidate.from, from) >= 1e-6 ||
        gap(candidate.to, to) >= 1e-6 ||
        candidate.dash.join(",") !== stroke.dash.join(",")
      )
        return false;
      omitted++;
      return true;
    });
    without = pixels();
  } finally {
    redraw();
  }
  if (omitted !== 1 || !pixels().every((value, i) => value === before[i]))
    return 0;
  let changed = 0;
  for (let i = 0; i < before.length; i += 4)
    if (before.subarray(i, i + 4).some((value, j) => value !== without[i + j]))
      changed++;
  return changed;
}

/** Count actual sprite calls by position, kind and symbol status. Overlapping
 * overview stars need not have distinct hit targets, but one paint call
 * cannot stand for two stations even if their rounded positions coincide. */
export function paintedCloudMembers(
  points: readonly { id: string; x: number; y: number; symbol: boolean }[],
  institutions: ReadonlyMap<string, { kind: string }>,
  marks: ReadonlyMap<string, readonly { kind: string; symbol: boolean }[]>,
) {
  const groups = new Map<
    string,
    { ids: string[]; at: string; kind: string; symbol: boolean }
  >();
  for (const p of points) {
    const kind = institutions.get(p.id)?.kind;
    if (!kind) continue;
    const at = key(p),
      group = JSON.stringify([at, kind, p.symbol]);
    const found = groups.get(group);
    if (found) found.ids.push(p.id);
    else groups.set(group, { ids: [p.id], at, kind, symbol: p.symbol });
  }
  const painted = new Set<string>();
  for (const { ids, at, kind, symbol } of groups.values())
    if (
      (marks.get(at)?.filter((m) => m.kind === kind && m.symbol === symbol)
        .length ?? 0) >= ids.length
    )
      for (const id of ids) painted.add(id);
  return painted;
}

type SymbolCanvas = { canvas: HTMLCanvasElement; redraw: () => void };

/** An empty corner of the own label box need not cover any part of the symbol. */
function clearOfText(
  { canvas, redraw }: SymbolCanvas,
  at: Point,
  radius: number,
  scale: number,
) {
  const context = canvas.getContext("2d")!;
  const center = { x: at.x * scale, y: at.y * scale };
  const reach = radius * scale;
  const left = Math.floor(center.x - reach);
  const top = Math.floor(center.y - reach);
  const width = Math.ceil(center.x + reach) - left;
  const height = Math.ceil(center.y + reach) - top;
  const read = () => context.getImageData(left, top, width, height).data;
  const painted = read();
  const { fillText, strokeText } = context;
  let bare: Uint8ClampedArray;
  try {
    context.fillText = () => {};
    context.strokeText = () => {};
    redraw();
    bare = read();
  } finally {
    context.fillText = fillText;
    context.strokeText = strokeText;
    redraw();
  }
  for (let y = 0; y < height; y++) {
    const dy = Math.max(top + y - center.y, center.y - (top + y + 1), 0);
    for (let x = 0; x < width; x++) {
      // Check the whole pixel square against the symbol's painted ring.
      const dx = Math.max(left + x - center.x, center.x - (left + x + 1), 0);
      if (Math.hypot(dx, dy) > reach) continue;
      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 4; channel++)
        if (painted[offset + channel] !== bare[offset + channel]) return false;
    }
  }
  return true;
}

/** A line omitted from Scene can still be painted; only the real stroke counts. */
export function observeNet(
  picture: Picture,
  scene: Scene,
  paint: ReturnType<typeof watchNet>,
  own: readonly Line[],
  members: readonly string[],
  pose: string,
  symbolCanvas?: SymbolCanvas,
  visibleStrokePixels?: (stroke: PaintedStroke) => number,
): NetObservation {
  // The settled frame associates actual canvas strokes and text baselines with
  // exact relationship identities, as the existing physical way test does.
  const frame = (picture as unknown as { last: Frame }).last;
  const visible = {
    left: 0,
    top: 0,
    right: frame.screen.width,
    bottom: frame.screen.height - scene.foot - (scene.unnamed ? 18 : 0),
  };
  const inView = (p: Point) =>
    p.x >= visible.left &&
    p.x < visible.right &&
    p.y >= visible.top &&
    p.y < visible.bottom;
  const written = (text: string, p: Point) =>
    paint.words.some((w) => w.text === text && gap(w, p) < 1e-6);
  const lineHit = (line: Line, p: Point) =>
    [p, rounded(p)].every((at) => {
      const hit = inView(at) && picture.hit(at);
      return !!hit && "line" in hit && hit.line === line;
    });
  const labelX = (box: NonNullable<Scene["institutions"][number]["name"]>) =>
    box.align === "left"
      ? box.left + 2
      : box.align === "right"
        ? box.right - 2
        : center(box).x;
  const clear = (
    box: Rect,
    labelOwner?: string,
    figureOwner?: Line,
    symbolOwner?: string,
  ) =>
    inside(box, visible) &&
    [...frame.labels].every(
      ([item, label]) => item.id === labelOwner || !overlaps(box, label),
    ) &&
    frame.figures.every((f) => f.line === figureOwner || !overlaps(box, f)) &&
    scene.institutions.every((p) => {
      if (p.id === symbolOwner || !paint.marks.has(key(p))) return true;
      const dx = Math.max(box.left - p.x, 0, p.x - box.right);
      const dy = Math.max(box.top - p.y, 0, p.y - box.bottom);
      return Math.hypot(dx, dy) >= (p.symbol ? p.size / 2 - 1 : 3);
    });
  const result: NetObservation = { pose, members: [], lines: [] };
  for (const id of members) {
    const place = scene.institutions.find((n) => n.id === id);
    if (!place) continue;
    const tile = paint.marks
      .get(key(place))
      ?.find(
        (m) =>
          m.kind === frame.institutions.get(id)?.kind &&
          m.symbol === place.symbol,
      );
    const painted = !place.pale && inView(place) && !!tile;
    const at = [0, -3, 3]
      .flatMap((dx) =>
        [0, -3, 3].map((dy) => ({ x: place.x + dx, y: place.y + dy })),
      )
      .find((p) =>
        [p, rounded(p)].every((at) => {
          const hit = inView(at) && picture.hit(at);
          return !!hit && "institution" in hit && hit.institution === id;
        }),
      );
    const clearOfDisk = (box: Rect) => {
      const dx = Math.max(box.left - place.x, 0, place.x - box.right);
      const dy = Math.max(box.top - place.y, 0, place.y - box.bottom);
      return Math.hypot(dx, dy) >= place.size / 2 - 1;
    };
    const diskClear =
      frame.figures.every(clearOfDisk) &&
      [...frame.labels].every(
        ([owner, box]) =>
          clearOfDisk(box) ||
          (owner.id === id &&
            symbolCanvas &&
            clearOfText(
              symbolCanvas,
              place,
              symbolBodyRadius(place.size),
              symbolCanvas.canvas.width / frame.screen.width,
            )),
      ) &&
      scene.institutions.every(
        (other) =>
          other.id === id ||
          !other.symbol ||
          !paint.marks.has(key(other)) ||
          gap(place, other) >= (place.size + other.size) / 2,
      );
    const name = place.name;
    result.members.push({
      id,
      painted,
      symbol:
        place.symbol &&
        !!tile &&
        (tile.diameter ?? 0) >= place.size &&
        inside(square(place, place.size / 2), visible) &&
        diskClear,
      hit: !!at,
      at: at && rounded(at),
      name:
        name &&
        clear(name, id, undefined, id) &&
        name.lines.every((text, i) =>
          written(text, {
            x: labelX(name),
            y: name.top + (i + 0.5) * lineHeight.name,
          }),
        )
          ? name.lines
          : undefined,
    });
  }
  const erased = [
    ...frame.labels.values(),
    ...frame.figures,
    ...scene.institutions.map((p) => square(p, p.symbol ? p.size / 2 : 9)),
  ];
  for (const line of own) {
    const open = frame.open.find((o) => o.own && o.line === line);
    if (!open) continue;
    const sameStroke = (s: Stroke) =>
      gap(s.from, open.from) < 1e-6 && gap(s.to, open.to) < 1e-6;
    const strokes = paint.strokes.filter(
      (s) =>
        sameStroke(s) ||
        (gap(s.from, open.to) < 1e-6 && gap(s.to, open.from) < 1e-6),
    );
    const painted =
      strokes.length === 1 &&
      sameStroke(strokes[0]) &&
      (visibleLength(strokes[0], visible, erased) > 1e-6 ||
        (visibleStrokePixels?.(strokes[0]) ?? 0) > 0);
    const drawn = scene.lines.find((l) => l.own && l.line === line);
    const points = [0.5, 0.25, 0.75, 0.125, 0.375, 0.625, 0.875].map((t) => ({
      x: open.from.x + (open.to.x - open.from.x) * t,
      y: open.from.y + (open.to.y - open.from.y) * t,
    }));
    if (drawn) points.unshift(center(drawn.box));
    let at = points.find((p) => lineHit(line, p));
    const hitBlockers = new Set<string>();
    if (!at && pose.startsWith("opening")) {
      // Examine the actual straight stroke at whole-pixel spacing only when
      // the normal distinct tapping point failed; report what consumes it.
      const length = Math.ceil(gap(open.from, open.to));
      for (let i = 0; i <= length && !at; i++) {
        const t = i / Math.max(1, length);
        const p = {
          x: open.from.x + (open.to.x - open.from.x) * t,
          y: open.from.y + (open.to.y - open.from.y) * t,
        };
        if (!inView(p)) continue;
        if (lineHit(line, p)) {
          at = p;
          break;
        }
        const hit = picture.hit(rounded(p));
        hitBlockers.add(
          !hit
            ? "no target"
            : "line" in hit
              ? hit.line === line
                ? "unstable target"
                : "line:" + hit.line.id
              : "station:" + hit.institution,
        );
      }
    }
    let quote: string | undefined;
    const figure = frame.figures.find((f) => f.line === line);
    if (
      figure &&
      clear(figure, undefined, line) &&
      written(figure.text, center(figure))
    )
      quote = figure.text;
    else
      for (const [item, box] of frame.labels) {
        const rows = box.rows.flatMap((row, i) =>
          row.line === line ? [{ text: row.text, box: rowBox(box, i) }] : [],
        );
        if (
          rows.length &&
          rows.every(
            (r) =>
              clear(r.box, item.id) &&
              written(r.text, { x: labelX(box), y: center(r.box).y }),
          )
        )
          quote = rows.map((r) => r.text).join(" ");
      }
    result.lines.push({
      id: line.id,
      painted,
      hit: !!at,
      at: at && rounded(at),
      quote,
      hitBlockers: hitBlockers.size ? [...hitBlockers] : undefined,
    });
  }
  return result;
}
