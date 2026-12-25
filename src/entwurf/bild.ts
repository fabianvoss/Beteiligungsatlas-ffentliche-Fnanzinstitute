// Himmel und Detail sind ein Bild mit einer Kamera. Wo eine Institution steht,
// hängt allein vom Netz um die Mitte und vom Zoom ab, deshalb springt beim
// Zoomen und Schieben nichts. Erst wenn die Bewegung ruht, ordnet sich das
// Netz um die Institution, die in der Mitte angekommen ist.
import type { Graph, Institution } from "../atlas.ts";
import type { Point } from "../layout.ts";
import { textWidth } from "../map.tsx";
import type { SightNet } from "../holdings.tsx";
import { percent, type Sight } from "../model.ts";
import { relationshipColors, categories, lineKind } from "../symbols.ts";
import { surroundings, type Surroundings } from "./daten.ts";
import { room, split } from "./formen.ts";
import { boxOf, sky, type Sky } from "./himmel.ts";
import { regroup, surroundingNet } from "./netz.ts";
import { makeRoom, type Extent } from "./platz.ts";
import { cloudSprites, glow, starSprites, symbolSprites } from "./zeichen.tsx";

type Camera = Point & { k: number };
type Box = { left: number; top: number; right: number; bottom: number };
/** The net around the institution in the middle, told like a selection. */
type Around = {
  id: string;
  data: Surroundings;
  members: Set<string>;
  /** Where each institution stands around it, in pixels at zoom 1. */
  net: Map<string, Point>;
  extent: Sky["box"];
  k0: number;
  /** The one the net was followed from: it keeps its name. */
  before?: string;
  /** How far the net lies from the place of its middle in the sky. */
  offset: Point;
  /** Where its middle stood on the screen when it was arranged, and how near. */
  rest: Point;
  zoom: number;
  /** The net before, while this one takes its place. */
  from?: Map<string, Point>;
  start: number;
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
/** An institution as it stands in this frame. */
type Item = Point & {
  id: string;
  alpha: number;
  rank: number;
  /** How much of the net around it is told, when it is not a neighbor. */
  clear: number;
};

const font = "500 12px Plex, Arial, sans-serif";
const smallFont = "400 11px Plex, Arial, sans-serif";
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
  private around?: Around;
  /** The net of the selection as it was opened. */
  private first?: Around;
  /** The selected institution, also while its light lingers. */
  private chosen?: string;
  /** Fingers or the mouse button on the picture. */
  private fingers = 0;
  private quiet = 0;
  /** From how many times the whole sky on, every institution has room. */
  private close = 6;
  /** How far each moves apart from its star until there, in the sky. */
  private apart = new Map<string, Point>();
  private spread = { left: 0, right: 0, top: 0, bottom: 0 };
  private spreadFor = "";
  /** The selection was left by zooming out: only a faint light remains. */
  private released = false;
  /** 1 while the selection has the focus. */
  private focusing = 0;
  /** How bright the light of the last selection still is. */
  private light = 0;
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
  /** How long following took to arrange each net. */
  private arranged: number[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private tap: (id: string) => void,
    private moved: (away: boolean) => void,
    /** The focus was left, or found again, by zooming. */
    private focused: (id: string | undefined) => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.detach = this.listen();
    document.fonts.addEventListener("loadingdone", this.forget);
  }
  destroy() {
    this.detach();
    clearTimeout(this.quiet);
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
    const aspect = this.aspect;
    this.arrange();
    // A following net stays, unless the screen was turned.
    if (aspect !== this.aspect || this.around?.id === this.chosen)
      this.rebuild();
    if (first || !before) this.place();
    else this.camera.k *= this.fit() / before;
    this.draw();
  }

  setGraph(graph: Graph) {
    this.graph = graph;
    this.byId = new Map(graph.institutions.map((n) => [n.id, n]));
    this.aspect = 0;
    this.spreadFor = "";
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
    if (aspect !== this.aspect) {
      this.aspect = aspect;
      this.sky = sky(this.graph, aspect);
      this.spreadFor = "";
    }
    this.open();
  }

  /** What symbol and name of an institution take up. */
  private extent = (id: string): Extent => {
    const lines = this.wrap(this.byId.get(id)!.short, 92);
    const wide = Math.max(
      this.measure("00,00 %", smallFont),
      ...lines.map((l) => this.measure(l)),
    );
    return {
      half: Math.max(18, (wide + 4) / 2),
      top: 16,
      // Symbol, name and the share under it.
      bottom: 17 + lines.length * 14 + 14,
    };
  };

  /**
   * Coming closer, crowded places part more than empty ones: here is where
   * each stands once there is room for all symbols and names.
   */
  private open() {
    const size = this.width + "x" + this.height;
    if (size === this.spreadFor) return;
    this.spreadFor = size;
    const ks = this.fit();
    const { positions, box } = this.sky;
    let taken = 0;
    for (const id of positions.keys()) {
      const e = this.extent(id);
      taken += 2 * e.half * (e.top + e.bottom);
    }
    const sky = (box.right - box.left) * (box.bottom - box.top) * ks * ks;
    this.close = Math.max(6, Math.sqrt((3 * taken) / sky));
    const k = ks * this.close;
    const places = new Map(
      [...positions].map(([id, p]) => [id, { x: p.x * k, y: p.y * k }]),
    );
    makeRoom(places, this.extent);
    this.apart = new Map(
      [...places].map(([id, p]) => {
        const from = positions.get(id)!;
        return [id, { x: p.x / k - from.x, y: p.y / k - from.y }];
      }),
    );
    this.spread = boxOf(
      new Map([...places].map(([id, p]) => [id, { x: p.x / k, y: p.y / k }])),
    );
  }

  /** 0 from afar, 1 once there is room for all. */
  private opened(k: number) {
    const from = Math.log(2);
    return smooth(
      (Math.log(k / this.fit()) - from) / (Math.log(this.close) - from),
    );
  }

  /** Where an institution stands in the sky at this zoom. */
  private at(id: string, k: number): Point {
    const p = this.sky.positions.get(id)!,
      d = this.apart.get(id)!,
      w = this.opened(k);
    return { x: p.x + d.x * w, y: p.y + d.y * w };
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
    this.camera = this.around && !this.released ? this.detail() : this.home();
  }
  private detail(): Camera {
    const { k0 } = this.around!;
    return { ...this.origin(k0), k: k0 };
  }

  /** Where the middle of the net lies in the sky at this zoom. */
  private origin(k: number): Point {
    const { id, offset } = this.around!;
    const p = this.at(id, k);
    return { x: p.x + offset.x, y: p.y + offset.y };
  }

  private wanted: {
    id?: string;
    sight: Sight;
    calculated?: SightNet;
  } = { sight: "direct" };

  /** Selection or view changed: everything glides to its new place. */
  show(id: string | undefined, sight: Sight, calculated: SightNet | undefined) {
    // The focus was left by zooming: the light stays.
    if (!id && this.released) return;
    const newFocus = id !== this.wanted.id;
    if (!newFocus && sight === this.wanted.sight) return;
    this.wanted = { id, sight, calculated };
    this.released = false;
    this.chosen = id;
    if (!this.width || !this.graph) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.tween = { from: new Map(this.shown), start: performance.now() };
    this.flight = undefined;
    const followed = this.around && this.around.id !== id;
    this.rebuild();
    if ((newFocus || followed) && this.around) this.camera = this.detail();
    this.draw();
  }

  /** What an institution tells when the net is arranged around it. */
  private tell(id: string) {
    const { sight, calculated } = this.wanted;
    return id === this.chosen
      ? surroundings(this.graph, id, sight, calculated)
      : surroundings(this.graph, id, "direct", undefined);
  }

  private space(members: number) {
    return room(this.width, this.height, members);
  }

  /** The net of the selection, opened from the sky. */
  private rebuild() {
    const id = this.chosen;
    if (!id || !this.byId.has(id)) {
      this.around = this.first = this.chosen = undefined;
      this.released = false;
      return;
    }
    const data = this.tell(id);
    const space = this.space(data.members.length);
    const k0 = this.fit() * 5;
    const at = this.at(id, k0);
    const places = split(data.members, space, (other) => {
      const p = this.sky.positions.get(other)!;
      return Math.atan2(p.y - at.y, p.x - at.x);
    });
    const net = surroundingNet(
      this.graph.institutions.map((n) => n.id),
      this.sky.neighbors,
      id,
      places,
      space,
      this.sky.positions,
      this.extent,
    );
    this.around = this.first = {
      id,
      data,
      members: new Set(places.keys()),
      net,
      extent: this.reach(at, net, k0),
      k0,
      offset: { x: 0, y: 0 },
      rest: { x: 0, y: 0 },
      zoom: 1,
      start: 0,
    };
  }

  /** How far the camera may go: the sky and the whole net. */
  private reach(at: Point, net: Map<string, Point>, k0: number) {
    const extent = { ...this.spread };
    for (const p of net.values()) {
      extent.left = Math.min(extent.left, at.x + p.x / k0);
      extent.right = Math.max(extent.right, at.x + p.x / k0);
      extent.top = Math.min(extent.top, at.y + p.y / k0);
      extent.bottom = Math.max(extent.bottom, at.y + p.y / k0);
    }
    return extent;
  }

  /** The places around the middle at this moment, also between two nets. */
  private netNow(now: number) {
    const { net, from, start } = this.around!;
    const t = smooth((now - start) / 650);
    if (!from || t >= 1) return { net, t: 1 };
    return {
      t,
      net: new Map(
        [...net].map(([id, p]) => {
          const q = from.get(id)!;
          return [id, { x: mix(q.x, p.x, t), y: mix(q.y, p.y, t) }];
        }),
      ),
    };
  }

  /**
   * Arranges the net around `id`, which stays where it is. With `inView`, its
   * partners keep inside the picture even if it is not quite in the middle.
   */
  private follow(id: string, inView: boolean) {
    const { camera, width, height } = this;
    const before = this.around!;
    const { k0 } = before;
    const now = performance.now();
    const old = this.netNow(now).net;
    const centre = old.get(id)!;
    const from = new Map(
      [...old].map(([other, p]) => [
        other,
        { x: p.x - centre.x, y: p.y - centre.y },
      ]),
    );
    const origin = this.origin(camera.k);
    const there = {
      x: origin.x + centre.x / k0,
      y: origin.y + centre.y / k0,
    };
    const sky = this.at(id, camera.k);
    const data = this.tell(id);
    const zoom = inView ? camera.k / k0 : 1;
    const scale = clamp(zoom, 0.7, 1.6);
    const full = this.space(data.members.length);
    const space = {
      a: full.a / scale,
      b: full.b / scale,
      spacing: full.spacing / scale,
    };
    // Each partner keeps to the side on which it already stands.
    const members = split(data.members, space, (other) => {
      const p = from.get(other)!;
      return Math.atan2(p.y, p.x);
    });
    const rest = inView
      ? {
          x: (there.x - camera.x) * camera.k,
          y: (there.y - camera.y) * camera.k,
        }
      : { x: 0, y: 0 };
    if (inView) {
      const narrow = width <= 760;
      const side = narrow ? (data.members.length > 24 ? 40 : 58) : 90;
      const squeeze = (v: number, half: number, free: number) =>
        v * Math.min(1, Math.max(60, free) / zoom / half);
      for (const p of members.values()) {
        p.x = squeeze(
          p.x,
          space.a,
          width / 2 + (p.x > 0 ? -rest.x : rest.x) - side,
        );
        p.y = squeeze(
          p.y,
          space.b,
          height / 2 + (p.y > 0 ? -rest.y - 52 : rest.y - 34),
        );
      }
    }
    const net = regroup(from, id, members, space, scale, this.extent);
    this.arranged.push(performance.now() - now);
    const offset = { x: there.x - sky.x, y: there.y - sky.y };
    const at = this.at(id, k0);
    this.around = {
      id,
      before: before.id,
      data,
      members: new Set(members.keys()),
      net,
      extent: this.reach({ x: at.x + offset.x, y: at.y + offset.y }, net, k0),
      k0,
      offset,
      rest,
      zoom,
      from: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? undefined
        : from,
      start: now,
    };
    // Names choose their side anew, outward from the new middle.
    for (const state of this.seen.values()) state.side = undefined;
    this.draw();
  }

  /** Waits until the picture rests, then looks who has come to the middle. */
  private rest(time = 240) {
    clearTimeout(this.quiet);
    this.quiet = window.setTimeout(this.settle, time);
  }

  private settle = () => {
    const around = this.around;
    // Nothing moves under a finger; lifting it asks again.
    if (!around || this.released || this.fingers) return;
    if (this.flight || this.tween || this.netNow(performance.now()).t < 1)
      return this.rest();
    // Only once the net has fully left the sky.
    if (this.camera.k < this.fit() * 3) return;
    const small = Math.min(this.width, this.height);
    const off = (p: Point) =>
      Math.hypot(p.x - this.width / 2, p.y - this.height / 2);
    // Small movements leave the net as it is: its middle has to be left, or
    // another one be put right onto it, as from the inner arcs of a large net.
    const held = off(this.shown.get(around.id)!);
    if (held < 44) return;
    let found: string | undefined;
    let best = Infinity;
    for (const item of this.items) {
      const d = off(item);
      const left = held >= small * 0.19 && d < small * 0.22 && d + 30 < held;
      if (item.id === around.id || (!left && d >= 24)) continue;
      if (!this.sky.neighbors.get(item.id)!.size) continue;
      // Following the lines: a partner counts before a stranger.
      const score = around.members.has(item.id) ? d : d * 1.8;
      if (score < best) [found, best] = [item.id, score];
    }
    if (found) this.follow(found, true);
  };

  /* Camera */

  private limit(k: number) {
    const ks = this.fit();
    return clamp(k, ks, ks * Math.max(12, this.close * 2));
  }

  private zoom(factor: number, from: Point, to = from) {
    const camera = this.camera;
    const ks = this.fit();
    const k = this.limit(camera.k * factor);
    const mid = { x: this.width / 2, y: this.height / 2 };
    let x = camera.x + (from.x - mid.x) / camera.k - (to.x - mid.x) / k;
    let y = camera.y + (from.y - mid.y) / camera.k - (to.y - mid.y) / k;
    // What is under the finger stays there while the places part around it.
    const parted = this.opened(k) - this.opened(camera.k);
    if (parted && !(this.around && !this.released)) {
      const drift = this.drift(from);
      x += drift.x * parted;
      y += drift.y * parted;
    }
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
    // Zooming in on the middle of the net brings it back to the middle.
    else if (this.around && camera.k < this.around.k0) {
      const focus = this.origin(k);
      const near = Math.hypot(
        (focus.x - camera.x) * camera.k + mid.x - to.x,
        (focus.y - camera.y) * camera.k + mid.y - to.y,
      );
      if (near < 70)
        pull(
          focus,
          clamp(Math.log(k / camera.k) / Math.log(this.around.k0 / camera.k)),
        );
    }
    const { left, right, top, bottom } =
      this.around && !this.released
        ? this.around.extent
        : this.opened(k)
          ? this.spread
          : this.sky.box;
    this.camera = { x: clamp(x, left, right), y: clamp(y, top, bottom), k };
    this.flight = undefined;
    // Zooming in exactly at the last selection opens it again.
    if (this.released && this.around && factor > 1 && k > ks * 1.25) {
      const focus = this.origin(k);
      const off = Math.hypot(
        (focus.x - this.camera.x) * k + mid.x - to.x,
        (focus.y - this.camera.y) * k + mid.y - to.y,
      );
      if (off < 70 && this.light > 0.5) {
        this.released = false;
        this.wanted = { ...this.wanted, id: this.around.id };
        this.focused(this.around.id);
      }
    }
    this.rest();
    this.draw();
  }

  /** How the institutions at a point of the screen move as they part. */
  private drift(on: Point): Point {
    let x = 0,
      y = 0,
      total = 0;
    for (const item of this.items) {
      const d = (item.x - on.x) ** 2 + (item.y - on.y) ** 2;
      if (d > 120 ** 2) continue;
      const weight = 1 / (d + 100) ** 1.5;
      const apart = this.apart.get(item.id)!;
      x += apart.x * weight;
      y += apart.y * weight;
      total += weight;
    }
    return total ? { x: x / total, y: y / total } : { x: 0, y: 0 };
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
    if (!this.around || this.released) return;
    if (this.around.id !== this.chosen) this.follow(this.chosen!, false);
    this.fly(this.detail(), 1100);
  }
  zoomBy(factor: number) {
    this.zoom(factor, { x: this.width / 2, y: this.height / 2 });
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
      this.fingers = pointers.size;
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
      if (!pointers.delete(e.pointerId)) return;
      this.fingers = pointers.size;
      if (dragged || e.type !== "pointerup") return this.rest();
      const hit = this.hit(at(e));
      if (!hit) return;
      // The selection is still selected: tapping it goes back to it.
      if (hit === this.chosen && this.around?.id !== hit) this.toSelection();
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

    const { camera, sky: s, width, height, ctx } = this;
    const ks = this.fit();
    const narrow = width <= 760;
    const small = Math.min(width, height);
    const mid = { x: width / 2, y: height / 2 };
    const toScreen = (p: Point): Point => ({
      x: (p.x - camera.x) * camera.k + mid.x,
      y: (p.y - camera.y) * camera.k + mid.y,
    });

    // Zoomed out, the focus is left and nothing is selected any more.
    if (this.around && !this.released && !this.tween && camera.k < ks * 1.25) {
      this.released = true;
      this.wanted = { ...this.wanted, id: undefined };
      this.focused(undefined);
      // The light that stays is that of the selection.
      this.around = this.first;
    }
    const memory = this.around;
    const active = this.released ? undefined : memory;

    // The light of the last selection goes out once one looks elsewhere.
    let light = 0;
    if (memory) {
      const p = toScreen(this.origin(camera.k));
      const elsewhere =
        this.released &&
        camera.k > ks * 2 &&
        Math.hypot(p.x - mid.x, p.y - mid.y) > small * 0.45;
      light = elsewhere ? 0 : 1;
    }
    const ease = (from: number, to: number) => {
      if (from === to) return to;
      moving = true;
      return from + clamp(to - from, -step / 3, step / 3);
    };
    this.light = memory ? ease(this.light, light) : 0;
    this.focusing = active ? ease(this.focusing, 1) : ease(this.focusing, 0);

    // How far the net has left the sky for its place around the selection.
    let morph = 0,
      z = 0,
      explore = 0;
    let focus: Point | undefined;
    let net: Map<string, Point> | undefined;
    let settled = 1;
    if (active) {
      const { k0, rest } = active;
      focus = toScreen(this.origin(camera.k));
      ({ net, t: settled } = this.netNow(now));
      if (settled < 1) moving = true;
      z = camera.k / k0;
      const start = Math.log(ks * 1.25);
      morph = smooth((Math.log(camera.k) - start) / (Math.log(ks * 3) - start));
      // Away from the selection, what is in the middle gets told.
      explore = Math.max(
        smooth(
          (Math.hypot(focus.x - mid.x - rest.x, focus.y - mid.y - rest.y) /
            small -
            0.08) /
            0.25,
        ),
        smooth((z / active.zoom - 1.3) / 0.7),
      );
    }

    // Positions
    const positions = new Map<string, Point>();
    for (const { id } of this.graph.institutions) {
      const at = toScreen(this.at(id, camera.k));
      if (active && focus && morph > 0) {
        const to = net!.get(id)!;
        at.x = mix(at.x, focus.x + to.x * z, morph);
        at.y = mix(at.y, focus.y + to.y * z, morph);
      }
      positions.set(id, at);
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

    const alphas = new Map<string, number>();
    const clear = new Map<string, number>();
    for (const { id } of this.graph.institutions) {
      let alpha = 1,
        told = 1;
      if (active) {
        const p = positions.get(id)!;
        const d = Math.hypot(p.x - mid.x, p.y - mid.y) / small;
        told = explore * (1 - smooth((d - 0.3) / 0.3));
        if (id !== active.id && !active.members.has(id))
          alpha = mix(1, mix(0.36, 1, told), morph);
      }
      alphas.set(id, alpha);
      clear.set(id, told);
    }

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    // Clouds where the sky is dense, fading as one comes closer.
    const haze = (1 - morph) * (1 - this.opened(camera.k));
    if (haze > 0.01)
      for (const cloud of s.glows) {
        const p = toScreen(cloud);
        const r = cloud.r * camera.k;
        ctx.globalAlpha = cloud.alpha * haze;
        ctx.drawImage(
          cloudSprites[cloud.warm ? 1 : 0],
          p.x - r,
          p.y - r,
          2 * r,
          2 * r,
        );
      }
    this.lines(positions, morph, clear, settled);

    // What gets a symbol: whoever has room, the important first.
    const size = narrow ? 28 : 34;
    const large = narrow ? 40 : 48;
    const degree = (id: string) => s.neighbors.get(id)!.size;
    const share = new Map(
      active?.data.members.map((m) => [m.id, m.share ?? -1]),
    );
    const items: Item[] = [];
    const onScreen = (p: Point, edge = 40) =>
      p.x > -edge && p.x < width + edge && p.y > -edge && p.y < height + edge;
    for (const { id } of this.graph.institutions) {
      const p = positions.get(id)!;
      const alpha = alphas.get(id)!;
      if (alpha < 0.02 || !onScreen(p)) continue;
      const rank =
        id === active?.id
          ? 1e9
          : id === active?.before && active.members.has(id)
            ? 9e8
            : active?.members.has(id)
              ? 2e6 + share.get(id)! * 1000 + degree(id)
              : degree(id) + clear.get(id)! * 1000;
      items.push({ id, alpha, rank, clear: clear.get(id)!, ...p });
    }
    // What one has brought to the middle tells its shares, without a tap.
    const exploring = active ? morph > 0.9 && explore > 0.5 : camera.k > ks * 4;
    let hub: Item | undefined;
    if (exploring) {
      let best = 80;
      for (const item of items) {
        const d = Math.hypot(item.x - mid.x, item.y - mid.y);
        if (item.id !== active?.id && d < best && degree(item.id) > 1)
          [hub, best] = [item, d];
      }
    }
    const shares = new Map<string, string>();
    if (hub) {
      for (const { source, target, bp, associationBp } of this.graph
        .relationships) {
        const share = bp ?? associationBp ?? null;
        if (source !== hub.id && target !== hub.id) continue;
        const other = source === hub.id ? target : source;
        if (share !== null && other !== active?.id)
          if (target === hub.id || !shares.has(other))
            shares.set(other, percent(share));
      }
      for (const item of items)
        if (item === hub) item.rank = 9e5;
        else if (!active?.members.has(item.id) && shares.has(item.id))
          item.rank = 8e5 + degree(item.id);
    }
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
      (item.id === active?.id ? large : size) / 2;
    const square = ({ x, y }: Point, r: number): Box => ({
      left: x - r,
      top: y - r,
      right: x + r,
      bottom: y + r,
    });
    const labels = new Map<Item, Label>();
    const taken: Box[] = [];
    const names: Box[] = [];
    const isOwn = (item: Item) => !!active && item.rank >= 1e6;
    const symbol = (item: Item) => {
      if (item.alpha <= 0.2) return;
      // From afar the sky is stars alone.
      if (!isOwn(item) && camera.k < ks * 1.3) return;
      // The selection is larger than the others.
      const lit = [...symbols].find((o) => o.id === active?.id);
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
      return true;
    };
    // At first only the largest stars carry names, more with every step closer.
    let spare = Math.round(((width * height) / 17000) * (camera.k / ks) ** 1.5);
    /** Places the name, if it covers nothing. */
    const label = (item: Item, avoid: Box[]) => {
      const own = isOwn(item);
      if (item.alpha < 0.5 || labels.has(item)) return;
      const told = item === hub || shares.has(item.id);
      // In the open sky a symbol never comes without its name.
      const paired = !own && !active && symbols.has(item);
      if (!own && !told && !paired) {
        // Around a selection, only what one looks at is told.
        if (active && morph > 0.5 && item.clear < 0.5) return;
        if (!symbols.has(item) && degree(item.id) < 6) return;
        if (spare <= 0) return;
      }
      // A neighbor shows its name even as a point, if the name finds room.
      const radius = symbols.has(item) ? radiusOf(item) : 5;
      const name = this.byId.get(item.id)!.short;
      const lines = this.wrap(name, narrow || !own ? 92 : 150);
      const figure =
        own && item.id !== active!.id
          ? active!.data.figures.get(item.id)
          : shares.get(item.id);
      const w =
        Math.max(
          ...lines.map((l) => this.measure(l)),
          figure ? this.measure(figure, smallFont) : 0,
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
        if (item.id === active!.id) order = [2, 3, 0, 1, 4, 5, 6, 7];
        else if (Math.abs(dx) < (narrow ? 45 : 70))
          order = dy < 0 ? [3, 0, 1, 6, 7, 2] : [2, 0, 1, 4, 5, 3];
        else
          order = dx > 0 ? [0, 2, 3, 4, 6, 1, 5, 7] : [1, 2, 3, 5, 7, 0, 4, 6];
      }
      // Below is where room is kept for it; once there, no other side, or it
      // would stand on a neighbor's place.
      else if (paired) order = camera.k < ks * this.close ? [2, 0, 1, 3] : [2];
      const seen = this.seen.get(item.id);
      // Keep the side it has, so that names don't hop around while zooming.
      if (!paired && seen?.side !== undefined && seen.label > 0.5)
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
        if (!own && !paired && !shares.has(item.id)) spare--;
        if (seen) seen.side = i;
        else this.seen.set(item.id, { symbol: 0, label: 0, side: i });
        return;
      }
    };
    // The most important neighbors first get both, symbol and name. A name
    // rather turns a later neighbor into a point than go missing.
    const lead = active
      ? items.filter(isOwn).slice(0, Math.round((width * height) / 20000))
      : [];
    const others = items.filter(isOwn).map((o) => ({ o, box: square(o, 9) }));
    for (const item of lead) {
      symbol(item);
      const avoid = others.filter(({ o }) => o !== item).map(({ box }) => box);
      label(item, avoid);
      if (!labels.has(item)) label(item, []);
    }
    // Neighbors before the rest: nothing pale stands on their names.
    for (const item of items.slice(lead.length)) if (isOwn(item)) symbol(item);
    for (const item of items) if (isOwn(item)) label(item, []);
    for (const item of items)
      if (!isOwn(item) && symbol(item) && !active) {
        label(item, []);
        if (!labels.has(item)) {
          symbols.delete(item);
          taken.pop();
        }
      }
    for (const item of items) if (!isOwn(item)) label(item, []);
    const figures = this.figures(
      positions,
      clear,
      morph,
      explore,
      taken,
      // Those already written under a name are not written again.
      new Set(
        [...labels.keys()].filter((i) => shares.has(i.id)).map((i) => i.id),
      ),
      hub?.id,
    );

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
      const { x, y, id, alpha } = item;
      const kind = this.byId.get(id)!.kind;
      // Those of the last selection stay a little brighter.
      const lit = this.released && memory!.members.has(id) ? this.light : 0;
      const dot = 1 - state.symbol;
      if (dot > 0) {
        const r =
          isOwn(item) && morph > 0.5 && id !== active!.id
            ? 7
            : Math.min(14, 3 + 1.3 * Math.sqrt(degree(id))) *
              clamp((camera.k / ks) ** 0.3, 1, 1.8) *
              clamp(width / 500, 0.95, 1.15) *
              (this.graph.institutions.length > 900 ? 0.8 : 1) *
              (1 + 0.5 * lit);
        // A dot never stands on a name.
        const box = square(item, 4);
        if (isOwn(item) || !names.some((name) => overlaps(box, name))) {
          // The less connected shine less from afar.
          ctx.globalAlpha =
            alpha * dot * (degree(id) === 1 && !isOwn(item) ? 0.75 : 1);
          ctx.drawImage(starSprites.get(kind)!, x - r, y - r, 2 * r, 2 * r);
          if (lit > 0.01) {
            ctx.globalAlpha = lit * dot * 0.8;
            ctx.drawImage(starSprites.get(kind)!, x - r, y - r, 2 * r, 2 * r);
          }
        }
      }
      if (state.symbol > 0) {
        const d = (id === active?.id ? large : size) * glow;
        const grow = 0.6 + 0.4 * state.symbol;
        ctx.globalAlpha = alpha * state.symbol;
        ctx.drawImage(
          symbolSprites.get(kind)!,
          x - (d * grow) / 2,
          y - (d * grow) / 2,
          d * grow,
          d * grow,
        );
      }
      // The ring marks the selection, wherever the net has been followed to.
      if (
        active &&
        id === this.chosen &&
        (id === active.id || active.members.has(id) || symbols.has(item))
      ) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "white";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          x,
          y,
          (symbols.has(item) ? radiusOf(item) : 8) + 4,
          0,
          2 * Math.PI,
        );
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
          smallFont,
        );
      this.boxes.push({ ...box, id: item.id });
    }
    ctx.font = smallFont;
    ctx.textAlign = "center";
    for (const { x, y, text, alpha } of figures) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#06070ce6";
      ctx.lineWidth = 3.5;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = "#b9d6ff";
      ctx.fillText(text, x, y);
    }
    ctx.globalAlpha = 1;
    this.report(labels, symbols);

    this.moved(
      (!!active && active.id !== this.chosen) ||
        Math.abs(Math.log(camera.k / (active?.k0 ?? ks))) > 0.05 ||
        (!!focus && Math.hypot(focus.x - mid.x, focus.y - mid.y) > 24),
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
      arranged: this.arranged,
      camera: this.camera,
      released: this.released,
      close: this.close,
      zoom: this.camera.k / this.fit(),
      canvasHeight: this.height,
      onScreen: this.items.map((i) => ({
        id: i.id,
        x: i.x,
        y: i.y,
        symbol: symbols.has(i),
        name: labels.has(i),
      })),
      find: (id: string) => this.shown.get(id),
      selection: this.around && {
        id: this.around.id,
        chosen: this.chosen,
        members: this.around.members.size,
        partners: [...this.around.members],
        k0: this.around.k0,
        fit: this.fit(),
      },
      size: { width: this.width, height: this.height },
    };
  }

  /** The shares on the lines in the middle of the picture. */
  private figures(
    positions: Map<string, Point>,
    clear: Map<string, number>,
    morph: number,
    explore: number,
    taken: Box[],
    named: Set<string>,
    hub?: string,
  ) {
    const { camera, width, height } = this;
    const ks = this.fit();
    const active = this.released ? undefined : this.around;
    const found: (Point & { text: string; alpha: number })[] = [];
    if (!active && camera.k < ks * 4) return found;
    // Right after opening, only the selection tells its shares.
    if (active && explore < 0.5) return found;
    const reach = Math.min(width, height) * 0.4;
    for (const edge of this.graph.relationships) {
      const { source, target } = edge;
      const bp = edge.bp ?? edge.associationBp ?? null;
      if (bp === null) continue;
      if (source === hub && named.has(target)) continue;
      if (target === hub && named.has(source)) continue;
      if (active) {
        if (source === active.id || target === active.id) continue;
        if (morph < 0.9) continue;
        if (Math.max(clear.get(source)!, clear.get(target)!) < 0.6) continue;
      }
      const a = positions.get(source)!,
        b = positions.get(target)!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 90) continue;
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2;
      if (Math.hypot(x - width / 2, y - height / 2) > reach) continue;
      const text = percent(bp);
      const w = this.measure(text, smallFont) + 6;
      const box = {
        left: x - w / 2,
        right: x + w / 2,
        top: y - 7,
        bottom: y + 7,
      };
      if (taken.some((t) => overlaps(box, t))) continue;
      taken.push(box);
      found.push({ x, y, text, alpha: 0.85 });
      if (found.length >= 10) break;
    }
    return found;
  }

  private lines(
    positions: Map<string, Point>,
    morph: number,
    clear: Map<string, number>,
    settled: number,
  ) {
    const { ctx, width, height, camera, focusing, light } = this;
    const ks = this.fit();
    const memory = this.around;
    const active = this.released ? undefined : memory;
    const visible = (a: Point, b: Point) =>
      Math.max(a.x, b.x) > 0 &&
      Math.min(a.x, b.x) < width &&
      Math.max(a.y, b.y) > 0 &&
      Math.min(a.y, b.y) < height;
    const base = new Path2D(),
      orbit = new Path2D(),
      pale = new Path2D(),
      faint = new Path2D(),
      told = new Path2D();
    const add = (path: Path2D, a: Point, b: Point) => {
      path.moveTo(a.x, a.y);
      path.lineTo(b.x, b.y);
    };
    const focus = memory && positions.get(memory.id)!;
    const clearing = Math.min(width, height) * 0.3;
    /** Whether a line passes through the middle of the selection. */
    const across = (a: Point, b: Point) => {
      const x = b.x - a.x,
        y = b.y - a.y;
      const t = clamp(
        ((focus!.x - a.x) * x + (focus!.y - a.y) * y) / (x * x + y * y || 1),
      );
      return (
        Math.hypot(a.x + x * t - focus!.x, a.y + y * t - focus!.y) < clearing
      );
    };
    for (const { source, target } of this.graph.relationships) {
      const a = positions.get(source)!,
        b = positions.get(target)!;
      if (!visible(a, b)) continue;
      // The lines of the selection are drawn on top.
      if (memory && (source === memory.id || target === memory.id)) continue;
      const inSystem =
        this.sky.neighbors.get(source)!.size === 1 ||
        this.sky.neighbors.get(target)!.size === 1;
      if (!active || morph < 0.5) add(inSystem ? orbit : base, a, b);
      else if (Math.max(clear.get(source)!, clear.get(target)!) > 0.5)
        add(told, a, b);
      // Lines through the middle would cross the names.
      else if (across(a, b)) add(faint, a, b);
      else add(pale, a, b);
    }
    const stroke = (path: Path2D, alpha: number) => {
      if (alpha < 0.005) return;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#88baff";
      ctx.lineWidth = 1;
      ctx.stroke(path);
    };
    const near = smooth(Math.log(camera.k / ks) / Math.log(6));
    // From afar the lines are so faint that the shape speaks.
    stroke(base, mix(0.045, 0.3, near));
    stroke(orbit, mix(0.13, 0.36, near));
    stroke(pale, 0.13);
    stroke(faint, 0.035);
    stroke(told, 0.34);
    if (!memory || !focus) return;

    // The lines of the selection shine, and faintly still after leaving it.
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
    for (const line of memory.data.lines) {
      const from = positions.get(line.source)!,
        to = positions.get(line.target)!;
      const alpha = mix(0.65 * light, 0.85, focusing) * mix(0.2, 1, settled);
      if (alpha < 0.02 || !visible(from, to)) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = relationshipColors[line.kind];
      ctx.lineWidth = mix(active ? 1.4 : 1.8, 1.2, morph);
      ctx.setLineDash(
        line.style === "computed"
          ? [6, 4]
          : line.style === "unproven"
            ? [1, 4]
            : [],
      );
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      if (active && morph > 0.5)
        arrow(
          from,
          to,
          line.target === memory.id ? size * 0.72 + 6 : size / 2 + 2,
        );
    }
    ctx.setLineDash([]);
  }
}
