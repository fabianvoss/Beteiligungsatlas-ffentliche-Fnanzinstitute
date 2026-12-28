// Entwurf zu #143, Wegwerfcode: zeichnet eine feste Lage (A oder B). Die
// Kamera vergrößert nur. Sterne wachsen stufenlos zum Symbol, Namen kommen nach
// Wichtigkeit dazu. Teile aus ../picture.ts sind hierher übernommen.
import type { Graph, Institution } from "../atlas.ts";
import { Lettering, lineHeight, nameFont, figureFont } from "../lettering.ts";
import { hyphenated } from "../model.ts";
import type { Point, Rect } from "../point.ts";
import { glow, type Sprites } from "../sprites.tsx";
import { recordedLines } from "../surroundings.ts";
import { categories, lineKind, relationshipColors } from "../symbols.ts";
import { hubDegree, type Layout } from "./lage.ts";

export type Camera = Point & { k: number };

type Node = {
  id: string;
  kind: Institution["kind"];
  name: string;
  degree: number;
  hub: boolean;
  /** Seine Konstellation hat so viele Mitglieder. */
  size: number;
  p: Point;
  /** Wichtigere in der Nähe, mit ihrem Abstand in der Lage. */
  above: { node: Node; d: number }[];
  /** Im Bild: Stelle, Durchmesser des Symbols, Seite des Namens. */
  x: number;
  y: number;
  d: number;
  side?: number;
  label?: Label;
};
type Label = Rect & { lines: string[]; align: CanvasTextAlign; big: boolean };
type Edge = {
  source: Node;
  target: Node;
  color: string;
  value?: string;
  /** Gehört in B zum Bild der Konstellation. */
  tree: boolean;
};
type Chip = Rect & { from: Node; to: Node; text: string };

const clamp = (v: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, v));
const smooth = (t: number) => {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const square = ({ x, y }: Point, r: number): Rect => ({
  left: x - r,
  top: y - r,
  right: x + r,
  bottom: y + r,
});
const holds = (b: Rect, { x, y }: Point) =>
  x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
const bigFont = "600 13px Plex, Arial, sans-serif";

/** Ein Nebel je Farbe, einmal gezeichnet: ein Verlauf je Bild ist zu teuer. */
const hazes = new Map<string, HTMLCanvasElement>();
function haze(color: string) {
  let canvas = hazes.get(color);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const fill = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, `rgba(${color}, 0.55)`);
    fill.addColorStop(0.45, `rgba(${color}, 0.2)`);
    fill.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 128, 128);
    hazes.set(color, canvas);
  }
  return canvas;
}

/** Rechtecke nach Feldern, um Überdeckungen schnell zu finden. */
class Grid {
  private cells = new Map<number, Rect[]>();
  private each(r: Rect, visit: (key: number) => boolean | void) {
    for (let x = Math.floor(r.left / 80); x <= Math.floor(r.right / 80); x++)
      for (let y = Math.floor(r.top / 80); y <= Math.floor(r.bottom / 80); y++)
        if (visit(x * 100003 + y)) return true;
    return false;
  }
  add(r: Rect) {
    this.each(r, (key) => {
      const list = this.cells.get(key);
      if (list) list.push(r);
      else this.cells.set(key, [r]);
    });
  }
  hits(r: Rect, own?: Rect) {
    return this.each(r, (key) =>
      this.cells.get(key)?.some((o) => o !== own && overlaps(o, r)),
    );
  }
}

export class Sky {
  camera: Camera = { x: 0, y: 0, k: 0 };
  /** Namen der Ziele am Rand. */
  targets = false;
  width = 0;
  height = 0;
  /** So viele Pixel pro Einheit, dass alles Symbol und Namen hat. */
  close = 1;
  private ratio = 1;
  private nodes: Node[];
  private byId: Map<string, Node>;
  private edges: Edge[];
  private text = new Lettering();
  private chips: Chip[] = [];
  /** Der Nebel ist unscharf: er wird klein gezeichnet und vergrößert. */
  private mist = document.createElement("canvas");
  private frame = 0;
  private flight?: {
    path: Point[];
    from: number;
    to: number;
    dip: number;
    start: number;
    time: number;
    line?: Chip;
  };
  private ctx: CanvasRenderingContext2D;

  constructor(
    private canvas: HTMLCanvasElement,
    graph: Graph,
    readonly layout: Layout,
    private sprites: Sprites,
    /** Stellen, die von Knöpfen verdeckt sind. */
    private covered: () => Rect[],
  ) {
    this.ctx = canvas.getContext("2d")!;
    const degree = new Map<string, Set<string>>(
      graph.institutions.map((n) => [n.id, new Set()]),
    );
    for (const { source, target } of graph.relationships) {
      degree.get(source)!.add(target);
      degree.get(target)!.add(source);
    }
    const members = new Map<string, number>();
    for (const h of layout.head.values())
      members.set(h, (members.get(h) ?? 0) + 1);
    this.nodes = graph.institutions
      .map((n): Node => {
        const count = degree.get(n.id)!.size;
        const size = members.get(n.id) ?? 0;
        return {
          id: n.id,
          kind: n.kind,
          name: n.short,
          degree: count,
          hub: count >= hubDegree || size >= 6,
          size,
          p: layout.positions.get(n.id)!,
          above: [],
          x: 0,
          y: 0,
          d: 0,
        };
      })
      // Die wichtigsten zuerst.
      .sort(
        (a, b) =>
          Number(b.hub) - Number(a.hub) ||
          b.degree - a.degree ||
          a.id.localeCompare(b.id),
      );
    this.byId = new Map(this.nodes.map((n) => [n.id, n]));
    for (const node of this.nodes) {
      const near: { node: Node; d: number }[] = [];
      for (const other of this.nodes) {
        if (other === node) break;
        const d = Math.hypot(other.p.x - node.p.x, other.p.y - node.p.y);
        if (near.length < 8 || d < near[7].d) {
          near.push({ node: other, d });
          near.sort((a, b) => a.d - b.d);
          near.length = Math.min(near.length, 8);
        }
      }
      node.above = near;
    }
    const values = new Map(recordedLines(graph).map((l) => [l.id, l.value]));
    this.edges = graph.relationships.map((r) => {
      const source = this.byId.get(r.source)!,
        target = this.byId.get(r.target)!;
      return {
        source,
        target,
        color: relationshipColors[lineKind(r)],
        value: values.get(r.id),
        tree:
          layout.parent.get(r.source) === r.target ||
          layout.parent.get(r.target) === r.source,
      };
    });
  }

  resize(width: number, height: number, ratio: number) {
    const before = this.width && this.zoom;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.mist.width = Math.ceil(width / 6);
    this.mist.height = Math.ceil(height / 6);
    this.close = this.closest();
    if (before) this.camera.k = before * this.fit();
    else this.camera = this.home();
    this.draw();
  }

  /** Pixel pro Einheit, bei dem das Ganze im Bild ist. */
  fit() {
    const { left, right, top, bottom } = this.layout.box;
    return Math.min(
      (this.width - 28) / (right - left),
      (this.height - 28) / (bottom - top),
    );
  }
  get zoom() {
    return this.camera.k / this.fit();
  }
  get maxZoom() {
    return (this.close / this.fit()) * 1.25;
  }
  home(): Camera {
    const { left, right, top, bottom } = this.layout.box;
    return { x: (left + right) / 2, y: (top + bottom) / 2, k: this.fit() };
  }
  at(id: string) {
    return this.byId.get(id)!.p;
  }
  onScreen(p: Point, c = this.camera): Point {
    return {
      x: (p.x - c.x) * c.k + this.width / 2,
      y: (p.y - c.y) * c.k + this.height / 2,
    };
  }
  /** Die Institution nahe der Bildmitte, um beim Umschalten dort zu bleiben. */
  anchor() {
    const mid = { x: this.width / 2, y: this.height / 2 };
    let best: { id: string; dx: number; dy: number } | undefined;
    let least = Infinity;
    for (const node of this.nodes) {
      const p = this.onScreen(node.p);
      // Ein Knotenpunkt zählt, auch wenn er etwas weiter weg ist.
      const d = Math.hypot(p.x - mid.x, p.y - mid.y) - (node.hub ? 60 : 0);
      if (d < least)
        [least, best] = [d, { id: node.id, dx: p.x - mid.x, dy: p.y - mid.y }];
    }
    return best!;
  }

  private limit(k: number) {
    const ks = this.fit();
    return clamp(k, ks * 0.95, ks * this.maxZoom);
  }
  private keep(camera: Camera): Camera {
    const { left, right, top, bottom } = this.layout.box;
    const x = this.width / 2 / camera.k,
      y = this.height / 2 / camera.k;
    return {
      x: clamp(camera.x, left - x, right + x),
      y: clamp(camera.y, top - y, bottom + y),
      k: camera.k,
    };
  }
  /** Vergrößert, während das unter `from` nach `to` kommt. */
  move(factor: number, from: Point, to = from) {
    this.flight = undefined;
    const { camera, width, height } = this;
    const k = this.limit(camera.k * factor);
    this.camera = this.keep({
      x: camera.x + (from.x - width / 2) / camera.k - (to.x - width / 2) / k,
      y: camera.y + (from.y - height / 2) / camera.k - (to.y - height / 2) / k,
      k,
    });
    this.draw();
  }
  zoomBy(factor: number) {
    this.move(factor, { x: this.width / 2, y: this.height / 2 });
  }
  look(camera: Camera) {
    this.flight = undefined;
    this.camera = { ...camera, k: this.limit(camera.k) };
    this.draw();
  }

  /** Gleitet über die Punkte zum Ziel, auf langen Strecken etwas weiter weg. */
  fly(path: Point[], k = this.camera.k, line?: Chip) {
    k = this.limit(k);
    const points = [{ x: this.camera.x, y: this.camera.y }, ...path];
    let length = 0;
    for (let i = 1; i < points.length; i++)
      length += Math.hypot(
        points[i].x - points[i - 1].x,
        points[i].y - points[i - 1].y,
      );
    const screens = (length * k) / Math.min(this.width, this.height);
    this.flight = {
      path: points,
      from: this.camera.k,
      to: k,
      dip: screens > 2.5 ? Math.min(0.75, 1 - 2.5 / screens) : 0,
      start: performance.now(),
      time: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : clamp(500 + 260 * screens, 700, 2000),
      line,
    };
    this.draw();
  }
  private travel(now: number) {
    const flight = this.flight;
    if (!flight) return;
    const t = smooth((now - flight.start) / flight.time);
    const { path } = flight;
    const lengths = path
      .slice(1)
      .map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
    let way = t * lengths.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < lengths.length - 1 && way > lengths[i]) way -= lengths[i++];
    const part = lengths[i] ? Math.min(1, way / lengths[i]) : 1;
    const k =
      flight.from *
      (flight.to / flight.from) ** t *
      (1 - flight.dip * Math.sin(Math.PI * t));
    this.camera = {
      x: mix(path[i].x, path[i + 1].x, part),
      y: mix(path[i].y, path[i + 1].y, part),
      k,
    };
    if (now - flight.start >= flight.time) this.flight = undefined;
  }

  /* Was wo steht */

  /** Wie groß jedes Symbol bei so vielen Pixeln je Einheit ist. */
  private sizes(k: number) {
    const z = k / this.fit();
    const full = this.width <= 760 ? 28 : 32;
    const hubs = smooth(Math.log(z / 1.15) / Math.log(1.9)),
      others = smooth(Math.log(z / 1.7) / Math.log(2.2));
    for (const node of this.nodes) {
      const own = node.hub ? full + 6 : full;
      let d = own * (node.hub ? hubs : others);
      for (const { node: other, d: apart } of node.above)
        d = Math.min(d, 2 * k * apart - Math.max(other.d, 8) - 2);
      node.d = Math.max(0, d);
    }
  }

  private widthOf(lines: string[], font: string) {
    return Math.max(...lines.map((l) => this.text.measure(l, font))) + 4;
  }

  private spots(
    { x, y }: Point,
    radius: number,
    w: number,
    h: number,
  ): [number, number, CanvasTextAlign][] {
    const gap = radius + 2,
      slant = radius * 0.6;
    return [
      [x - w / 2, y + gap, "center"],
      [x + gap, y - h / 2, "left"],
      [x - gap - w, y - h / 2, "right"],
      [x - w / 2, y - gap - h, "center"],
      [x + slant, y + slant, "left"],
      [x - slant - w, y + slant, "right"],
      [x + slant, y - slant - h, "left"],
      [x - slant - w, y - slant - h, "right"],
    ];
  }

  /** Gibt Namen aus, die wichtigsten zuerst; keiner verdeckt einen anderen. */
  private letter(list: Node[], k: number, keepSides: boolean) {
    const z = k / this.fit();
    const taken = new Grid();
    const written = new Grid();
    const boxes = new Map<Node, Rect>();
    for (const node of list) {
      node.label = undefined;
      const r = node.d > 9 ? node.d / 2 : node.hub ? 3 : 0;
      if (!r) continue;
      const box = square(node, r);
      boxes.set(node, box);
      taken.add(box);
    }
    // Von weitem nur die Namen der größten Knotenpunkte.
    let hubs = Math.round(((this.width * this.height) / 40000) * z ** 1.6);
    for (const node of list) {
      if (node.hub ? hubs-- <= 0 : node.d < 17) continue;
      const big = node.hub && z < this.maxZoom * 0.3;
      const font = big ? bigFont : nameFont;
      let lines = this.text.wrap(hyphenated(node.name), 92);
      const h = lines.length * lineHeight.name;
      const w = this.widthOf(lines, font);
      const radius = node.d > 9 ? node.d / 2 : 4;
      const spots = this.spots(node, radius, w, h);
      let order = [0, 1, 2, 3, 4, 5, 6, 7];
      const { side } = node;
      if (keepSides && side !== undefined)
        order = [side, ...order.filter((i) => i !== side)];
      // Eine Konstellation hat immer ihren Namen: findet er keinen freien
      // Platz, steht er über den Symbolen ihrer Mitglieder, nie über Namen.
      for (const free of node.hub ? [taken, written] : [taken]) {
        for (const i of order) {
          const [left, top, align] = spots[i];
          const box = { left, top, right: left + w, bottom: top + h };
          if (free.hits(box, boxes.get(node))) continue;
          taken.add(box);
          written.add(box);
          node.label = { ...box, lines, align, big };
          node.side = i;
          break;
        }
        if (node.label) break;
      }
    }
  }

  private inView({ x, y }: Point) {
    return x >= 0 && y >= 0 && x <= this.width && y <= this.height;
  }

  /** Die Anteile an den Linien in der Bildmitte, wo sie nichts verdecken. */
  private shares(shown: Node[]) {
    const found: { x: number; y: number; text: string; color: string }[] = [];
    if (this.zoom < 4) return found;
    const { width, height } = this;
    const taken = new Grid();
    for (const node of shown) {
      if (node.label) taken.add(node.label);
      if (node.d > 9) taken.add(square(node, node.d / 2));
    }
    const reach = Math.min(width, height) * 0.4;
    for (const { source, target, value, color } of this.edges) {
      if (!value) continue;
      if (Math.hypot(source.x - target.x, source.y - target.y) < 90) continue;
      // Ohne eines seiner Enden sagt ein Anteil nichts.
      if (!this.inView(source) && !this.inView(target)) continue;
      const w = this.text.measure(value, figureFont) + 6;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const x = mix(source.x, target.x, t),
          y = mix(source.y, target.y, t);
        if (Math.hypot(x - width / 2, y - height / 2) > reach) continue;
        const box = {
          left: x - w / 2,
          right: x + w / 2,
          top: y - 7,
          bottom: y + 7,
        };
        if (taken.hits(box)) continue;
        taken.add(box);
        found.push({ x, y, text: value, color });
        break;
      }
      if (found.length >= 10) break;
    }
    return found;
  }

  /** Ab diesem Maßstab hat jede Institution Symbol und Namen. */
  private closest() {
    const full = this.width <= 760 ? 28 : 32;
    // Das Ganze auf einmal, ohne Ausschnitt.
    const all = (k: number) => {
      for (const node of this.nodes) {
        node.x = node.p.x * k;
        node.y = node.p.y * k;
      }
      // Ohne die Grenze, ab wann Symbole erscheinen.
      for (const node of this.nodes) {
        let d = node.hub ? full + 6 : full;
        for (const { node: other, d: apart } of node.above)
          d = Math.min(d, 2 * k * apart - other.d - 2);
        node.d = Math.max(0, d);
      }
      if (this.nodes.some((n) => n.d < full - 3)) return false;
      const taken = new Grid();
      const boxes = this.nodes.map((n) => square(n, n.d / 2));
      boxes.forEach((b) => taken.add(b));
      return this.nodes.every((node, at) => {
        const lines = this.text.wrap(hyphenated(node.name), 92);
        const h = lines.length * lineHeight.name,
          w = this.widthOf(lines, nameFont);
        return this.spots(node, node.d / 2, w, h).some(([left, top]) => {
          const box = { left, top, right: left + w, bottom: top + h };
          if (taken.hits(box, boxes[at])) return false;
          taken.add(box);
          return true;
        });
      });
    };
    let low = 0.01,
      high = 1000;
    for (let i = 0; i < 30; i++) {
      const middle = Math.sqrt(low * high);
      if (all(middle)) high = middle;
      else low = middle;
    }
    for (const node of this.nodes) node.side = undefined;
    return high;
  }

  /** Die Stelle, an der die Strecke von innen nach außen den Rand kreuzt. */
  private exit(a: Point, b: Point, r: Rect) {
    let t = 1;
    if (b.x > r.right) t = Math.min(t, (r.right - a.x) / (b.x - a.x));
    if (b.x < r.left) t = Math.min(t, (r.left - a.x) / (b.x - a.x));
    if (b.y > r.bottom) t = Math.min(t, (r.bottom - a.y) / (b.y - a.y));
    if (b.y < r.top) t = Math.min(t, (r.top - a.y) / (b.y - a.y));
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
  }

  private edgeNames(shown: Node[]) {
    this.chips = [];
    if (!this.targets || this.zoom < 1.8 || this.flight) return;
    const { width, height } = this;
    const view = { left: 0, top: 0, right: width, bottom: height };
    const taken = new Grid();
    for (const box of this.covered()) taken.add(box);
    for (const node of shown) {
      if (node.label) taken.add(node.label);
      if (node.d > 9 && holds(view, node)) taken.add(square(node, node.d / 2));
    }
    const inner = { left: 2, top: 2, right: width - 2, bottom: height - 2 };
    // Deutlich ist eine Linie von einer benannten Institution im Bild.
    const found = this.edges.flatMap((edge) =>
      [
        [edge.source, edge.target],
        [edge.target, edge.source],
      ].flatMap(([from, to]) => {
        const b = this.onScreen(to.p);
        return from.label && holds(view, from) && !holds(view, b)
          ? [{ from, to, b, edge }]
          : [];
      }),
    );
    // Wichtige Ziele zuerst, bei gleichen die kürzere Linie.
    const rank = new Map(this.nodes.map((n, i) => [n, i]));
    const length = (f: (typeof found)[number]) =>
      Math.hypot(f.b.x - f.from.x, f.b.y - f.from.y);
    found.sort(
      (a, b) =>
        Number(b.edge.tree) - Number(a.edge.tree) ||
        rank.get(a.to)! - rank.get(b.to)! ||
        length(a) - length(b),
    );
    const most = width <= 760 ? 7 : 12;
    const told = new Set<Node>();
    for (const { from, to, b } of found) {
      if (this.chips.length >= most) break;
      if (told.has(to)) continue;
      let text = to.name;
      if (text.length > 24) text = text.slice(0, 23).trimEnd() + "…";
      const w = this.text.measure(text, figureFont) + 16,
        h = 20;
      const at = this.exit(from, b, {
        left: w / 2 + 3,
        top: h / 2 + 3,
        right: width - w / 2 - 3,
        bottom: height - h / 2 - 3,
      });
      const box = {
        left: at.x - w / 2,
        right: at.x + w / 2,
        top: at.y - h / 2,
        bottom: at.y + h / 2,
      };
      // Nur dort, wo die Linie wirklich den Rand erreicht.
      if (!overlaps(box, inner) || taken.hits(box)) continue;
      const edge = Math.min(
        box.left,
        box.top,
        width - box.right,
        height - box.bottom,
      );
      if (edge > 6) continue;
      taken.add(box);
      told.add(to);
      this.chips.push({ ...box, from, to, text });
    }
  }

  /* Antippen */

  hit(p: Point): { institution: string } | { target: Chip } | undefined {
    const chip = this.chips.find((c) => holds(c, p));
    if (chip) return { target: chip };
    let best = 22 ** 2;
    let found: Node | undefined;
    for (const node of this.nodes) {
      const d = (node.x - p.x) ** 2 + (node.y - p.y) ** 2;
      if (d < best) [best, found] = [d, node];
    }
    found ??= this.nodes.find((n) => n.label && holds(n.label, p));
    return found && { institution: found.id };
  }
  /** Gleitet an der Linie entlang zum Ziel, ohne auszuwählen. */
  follow(chip: Chip) {
    const { from, to } = chip;
    const a = from.p,
      b = to.p;
    const x = b.x - a.x,
      y = b.y - a.y;
    const t = clamp(
      ((this.camera.x - a.x) * x + (this.camera.y - a.y) * y) /
        (x * x + y * y || 1),
    );
    this.fly([{ x: a.x + x * t, y: a.y + y * t }, b], this.camera.k, chip);
  }

  /* Zeichnen */

  draw() {
    this.frame ||= requestAnimationFrame(this.render);
  }
  destroy() {
    cancelAnimationFrame(this.frame);
    this.frame = -1;
  }

  private render = (now: number) => {
    this.frame = 0;
    this.travel(now);
    const { ctx, camera, width, height, layout, sprites } = this;
    if (!width) return;
    const k = camera.k;
    const z = this.zoom;
    this.sizes(k);
    for (const node of this.nodes) Object.assign(node, this.onScreen(node.p));
    const margin = 140;
    const shown = this.nodes.filter(
      (n) =>
        n.x > -margin &&
        n.y > -margin &&
        n.x < width + margin &&
        n.y < height + margin,
    );
    this.letter(shown, k, k < this.close * 0.98);
    const figures = this.shares(shown);
    this.edgeNames(shown);

    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const b = layout.head.size > 0;
    /** 0 von weitem, 1 nah. */
    const near = smooth(Math.log(z) / Math.log(7));
    const mist = this.mist.getContext("2d")!;
    mist.setTransform(1, 0, 0, 1, 0, 0);
    mist.clearRect(0, 0, this.mist.width, this.mist.height);
    mist.setTransform(
      this.mist.width / width,
      0,
      0,
      this.mist.height / height,
      0,
      0,
    );
    for (const cloud of layout.clouds) {
      const p = this.onScreen(cloud);
      const r = cloud.r * k;
      const alpha = cloud.alpha * (1 - smooth(Math.log(z / 1.5) / Math.log(5)));
      const faint = cloud.stays ? Math.max(alpha, 0.09) : alpha;
      if (faint < 0.01) continue;
      if (p.x + r < 0 || p.y + r < 0 || p.x - r > width || p.y - r > height)
        continue;
      mist.globalAlpha = faint;
      mist.drawImage(haze(cloud.color), p.x - r, p.y - r, 2 * r, 2 * r);
    }

    ctx.drawImage(this.mist, 0, 0, width, height);

    this.lines(near, b);

    const swell = clamp(z ** 0.3, 1, 1.8);
    for (let i = shown.length - 1; i >= 0; i--) {
      const node = shown[i];
      const { x, y, d, kind, degree } = node;
      const symbol = smooth((d - 9) / 9);
      if (symbol < 1) {
        const r =
          Math.min(14, 3 + 1.3 * Math.sqrt(degree)) *
          swell *
          clamp(width / 500, 0.95, 1.15) *
          0.8;
        ctx.globalAlpha = (1 - symbol) * (degree <= 1 ? 0.75 : 1);
        ctx.drawImage(sprites.stars.get(kind)!, x - r, y - r, 2 * r, 2 * r);
      }
      if (symbol > 0) {
        const size = d * glow;
        ctx.globalAlpha = symbol;
        ctx.drawImage(
          sprites.symbols.get(kind)!,
          x - size / 2,
          y - size / 2,
          size,
          size,
        );
      }
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const write = (text: string, x: number, y: number, color: string) => {
      ctx.strokeStyle = "#06070ce6";
      ctx.lineWidth = 3.5;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    for (const node of shown) {
      const { label } = node;
      if (!label) continue;
      ctx.font = label.big ? bigFont : nameFont;
      ctx.textAlign = label.align;
      const x =
        label.align === "left"
          ? label.left + 2
          : label.align === "right"
            ? label.right - 2
            : (label.left + label.right) / 2;
      label.lines.forEach((line, i) =>
        write(
          line,
          x,
          label.top + (i + 0.5) * lineHeight.name,
          b && label.big ? categories[node.kind].color : "#fff",
        ),
      );
    }
    ctx.font = figureFont;
    ctx.textAlign = "center";
    for (const { x, y, text, color } of figures) write(text, x, y, color);
    for (const chip of this.chips) {
      ctx.beginPath();
      ctx.roundRect(
        chip.left,
        chip.top,
        chip.right - chip.left,
        chip.bottom - chip.top,
        10,
      );
      ctx.fillStyle = "#161a2cf2";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = categories[chip.to.kind].color + "a0";
      ctx.stroke();
      ctx.fillStyle = "#f6f6fc";
      ctx.fillText(
        chip.text,
        (chip.left + chip.right) / 2,
        (chip.top + chip.bottom) / 2 + 0.5,
      );
    }
    this.canvas.dataset.busy = String(!!this.flight);
    if (this.flight) this.draw();
  };

  private lines(near: number, b: boolean) {
    const { ctx, width, height } = this;
    const paths = new Map<string, Path2D>();
    for (const { source, target, color, tree } of this.edges) {
      if (
        Math.max(source.x, target.x) < 0 ||
        Math.min(source.x, target.x) > width ||
        Math.max(source.y, target.y) < 0 ||
        Math.min(source.y, target.y) > height
      )
        continue;
      const orbit = source.degree === 1 || target.degree === 1;
      // In B zeichnen die Wege zum Knotenpunkt das Sternbild.
      const alpha = b
        ? tree
          ? mix(0.3, 0.6, near)
          : mix(0.03, 0.22, near)
        : orbit
          ? mix(0.13, 0.36, near)
          : mix(0.045, 0.3, near);
      const key = color + alpha;
      let path = paths.get(key);
      if (!path) paths.set(key, (path = new Path2D()));
      path.moveTo(source.x, source.y);
      path.lineTo(target.x, target.y);
      const dx = target.x - source.x,
        dy = target.y - source.y;
      const length = Math.hypot(dx, dy);
      if (near < 0.7 || length < 70) continue;
      const clear = target.d > 9 ? target.d / 2 + 3 : 9;
      const ux = dx / length,
        uy = dy / length;
      const x = target.x - ux * clear,
        y = target.y - uy * clear;
      path.moveTo(x - ux * 7 - uy * 4, y - uy * 7 + ux * 4);
      path.lineTo(x, y);
      path.lineTo(x - ux * 7 + uy * 4, y - uy * 7 - ux * 4);
    }
    ctx.lineWidth = 1;
    for (const [key, path] of paths) {
      ctx.globalAlpha = Number(key.slice(7));
      ctx.strokeStyle = key.slice(0, 7);
      ctx.stroke(path);
    }
    const line = this.flight?.line;
    if (line) {
      const a = this.onScreen(line.from.p),
        z = this.onScreen(line.to.p);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2;
      ctx.strokeStyle = categories[line.to.kind].color;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(z.x, z.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Für die Messung: wie viel gerade Symbol und Namen hat. */
  stats() {
    const view = (n: Node) =>
      n.x >= 0 && n.y >= 0 && n.x <= this.width && n.y <= this.height;
    const all = this.nodes.filter(view);
    return {
      inside: all.length,
      symbols: all.filter((n) => n.d > 17).length,
      names: all.filter((n) => n.label).length,
      chips: this.chips.map((c) => ({
        text: c.text,
        x: (c.left + c.right) / 2,
        y: (c.top + c.bottom) / 2,
      })),
    };
  }
}
