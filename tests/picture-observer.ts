import { Picture } from "../src/picture.ts";
import type { Point } from "../src/point.ts";
import { ends, isOwn, type Frame } from "../src/frame.ts";
import { center, passage } from "../src/point.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import {
  hit,
  hitReference,
  sceneOf,
  type Drawn,
  type Scene,
} from "../src/touch.ts";

// Capture the Picture the application actually uses, not another simulation.
let live: Picture | undefined;
const resize = Picture.prototype.resize;
Picture.prototype.resize = function (...args) {
  live = this;
  return Reflect.apply(resize, this, args);
};
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};

export type PictureObserver = {
  look: (id: string) => ReturnType<Picture["look"]>;
  hit: (p: Point) => ReturnType<Picture["hit"]>;
  referenceHit: (p: Point) => ReturnType<typeof hitReference>;
  zoom: () => number | undefined;
  screen: () => Frame["screen"] | undefined;
  note: (foot: number) => void;
  hold: (held: boolean) => void;
  move: (factor: number, from: Point, to?: Point) => void;
  frame: () => Frame | undefined;
  scene: () => Scene | undefined;
  opening: () => void;
  markerAudit: () => ReturnType<typeof auditMarkers>;
};

declare global {
  interface Window {
    atlasPicture?: PictureObserver;
  }
}
function auditMarkers(f: Frame | undefined) {
  if (!f?.figures.some((x) => x.marker)) return;
  const before = { ...f, figures: f.figures.filter((x) => !x.marker) };
  const old = sceneOf(before).lines,
    after = new Map(sceneOf(f).lines.map((t) => [t.line.id, t]));
  const exact = (frame: Frame, t: Drawn, p: Point) => {
    const h = hit(frame, p),
      reference = hitReference(frame, p);
    const id = (h: ReturnType<typeof hit>) =>
      h && ("line" in h ? "line:" + h.line.id : "institution:" + h.institution);
    if (id(h) !== id(reference))
      throw new Error("Cloud candidate changed exact marker audit hit");
    return !!h && "line" in h && h.line === t.line;
  };
  const robust = (frame: Frame, t: Drawn) => {
    const c = center(t.box),
      p = { x: Math.round(c.x), y: Math.round(c.y) };
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        if (!exact(frame, t, { x: p.x + x, y: p.y + y })) return false;
    if (t.figure) return true;
    const dx = t.to.x - t.from.x,
      dy = t.to.y - t.from.y,
      d = Math.hypot(dx, dy);
    for (let i = -7; i <= 7; i++)
      if (
        !exact(frame, t, {
          x: Math.round(p.x + (dx / d) * i),
          y: Math.round(p.y + (dy / d) * i),
        })
      )
        return false;
    return true;
  };
  const proof = old.flatMap((t) => {
    const p = center(t.box);
    if (!exact(before, t, p)) return [];
    const n = after.get(t.line.id),
      q = n && center(n.box);
    const own =
      t.own ||
      t.line.source === f.selection?.id ||
      t.line.target === f.selection?.id;
    return [
      {
        id: t.line.id,
        own,
        oldFigure: t.figure,
        newFigure: n?.figure,
        moved: !!q && Math.hypot(p.x - q.x, p.y - q.y) > 1e-6,
        oldRobust: robust(before, t),
        newRobust: !!n && robust(f, n),
        same: !!n && !!q && exact(f, n, q),
      },
    ];
  });
  const allowedWeak = proof
    .filter(
      (t) =>
        t.same &&
        t.moved &&
        !t.oldRobust &&
        !t.newRobust &&
        !t.own &&
        !t.oldFigure &&
        !t.newFigure,
    )
    .map((t) => t.id);
  const allow = new Set(allowedWeak);
  const visible = {
      left: 0,
      top: 0,
      right: f.screen.width,
      bottom: f.screen.height - f.screen.foot,
    },
    drawn = [...f.open],
    known = new Set(drawn.map((o) => o.line));
  for (const line of f.shown.recorded) {
    if (known.has(line) || (f.selection && isOwn(line, f.selection))) continue;
    const [from, to] = ends(line, f);
    if (passage(from, to, visible)) drawn.push({ line, from, to, own: false });
  }
  const erased = (frame: Frame) => [
      ...frame.labels.values(),
      ...frame.figures,
      ...(frame.headings ?? []),
    ],
    a = erased(before),
    b = erased(f);
  return {
    oldExact: proof.length,
    oldRobust: proof.filter((t) => t.oldRobust).length,
    moved: proof.filter((t) => t.moved).length,
    movedRobust: proof.filter((t) => t.moved && t.newRobust).length,
    allowedWeak,
    missing: proof.filter((t) => !t.same).map((t) => t.id),
    degraded: proof
      .filter(
        (t) =>
          (t.own || t.oldRobust || t.moved) && !t.newRobust && !allow.has(t.id),
      )
      .map((t) => t.id),
    newlyWholeHidden: drawn
      .filter(
        (o) =>
          visibleStrokeLength(o, visible, a) > 1e-6 &&
          visibleStrokeLength(o, visible, b) <= 1e-6,
      )
      .map((o) => o.line.id),
  };
}
window.atlasPicture = {
  look: (id) => live?.look(id),
  hit: (p) => live?.hit(p),
  referenceHit: (p) => {
    const f = (live as unknown as { last?: Frame } | undefined)?.last;
    return f && hitReference(f, p);
  },
  zoom: () => live?.place().zoom,
  screen: () => (live as unknown as { last?: Frame } | undefined)?.last?.screen,
  note: (foot) => {
    const frame = (live as unknown as { last: Frame }).last;
    live!.show({ ...frame.shown, foot }, "here");
  },
  hold: (held) => live!.hold(held),
  move: (factor, from, to) => live!.move(factor, from, to),
  frame: () => (live as unknown as { last?: Frame } | undefined)?.last,
  scene: () => {
    const f = (live as unknown as { last?: Frame } | undefined)?.last;
    return f && sceneOf(f);
  },
  opening: () => {
    const f = (live as unknown as { last: Frame }).last;
    live!.show(f.shown, "opening");
  },
  markerAudit: () =>
    auditMarkers((live as unknown as { last?: Frame } | undefined)?.last),
};
