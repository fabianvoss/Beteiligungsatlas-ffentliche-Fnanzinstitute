import { Painter } from "../src/paint.ts";
import { Picture } from "../src/picture.ts";
import { ends, type Frame } from "../src/frame.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { spots } from "../src/closeup.ts";
import { figureText, rowsOf } from "../src/lines.ts";
import { lineHeight, nameWidth, rowBox } from "../src/lettering.ts";
import { halfSymbol, wayPointRoom } from "../src/sizes.ts";
import { gap, holds, mix, overlaps, square } from "../src/point.ts";
import type { Measure } from "../src/open-sky.ts";
import {
  compositedStrokePixels,
  watchNet,
  observeNet,
  paintedCloudMembers,
} from "./net-observation.ts";
import { visibleLength } from "./physical-way.ts";
import "../src/app.tsx";
let live: Picture | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};
const original = Painter.prototype.paint;
let last:
  | {
      frame: Frame;
      canvases: { below: HTMLCanvasElement; above: HTMLCanvasElement };
      sprites: Sprites;
      redraw: () => void;
      paint: ReturnType<typeof watchNet>;
      dashes: { x: number; y: number; a: number; b: number; dash: number[] }[];
    }
  | undefined;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites || !frame.selection) return original.call(this, frame, step);
  let path: { x: number; y: number }[] = [];
  const dashes: {
    x: number;
    y: number;
    a: number;
    b: number;
    dash: number[];
  }[] = [];
  const old = {
    beginPath: below.beginPath,
    moveTo: below.moveTo,
    lineTo: below.lineTo,
    stroke: below.stroke,
  };
  below.beginPath = function () {
    path = [];
    old.beginPath.call(this);
  };
  below.moveTo = function (x, y) {
    path.push({ x, y });
    old.moveTo.call(this, x, y);
  };
  below.lineTo = function (x, y) {
    path.push({ x, y });
    old.lineTo.call(this, x, y);
  };
  below.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    if (!args.length && path.length === 2 && this.globalAlpha > 0)
      dashes.push({
        ...path[0],
        a: path[1].x,
        b: path[1].y,
        dash: this.getLineDash(),
      });
    Reflect.apply(old.stroke, this, args);
  } as typeof below.stroke;
  let result = false;
  try {
    const paint = watchNet(below.canvas, above.canvas, sprites, () => {
      result = original.call(this, frame, step);
    });
    last = {
      frame,
      canvases: { below: below.canvas, above: above.canvas },
      sprites,
      redraw: () => original.call(this, frame, step),
      paint,
      dashes,
    };
  } finally {
    Object.assign(below, old);
  }
  return result;
};
function observed(lineId?: string) {
  if (!last || !live) throw Error("no frame");
  const { frame, paint, dashes, canvases, sprites, redraw } = last;
  if ((live as unknown as { last: Frame }).last !== frame)
    throw Error("not final");
  const scene = sceneOf(frame),
    own = frame.open.filter((o) => o.own && (!lineId || o.line.id === lineId)),
    members = [...new Set(own.flatMap((o) => [o.line.source, o.line.target]))];
  const pixelCounts = new Map<(typeof paint.strokes)[number], number>();
  const visibleStrokePixels = (stroke: (typeof paint.strokes)[number]) => {
    const known = pixelCounts.get(stroke);
    if (known !== undefined) return known;
    const pixels = compositedStrokePixels(
      canvases.below,
      canvases.above,
      sprites,
      stroke,
      frame.screen,
      redraw,
    );
    pixelCounts.set(stroke, pixels);
    return pixels;
  };
  const evidence = observeNet(
    live,
    scene,
    paint,
    own.map((o) => o.line),
    members,
    "opening",
    undefined,
    visibleStrokePixels,
  );
  const zone = document
    .querySelector(".viewport canvas")!
    .getBoundingClientRect();
  // Own names leave room for painted neighboring stars as well as symbols.
  const hitStars = new Set(
    evidence.members
      .filter(({ painted, hit, symbol }) => painted && hit && !symbol)
      .map(({ id }) => id),
  );
  const protectedStars = scene.institutions.filter(
    (p) => !p.symbol && hitStars.has(p.id),
  );
  // Conservative room proof for a proven stake in a narrow, non-way net. Every
  // possible full name+quote slot must be blocked by the edge or an actual
  // painted own detail. Names and figures must have independent observed
  // paint evidence; an empty or merely planned slot is not a blocker.
  const room = (lineId ? [] : own).flatMap(({ line }) => {
    if (
      !frame.screen.narrow ||
      frame.selection?.way ||
      line.style === "unproven" ||
      !line.value
    )
      return [];
    const id = line.source === frame.selection?.id ? line.target : line.source;
    const place = scene.institutions.find((p) => p.id === id);
    const actualSymbol = (p: NonNullable<typeof place>) =>
      p.symbol &&
      !!paint.marks
        .get([p.x, p.y].map((n) => n.toFixed(3)).join())
        ?.some(
          (m) => m.symbol && m.kind === frame.institutions.get(p.id)?.kind,
        );
    const member = evidence.members.find((m) => m.id === id);
    if (
      !place ||
      !member?.painted ||
      !member.hit ||
      place.symbol !== member.symbol ||
      (place.symbol && !actualSymbol(place))
    )
      return [];
    // With multiple incident rows the single-line block is not sufficient.
    if (
      own.filter(({ line }) => line.source === id || line.target === id)
        .length !== 1
    )
      return [];
    const rows = rowsOf(line);
    const measure = (live as unknown as { text: Measure }).text;
    const block = measure.block(id, rows, nameWidth);
    const protectedSymbols = scene.institutions.filter(
      (p) => members.includes(p.id) && actualSymbol(p),
    );
    const protectedDetails = [
      ...[...frame.labels].flatMap(([owner, box]) =>
        owner.id !== id &&
        evidence.members.some(
          (m) =>
            m.id === owner.id &&
            m.painted &&
            m.hit &&
            m.name?.join(" ") === box.lines.join(" "),
        )
          ? [
              {
                id: "name:" + owner.id,
                box: {
                  left: box.left,
                  top: box.top,
                  right: box.right,
                  bottom: box.top + box.lines.length * lineHeight.name,
                },
              },
              ...box.rows.flatMap((row, i) =>
                row.line &&
                row.line !== line &&
                evidence.lines.some(
                  (l) =>
                    l.id === row.line?.id &&
                    l.painted &&
                    l.hit &&
                    l.quote === row.text,
                )
                  ? [{ id: "quote:" + row.line.id, box: rowBox(box, i) }]
                  : [],
              ),
            ]
          : [],
      ),
      ...frame.figures.flatMap((box) =>
        box.line !== line &&
        evidence.lines.some(
          (l) =>
            l.id === box.line.id && l.painted && l.hit && l.quote === box.text,
        )
          ? [{ id: "quote:" + box.line.id, box }]
          : [],
      ),
    ];
    const slots = spots(
      place,
      place.symbol ? halfSymbol(false, true) : 5,
      block.width,
      block.height,
    ).map(([left, top], index) => {
      const box = {
        left,
        top,
        right: left + block.width,
        bottom: top + block.height,
      };
      const { width, height, foot } = frame.screen;
      return {
        index,
        box,
        outside:
          left < 2 ||
          top < 2 ||
          box.right > width - 2 ||
          box.bottom > height - foot - 2,
        blockers: [
          ...protectedSymbols
            .filter((p) => overlaps(box, square(p, p.size / 2)))
            .map((p) => p.id),
          ...protectedStars
            .filter(
              (p) => p.id !== id && overlaps(box, square(p, wayPointRoom)),
            )
            .map((p) => "star:" + p.id),
          ...protectedDetails
            .filter((p) => overlaps(box, p.box))
            .map((p) => p.id),
        ],
      };
    });
    return [
      {
        id: line.id,
        member: id,
        value: figureText(line),
        block: { width: block.width, height: block.height, lines: block.lines },
        slots,
        protectedDetails,
      },
    ];
  });
  const cloudSelection = lineId ? undefined : frame.selection;
  const cloud =
    cloudSelection?.clouds &&
    (() => {
      const ground = {
        left: 0,
        top: 0,
        right: frame.screen.width,
        bottom: frame.screen.height - frame.screen.foot,
      };
      const erased = [
        ...frame.labels.values(),
        ...frame.figures,
        ...(frame.headings ?? []).filter((h) =>
          paint.words.some((w) => w.text === h.text),
        ),
        ...scene.institutions.flatMap((p) => {
          const tiles = paint.marks.get(
            [p.x, p.y].map((n) => n.toFixed(3)).join(),
          );
          return tiles?.length
            ? [square(p, Math.max(...tiles.map((t) => (t.diameter ?? 0) / 2)))]
            : [];
        }),
      ];
      const cloudPoints = scene.institutions.filter((p) =>
        members.includes(p.id),
      );
      const painted = paintedCloudMembers(
        scene.institutions,
        frame.institutions,
        paint.marks,
      );
      return {
        groups: cloudSelection.clouds.clouds.length,
        controls: scene.lines.filter((l) => l.own).map((l) => l.line.id),
        positions: cloudPoints.map(({ id, x, y, symbol }) => ({
          id,
          x,
          y,
          symbol,
          painted: painted.has(id),
        })),
        lines: cloudSelection.lines.map((l) => {
          const [from, to] = ends(l, frame);
          const matches = paint.strokes.filter(
            (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
          );
          const stroke = matches.length === 1 ? matches[0] : undefined;
          const residual = stroke ? visibleLength(stroke, ground, erased) : 0;
          return {
            id: l.id,
            painted: !!stroke,
            residual,
            paintedPixels:
              stroke && residual < 1 ? visibleStrokePixels(stroke) : undefined,
            dash: stroke?.dash ?? [],
            expectedDash:
              l.style === "computed"
                ? [6, 4]
                : l.style === "unproven"
                  ? [1, 4]
                  : [],
          };
        }),
      };
    })();
  return {
    cloud,
    room,
    screen: frame.screen,
    camera: frame.camera,
    zone: { x: zone.x, y: zone.y },
    focus: frame.selection?.id,
    lines: own.map((o) => ({
      id: o.line.id,
      source: o.line.source,
      target: o.line.target,
      style: o.line.style,
      quote: o.line.value,
      label: figureText(o.line),
      name: o.line.name,
      from: o.from,
      to: o.to,
      strokes: dashes.filter(
        (d) =>
          Math.hypot(
            d.x - o.from.x,
            d.y - o.from.y,
            d.a - o.to.x,
            d.b - o.to.y,
          ) < 1e-6,
      ),
    })),
    evidence,
  };
}

/** Use the frame that actually reached the canvas, including its way state. */
function paintedPose() {
  if (
    !last ||
    !live ||
    (live as unknown as { last: Frame }).last !== last.frame
  )
    return undefined;
  const { frame } = last;
  return {
    focus: frame.selection?.id,
    camera: frame.camera,
    way: Boolean(frame.selection?.way),
  };
}

/** Find a native pointer position on the painted stroke, clear of its label. */
function holdingsStrokePoint(id: string) {
  if (!last || !live || !paintedPose()) throw Error("not final");
  const { frame, paint } = last;
  const open = frame.open.find((row) => row.own && row.line.id === id);
  if (!open) return;
  const stroke = paint.strokes.find(
    ({ from, to }) => gap(from, open.from) < 1e-6 && gap(to, open.to) < 1e-6,
  );
  if (!stroke) return;
  const zone = document
    .querySelector(".viewport canvas")!
    .getBoundingClientRect();
  const { width, height, foot } = frame.screen;
  const scale = zone.width / width;
  const screen = {
    left: 1,
    top: 1,
    right: width - 1,
    bottom: height - foot - 1,
  };
  const labels = [...frame.labels.values(), ...frame.figures];
  const length = Math.ceil(gap(stroke.from, stroke.to));
  for (let i = 1; i < length; i++) {
    const t = i / length;
    const x = Math.round(zone.x + mix(stroke.from.x, stroke.to.x, t) * scale);
    const y = Math.round(zone.y + mix(stroke.from.y, stroke.to.y, t) * scale);
    const p = { x: (x - zone.x) / scale, y: (y - zone.y) / scale };
    if (!holds(screen, p) || labels.some((label) => holds(label, p))) continue;
    const found = live.hit(p);
    if (found && "line" in found && found.line === open.line) return { x, y };
  }
}

declare global {
  interface Window {
    holdingsObserved: typeof observed;
    holdingsPaintedPose: typeof paintedPose;
    holdingsStrokePoint: typeof holdingsStrokePoint;
  }
}
window.holdingsObserved = observed;
window.holdingsPaintedPose = paintedPose;
window.holdingsStrokePoint = holdingsStrokePoint;
