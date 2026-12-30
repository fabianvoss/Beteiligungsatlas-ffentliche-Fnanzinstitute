// The map without the page around it, on a clock of its own: it comes to rest at
// once, so that every net can be looked at.
import {
  recordedLines,
  calculatedLines,
  stepLines,
  touches,
} from "../src/surroundings.ts";
import { sightNets } from "../src/holdings.tsx";
import { atlas } from "../src/model.ts";
import { Picture, type Scene } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import { hubDegree } from "../src/sizes.ts";
import {
  crosses,
  gap,
  overlaps,
  square,
  type Point,
  type Rect,
} from "../src/point.ts";
import { spots } from "../src/closeup.ts";
import { hitReference } from "../src/touch.ts";
import { figureText } from "../src/lines.ts";
import { within } from "../src/way-layout.ts";
import { loadSprites } from "../src/sprites.tsx";
import { grown, plain } from "./graphs.ts";


export type View = "direct" | "influence" | "assets";
/** Every so many-th institution, dealt out to so many parts, and which part this is. */
export type Part = { every: number; parts: number; part: number };
export type Survey = {
  width: number;
  height: number;
  /** So many institutions, by copies of the recorded ones. */
  count?: number;
  /** Actual immutable stock SHA-256 from the native test runner. */
  graphDigest?: string;
};

const overlap = (a: Rect, b: Rect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
/** Whether two pictures differ by no more than computing leaves behind. */
const same = (a: unknown, b: unknown): boolean =>
  typeof a === "number" && typeof b === "number"
    ? Math.abs(a - b) < 0.001
    : a && b && typeof a === "object" && typeof b === "object"
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
          same(a[key as never], b[key as never]),
        )
      : a === b;
let queue: (() => void)[] = [];
let now = 0;
/** So many milliseconds pass from one picture to the next. */
let pace = 100;
window.performance.now = () => now;
window.requestAnimationFrame = (f) => queue.push(() => f((now += pace)));
const later = window.setTimeout;
function rest(act: () => void) {
  // Only what the map itself asks for runs on this clock.
  window.setTimeout = ((f: () => void) => queue.push(f)) as typeof later;
  act();
  while (queue.length) queue.shift()!();
  window.setTimeout = later;
}

async function open({ width, height, count, graphDigest }: Survey) {
  await document.fonts.load("500 12px Plex");
  await document.fonts.load("400 11px Plex");
  const full = count ? grown(plain(atlas.graph), count) : atlas.graph;
  const recorded = recordedLines(full);
  const [below, above] = [0, 1].map(() => document.createElement("canvas"));
  let scene!: Scene;
  const picture = new Picture(below, above, full, {
    moving() {},
    rest: (next) => (scene = next),
    focused: (id) => zoomed(id),
  });
  /** What the page does when zooming leaves the selection or finds it again. */
  let zoomed: (id?: string) => void = () => {};
  const sprites = await loadSprites();
  rest(() => {
    picture.show({ recorded, own: [] }, "home");
    picture.resize(width, height, 1);
    picture.dress(sprites);
  });
  const short = new Map(full.institutions.map((n) => [n.id, n.short]));

  /** Where stars and symbols are drawn in the picture after this. */
  function drawn(act: () => void) {
    const found = new Map<string, Point>();
    const context = above.getContext("2d")!;
    const { drawImage: draw, clearRect: clear } = context;
    // Only what the last picture shows counts.
    context.clearRect = function (...box: [number, number, number, number]) {
      found.clear();
      CanvasRenderingContext2D.prototype.clearRect.apply(this, box);
    };
    context.drawImage = function (this: typeof context, ...how: unknown[]) {
      const [, x, y, w, h] = how as number[];
      const p = { x: x + w / 2, y: y + h / 2 };
      if (this.globalAlpha > 0.3)
        found.set([p.x, p.y].map((c) => c.toFixed(3)).join(), p);
      Reflect.apply(draw, this, how);
    } as typeof draw;
    rest(act);
    // What is drawn later does not count.
    Object.assign(context, { drawImage: draw, clearRect: clear });
    return found;
  }

  /** Actual individually drawn direct Canvas strokes in the last frame.
   * Ordinary nets do not need a different definition of a selectable line.
   * For measured star clouds the owner explicitly approved visible overview
   * strokes and independently reachable near targets, rather than one
   * keyboard/touch affordance per line already at the opening. */
  function openedWithStrokes(act: () => void) {
    const context = below.getContext("2d")!;
    const original = {
      clearRect: context.clearRect,
      beginPath: context.beginPath,
      moveTo: context.moveTo,
      lineTo: context.lineTo,
      stroke: context.stroke,
    };
    let path: Point[] = [];
    let strokes: { from: Point; to: Point; alpha: number }[] = [];
    const currentCloud = () => {
      const f = (picture as unknown as { last?: Frame }).last;
      return !!f?.active && !!f.selection?.clouds && !f.selection.way;
    };
    context.clearRect = function (...args) {
      strokes = [];
      Reflect.apply(original.clearRect, this, args);
    };
    context.beginPath = function () {
      path = [];
      Reflect.apply(original.beginPath, this, []);
    };
    context.moveTo = function (x, y) {
      if (currentCloud()) path.push({ x, y });
      Reflect.apply(original.moveTo, this, [x, y]);
    };
    context.lineTo = function (x, y) {
      if (currentCloud()) path.push({ x, y });
      Reflect.apply(original.lineTo, this, [x, y]);
    };
    context.stroke = function (this: typeof context, ...args: unknown[]) {
      if (
        args.length === 0 &&
        path.length === 2 &&
        this.globalAlpha > 0 &&
        currentCloud()
      )
        strokes.push({ from: path[0], to: path[1], alpha: this.globalAlpha });
      Reflect.apply(original.stroke, this, args);
    } as typeof context.stroke;
    try {
      rest(act);
      return strokes;
    } finally {
      Object.assign(context, original);
    }
  }

  /** What covers something else, is cut off or cannot be opened. */
  function flaws(foot = 0) {
    const found: string[] = [];
    const { institutions, lines, focus, unnamed } = scene;
    const floor = height - foot - (unnamed ? 18 : 0);
    const texts: { of?: string; what: string; box: Rect }[] = [
      ...institutions.flatMap(({ id, name }) =>
        name ? [{ of: id, what: short.get(id)!, box: name }] : [],
      ),
      ...lines.flatMap(({ line, figure, box }) =>
        figure ? [{ what: line.name, box }] : [],
      ),
    ];
    texts.forEach(({ of, what, box }, i) => {
      if (
        box.left < 0 ||
        box.top < 0 ||
        box.right > width ||
        box.bottom > floor
      )
        found.push(`${what} ragt hinaus`);
      for (const other of texts.slice(i + 1))
        if (overlap(box, other.box)) found.push(`${what} auf ${other.what}`);
      for (const { id, x, y, size, symbol } of institutions) {
        if (id === of) continue;
        const dx = Math.max(box.left - x, 0, x - box.right);
        const dy = Math.max(box.top - y, 0, y - box.bottom);
        if (Math.hypot(dx, dy) < (symbol ? size / 2 - 1 : 3))
          found.push(
            `${what} auf ${symbol ? "dem Zeichen" : "dem Punkt"} von ${short.get(id)}`,
          );
      }
    });
    const shown = institutions.filter((n) => n.symbol);
    shown.forEach((a, i) => {
      for (const b of shown.slice(i + 1))
        if (Math.hypot(a.x - b.x, a.y - b.y) < (a.size + b.size) / 2)
          found.push(`${short.get(a.id)} im Zeichen von ${short.get(b.id)}`);
    });
    for (const { line, box, own } of lines) {
      if (focus && !own) continue;
      const hit = picture.hit({
        x: (box.left + box.right) / 2,
        y: (box.top + box.bottom) / 2,
      });
      if (!hit || !("line" in hit) || hit.line !== line)
        found.push(`${line.name} öffnet etwas anderes`);
    }
    return found;
  }

  /** Wherever a star can be hit. In a crowd it is no button. */
  function starOf(id: string, apart = 3) {
    const all: Point[] = [];
    const item = picture.look(id)!;
    // Only close to it, further than `Picture.hit` reaches, or on its name.
    const { name } = item;
    const left = Math.min(item.x - 24, name?.left ?? Infinity),
      right = Math.max(item.x + 24, name?.right ?? 0),
      top = Math.min(item.y - 24, name?.top ?? Infinity),
      bottom = Math.max(item.y + 24, name?.bottom ?? 0);
    for (let y = 0; y < height; y += apart)
      for (let x = 0; x < width; x += apart) {
        if (x < left || x > right || y < top || y > bottom) continue;
        const hit = picture.hit({ x, y });
        if (hit && "institution" in hit && hit.institution === id)
          all.push({ x, y });
      }
    return all;
  }

  /** A visible individually drawn intermediate star
   * is eligible on a measured dense way, never an omitted station. */
  function denseWayStarProbe(id: string, target: string, foot: number, baseline: boolean) {
    const sight = sightNets(id, [])!.assets;
    const total = sight.net.lines.find(
      (l) => l.source === id && l.target === target,
    )!;
    if (!total.steps || total.stake?.elsewhere.length)
      throw Error("not the actual canonical route");
    const lines = stepLines(total.steps),
      all = new Set(total.steps.flatMap((s) => [s.from, s.to]));
    const ordinary = {
      recorded,
      focus: id,
      own: calculatedLines(sight.net),
      calculated: true,
    };
    const shown = { ...ordinary, way: { lines, foot, destination: target } };
    const frame = () => (picture as unknown as { last: Frame }).last;
    const rounded = (p: Point) => ({
      x: Math.round(p.x),
      y: Math.round(p.y),
    });
    const center = (r: Rect) => ({
      x: (r.left + r.right) / 2,
      y: (r.top + r.bottom) / 2,
    });
    const identify = (h: ReturnType<Picture["hit"]>) =>
      !h
        ? null
        : "institution" in h
          ? "institution:" + h.institution
          : "line:" + h.line.id;
    const audit = (p: Point) => [
      identify(picture.hit(p)),
      identify(picture.hit(rounded(p))),
      identify(hitReference(frame(), p)),
      identify(hitReference(frame(), rounded(p))),
    ];
    const exact = (p: Point, want: string) => audit(p).every((h) => h === want);
    const fullName = (id: string, name?: { lines: readonly string[] }) => {
      const norm = (x: string) => x.replace(/[\s\u00ad-]/g, "");
      return !!name && norm(name.lines.join("")) === norm(short.get(id)!);
    };
    type Tile = { kind: string; symbol: boolean };
    const tiles = new Map<CanvasImageSource, Tile>();
    for (const [kind, img] of sprites.stars)
      tiles.set(img, { kind, symbol: false });
    for (const [kind, img] of sprites.symbols)
      tiles.set(img, { kind, symbol: true });
    const top = above.getContext("2d")!,
      bottom = below.getContext("2d")!;
    const topDraw = top.drawImage,
      topClear = top.clearRect;
    const bottomOriginal = {
      clearRect: bottom.clearRect,
      beginPath: bottom.beginPath,
      moveTo: bottom.moveTo,
      lineTo: bottom.lineTo,
      stroke: bottom.stroke,
    };
    type Draw = {
      x: number;
      y: number;
      diameter: number;
      alpha: number;
    } & Tile;
    let calls: Draw[] = [],
      strokes: { from: Point; to: Point; alpha: number }[] = [],
      path: Point[] = [];
    const capture = (act: () => void) => {
      calls = [];
      strokes = [];
      path = [];
      top.clearRect = function (...args: [number, number, number, number]) {
        calls = [];
        Reflect.apply(topClear, this, args);
      };
      top.drawImage = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        const tile = tiles.get(args[0] as CanvasImageSource);
        if (tile && args.length === 5) {
          const [, x, y, w, h] = args as [
            CanvasImageSource,
            number,
            number,
            number,
            number,
          ];
          calls.push({
            ...tile,
            x: x + w / 2,
            y: y + h / 2,
            diameter: w,
            alpha: this.globalAlpha,
          });
        }
        Reflect.apply(topDraw, this, args);
      } as typeof top.drawImage;
      bottom.clearRect = function (...args: [number, number, number, number]) {
        strokes = [];
        Reflect.apply(bottomOriginal.clearRect, this, args);
      };
      bottom.beginPath = function () {
        path = [];
        Reflect.apply(bottomOriginal.beginPath, this, []);
      };
      bottom.moveTo = function (x, y) {
        path.push({ x, y });
        Reflect.apply(bottomOriginal.moveTo, this, [x, y]);
      };
      bottom.lineTo = function (x, y) {
        path.push({ x, y });
        Reflect.apply(bottomOriginal.lineTo, this, [x, y]);
      };
      bottom.stroke = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        if (!args.length && path.length === 2 && this.globalAlpha > 0)
          strokes.push({
            from: path[0],
            to: path[1],
            alpha: this.globalAlpha,
          });
        Reflect.apply(bottomOriginal.stroke, this, args);
      } as typeof bottom.stroke;
      try {
        act();
      } finally {
        Object.assign(top, { drawImage: topDraw, clearRect: topClear });
        Object.assign(bottom, bottomOriginal);
      }
    };
    const actualTile = (member: string) => {
      const f = frame(),
        p = f.positions.get(member)!,
        item = f.items.find((n) => n.id === member);
      if (!item || p.x < 0 || p.y < 0 || p.x >= width || p.y >= height - foot)
        return;
      const kind = f.institutions.get(member)!.kind,
        symbol = f.symbols.has(item);
      const tile = calls.find(
        (c) =>
          c.kind === kind &&
          c.symbol === symbol &&
          c.alpha > 0.3 &&
          gap(c, p) < 1e-6,
      );
      const point = rounded(p);
      const pixel = [...top.getImageData(point.x, point.y, 1, 1).data];
      return tile && { ...tile, pixel, visible: pixel[3] > 0 };
    };
    const geometry = () => {
      const f = frame(),
        way = f.selection!.way!;
      return {
        k0: f.selection!.k0,
        middle: way.middle,
        box: way.box,
        positions: [...all].map((id) => ({
          id,
          net: f.selection!.net.get(id),
          side: way.sides.get(id),
        })),
      };
    };
    const snapshot = () => {
      const f = frame(),
        places = new Map(scene.institutions.map((n) => [n.id, n]));
      const errs = flaws(foot),
        members = [...all].map((member) => {
          const m = places.get(member);
          if (!m) {
            errs.push("missing station:" + member);
            return { id: member };
          }
          const tile = actualTile(member),
            hits = audit(m),
            end = member === id || member === target;
          if (
            m.pale ||
            !tile?.visible ||
            !hits.every((h) => h === "institution:" + member)
          )
            errs.push("station not actually drawn/tappable:" + member);
          if (
            m.x < 16 ||
            m.y < 16 ||
            m.x > width - 16 ||
            m.y > height - foot - 16
          )
            errs.push("rim:" + member);
          const radius = end && m.symbol ? m.size/2 + (member===id?4.75:0) : (m.symbol ? m.size/2 : 7);
           if (m.x-radius<0 || m.y-radius<0 || m.x+radius>width || m.y+radius>height-foot-(scene.unnamed?34:0)) errs.push("physical rim:"+member);
           if (end && (!m.symbol || !fullName(member, m.name)))
            errs.push("endpoint:" + member);
          if (
            m.name &&
            (!fullName(member, m.name) ||
              !exact(center(m.name), "institution:" + member))
          )
            errs.push("name:" + member);
          return {
            id: member,
            x: m.x,
            y: m.y,
            symbol: m.symbol,
            pale: m.pale,
            name: m.name?.lines,
            tile,
            hits,
          };
        });
      for(let i=0;i<members.length;i++)for(const b of members.slice(i+1)){
         const left=members[i] as any,right=b as any;
         if(left.x===undefined||right.x===undefined)continue;
         const radius=(m:any)=>m.symbol?(places.get(m.id)!.size/2+(m.id===id?4:0)):7;
         if(gap(left,right)<radius(left)+radius(right)) errs.push("physical station overlap:"+left.id+":"+right.id);
       }
       const z = f.camera.k / f.selection!.k0;
      if (!(globalThis as any).__denseProfile && members.some((m) => m.symbol === false) && z >= 1)
        errs.push("star outside measured dense opening");
      const own = f.open.filter((o) => o.own),
        visible = { left: 0, top: 0, right: width, bottom: height - foot };
      const erased = [
        ...f.labels.values(),
        ...f.figures,
        ...(f.headings ?? []),
      ];
      const lineAudit = lines.map((line) => {
        const o = own.find((o) => o.line === line),
          drawn = scene.lines.find((l) => l.line === line);
        if (!o || !drawn) {
          errs.push("missing line:" + line.id);
          return { id: line.id };
        }
        const stationRadius = (id: string) => {const m=places.get(id);return m?.symbol ? m.size/2 + (id === f.selection?.id ? 4 : 0) : 7;};
         const exposed = gap(o.from,o.to)-stationRadius(line.source)-stationRadius(line.target);
         if (exposed < 26) errs.push("short physical stroke:"+line.id+":"+exposed.toFixed(3));
         const paintedStroke = strokes.find(
          (s) => gap(s.from, o.from) < 1e-6 && gap(s.to, o.to) < 1e-6,
        );
        const length = visibleStrokeLength(o, visible, erased);
        if (!paintedStroke || length <= 1e-6)
          errs.push("line not individually visible:" + line.id);
        const hits = audit(center(drawn.box));
        if (!hits.every((h) => h === "line:" + line.id))
          errs.push("line target:" + line.id);
        const figure = f.figures.find((g) => g.line === line);
        if (line.value && (baseline || (globalThis as any).__denseProfile?.protectedPairs.includes(line.source+"/"+line.target) || drawn.figure) && (!drawn.figure || figure?.text !== figureText(line)))
          errs.push("exact figure:" + line.id);
        if (o.from.y >= o.to.y) errs.push("route order:" + line.id);
        for (const [item, label] of f.labels)
          if (
            all.has(item.id) &&
            item.id !== line.source &&
            item.id !== line.target &&
            within(o.from, o.to, label)
          )
            errs.push("foreign name on " + line.id + ":" + item.id);
        for (const g of f.figures)
          if (g.line !== line && within(o.from, o.to, g))
            errs.push("foreign figure on " + line.id + ":" + g.line.id);
        for (const m of places.values())
          if (
            all.has(m.id) &&
            m.id !== line.source &&
            m.id !== line.target &&
            within(o.from, o.to, square(m, m.symbol ? m.size / 2 : 7))
          )
            errs.push("foreign station on " + line.id + ":" + m.id);
        return {
          id: line.id,
          from: o.from,
          to: o.to,
          figure: drawn.figure,
          box: drawn.box,
          value: figure?.text,
          hits,
          painted: !!paintedStroke,
          length,
        };
      });
      const cross = (a: Point, b: Point, c: Point) =>
        Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      let crossings = 0;
      for (let i = 0; i < own.length; i++)
        for (const o of own.slice(i + 1)) {
          const l = own[i];
          if (
            new Set([
              l.line.source,
              l.line.target,
              o.line.source,
              o.line.target,
            ]).size < 4
          )
            continue;
          if (
            cross(l.from, l.to, o.from) !== cross(l.from, l.to, o.to) &&
            cross(o.from, o.to, l.from) !== cross(o.from, o.to, l.to)
          )
            crossings++;
        }
      return {
        camera: f.camera,
        z,
        layout: geometry(),
        members,
        lineAudit,
        crossings,
        errors: errs,
      };
    };
    rest(() => picture.show(ordinary, "home"));
    capture(() => rest(() => picture.show(shown, "home")));
    const opening = snapshot(),
      saved = picture.place();
    const measurement = (globalThis as any).__denseMeasurement;
    if (baseline) return { id,target, ordered: lines.map(l=>l.id),memberCount:all.size, opening, measurement, screen:frame().screen, numericIds:lines.filter(l=>l.value).map(l=>l.id) };
    // Evidence only: freeze the exact previous native geometry and RED opening
    // outcome. This test intentionally continues to measure the separate near
    // requirement; the outer test still hard-fails the seven lost old figures.
    const expectedLayout={"places":[["landkreis-germersheim",{"x":26,"y":0,"side":0}],["zv-sparkasse-suedpfalz",{"x":-26,"y":34.5,"side":1}],["sparkasse-suedpfalz",{"x":-52,"y":69,"side":0}],["vbg",{"x":-78,"y":103.5,"side":1}],["svrp",{"x":-13,"y":103.5,"side":0}],["provinzial-rheinland-holding",{"x":-104,"y":138,"side":0}],["vkb",{"x":-39,"y":138,"side":0}],["sv-holding-stuttgart",{"x":26,"y":138,"side":0}],["provinzial-holding",{"x":-130,"y":172.5,"side":1}],["sv-gebaeude",{"x":-65,"y":172.5,"side":0}],["bayern-versicherung-leben",{"x":0,"y":172.5,"side":0}],["vkb-rechtsschutz-service",{"x":65,"y":172.5,"side":0}],["sv-leben",{"x":130,"y":172.5,"side":0}],["provinzial-versicherung",{"x":-156,"y":207,"side":0}],["provinzial-nord-brandkasse",{"x":-91,"y":207,"side":1}],["provinzial-next",{"x":-26,"y":207,"side":0}],["bsoe",{"x":26,"y":207,"side":3}],["sv-holding-dresden",{"x":-13,"y":241.5,"side":0}],["sv-sachsen-allgemeine",{"x":52,"y":276,"side":2}],["oerag",{"x":169,"y":310.5,"side":1}],["oev-online-dienste",{"x":-52,"y":345,"side":1}]],"box":{"left":-169,"right":182,"top":-30,"bottom":365},"zoom":1,"middle":{"x":6.5,"y":177.5}};
    const expectedOpeningLayout={"k0":2.7497881162902744,"middle":{"x":-19.5,"y":177.5},"box":{"left":-195,"right":156,"top":-30,"bottom":365},"positions":[{"id":"landkreis-germersheim","net":{"x":0,"y":0},"side":0},{"id":"zv-sparkasse-suedpfalz","net":{"x":-52,"y":34.5},"side":1},{"id":"sparkasse-suedpfalz","net":{"x":-78,"y":69},"side":0},{"id":"vbg","net":{"x":-104,"y":103.5},"side":1},{"id":"vkb","net":{"x":-65,"y":138},"side":0},{"id":"oev-online-dienste","net":{"x":-78,"y":345},"side":1},{"id":"svrp","net":{"x":-39,"y":103.5},"side":0},{"id":"sv-holding-stuttgart","net":{"x":0,"y":138},"side":0},{"id":"sv-gebaeude","net":{"x":-91,"y":172.5},"side":0},{"id":"provinzial-rheinland-holding","net":{"x":-130,"y":138},"side":0},{"id":"provinzial-holding","net":{"x":-156,"y":172.5},"side":1},{"id":"sv-leben","net":{"x":104,"y":172.5},"side":0},{"id":"oerag","net":{"x":143,"y":310.5},"side":1},{"id":"vkb-rechtsschutz-service","net":{"x":39,"y":172.5},"side":0},{"id":"provinzial-versicherung","net":{"x":-182,"y":207},"side":0},{"id":"provinzial-nord-brandkasse","net":{"x":-117,"y":207},"side":1},{"id":"bsoe","net":{"x":0,"y":207},"side":3},{"id":"sv-holding-dresden","net":{"x":-39,"y":241.5},"side":0},{"id":"provinzial-next","net":{"x":-52,"y":207},"side":0},{"id":"bayern-versicherung-leben","net":{"x":-26,"y":172.5},"side":0},{"id":"sv-sachsen-allgemeine","net":{"x":26,"y":276},"side":2}]};
    const expectedErrors=["exact figure:step vbg vkb","exact figure:step vkb oev-online-dienste","exact figure:step vkb vkb-rechtsschutz-service","exact figure:step sv-holding-stuttgart bsoe","exact figure:step bsoe sv-holding-dresden","exact figure:step vkb bayern-versicherung-leben","exact figure:step bayern-versicherung-leben bsoe"];
    if(JSON.stringify(measurement.layout)!==JSON.stringify(expectedLayout) ||
       JSON.stringify(opening.layout)!==JSON.stringify(expectedOpeningLayout) ||
       JSON.stringify(opening.errors)!==JSON.stringify(expectedErrors))
      throw Error("not the exact measured prior dense profile and raw RED");
    const slotAudit=expectedErrors.map((err:string)=>{
      const lineId=err.replace("exact figure:","");
      const line=lines.find(l=>l.id===lineId)!;
      const stroke=opening.lineAudit.find((o:any)=>o.id===lineId) as any;
      const measured=measurement.edges.find((e:any)=>e.from===line.source&&e.to===line.target);
      const slots=[.5,.45,.55,.4,.6,.35,.65,.3,.7].map(t=>{
        const x=stroke.from.x+(stroke.to.x-stroke.from.x)*t,
              y=stroke.from.y+(stroke.to.y-stroke.from.y)*t,
              box={left:x-measured.figure/2,right:x+measured.figure/2,top:y-7,bottom:y+7};
        const foreignStrokes=opening.lineAudit.filter((o:any)=>o.id!==lineId&&within(o.from,o.to,box)>0).map(o=>o.id);
        const mandatoryStations=opening.members.filter((m:any)=>overlaps(box,square(m,m.id===id?20:m.id===target?14:9))).map(m=>m.id);
        const alreadyPlacedFigures=opening.lineAudit.filter((o:any)=>o.id!==lineId&&o.figure&&overlaps(box,o.box)).map(o=>o.id);
        return {t,box,foreignStrokes,mandatoryStations,alreadyPlacedFigures};
      });
      const bareSlots=slots.filter(s=>!s.foreignStrokes.length&&!s.mandatoryStations.length).length;
      if(bareSlots!==0)throw Error("unexpected old figure slot result "+lineId);
      return {lineId,width:measured.figure,centerDistance:gap(stroke.from,stroke.to),bareSlots,slots};
    });
    console.log("DENSE_SAME_PROFILE_NEAR_START "+JSON.stringify({openingErrors:opening.errors,measurement,slotAudit}));
    const mid = { x: width / 2, y: (height - foot) / 2 };
    // Same fixed true-near scale on all three preregistered routes. Actual
    // gestures only, bounded viewport-sized drags, never camera assignment.
    capture(() => rest(() => picture.move(2.4 / opening.z, mid)));
    const nearZ = frame().camera.k / frame().selection!.k0;
    if(nearZ<2-1e-6)throw Error('real camera did not reach promised full-symbol near profile');
    function bring(at: () => Point) {
      for (let i = 0; i < 24; i++) {
        const { x, y } = at(),
          dx = Math.max(-width / 3, Math.min(width / 3, x - mid.x)),
          dy = Math.max(
            -(height - foot) / 3,
            Math.min((height - foot) / 3, y - mid.y),
          );
        if (Math.hypot(dx, dy) < 1) break;
        rest(() => picture.move(1, { x: mid.x + dx, y: mid.y + dy }, mid));
      }
    }
    const nearNames: string[] = [],
      nearFigures: string[] = [],
      nearStationEvidence: any[] = [], nearValueEvidence: any[] = [],
      nearGeometry = geometry();
    for (const member of all) {
      capture(() => {
        bring(() => frame().positions.get(member)!);
        rest(() => picture.draw());
      });
      const f = frame(),
        item = f.items.find((n) => n.id === member),
        name = item && f.labels.get(item),
        tile = actualTile(member);
      if (
        item &&
        name &&
        fullName(member, name) &&
        f.symbols.has(item) &&
        tile?.symbol &&
        tile.visible &&
        exact(item, "institution:" + member) &&
        exact(center(name), "institution:" + member)
      )
        nearNames.push(member);
      nearStationEvidence.push({id:member,camera:f.camera,point:item&&{x:item.x,y:item.y},symbol:!!item&&f.symbols.has(item),tile,fullName:name?.lines,exactName:fullName(member,name),pointHits:item&&audit(item),nameHits:name&&audit(center(name))});
    }
    console.log('DENSE_NEAR_STATIONS '+JSON.stringify({nearZ,nearNames,nearStationEvidence}));
    for (const line of lines) {
      capture(()=>{
        bring(() => {
          const f = frame(),
            a = f.positions.get(line.source)!,
            b = f.positions.get(line.target)!;
          return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        });
        rest(()=>picture.draw());
      });
      const f=frame(), found = scene.lines.find((l) => l.line === line && l.figure),
        figure = f.figures.find((g) => g.line === line);
      const o=f.open.find(o=>o.line===line&&o.own);
      const painted=!!o&&strokes.some(s=>gap(s.from,o.from)<1e-6&&gap(s.to,o.to)<1e-6);
      const visible=o?visibleStrokeLength(o,{left:0,top:0,right:width,bottom:height-foot},[...f.labels.values(),...f.figures,...(f.headings??[])]):0;
      nearValueEvidence.push({id:line.id,expected:figureText(line),actual:figure?.text,box:found?.box,hits:found&&audit(center(found.box)),painted,visible,camera:f.camera});
      if (
        found && painted && visible>1e-6 &&
        figure?.text === figureText(line) &&
        exact(center(found.box), "line:" + line.id)
      )
        nearFigures.push(line.id);
    }
    console.log('DENSE_NEAR_VALUES '+JSON.stringify({nearFigures,nearValueEvidence}));
    // Final evidence-only near probe: preserve the prior genuine z=2.4
    // witnesses exactly, then revisit ONLY the four outstanding details at a
    // higher scale that the existing actual camera permits. No relayout.
    const expectedNearNames=["landkreis-germersheim","zv-sparkasse-suedpfalz","sparkasse-suedpfalz","vbg","vkb","oev-online-dienste","svrp","sv-holding-stuttgart","sv-gebaeude","provinzial-rheinland-holding","provinzial-holding","sv-leben","oerag","provinzial-versicherung","bsoe","sv-holding-dresden","provinzial-next","sv-sachsen-allgemeine"];
    const expectedNearFigures=["step landkreis-germersheim zv-sparkasse-suedpfalz","step zv-sparkasse-suedpfalz sparkasse-suedpfalz","step sparkasse-suedpfalz vbg","step vbg vkb","step vkb oev-online-dienste","step sparkasse-suedpfalz svrp","step svrp vkb","step svrp sv-holding-stuttgart","step sv-holding-stuttgart sv-gebaeude","step sv-gebaeude oev-online-dienste","step svrp provinzial-rheinland-holding","step provinzial-rheinland-holding provinzial-holding","step provinzial-holding oev-online-dienste","step sv-holding-stuttgart sv-leben","step sv-leben oerag","step oerag oev-online-dienste","step vkb vkb-rechtsschutz-service","step vkb-rechtsschutz-service oerag","step provinzial-holding provinzial-versicherung","step provinzial-versicherung oev-online-dienste","step provinzial-holding provinzial-nord-brandkasse","step provinzial-nord-brandkasse oev-online-dienste","step sv-holding-stuttgart bsoe","step bsoe sv-holding-dresden","step sv-holding-dresden oev-online-dienste","step provinzial-holding provinzial-next","step provinzial-next oerag","step vkb bayern-versicherung-leben","step sv-holding-dresden sv-sachsen-allgemeine","step sv-sachsen-allgemeine oerag"];
    if(JSON.stringify(nearNames)!==JSON.stringify(expectedNearNames)||
       JSON.stringify(nearFigures)!==JSON.stringify(expectedNearFigures))
      throw Error("not the exact prior near witness sets");
    const highStationEvidence: any[]=[], highValueEvidence: any[]=[];
    const stillNames=[...all].filter(member=>!nearNames.includes(member));
    const stillLines=lines.filter(line=>!nearFigures.includes(line.id));
    if(stillNames.length!==3||stillLines.length!==1)throw Error("not the four exact unanswered details");
    capture(()=>rest(()=>picture.move(5.7/nearZ,mid)));
    const highNearZ=frame().camera.k/frame().selection!.k0;
    if(highNearZ<=nearZ+1e-6)throw Error("higher user zoom was not reachable");
    const measurementAt=(picture as any).text;
    function nearNameBlockers(member:string,item:any,f:Frame){
      if(!item)return {missingItem:true};
      const block=measurementAt.block(member,[]),
        radius=member===f.selection!.id?24:14,
        first=f.selection!.way!.sides.get(member);
      return {block:{lines:block.lines,width:block.width,height:block.height},first,
        slots:spots(item,radius,block.width,block.height).slice(0,8).map(([left,top],side)=>{
          const box={left,top,right:left+block.width,bottom:top+block.height};
          return {side,box,outside:left<2||top<2||box.right>width-2||box.bottom>height-foot-2,
            foreignStrokes:f.open.filter(o=>o.own&&(side!==first||!touches(o.line,member))&&crosses(o.from,o.to,box)).map(o=>o.line.id),
            stationTargets:f.items.filter(n=>all.has(n.id)&&n.id!==member&&overlaps(box,square(n,9))).map(n=>n.id),
            fullSymbols:[...f.symbols].filter(n=>n.id!==member&&all.has(n.id)&&overlaps(box,square(n,n.size/2))).map(n=>n.id),
            names:[...f.labels].filter(([n,b])=>n.id!==member&&overlaps(box,b)).map(([n,b])=>({id:n.id,box:{left:b.left,right:b.right,top:b.top,bottom:b.bottom}})),
            figures:f.figures.filter(g=>overlaps(box,g)).map(g=>({id:g.line.id,box:{left:g.left,right:g.right,top:g.top,bottom:g.bottom}}))};
        })};
    }
    function nearValueBlockers(line:any,f:Frame,o:any){
      if(!o)return {missingOpen:true};
      const w=measurement.edges.find((e:any)=>e.from===line.source&&e.to===line.target).figure;
      return [.5,.45,.55,.4,.6,.35,.65,.3,.7].map(t=>{
        const x=o.from.x+(o.to.x-o.from.x)*t,y=o.from.y+(o.to.y-o.from.y)*t,
          box={left:x-w/2,right:x+w/2,top:y-7,bottom:y+7};
        return {t,box,outside:box.left<2||box.top<2||box.right>width-2||box.bottom>height-foot-2,
          foreignStrokes:f.open.filter(a=>a.own&&a.line!==line&&within(a.from,a.to,box)>0).map(a=>a.line.id),
          fullSymbols:[...f.symbols].filter(n=>all.has(n.id)&&overlaps(box,square(n,n.size/2))).map(n=>n.id),
          names:[...f.labels].filter(([n,b])=>overlaps(box,b)).map(([n,b])=>({id:n.id,box:{left:b.left,right:b.right,top:b.top,bottom:b.bottom}})),
          figures:f.figures.filter(g=>g.line!==line&&overlaps(box,g)).map(g=>({id:g.line.id,box:{left:g.left,right:g.right,top:g.top,bottom:g.bottom}}))};
      });
    }
    for(const member of stillNames){
      capture(()=>{bring(()=>frame().positions.get(member)!);rest(()=>picture.draw());});
      const f=frame(),item=f.items.find(n=>n.id===member),name=item&&f.labels.get(item),tile=actualTile(member);
      const found=!!item&&!!name&&fullName(member,name)&&f.symbols.has(item)&&!!tile?.symbol&&tile.visible&&exact(item,"institution:"+member)&&exact(center(name),"institution:"+member);
      const row={id:member,camera:f.camera,point:item&&{x:item.x,y:item.y},symbol:!!item&&f.symbols.has(item),tile,fullName:name?.lines,exactName:fullName(member,name),pointHits:item&&audit(item),nameHits:name&&audit(center(name)),found,...(!found&&{blockers:nearNameBlockers(member,item,f)})};
      highStationEvidence.push(row);
      if(found)nearNames.push(member);
    }
    for(const line of stillLines){
      capture(()=>{bring(()=>{const f=frame(),a=f.positions.get(line.source)!,b=f.positions.get(line.target)!;return{x:(a.x+b.x)/2,y:(a.y+b.y)/2};});rest(()=>picture.draw());});
      const f=frame(),found=scene.lines.find(l=>l.line===line&&l.figure),figure=f.figures.find(g=>g.line===line),
        o=f.open.find(o=>o.line===line&&o.own),
        painted=!!o&&strokes.some(s=>gap(s.from,o.from)<1e-6&&gap(s.to,o.to)<1e-6),
        visible=o?visibleStrokeLength(o,{left:0,top:0,right:width,bottom:height-foot},[...f.labels.values(),...f.figures,...(f.headings??[])]):0;
      const correct=!!found&&painted&&visible>1e-6&&figure?.text===figureText(line)&&exact(center(found.box),"line:"+line.id);
      highValueEvidence.push({id:line.id,expected:figureText(line),actual:figure?.text,box:found?.box,hits:found&&audit(center(found.box)),painted,visible,camera:f.camera,found:correct,...(!correct&&{blockers:nearValueBlockers(line,f,o)})});
      if(correct)nearFigures.push(line.id);
    }
    console.log("DENSE_HIGH_NEAR "+JSON.stringify({highNearZ,highStationEvidence,highValueEvidence,nearNames,nearFigures}));
    const nearGeometryAfter = geometry();
    // Exact fresh re-opening and actual saved Place return.
    rest(() => picture.show(ordinary, "home"));
    capture(() => rest(() => picture.show(shown, "home")));
    const reopened = snapshot();
    const nextId = [...all].find((x) => x !== id && x !== target)!;
    const next = sightNets(nextId, [])!.assets.net;
    rest(() =>
      picture.show(
        {
          recorded,
          focus: nextId,
          own: calculatedLines(next),
          calculated: true,
        },
        "home",
      ),
    );
    capture(() => rest(() => picture.show(shown, saved)));
    const restored = snapshot();
    return {
      id,
      target,
      ordered: lines.map((l) => l.id),
      memberCount: all.size,
      opening,
      nearNames,
      nearFigures,
      nearGeometry,
      nearGeometryAfter, nearZ, nearStationEvidence, nearValueEvidence, slotAudit, highNearZ, highStationEvidence, highValueEvidence,
      reopened,
      restored, measurement, screen:frame().screen, numericIds:lines.filter(l=>l.value).map(l=>l.id), stable: same(nearGeometry,opening.layout) && same(nearGeometryAfter,opening.layout) && same(reopened,opening) && same(restored,opening) && JSON.stringify(reopened.camera)===JSON.stringify(opening.camera) && JSON.stringify(restored.camera)===JSON.stringify(opening.camera) && JSON.stringify(nearGeometry)===JSON.stringify(opening.layout) && JSON.stringify(nearGeometryAfter)===JSON.stringify(opening.layout),
    };
  }

  return { denseWayStarProbe };
}
(globalThis as any).openDensePrototype = open;
