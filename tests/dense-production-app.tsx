// Native public-app observation only. No placement or camera is replaced.
import "./picture-observer.ts";
import "../src/app.tsx";
import { center, gap, overlaps, square, type Point } from "../src/point.ts";
import { figureText } from "../src/lines.ts";
import { figureFont } from "../src/lettering.ts";
import { hintHeight } from "../src/frame.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import { within } from "../src/way-layout.ts";
type Tile = { x: number; y: number; diameter: number; alpha: number };
type Stroke = { from: Point; to: Point; alpha: number };
type Ink = { tiles: Tile[]; strokes: Stroke[]; path: Point[] };
const tracked = new WeakMap<CanvasRenderingContext2D, Ink>();
function ink(c: CanvasRenderingContext2D) {
  let a = tracked.get(c);
  if (!a) {
    a = { tiles: [], strokes: [], path: [] };
    tracked.set(c, a);
  }
  return a;
}
const proto = CanvasRenderingContext2D.prototype,
  clear = proto.clearRect,
  draw = proto.drawImage,
  begin = proto.beginPath,
  move = proto.moveTo,
  line = proto.lineTo,
  stroke = proto.stroke;
proto.clearRect = function (
  this: CanvasRenderingContext2D,
  ...args: [number, number, number, number]
) {
  const a = ink(this);
  a.tiles = [];
  a.strokes = [];
  return Reflect.apply(clear, this, args);
};
proto.drawImage = function (
  this: CanvasRenderingContext2D,
  ...args: unknown[]
) {
  if (args.length === 5) {
    const [, x, y, w, h] = args as [
      CanvasImageSource,
      number,
      number,
      number,
      number,
    ];
    ink(this).tiles.push({
      x: x + w / 2,
      y: y + h / 2,
      diameter: w,
      alpha: this.globalAlpha,
    });
  }
  return Reflect.apply(draw, this, args);
} as typeof draw;
proto.beginPath = function (this: CanvasRenderingContext2D) {
  ink(this).path = [];
  return Reflect.apply(begin, this, []);
};
proto.moveTo = function (this: CanvasRenderingContext2D, x: number, y: number) {
  ink(this).path.push({ x, y });
  return Reflect.apply(move, this, [x, y]);
};
proto.lineTo = function (this: CanvasRenderingContext2D, x: number, y: number) {
  ink(this).path.push({ x, y });
  return Reflect.apply(line, this, [x, y]);
};
proto.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
  const a = ink(this);
  if (!args.length && a.path.length === 2 && this.globalAlpha > 0)
    a.strokes.push({ from: a.path[0], to: a.path[1], alpha: this.globalAlpha });
  return Reflect.apply(stroke, this, args);
} as typeof stroke;
const picture = () => window.atlasPicture!;
const identify = (h: ReturnType<ReturnType<typeof picture>["hit"]>) =>
  !h
    ? null
    : "institution" in h
      ? "institution:" + h.institution
      : "line:" + h.line.id;
const hits = (p: Point) => {
  const a = picture(),
    q = { x: Math.round(p.x), y: Math.round(p.y) };
  return [
    identify(a.hit(p)),
    identify(a.hit(q)),
    identify(a.referenceHit(p)),
    identify(a.referenceHit(q)),
  ];
};
const norm = (s: string) => s.replace(/[\s\u00ad-]/g, "");
function canvases() {
  return [...document.querySelectorAll<HTMLCanvasElement>(".viewport canvas")]
    .map((c) => c.getContext("2d")!)
    .filter(Boolean);
}
function tileAt(p: Point, symbol: boolean) {
  for (const c of canvases()) {
    const actual = ink(c).tiles.find(
      (t) =>
        gap(t, p) < 1e-5 &&
        t.alpha > 0.3 &&
        (symbol ? t.diameter > 20 : Math.abs(t.diameter - 14) < 0.01),
    );
    if (!actual) continue;
    const ratio = c.canvas.width / picture().frame()!.screen.width;
    const x = Math.round(p.x * ratio),
      y = Math.round(p.y * ratio);
    if (x < 0 || y < 0 || x >= c.canvas.width || y >= c.canvas.height) continue;
    const pixel = [...c.getImageData(x, y, 1, 1).data];
    if (pixel[3] > 0) return { ...actual, pixel };
  }
}
function strokeAt(from: Point, to: Point) {
  return canvases().some((c) =>
    ink(c).strokes.some(
      (s) => gap(s.from, from) < 1e-5 && gap(s.to, to) < 1e-5 && s.alpha > 0.3,
    ),
  );
}
function stationAt(id: string) {
  const f = picture().frame()!;
  const item = f.items.find((n) => n.id === id),
    label = item && f.labels.get(item),
    symbol = !!item && f.symbols.has(item),
    p = f.positions.get(id)!;
  return {
    id,
    p,
    symbol,
    tile: item && tileAt(p, symbol),
    label: label && {
      left: label.left,
      right: label.right,
      top: label.top,
      bottom: label.bottom,
      lines: label.lines,
    },
    full:
      !!label &&
      norm(label.lines.join("")) === norm(f.institutions.get(id)!.short),
    hits: hits(p),
    nameHits: label && hits(center(label)),
  };
}
function edgeAt(id: string) {
  const f = picture().frame()!,
    way = f.selection!.way!,
    line = way.lines.find((l) => l.id === id)!,
    scene = picture().scene()!,
    { width, height, foot } = f.screen,
    own = f.open.filter((o) => o.own),
    erased = [...f.labels.values(), ...f.figures, ...(f.headings ?? [])];
  const o = own.find((o) => o.line === line),
    drawn = scene.lines.find((l) => l.line === line),
    figure = f.figures.find((g) => g.line === line);
  return {
    id: line.id,
    source: line.source,
    target: line.target,
    expected: figureText(line),
    value: figure?.text,
    figure: !!drawn?.figure,
    box: drawn && {
      left: drawn.box.left,
      right: drawn.box.right,
      top: drawn.box.top,
      bottom: drawn.box.bottom,
    },
    from: o?.from,
    to: o?.to,
    painted: !!o && strokeAt(o.from, o.to),
    visible: o
      ? visibleStrokeLength(
          o,
          { left: 0, top: 0, right: width, bottom: height - foot },
          erased,
        )
      : 0,
    hits: drawn && hits(center(drawn.box)),
  };
}
function snapshot() {
  const f = picture().frame()!,
    way = f.selection!.way!,
    { width, height, foot } = f.screen;
  const ids = [...way.sides.keys()],
    lines = way.lines;
  const stations = ids.map(stationAt);
  const edges = lines.map((l) => edgeAt(l.id));
  const dense = way.dense && {
    destination: way.dense.destination,
    protected: [...way.dense.protectedFigures],
    deferred: way.dense.deferred,
  };
  const geometry = {
    k0: f.selection!.k0,
    middle: way.middle,
    box: way.box,
    points: ids.map((id) => [id, f.selection!.net.get(id), way.sides.get(id)]),
  };
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = figureFont;
  const absent = edges
    .filter((e) => !e.figure)
    .map((e) => {
      if (!e.from || !e.to) return { id: e.id, bare: -1 };
      const w = c.measureText(e.expected).width + 6,
        from = e.from,
        to = e.to;
      const slots = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7].map(
        (t) => {
          const x = from.x + (to.x - from.x) * t,
            y = from.y + (to.y - from.y) * t,
            box = {
              left: x - w / 2,
              right: x + w / 2,
              top: y - 7,
              bottom: y + 7,
            };
          const foreign = edges
            .filter(
              (a) =>
                a.id !== e.id &&
                a.from &&
                a.to &&
                within(a.from, a.to, box) > 0,
            )
            .map((a) => a.id);
          const mandatory = stations
            .filter((a) =>
              overlaps(
                box,
                square(
                  a.p,
                  a.symbol ? (a.id === f.selection!.id ? 20 : 14) : 9,
                ),
              ),
            )
            .map((a) => a.id);
          const endpointLabels = stations
            .filter(
              (a) =>
                (a.id === f.selection!.id || a.id === way.destination) &&
                a.label &&
                overlaps(box, a.label),
            )
            .map((a) => a.id);
          const outside =
            box.left < 2 ||
            box.top < 2 ||
            box.right > width - 2 ||
            box.bottom > height - foot - hintHeight;
          return { t, box, foreign, mandatory, endpointLabels, outside };
        },
      );
      return {
        id: e.id,
        width: w,
        bare: slots.filter(
          (s) =>
            !s.foreign.length &&
            !s.mandatory.length &&
            !s.endpointLabels.length &&
            !s.outside,
        ).length,
        slots,
      };
    });
  return {
    screen: f.screen,
    camera: f.camera,
    z: f.camera.k / f.selection!.k0,
    focus: f.selection!.id,
    geometry,
    stations,
    edges,
    dense,
    absent,
  };
}
const tick = async () => {
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
};
async function near() {
  const p = picture(),
    initial = snapshot(),
    mid = {
      x: initial.screen.width / 2,
      y: (initial.screen.height - initial.screen.foot) / 2,
    };
  const ids = initial.stations.map((s) => s.id),
    lines = initial.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    }));
  const allNames = new Set<string>(),
    allValues = new Set<string>(),
    rows: unknown[] = [];
  async function bring(at: () => Point) {
    for (let i = 0; i < 24; i++) {
      const a = at(),
        dx = Math.max(
          -initial.screen.width / 3,
          Math.min(initial.screen.width / 3, a.x - mid.x),
        ),
        dy = Math.max(
          -(initial.screen.height - initial.screen.foot) / 3,
          Math.min(
            (initial.screen.height - initial.screen.foot) / 3,
            a.y - mid.y,
          ),
        );
      if (Math.hypot(dx, dy) < 1) break;
      p.move(1, { x: mid.x + dx, y: mid.y + dy }, mid);
      await tick();
    }
  }
  for (const desired of [2.4, 5.7]) {
    const f = p.frame()!;
    p.move(desired / (f.camera.k / f.selection!.k0), mid);
    await tick();
    const z = p.frame()!.camera.k / p.frame()!.selection!.k0;
    for (const id of ids.filter((id) => !allNames.has(id))) {
      await bring(() => p.frame()!.positions.get(id)!);
      const a = stationAt(id);
      const ok =
        a.symbol &&
        !!a.tile &&
        a.full &&
        a.hits.every((h) => h === "institution:" + id) &&
        a.nameHits?.every((h) => h === "institution:" + id);
      rows.push({ z, station: a, ok });
      if (ok) allNames.add(id);
    }
    for (const line of lines.filter((l) => !allValues.has(l.id))) {
      await bring(() => {
        const g = p.frame()!,
          a = g.positions.get(line.source)!,
          b = g.positions.get(line.target)!;
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      });
      const a = edgeAt(line.id);
      const ok =
        a.figure &&
        a.value === a.expected &&
        a.painted &&
        a.visible > 1e-6 &&
        a.hits?.every((h) => h === "line:" + line.id);
      rows.push({ z, edge: a, ok });
      if (ok) allValues.add(line.id);
    }
  }
  return {
    names: [...allNames],
    values: [...allValues],
    geometry: snapshot().geometry,
    rows,
  };
}
declare global {
  interface Window {
    densePublicSnapshot: typeof snapshot;
    densePublicNear: typeof near;
  }
}
window.densePublicSnapshot = snapshot;
window.densePublicNear = near;
