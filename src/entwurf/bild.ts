// Himmel und Detail sind ein Bild mit einer Kamera. Wo eine Institution steht,
// hängt allein von Auswahl und Zoom ab, deshalb springt beim Zoomen nichts.
import type { Graph, Institution } from "../atlas.ts";
import { emphasis, type Point } from "../layout.ts";
import { textWidth } from "../map.tsx";
import type { SightNet } from "../holdings.tsx";
import type { Sight } from "../model.ts";
import { relationshipColors, categories } from "../symbols.ts";
import { surroundings, type Surroundings } from "./daten.ts";
import { shape, type Bundle, type Form, type Shape } from "./formen.ts";
import { sky, type Sky } from "./himmel.ts";
import { glow, starSprites, symbolSprites } from "./zeichen.tsx";

type Camera = Point & { k: number };
type Box = { left: number; top: number; right: number; bottom: number };
type Selection = {
  id: string;
  sight: Sight;
  data: Surroundings;
  shape: Shape;
  members: Set<string>;
  /** The institutions that the neighbors are connected with themselves. */
  moons: Map<string, { parent: string; at: Point }>;
  /** Further connections of a neighbor that have no moon beside it. */
  more: Map<string, number>;
  k0: number;
};
type Label = Box & {
  lines: string[];
  figure?: string;
  align: CanvasTextAlign;
};
type Seen = {
  symbol: number;
  label: number;
  side?: number;
};
/** An institution or bundle as it stands in this frame. */
type Item = Point & {
  id: string;
  alpha: number;
  rank: number;
  bundle?: Bundle;
};

export type Choice = {
  form: Form;
  sight: Sight;
  selected?: string;
};

const font = "500 12px Plex, Arial, sans-serif";
const small = "400 11px Plex, Arial, sans-serif";
const clamp = (v: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, v));
const smooth = (t: number) => {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export class Picture {
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private ratio = 1;
  private graph!: Graph;
  private byId = new Map<string, Institution>();
  private sky!: Sky;
  private aspect = 0;
  private camera: Camera = { x: 0, y: 0, k: 0 };
  private selection?: Selection;
  private form: Form = "B";
  private seen = new Map<string, Seen>();
  private shown = new Map<string, Point>();
  private tween?: { from: Map<string, Point>; start: number };
  private flight?: { from: Camera; to: Camera; start: number; time: number };
  private frame = 0;
  private last = 0;
  private widths = new Map<string, number>();
  private items: Item[] = [];
  private boxes: (Box & { id: string })[] = [];
  private detach: () => void;
  /** How long the last frames took to draw, in milliseconds. */
  times: number[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private tap: (id: string) => void,
    private moved: (away: boolean) => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.detach = this.listen();
    document.fonts.addEventListener("loadingdone", this.forget);
  }
  destroy() {
    this.detach();
    cancelAnimationFrame(this.frame);
    document.fonts.removeEventListener("loadingdone", this.forget);
  }
  private forget = () => {
    this.widths.clear();
    this.draw();
  };

  resize(width: number, height: number) {
    if (!width || !height) return;
    const first = !this.width;
    const before = this.width && this.fit();
    this.width = width;
    this.height = height;
    this.ratio = Math.min(2, window.devicePixelRatio);
    this.canvas.width = width * this.ratio;
    this.canvas.height = height * this.ratio;
    if (!this.graph) return;
    this.arrange();
    this.rebuild();
    if (first || !before) this.place();
    else this.camera.k *= this.fit() / before;
    this.draw();
  }

  setGraph(graph: Graph) {
    this.graph = graph;
    this.byId = new Map(graph.institutions.map((n) => [n.id, n]));
    this.aspect = 0;
    this.seen.clear();
    this.shown.clear();
    if (!this.width) return;
    this.arrange();
    this.rebuild();
    this.place();
    this.draw();
  }

  /** The sky is arranged once for upright and once for wide screens. */
  private arrange() {
    const aspect = this.width > this.height ? 1.8 : 0.75;
    if (aspect === this.aspect) return;
    this.aspect = aspect;
    this.sky = sky(this.graph, aspect);
  }

  private fit() {
    const { left, right, top, bottom } = this.sky.box;
    return Math.min(
      (this.width - 28) / (right - left),
      (this.height - 28) / (bottom - top),
    );
  }
  private middle(): Point {
    const { left, right, top, bottom } = this.sky.box;
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  private home(): Camera {
    return { ...this.middle(), k: this.fit() };
  }
  private place() {
    this.camera = this.selection ? this.detail() : this.home();
  }
  private detail(): Camera {
    const { id, k0 } = this.selection!;
    return { ...this.sky.positions.get(id)!, k: k0 };
  }

  private wanted: {
    id?: string;
    sight: Sight;
    calculated?: SightNet;
  } = { sight: "direct" };

  /** Selection, form or view changed: everything glides to its new place. */
  show(
    form: Form,
    id: string | undefined,
    sight: Sight,
    calculated: SightNet | undefined,
  ) {
    const newFocus = id !== this.wanted.id;
    if (!newFocus && form === this.form && sight === this.wanted.sight) return;
    this.form = form;
    this.wanted = { id, sight, calculated };
    if (!this.width || !this.graph) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.tween = { from: new Map(this.shown), start: performance.now() };
    this.flight = undefined;
    this.rebuild();
    if (newFocus && this.selection) this.camera = this.detail();
    this.draw();
  }

  private rebuild() {
    const { id, sight, calculated } = this.wanted;
    if (!id || !this.byId.has(id)) {
      this.selection = undefined;
      return;
    }
    const data = surroundings(this.graph, id, sight, calculated);
    const built = shape(this.form, data.members, this.width, this.height);
    const members = new Set(data.members.map((m) => m.id));
    // Each institution behind the neighbors stands beside one of them.
    const behind = new Map<string, string[]>();
    for (const member of members)
      for (const next of this.sky.neighbors.get(member) ?? [])
        if (next !== id && !members.has(next))
          (behind.get(next) ?? behind.set(next, []).get(next)!).push(member);
    const moons = new Map<string, { parent: string; at: Point }>();
    const count = new Map<string, number>();
    const more = new Map<string, number>();
    for (const [moon, parents] of [...behind].sort(
      (a, b) => a[1].length - b[1].length,
    )) {
      const parent = parents.reduce((a, b) =>
        (count.get(b) ?? 0) < (count.get(a) ?? 0) ? b : a,
      );
      const n = count.get(parent) ?? 0;
      count.set(parent, n + 1);
      for (const other of parents)
        if (other !== parent) more.set(other, (more.get(other) ?? 0) + 1);
      if (n >= 9) {
        more.set(parent, (more.get(parent) ?? 0) + 1);
        continue;
      }
      // A fan on the side away from the selection.
      const from = built.places.get(parent)!;
      const out = Math.atan2(from.y, from.x);
      const angle = out + ((n % 2 ? 1 : -1) * Math.ceil((n % 5) / 2)) / 2.1;
      const radius = 23 + 9 * Math.floor(n / 5);
      moons.set(moon, {
        parent,
        at: { x: radius * Math.cos(angle), y: radius * Math.sin(angle) },
      });
    }
    this.selection = {
      id,
      sight,
      data,
      shape: built,
      members,
      moons,
      more,
      k0: this.fit() * 5,
    };
  }

  /* Camera */

  private limit(k: number) {
    const ks = this.fit();
    return clamp(k, ks, this.selection ? this.selection.k0 * 8 : ks * 40);
  }

  private zoom(factor: number, from: Point, to = from) {
    const camera = this.camera;
    const ks = this.fit();
    const k = this.limit(camera.k * factor);
    const mid = { x: this.width / 2, y: this.height / 2 };
    let x = camera.x + (from.x - mid.x) / camera.k - (to.x - mid.x) / k;
    let y = camera.y + (from.y - mid.y) / camera.k - (to.y - mid.y) / k;
    const pull = (target: Point, t: number) => {
      x = mix(x, target.x, t);
      y = mix(y, target.y, t);
    };
    // Zooming out ends with the whole sky in the middle.
    if (k < camera.k)
      pull(
        this.middle(),
        clamp(Math.log(camera.k / k) / (Math.log(camera.k / ks) || 1)),
      );
    // Zooming in on the selection brings it back to the middle.
    else if (this.selection && camera.k < this.selection.k0) {
      const focus = this.sky.positions.get(this.selection.id)!;
      const near = Math.hypot(
        (focus.x - camera.x) * camera.k + mid.x - to.x,
        (focus.y - camera.y) * camera.k + mid.y - to.y,
      );
      if (near < 70)
        pull(
          focus,
          clamp(
            Math.log(k / camera.k) / Math.log(this.selection.k0 / camera.k),
          ),
        );
    }
    const { left, right, top, bottom } = this.sky.box;
    this.camera = { x: clamp(x, left, right), y: clamp(y, top, bottom), k };
    this.flight = undefined;
    this.draw();
  }

  private fly(to: Camera, time = 900) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) time = 1;
    this.flight = { from: this.camera, to, start: performance.now(), time };
    this.draw();
  }
  toSky() {
    this.fly(this.home(), 1100);
  }
  toSelection() {
    if (this.selection) this.fly(this.detail(), 1100);
  }
  zoomBy(factor: number) {
    this.zoom(factor, { x: this.width / 2, y: this.height / 2 });
  }

  private openBundle(bundle: Bundle) {
    const selection = this.selection!;
    const focus = this.sky.positions.get(selection.id)!;
    const { k0 } = selection;
    this.fly(
      {
        x: focus.x + bundle.at.x / k0,
        y: focus.y + bundle.at.y / k0,
        k: this.limit(k0 * bundle.opens * 1.02),
      },
      650,
    );
  }

  private listen() {
    const el = this.canvas;
    const pointers = new Map<number, Point>();
    let dragged = false;
    const at = (e: { clientX: number; clientY: number }) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.x, y: e.clientY - rect.y };
    };
    const gesture = () => {
      const [a, b = a] = pointers.values();
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        distance: Math.hypot(a.x - b.x, a.y - b.y),
      };
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!pointers.size) dragged = false;
      else dragged = true;
      pointers.set(e.pointerId, at(e));
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId);
      if (!last) {
        el.style.cursor = this.hit(at(e)) ? "pointer" : "grab";
        return;
      }
      const next = at(e);
      if (!dragged && Math.hypot(last.x - next.x, last.y - next.y) < 5) return;
      dragged = true;
      const from = gesture();
      pointers.set(e.pointerId, next);
      const to = gesture();
      this.zoom(from.distance ? to.distance / from.distance : 1, from, to);
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId) || dragged || e.type !== "pointerup")
        return;
      const hit = this.hit(at(e));
      if (!hit) return;
      const bundle = this.selection?.shape.bundles.find((b) => b.id === hit);
      if (bundle) this.openBundle(bundle);
      else this.tap(hit);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit =
        e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      // A pinch on a trackpad comes as a wheel with the control key.
      this.zoom(Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.002)), at(e));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }

  private hit({ x, y }: Point) {
    let found: string | undefined;
    let best = 20 ** 2;
    for (const item of this.items) {
      if (item.alpha < 0.2) continue;
      const d = (item.x - x) ** 2 + (item.y - y) ** 2;
      if (d < best) {
        best = d;
        found = item.id;
      }
    }
    if (found) return found;
    return this.boxes.find(
      (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
    )?.id;
  }

  /* Drawing */

  draw() {
    if (!this.frame && this.graph && this.width)
      this.frame = requestAnimationFrame(this.render);
  }

  private measure(text: string, f = font) {
    const key = f + text;
    let width = this.widths.get(key);
    if (width === undefined) {
      width = textWidth(text, f);
      this.widths.set(key, width);
    }
    return width;
  }

  /** A long name takes two lines, broken at a space or hyphen near its middle. */
  private wrap(name: string, max: number) {
    if (this.measure(name) <= max) return [name];
    let best: string[] = [name],
      width = this.measure(name);
    for (let i = 1; i < name.length - 1; i++) {
      if (name[i] !== " " && name[i] !== "-") continue;
      const lines = [
        name.slice(0, name[i] === "-" ? i + 1 : i),
        name.slice(i + 1),
      ];
      const wide = Math.max(...lines.map((l) => this.measure(l)));
      if (wide < width) [best, width] = [lines, wide];
    }
    return best;
  }

  private render = (now: number) => {
    this.frame = 0;
    const started = performance.now();
    const step = clamp((now - this.last) / 130, 0.02, 1);
    this.last = now;
    let moving = false;

    if (this.flight) {
      const { from, to, start, time } = this.flight;
      const t = smooth((now - start) / time);
      const k = from.k * (to.k / from.k) ** t;
      // Move as if zooming about one fixed point.
      const way =
        Math.abs(from.k - to.k) < 1e-6
          ? t
          : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
      this.camera = {
        x: mix(from.x, to.x, way),
        y: mix(from.y, to.y, way),
        k,
      };
      if (now - start >= time) {
        this.camera = to;
        this.flight = undefined;
      } else moving = true;
    }

    const { camera, selection, sky: s, width, height, ctx } = this;
    const ks = this.fit();
    const narrow = width <= 760;
    const toScreen = (p: Point): Point => ({
      x: (p.x - camera.x) * camera.k + width / 2,
      y: (p.y - camera.y) * camera.k + height / 2,
    });

    // How far the neighbors have left the sky for their form: 0 in the sky.
    let morph = 0,
      z = 0;
    let focus: Point | undefined;
    if (selection) {
      const { k0, id } = selection;
      const world = s.positions.get(id)!;
      focus = toScreen(world);
      z = camera.k / k0;
      const start = Math.log(ks * 1.1);
      morph = smooth(
        (Math.log(camera.k) - start) / (Math.log(k0 * 0.96) - start),
      );
      // Far from the selection, the sky stays as it is.
      const radius = Math.max(width, height) / 2;
      const away = Math.hypot(camera.x - world.x, camera.y - world.y) * k0;
      morph *= 1 - smooth((away - 1.8 * radius) / (1.5 * radius));
    }

    // Positions
    const positions = new Map<string, Point>();
    for (const { id } of this.graph.institutions)
      positions.set(id, toScreen(s.positions.get(id)!));
    const alphas = new Map<string, number>();
    const bundles: (Bundle & { screen: Point; open: Map<string, Point> })[] =
      [];
    const spread = new Map<string, number>();
    if (selection && focus) {
      const towards = (id: string, target: Point) => {
        const from = positions.get(id)!;
        positions.set(id, {
          x: mix(from.x, target.x, morph),
          y: mix(from.y, target.y, morph),
        });
      };
      const form = (p: Point) => ({
        x: focus.x + p.x * z,
        y: focus.y + p.y * z,
      });
      for (const [id, place] of selection.shape.places)
        towards(id, form(place));
      for (const bundle of selection.shape.bundles) {
        const open = smooth((z / bundle.opens - 0.68) / 0.32);
        const screen = form(bundle.at);
        for (const [id, place] of bundle.open) {
          const at = form(place);
          const from = positions.get(id)!;
          // Already moved to the bundle above, now unfold.
          positions.set(id, {
            x: from.x + (at.x - screen.x) * open * morph,
            y: from.y + (at.y - screen.y) * open * morph,
          });
          spread.set(id, open);
        }
        bundles.push({ ...bundle, screen, open: bundle.open });
        alphas.set(bundle.id, morph * (1 - open));
        spread.set(bundle.id, open);
      }
      for (const [id, { parent, at }] of selection.moons) {
        const base = positions.get(parent)!;
        towards(id, { x: base.x + at.x, y: base.y + at.y });
      }
    }

    if (this.tween) {
      const t = smooth((now - this.tween.start) / 650);
      for (const [id, p] of positions) {
        const from = this.tween.from.get(id);
        if (from)
          positions.set(id, {
            x: mix(from.x, p.x, t),
            y: mix(from.y, p.y, t),
          });
      }
      if (t >= 1) this.tween = undefined;
      else moving = true;
    }
    this.shown = positions;

    for (const { id } of this.graph.institutions) {
      let alpha = 1;
      if (selection && id !== selection.id) {
        if (selection.members.has(id))
          alpha = 1 - morph * (1 - (spread.get(id) ?? 1));
        else if (selection.moons.has(id)) {
          const parent = selection.moons.get(id)!.parent;
          alpha =
            mix(0.3, 0.6, morph) *
            (1 - morph * (1 - (spread.get(parent) ?? 1)));
        } else alpha = 0.3 * (1 - morph);
      }
      alphas.set(id, alpha);
    }

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this.lines(positions, morph, spread, bundles);

    // What gets a symbol: whoever has room, the important first.
    const size = narrow ? 28 : 34;
    const large = narrow ? 40 : 48;
    // A bundle has no star of its own.
    const degree = (id: string) => s.neighbors.get(id)?.size ?? 99;
    const share = new Map(
      selection?.data.members.map((m) => [m.id, m.share ?? -1]),
    );
    const items: Item[] = [];
    const onScreen = (p: Point, edge = 40) =>
      p.x > -edge && p.x < width + edge && p.y > -edge && p.y < height + edge;
    for (const { id } of this.graph.institutions) {
      const p = positions.get(id)!;
      const alpha = alphas.get(id)!;
      if (alpha < 0.02 || !onScreen(p)) continue;
      const rank =
        id === selection?.id
          ? 1e9
          : selection?.members.has(id)
            ? 2e6 + share.get(id)! * 1000 + degree(id)
            : selection?.moons.has(id)
              ? degree(id) / 1000
              : degree(id);
      items.push({ id, alpha, rank, ...p });
    }
    for (const bundle of bundles)
      if (alphas.get(bundle.id)! > 0.02)
        items.push({
          id: bundle.id,
          alpha: alphas.get(bundle.id)!,
          rank: 5e6 + bundle.members.length,
          bundle,
          ...bundle.screen,
        });
    items.sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id));
    this.items = items;

    const cell = 48;
    const key = (x: number, y: number) =>
      Math.floor(x / cell) * 4096 + Math.floor(y / cell);
    const grid = new Map<number, Item[]>();
    for (const item of items)
      if (item.alpha > 0.2) {
        const k = key(item.x, item.y);
        (grid.get(k) ?? grid.set(k, []).get(k)!).push(item);
      }
    const near = (
      item: Item,
      reach: number,
      test: (other: Item) => boolean,
    ) => {
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (const other of grid.get(
            key(item.x + x * cell, item.y + y * cell),
          ) ?? [])
            if (
              other !== item &&
              Math.hypot(other.x - item.x, other.y - item.y) < reach &&
              test(other)
            )
              return true;
      return false;
    };
    const symbols = new Set<Item>();
    const radiusOf = (item: Item) =>
      (item.id === selection?.id ? large : size) / 2;
    const square = ({ x, y }: Point, r: number): Box => ({
      left: x - r,
      top: y - r,
      right: x + r,
      bottom: y + r,
    });
    const labels = new Map<Item, Label>();
    const taken: Box[] = [];
    const names: Box[] = [];
    const isOwn = (item: Item) => !!selection && item.rank >= 1e6;
    const symbol = (item: Item) => {
      const moon = selection?.moons.has(item.id) && morph > 0.5;
      if (item.alpha <= 0.2 || (moon && z < 2.4)) return;
      // From afar the sky is stars alone.
      if (!isOwn(item) && camera.k < ks * 1.3) return;
      // The selection is larger than the others.
      const lit = [...symbols].find((o) => o.id === selection?.id);
      if (
        lit &&
        Math.hypot(lit.x - item.x, lit.y - item.y) < (large + size) / 2
      )
        return;
      if (near(item, size + 2, (other) => symbols.has(other))) return;
      const box = square(item, radiusOf(item) - 2);
      if (names.some((name) => overlaps(box, name))) return;
      // A star needs room around it, a neighbor of the selection only among symbols.
      if (!isOwn(item) && near(item, size * 0.72, (o) => o.alpha >= item.alpha))
        return;
      symbols.add(item);
      taken.push(square(item, radiusOf(item)));
    };
    // At first only the largest stars carry names, more with every step closer.
    let spare = Math.round(((width * height) / 17000) * (camera.k / ks) ** 1.5);
    /** Places the name, if it covers nothing. */
    const label = (item: Item, avoid: Box[]) => {
      const own = isOwn(item);
      if (item.alpha < 0.5 || labels.has(item)) return;
      if (!own) {
        if (selection && morph > 0.5 && z < 2.4) return;
        if (!symbols.has(item) && degree(item.id) < 6) return;
        if (spare <= 0) return;
      }
      // A neighbor shows its name even as a point, if the name finds room.
      const radius = symbols.has(item) ? radiusOf(item) : 5;
      const name = item.bundle?.label ?? this.byId.get(item.id)!.short;
      const lines = this.wrap(name, narrow ? 92 : 150);
      const figure =
        own && !item.bundle && item.id !== selection!.id
          ? selection!.data.figures.get(item.id)
          : undefined;
      const w =
        Math.max(
          ...lines.map((l) => this.measure(l)),
          figure ? this.measure(figure, small) : 0,
        ) + 4;
      const h = lines.length * 14 + (figure ? 13 : 0);
      const { x, y } = item;
      const gap = radius + 3;
      const spots: [number, number, CanvasTextAlign][] = [
        [x + gap, y - h / 2, "left"],
        [x - gap - w, y - h / 2, "right"],
        [x - w / 2, y + gap, "center"],
        [x - w / 2, y - gap - h, "center"],
        [x + radius * 0.6, y + radius * 0.6, "left"],
        [x - radius * 0.6 - w, y + radius * 0.6, "right"],
        [x + radius * 0.6, y - radius * 0.6 - h, "left"],
        [x - radius * 0.6 - w, y - radius * 0.6 - h, "right"],
      ];
      // Outward from the selection, else to the right.
      let order = [0, 1, 2, 3, 4, 5, 6, 7];
      if (own && focus && morph > 0.5) {
        const dx = x - focus.x,
          dy = y - focus.y;
        if (item.id === selection!.id) order = [2, 3, 0, 1, 4, 5, 6, 7];
        else if (Math.abs(dx) < (narrow ? 45 : 70))
          order = dy < 0 ? [3, 0, 1, 6, 7, 2] : [2, 0, 1, 4, 5, 3];
        else
          order = dx > 0 ? [0, 2, 3, 4, 6, 1, 5, 7] : [1, 2, 3, 5, 7, 0, 4, 6];
      }
      const seen = this.seen.get(item.id);
      // Keep the side it has, so that names don't hop around while zooming.
      if (seen?.side !== undefined && seen.label > 0.5)
        order = [seen.side, ...order.filter((i) => i !== seen.side)];
      for (const i of order) {
        const [left, top, align] = spots[i];
        const box = { left, top, right: left + w, bottom: top + h };
        if (left < 2 || top < 2 || box.right > width - 2) continue;
        if (box.bottom > height - 2) continue;
        if (taken.some((t) => overlaps(box, t))) continue;
        if (avoid.some((t) => overlaps(box, t))) continue;
        taken.push(box);
        names.push(box);
        labels.set(item, { ...box, lines, figure, align });
        if (!own) spare--;
        if (seen) seen.side = i;
        else this.seen.set(item.id, { symbol: 0, label: 0, side: i });
        return;
      }
    };
    // The most important neighbors first get both, symbol and name. A name
    // rather turns a later neighbor into a point than go missing.
    const lead = selection
      ? items.filter(isOwn).slice(0, Math.round((width * height) / 20000))
      : [];
    const others = items.filter(isOwn).map((o) => ({ o, box: square(o, 9) }));
    for (const item of lead) {
      symbol(item);
      const avoid = others.filter(({ o }) => o !== item).map(({ box }) => box);
      label(item, avoid);
      if (!labels.has(item)) label(item, []);
    }
    for (const item of items.slice(lead.length)) symbol(item);
    for (const item of items) label(item, []);

    // Fade symbols and names in and out, never switch them.
    const fade = (from: number, to: number) => {
      if (from === to) return to;
      const next = from + clamp(to - from, -step, step);
      moving = true;
      return next;
    };
    for (const item of [...items].reverse()) {
      let state = this.seen.get(item.id);
      if (!state) this.seen.set(item.id, (state = { symbol: 0, label: 0 }));
      state.symbol = fade(state.symbol, symbols.has(item) ? 1 : 0);
      state.label = fade(state.label, labels.has(item) ? 1 : 0);
      const { x, y, id, alpha, bundle } = item;
      const kind = this.byId.get(bundle ? bundle.members[0] : id)!.kind;
      const moon = !!selection?.moons.has(id) && morph > 0.5;
      const dot = 1 - state.symbol;
      if (dot > 0) {
        const r = moon
          ? 6
          : isOwn(item) && morph > 0.5 && id !== selection!.id
            ? 7
            : (degree(id) === 1
                ? 4.6
                : 3 + 4.6 * emphasis(degree(bundle ? bundle.members[0] : id))) *
              clamp((camera.k / ks) ** 0.25, 1, 1.6) *
              clamp(width / 500, 0.85, 1.1) *
              (this.graph.institutions.length > 900 ? 0.8 : 1);
        ctx.globalAlpha = alpha * dot;
        ctx.drawImage(starSprites.get(kind)!, x - r, y - r, 2 * r, 2 * r);
      }
      if (state.symbol > 0) {
        const lit = id === selection?.id;
        const d = (lit ? large : moon ? size * 0.7 : size) * glow;
        const grow = 0.6 + 0.4 * state.symbol;
        ctx.globalAlpha = alpha * state.symbol;
        ctx.drawImage(
          symbolSprites.get(kind)!,
          x - (d * grow) / 2,
          y - (d * grow) / 2,
          d * grow,
          d * grow,
        );
        if (bundle) {
          ctx.strokeStyle = categories[kind].color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, size / 2 + 4, 0, 2 * Math.PI);
          ctx.stroke();
        }
      }
      if (id === selection?.id) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "white";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, (symbols.has(item) ? large / 2 : 8) + 4, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }

    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    this.boxes = [];
    for (const [item, box] of labels) {
      const state = this.seen.get(item.id)!;
      ctx.globalAlpha = item.alpha * state.label;
      ctx.textAlign = box.align;
      const x =
        box.align === "left"
          ? box.left + 2
          : box.align === "right"
            ? box.right - 2
            : (box.left + box.right) / 2;
      const write = (text: string, y: number, color: string, f: string) => {
        ctx.font = f;
        ctx.strokeStyle = "#06070ce6";
        ctx.lineWidth = 3.5;
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
      };
      box.lines.forEach((line, i) =>
        write(line, box.top + 7 + i * 14, "#fff", font),
      );
      if (box.figure)
        write(
          box.figure,
          box.top + 6 + box.lines.length * 14,
          "#b9d6ff",
          small,
        );
      this.boxes.push({ ...box, id: item.id });
    }
    if (selection && morph > 0.9 && z > 0.8) {
      ctx.font = small;
      ctx.textAlign = "center";
      ctx.fillStyle = "#a9acbc";
      for (const [id, n] of selection.more) {
        if (selection.moons.size && n < 1) continue;
        const p = positions.get(id)!;
        const item = items.find((i) => i.id === id);
        if (!item || item.alpha < 0.5 || z < 1.8) continue;
        const box = {
          left: p.x - 12,
          right: p.x + 12,
          top: p.y - size / 2 - 14,
          bottom: p.y - size / 2 - 1,
        };
        if (taken.some((t) => overlaps(box, t))) continue;
        ctx.globalAlpha = 0.9;
        ctx.fillText("+" + n, p.x, box.top + 7);
      }
    }
    ctx.globalAlpha = 1;
    this.report(labels, symbols);

    this.moved(
      Math.abs(Math.log(camera.k / (selection?.k0 ?? ks))) > 0.05 ||
        (!!selection && morph < 0.95),
    );
    this.times.push(performance.now() - started);
    if (this.times.length > 120) this.times.shift();
    if (moving) this.draw();
  };

  /** What stands in the picture, for looking at the prototype from outside. */
  private report(labels: Map<Item, Box>, symbols: Set<Item>) {
    (window as never as { bild: unknown }).bild = {
      labels: [...labels].map(([item, box]) => ({ id: item.id, ...box })),
      symbols: [...symbols].map(({ id, x, y }) => ({ id, x, y })),
      points: this.items.map(({ id, x, y, alpha }) => ({ id, x, y, alpha })),
      times: this.times,
      camera: this.camera,
      selection: this.selection && {
        id: this.selection.id,
        members: this.selection.members.size,
        k0: this.selection.k0,
        fit: this.fit(),
      },
      size: { width: this.width, height: this.height },
    };
  }

  private lines(
    positions: Map<string, Point>,
    morph: number,
    spread: Map<string, number>,
    bundles: (Bundle & { screen: Point })[],
  ) {
    const { ctx, selection, width, height, camera } = this;
    const ks = this.fit();
    const visible = (a: Point, b: Point) =>
      Math.max(a.x, b.x) > 0 &&
      Math.min(a.x, b.x) < width &&
      Math.max(a.y, b.y) > 0 &&
      Math.min(a.y, b.y) < height;
    const base = new Path2D(),
      orbit = new Path2D(),
      pale = new Path2D(),
      stubs = new Path2D();
    /** Longer lines would cross the picture. */
    const long = Math.min(width, height) * 0.35;
    const add = (path: Path2D, a: Point, b: Point) => {
      path.moveTo(a.x, a.y);
      path.lineTo(b.x, b.y);
    };
    for (const { source, target } of this.graph.relationships) {
      const a = positions.get(source)!,
        b = positions.get(target)!;
      if (!visible(a, b)) continue;
      const inSystem =
        this.sky.neighbors.get(source)!.size === 1 ||
        this.sky.neighbors.get(target)!.size === 1;
      if (!selection) add(inSystem ? orbit : base, a, b);
      else if (source === selection.id || target === selection.id) continue;
      else {
        const { members, moons } = selection;
        const sm = members.has(source),
          tm = members.has(target);
        const beside =
          (sm && moons.get(target)?.parent === source) ||
          (tm && moons.get(source)?.parent === target);
        const open =
          (spread.get(source) ?? 1) * (spread.get(target) ?? 1) > 0.5;
        const shortEnough = Math.hypot(a.x - b.x, a.y - b.y) < long;
        if (open && (beside || (sm && tm && shortEnough))) add(pale, a, b);
        else {
          add(base, a, b);
          if (morph > 0.6 && (sm || tm))
            for (const [from, to, member] of [
              [a, b, source],
              [b, a, target],
            ] as const) {
              if (!members.has(member) || (spread.get(member) ?? 1) < 0.5)
                continue;
              const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
              add(stubs, from, {
                x: from.x + ((to.x - from.x) / d) * 24,
                y: from.y + ((to.y - from.y) / d) * 24,
              });
            }
        }
      }
    }
    const stroke = (path: Path2D, alpha: number) => {
      if (alpha < 0.005) return;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#88baff";
      ctx.lineWidth = 1;
      ctx.stroke(path);
    };
    const near = clamp(Math.log(camera.k / ks) / Math.log(5));
    stroke(base, selection ? 0.07 * (1 - morph) : mix(0.13, 0.3, near));
    stroke(orbit, mix(0.26, 0.36, near));
    stroke(pale, selection ? mix(0.09, 0.28, morph) : 0);
    stroke(stubs, 0.3 * smooth((morph - 0.6) / 0.4));
    if (!selection) return;

    // The lines of the selection shine, in the sky as well.
    const focus = positions.get(selection.id)!;
    const arrow = (from: Point, to: Point, clearance: number) => {
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      if (d < 70) return;
      const ux = (to.x - from.x) / d,
        uy = (to.y - from.y) / d;
      const x = to.x - ux * clearance,
        y = to.y - uy * clearance;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x - ux * 7 - uy * 4, y - uy * 7 + ux * 4);
      ctx.lineTo(x, y);
      ctx.lineTo(x - ux * 7 + uy * 4, y - uy * 7 - ux * 4);
      ctx.stroke();
    };
    const size = width <= 760 ? 28 : 34;
    const draw = (
      from: Point,
      to: Point,
      kind: keyof typeof relationshipColors,
      style: string,
      alpha: number,
      toFocus: boolean,
    ) => {
      if (alpha < 0.02 || !visible(from, to)) return;
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = relationshipColors[kind];
      ctx.lineWidth = mix(1.6, 1.2, morph);
      ctx.setLineDash(
        style === "computed" ? [6, 4] : style === "unproven" ? [1, 4] : [],
      );
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      if (morph > 0.5)
        arrow(from, to, toFocus ? size * 0.72 + 6 : size / 2 + 2);
    };
    const inBundle = new Map(
      bundles.flatMap((b) => b.members.map((id) => [id, b.id] as const)),
    );
    for (const line of selection.data.lines) {
      const other = line.source === selection.id ? line.target : line.source;
      const bundle = inBundle.get(other);
      const open = bundle ? spread.get(bundle)! : 1;
      draw(
        positions.get(line.source)!,
        positions.get(line.target)!,
        line.kind,
        line.style,
        1 - morph * (1 - open),
        line.target === selection.id,
      );
    }
    for (const bundle of bundles) {
      const line = selection.data.lines.find(
        (l) =>
          bundle.members.includes(l.source) ||
          bundle.members.includes(l.target),
      )!;
      const owner = line.target === selection.id;
      draw(
        owner ? bundle.screen : focus,
        owner ? focus : bundle.screen,
        line.kind,
        line.style,
        morph * (1 - spread.get(bundle.id)!),
        owner,
      );
    }
    ctx.setLineDash([]);
  }
}
