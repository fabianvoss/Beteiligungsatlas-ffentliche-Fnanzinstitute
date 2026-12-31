import { Picture } from "../src/picture.ts";
import { Painter } from "../src/paint.ts";
import { ends, type Frame } from "../src/frame.ts";
import { center, gap, square, type Point } from "../src/point.ts";
import { figureText } from "../src/lines.ts";
import { observeNet } from "./net-observation.ts";
import { visibleLength } from "./physical-way.ts";
import { pixelWitness, type PixelWitness } from "./pixel-witness.ts";
import { completeMapName } from "./selected-name.ts";
import { atlas } from "../src/model.ts";
import type { Sprites } from "../src/sprites.tsx";
import { sceneOf } from "../src/touch.ts";
import { watchNet } from "./net-observation.ts";
import "../src/app.tsx";

let picture: Picture | undefined;
let shown: Parameters<Picture["show"]>[0] | undefined;
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  picture = this;
  shown = args[0];
  return show.apply(this, args);
};
let last: { frame: Frame; paint: ReturnType<typeof watchNet> } | undefined;
let pixelsRequested = false;
let pixels: PixelWitness[] = [];
const paintFrame = Painter.prototype.paint;
Painter.prototype.paint = function (frame, step) {
  const { below, above, sprites } = this as unknown as {
    below: CanvasRenderingContext2D;
    above: CanvasRenderingContext2D;
    sprites?: Sprites;
  };
  if (!sprites || !frame.active || !frame.selection)
    return paintFrame.call(this, frame, step);
  let moving = false;
  let paint!: ReturnType<typeof watchNet>;
  const draw = () => {
    paint = watchNet(below.canvas, above.canvas, sprites, () => {
      moving = paintFrame.call(this, frame, step);
    });
  };
  if (pixelsRequested) {
    pixels = pixelWitness(below, above, frame, draw);
  } else draw();
  last = { frame, paint };
  return moving;
};

/** Each accumulated identity is witnessed in a real, settled browser canvas. */
async function cloudMatrix(focusId: string, scan = true) {
  if (!picture || !shown || !last) throw Error("No actual painted net");
  const p = picture,
    initial = shown,
    saved = p.place();
  const first = last.frame;
  const selection = first.selection!;
  if (selection.id !== focusId) throw Error("Wrong actual selection");
  const cloud = !!selection.clouds;
  const own = selection.own;
  const memberIds = [selection.id, ...selection.members.keys()];
  const expectedNames = new Map(
    atlas.graph.institutions.map((i) => [i.id, i.short]),
  );
  const wantedQuote = new Map(
    own.map((l) => [l.id, l.value ? figureText(l) : undefined]),
  );
  const screen = first.screen;
  const ground = {
    left: 0,
    top: 0,
    right: screen.width,
    bottom: screen.height - screen.foot,
  };
  const inside = (a: Point) =>
    a.x >= 0 && a.x < ground.right && a.y >= 0 && a.y < ground.bottom;
  const key = (a: Point) => [a.x, a.y].map((n) => n.toFixed(3)).join();
  const rounded = (a: Point) => ({ x: Math.round(a.x), y: Math.round(a.y) });
  const firstScene = sceneOf(first);
  const ownSet = new Set(memberIds);
  const openingMembers = firstScene.institutions
    .filter((a) => ownSet.has(a.id))
    .map((a) => {
      const tiles = last!.paint.marks.get(key(a));
      const exact = p.hit(a),
        hit = p.hit(rounded(a));
      return {
        id: a.id,
        x: a.x,
        y: a.y,
        symbol: a.symbol,
        name: a.name?.lines,
        inside: inside(a),
        painted: !!tiles?.some(
          (t) =>
            t.symbol === a.symbol &&
            t.kind === first.institutions.get(a.id)?.kind,
        ),
        exact,
        hit,
      };
    });
  const erased = [
    ...first.labels.values(),
    ...first.figures,
    ...(first.headings ?? []).filter((h) =>
      last!.paint.words.some((w) => w.text === h.text),
    ),
    ...firstScene.institutions.flatMap((a) => {
      const tiles = last!.paint.marks.get(key(a));
      return tiles?.length
        ? [square(a, Math.max(...tiles.map((t) => (t.diameter ?? 0) / 2)))]
        : [];
    }),
  ];
  const openingLines = own.map((line) => {
    const [from, to] = ends(line, first);
    const stroke = last!.paint.strokes.find(
      (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
    );
    return {
      id: line.id,
      painted: !!stroke,
      residual: stroke ? visibleLength(stroke, ground, erased) : 0,
    };
  });
  const map = document
    .querySelector<HTMLElement>(".viewport")!
    .getBoundingClientRect();
  const header = document
    .querySelector<HTMLElement>("header")!
    .getBoundingClientRect();
  const scale = map.width / screen.width;
  const heads = (first.headings ?? []).filter((h) => h.alpha > 0.01);
  const overlap = (
    a: { left: number; right: number; top: number; bottom: number },
    b: { left: number; right: number; top: number; bottom: number },
  ) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  const headingEvidence = {
    headings: heads,
    painted: heads.map((h) => ({
      text: h.text,
      yes: last!.paint.words.some((w) => w.text === h.text),
    })),
    outside: heads
      .filter(
        (h) =>
          h.left < 0 ||
          h.right > ground.right ||
          h.top < 0 ||
          h.bottom > ground.bottom ||
          map.top + h.top * scale < header.bottom - 0.5,
      )
      .map((h) => h.text),
    conflicts: heads.flatMap((h, i) => [
      ...heads
        .slice(i + 1)
        .filter((x) => overlap(h, x))
        .map((x) => [h.text, x.text]),
      ...[...first.labels]
        .filter(([_, x]) => overlap(h, x))
        .map(([item]) => [h.text, item.id]),
    ]),
  };
  const nameIntrusions = [...first.labels].flatMap(([item, label]) =>
    firstScene.institutions
      .filter((a) => a.id !== item.id && ownSet.has(a.id))
      .flatMap((a) => {
        const tiles = last!.paint.marks.get(key(a));
        return tiles?.some((t) =>
          overlap(label, square(a, (t.diameter ?? 0) / 2)),
        )
          ? [{ name: item.id, other: a.id }]
          : [];
      }),
  );
  const opening = {
    screen,
    memberIds,
    lines: openingLines,
    members: openingMembers,
    headingEvidence,
    nameIntrusions,
    focus: selection.id,
    cloud,
    camera: first.camera,
    labels: [...first.labels].map(([item, label]) => ({
      id: item.id,
      left: label.left,
      right: label.right,
      top: label.top,
      bottom: label.bottom,
      lines: label.lines,
    })),
    selectedName: firstScene.institutions.find((m) => m.id === focusId)?.name
      ?.lines,
  };
  if (!scan)
    return {
      opening,
      poses: 0,
      targets: 0,
      missing: { members: [], lines: [] },
      coveredMembers: [],
      coveredLines: [],
      memberWitness: [],
      lineWitness: [],
      observations: [],
    };
  const flagged = new Set(
    openingLines.filter((l) => l.residual < 1).map((l) => l.id),
  );
  const requiredLines = cloud ? own : own.filter((l) => flagged.has(l.id));
  const requiredMembers = cloud
    ? memberIds
    : [...new Set(requiredLines.flatMap((l) => [l.source, l.target]))];
  const ready = async () => {
    const el = document.querySelector<HTMLElement>(".viewport")!;
    for (let i = 0, still = 0; i < 120 && still < 3; i++) {
      await new Promise(requestAnimationFrame);
      still = el.getAttribute("aria-busy") === "true" ? 0 : still + 1;
      if (still === 3) return;
    }
    throw Error("No rested real frame");
  };
  const observations: ReturnType<typeof observeNet>[] = [];
  const coveredMembers = new Set<string>(),
    coveredLines = new Set<string>();
  const seen = new Set<string>();
  const memberWitness = new Map<
    string,
    { pose: string; at?: Point; name: readonly string[] }
  >();
  const lineWitness = new Map<
    string,
    { pose: string; at: Point; quote?: string }
  >();
  const capture = (phase: string) => {
    const { frame, paint } = last!;
    if (
      (p as unknown as { last: Frame }).last !== frame ||
      frame.selection?.id !== selection.id
    )
      throw Error("Lost actual selected frame");
    const scene = sceneOf(frame);
    // Inspect only members capable of being seen in this real picture.
    const visible = scene.institutions
      .filter((a) => ownSet.has(a.id) && inside(a))
      .map((a) => a.id);
    const visibleSet = new Set(visible);
    const near = frame.selection.own.filter((l) =>
      visibleSet.has(l.source === selection.id ? l.target : l.source),
    );
    const o = observeNet(p, scene, paint, near, visible, phase);
    for (const m of o.members) {
      if (
        m.painted &&
        m.symbol &&
        m.hit &&
        m.name &&
        completeMapName(m.name, expectedNames.get(m.id)!)
      ) {
        coveredMembers.add(m.id);
        if (!memberWitness.has(m.id))
          memberWitness.set(m.id, { pose: phase, at: m.at, name: m.name });
      }
    }
    for (const l of o.lines) {
      if (
        !l.painted ||
        !l.hit ||
        !l.at ||
        (wantedQuote.get(l.id) !== undefined &&
          wantedQuote.get(l.id) !== l.quote)
      )
        continue;
      // The exact line is not merely theoretically hit at a fractional point:
      // require a real rounded centre and its 3×3 neighbouring integer pixels.
      const good = (a: Point) => {
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++) {
            const q = { x: Math.round(a.x) + dx, y: Math.round(a.y) + dy };
            const h = inside(q) && p.hit(q);
            if (!h || !("line" in h) || h.line.id !== l.id) return false;
          }
        return true;
      };
      const line = scene.lines.find((q) => q.line.id === l.id);
      const at = [l.at, ...(line ? [center(line.box)] : [])].find(good);
      if (at) {
        coveredLines.add(l.id);
        if (!lineWitness.has(l.id))
          lineWitness.set(l.id, {
            pose: phase,
            at: rounded(at),
            quote: l.quote,
          });
      }
    }
    observations.push(o);
  };
  capture("initial visible details");
  const c = { x: screen.width / 2, y: (screen.height - screen.foot) / 2 };
  const focus = p.look(selection.id)!;
  // A single real zoom around a still-visible star often resolves several
  // neighbours. Restore the actual saved opening between groups, never set a
  // synthetic camera or mark a target by searching inside the DOM.
  let poses = 0;
  const deadline = performance.now() + 240_000;
  const missing = () => ({
    members: requiredMembers.filter((id) => !coveredMembers.has(id)),
    lines: requiredLines
      .filter((l) => !coveredLines.has(l.id))
      .map((l) => l.id),
  });
  for (;;) {
    if (performance.now() > deadline) break;
    const pending = missing();
    const target = [
      ...pending.members,
      ...own
        .filter((l) => pending.lines.includes(l.id))
        .map((l) => (l.source === selection.id ? l.target : l.source)),
    ].find((id) => !seen.has(id));
    if (!target) break;
    seen.add(target);
    const nearId = target;
    const at = firstScene.institutions.find((m) => m.id === nearId);
    if (!at || !inside(at)) continue;
    const dx = at.x - focus.x,
      dy = at.y - focus.y,
      d = Math.hypot(dx, dy) || 1;
    const room = Math.min(screen.width, screen.height - screen.foot) * 0.2;
    const threshold =
      selection.clouds?.opens.get(target)?.name ??
      selection.roomy / (first.camera.k / selection.k0);
    const variants = [
      { factor: Math.max(1.05, threshold * 1.12), to: c },
      { factor: 1e6, to: c },
      {
        factor: 1e6,
        to: { x: c.x + (dx / d) * room, y: c.y + (dy / d) * room },
      },
      {
        factor: 1e6,
        to: { x: c.x - (dy / d) * room, y: c.y + (dx / d) * room },
      },
      {
        factor: 1e6,
        to: { x: c.x + (dy / d) * room, y: c.y - (dx / d) * room },
      },
    ];
    const targetLines = requiredLines.filter(
      (l) =>
        target !== selection.id && (l.source === target || l.target === target),
    );
    for (const v of variants) {
      if (
        coveredMembers.has(target) &&
        targetLines.every((l) => coveredLines.has(l.id))
      )
        break;
      p.show(initial, saved);
      await ready();
      const from = p.look(target)!;
      if (!inside(from) || gap(at, from) > 1e-5)
        throw Error("Saved opening changed before actual move " + target);
      p.move(v.factor, from, v.to);
      await ready();
      capture("near:" + target + ":" + v.factor + ":" + v.to.x + "," + v.to.y);
      poses++;
    }
    if (seen.size % 25 === 0)
      console.log(
        "ATLAS_UNION_PROGRESS",
        JSON.stringify({
          targets: seen.size,
          poses,
          remaining: missing().members.length,
          lineRemaining: missing().lines.length,
        }),
      );
  }
  p.show(initial, saved);
  await ready();
  return {
    opening,
    poses,
    targets: seen.size,
    missing: missing(),
    coveredMembers: [...coveredMembers],
    coveredLines: [...coveredLines],
    memberWitness: [...memberWitness],
    lineWitness: [...lineWitness],
    observations,
  };
}
async function ordinaryAudit(id: string) {
  if (!picture) throw Error("No actual picture");
  pixelsRequested = true;
  picture.draw();
  const el = document.querySelector<HTMLElement>(".viewport")!;
  for (let i = 0, still = 0; i < 120 && still < 3; i++) {
    await new Promise(requestAnimationFrame);
    still = el.getAttribute("aria-busy") === "true" ? 0 : still + 1;
    if (still === 3) break;
  }
  pixelsRequested = false;
  if (!pixels.length) throw Error("No actual pixel witness");
  const actual = pixels;
  const result = await cloudMatrix(id, true);
  return { ...result, pixels: actual };
}
declare global {
  interface Window {
    cloudMatrix: typeof cloudMatrix;
    ordinaryAudit: typeof ordinaryAudit;
  }
}
window.cloudMatrix = cloudMatrix;
window.ordinaryAudit = ordinaryAudit;
