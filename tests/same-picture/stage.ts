// One state of the map, driven only by the public methods of `Picture`, the way
// the page drives it. It writes down all that comes back.
import type { Aim, Scene } from "../../src/picture.ts";
import { wayDestination } from "../../src/lines.ts";
import type { Point } from "../../src/point.ts";
import type { Sprites } from "../../src/sprites.tsx";
import { grown, plain } from "../graphs.ts";
import { Clock } from "./clock.ts";
import type { Entry, Item } from "./difference.ts";
import { record } from "./recording.ts";

/** What one of the two states of the code offers. */
export type State = typeof import("./side.ts");
type Picture = InstanceType<State["Picture"]>;
type Shown = Parameters<Picture["show"]>[0];
export type View = "direct" | "influence" | "assets";
export type Setting = {
  width: number;
  height: number;
  /** So many institutions, by copies of the recorded ones. */
  count: number;
  /** Milliseconds from picture to picture. Without it, nothing glides. */
  pace?: number;
};
/** Every so many-th institution, beginning with this one. */
export type Part = { every: number; from: number };
/** What is done, and after how many pictures it goes on: at rest, if not told. */
export type Step = [
  name: string,
  act: (picture: Picture) => void,
  pictures?: number,
];

/** Up to this width the page is that of a phone. */
const phoneWidth = 760;
/** So much notes cover there at the bottom, about as in `network.tsx`. */
const foot = { net: 28, way: 103, wayOnLaptop: 79 };

const { matchMedia } = window;
const { measureText } = CanvasRenderingContext2D.prototype;

export class Stage {
  readonly picture: Picture;
  readonly middle: Point;
  readonly ids: string[];
  /** What the map last reported at rest. */
  scene!: Scene;
  /** Where the last picture shows a star. */
  stars: Point[] = [];
  /** Whom each move so far began at, if a tap there would open someone. */
  readonly meant: (string | undefined)[] = [];
  /** What the page would show as chosen now. */
  focus?: string;
  private last: Shown;
  private found: Entry[] = [];
  private commands: Item[] = [];
  private layers: HTMLCanvasElement[] = [];
  /** The page answers what the map reports, but only after it is through. */
  private answer?: () => void;
  /** So much wider names are while the font is missing. */
  private wider = 1;
  /** The map asks the page for its fonts. Each state gets its own answer. */
  private fonts = Object.assign(new EventTarget(), {
    check: () => this.wider === 1,
    load: () => new Promise(() => {}),
  });
  private clock: Clock;
  private played = 0;
  private short: Record<string, string>;
  private neighbors = new Map<string, Set<string>>();
  private recorded;
  private side: State;
  readonly setting: Setting;

  constructor(side: State, sprites: Sprites, setting: Setting) {
    this.side = side;
    this.setting = setting;
    const { count, pace } = setting;
    this.clock = new Clock(pace ?? 100, () => {
      const layers = this.layers.map(({ width, height }) => ({
        width,
        height,
      }));
      this.tell("Bild", [...layers, ...this.commands]);
      this.stars = this.commands.flatMap(({ image, x, y, width }) =>
        String(image).startsWith("Stern")
          ? [{ x: +x! + +width! / 2, y: +y! + +width! / 2 }]
          : [],
      );
      this.commands = [];
      this.reply();
    });
    this.enter();
    const { graph } = side.atlas;
    const full =
      count === graph.institutions.length ? graph : grown(plain(graph), count);
    this.ids = full.institutions.map((n) => n.id);
    this.short = Object.fromEntries(
      full.institutions.map((n) => [n.id, n.short]),
    );
    this.recorded = side.recordedLines(full);
    for (const id of this.ids) this.neighbors.set(id, new Set());
    for (const { source, target } of full.relationships) {
      this.neighbors.get(source)?.add(target);
      this.neighbors.get(target)?.add(source);
    }
    this.last = this.sky();
    this.middle = { x: setting.width / 2, y: setting.height / 2 };
    const names = new Map<unknown, string>([
      ...[...sprites.symbols].map(
        ([kind, i]) => [i, "Zeichen " + kind] as const,
      ),
      ...[...sprites.stars].map(([kind, i]) => [i, "Stern " + kind] as const),
      ...[...sprites.glows].map(([kind, i]) => [i, "Glühen " + kind] as const),
      ...sprites.clouds.map((i, n) => [i, "Wolke " + n] as const),
    ]);
    this.layers = ["unten", "oben"].map((layer) => {
      const canvas = document.createElement("canvas");
      record(
        canvas,
        layer,
        (image) => {
          const name = names.get(image);
          if (!name) throw Error("Die Karte zeichnet ein unbekanntes Bild.");
          return name;
        },
        (command) => this.commands.push(command),
      );
      return canvas;
    });
    const [below, above] = this.layers;
    this.picture = new side.Picture(below, above, full, {
      moving: () => this.tell("Unterwegs", []),
      rest: (scene) => {
        this.scene = scene;
        const { institutions, lines, ...rest } = scene;
        this.tell("Szene", [rest, ...institutions, ...lines]);
      },
      focused: (id) => {
        this.tell("Auswahl", [{ id }]);
        this.focus = id;
        this.answer = () =>
          this.picture.show(id ? this.last : this.sky(), "here");
      },
    });
    const { picture } = this;
    const { move } = picture;
    picture.move = (...[factor, from, to]) => {
      const hit = picture.hit(from);
      if (hit && "institution" in hit) this.meant.push(hit.institution);
      else this.meant.push(undefined);
      move.call(picture, factor, from, to);
    };
    this.picture.show(this.sky(), "home");
    this.picture.resize(setting.width, setting.height, 1);
    this.picture.dress(sprites);
  }
  private tell(kind: Entry["kind"], items: object[]) {
    this.found.push({ kind, items: items as Item[] });
  }
  /** From here on, the clock of the page is the one of this map. */
  enter() {
    this.clock.run();
    const { pace } = this.setting;
    window.matchMedia = (query) =>
      query.includes("reduced-motion")
        ? ({ matches: !pace } as MediaQueryList)
        : matchMedia.call(window, query);
    const { wider, fonts } = this;
    Object.defineProperty(document, "fonts", {
      value: fonts,
      configurable: true,
    });
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      const { width } = measureText.call(this, text);
      return { width: wider * width } as TextMetrics;
    };
  }
  private reply() {
    const { answer } = this;
    this.answer = undefined;
    answer?.();
  }
  /** Whoever a part of a check looks at. */
  some = ({ every, from }: Part) =>
    this.ids.filter((_, i) => i % every === from % every);
  /** Plays a step and tells all that came of it. */
  play([, act, pictures]: Step): Entry[] {
    this.found = [];
    act(this.picture);
    this.reply();
    this.clock.pass(pictures);
    const { picture } = this;
    const { texts, ...place } = picture.place();
    this.tell("Zurück", [
      { ...place, away: picture.away, of: texts!.of },
      { sides: Object.fromEntries(texts!.sides) },
      { slots: Object.fromEntries(texts!.slots) },
    ]);
    this.tell("Treffer", [...this.hits()]);
    return this.found;
  }
  /** What taps all over the picture mean, each time at other points. */
  private *hits(): Generator<Item> {
    const apart = 47;
    const from = (this.played++ * 17) % apart;
    const { width, height } = this.setting;
    const hinted = new Set<string>();
    for (let y = from; y < height; y += apart)
      for (let x = from; x < width; x += apart) {
        const hit = this.picture.hit({ x, y });
        if (!hit) yield { x, y };
        else if ("line" in hit) yield { x, y, line: hit.line };
        else {
          const { institution } = hit;
          const hint = hinted.has(institution)
            ? undefined
            : this.picture.hint(institution);
          hinted.add(institution);
          yield { x, y, institution, hint };
        }
      }
  }
  /** The name of the institution an item is about, or of the closest one. */
  who = (item: Item): string | undefined => {
    const line = item.line as { source?: string; target?: string } | undefined;
    if (line?.source)
      return [line.source, line.target!]
        .map((id) => this.short[id])
        .join(" → ");
    const id = item.id ?? item.institution;
    if (typeof id === "string" && this.short[id]) return this.short[id];
    if (typeof item.x !== "number" || typeof item.y !== "number") return;
    const p = { x: item.x, y: item.y };
    const far = (at: Point) => Math.hypot(at.x - p.x, at.y - p.y);
    const [near] = [...(this.scene?.institutions ?? [])].sort(
      (a, b) => far(a) - far(b),
    );
    return near && this.short[near.id];
  };

  /** With how many others an institution is connected. */
  degree = (id: string) => this.neighbors.get(id)!.size;

  /* What the page shows */

  /** The whole sky with nothing chosen. */
  sky(hidden: string[] = []): Shown {
    return { recorded: this.lines(hidden), own: [] };
  }
  /** The net around an institution, if it has one in this view. */
  net(id: string, view: View, hidden: string[] = []): Shown | undefined {
    const { calculatedLines, sightNets, touches } = this.side;
    const recorded = this.lines(hidden);
    const sight = view === "direct" ? undefined : sightNets(id, hidden)?.[view];
    if (view !== "direct" && !sight) return;
    return {
      recorded,
      focus: id,
      own: (sight ? calculatedLines(sight.net) : recorded).filter((line) =>
        touches(line, id),
      ),
      calculated: !!sight,
      foot: sight && this.setting.width <= phoneWidth ? foot.net : 0,
    };
  }
  /** The longest way that opens from this net. */
  way(id: string, view: View, hidden: string[] = []): Shown | undefined {
    if (view === "direct") return;
    const net = this.net(id, view, hidden);
    const route = this.side
      .sightNets(id, hidden)
      ?.[view].net.lines.filter((line) => line.steps)
      .sort((a, b) => b.steps!.length - a.steps!.length)[0];
    const steps = route?.steps;
    if (!net || !route || !steps) return;
    const covered =
      this.setting.width <= phoneWidth ? foot.way : foot.wayOnLaptop;
    const lines = this.side.stepLines(steps);
    return {
      ...net,
      way: { lines, foot: covered, destination: wayDestination(route, id) },
    };
  }
  private filtered = new Map<string, Shown["recorded"]>();
  /** The map notices by the list itself whether a filter changed. */
  private lines(hidden: string[]) {
    const key = hidden.join();
    const lines =
      this.filtered.get(key) ??
      this.recorded.filter((line) => !hidden.includes(line.kind));
    this.filtered.set(key, lines);
    return lines;
  }
  /** Shows this as the page does, and remembers it as what is chosen. */
  show(shown: Shown, aim: Aim) {
    this.focus = shown.focus;
    if (shown.focus) this.last = shown;
    this.picture.show(shown, aim);
  }
  /** The font gets lost, or arrives after all. */
  font(there: boolean) {
    this.wider = there ? 1 : 1.13;
    this.enter();
    this.fonts.dispatchEvent(new Event("loadingdone"));
  }
}
