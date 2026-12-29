// The map as one picture with one camera. In the sky an institution always
// stands in the same place, and zooming enlarges it like a photo. Around a
// selection its place depends on the selection and the lines shown. Neither
// zooming nor moving the picture rearranges anything.
import type { Graph, Institution } from "./atlas.ts";
import { sides } from "./closeup.ts";
import { Skies, type Grown, type OpenSky, type Screen } from "./open-sky.ts";
import { Painter } from "./paint.ts";
import {
  clamp,
  gap,
  mix,
  phoneWidth,
  smooth,
  type Point,
  type Rect,
} from "./point.ts";
import {
  ends,
  isOwn,
  lone,
  loneNote,
  tellsLines,
  visible,
  type Camera,
  type Frame,
  type Item,
  type Open,
  type Row,
  type Shown,
} from "./frame.ts";
import { figureFont, Lettering, nameFont } from "./lettering.ts";
import { lanesOf, rowsOf, wording, type Line } from "./lines.ts";
import { hyphenated } from "./model.ts";
import { Nets, type Selection } from "./selection.ts";
import type { Sprites } from "./sprites.tsx";
import { symbolSizes } from "./stars.ts";
import { hintAt, hit, sceneOf, type Scene, type Tappable } from "./touch.ts";
import { placeTexts, type Ground, type Memory, type Want } from "./texts.ts";

export type { Drawn, Placed, Scene } from "./touch.ts";

/**
 * What to come back to: a camera independent of the screen, whose zoom counts
 * from the whole sky, and where the texts stood.
 */
export type Place = Point & {
  zoom: number;
  upright: boolean;
  /** They keep their places while one zooms, so the camera alone won't do. */
  texts?: Texts;
};
/** An institution one zooms at, and how far off the fingers it may stand. */
type Grip = { id: string; within: number };
/** Of what selection, for around another one they stand elsewhere. */
type Texts = Memory & { of: string };
/** What a picture is put together from that differs from one to the next. */
type View = {
  camera: Camera;
  /** What is chosen, unless it was left. */
  active?: Selection;
  /** 1 while the net stands around it, 0 once it is a mere light. */
  focusing: number;
  /** From where everything comes, and which part of that way it has made. */
  glide?: { from: ReadonlyMap<string, Point>; part: number };
  /** Where the texts stood last, and where they will in the end. */
  memory: Memory;
  goal?: Ground["goal"];
};

/** Where the camera goes with it. */
export type Aim = "opening" | "home" | "here" | Place;

/** What the map tells the page. */
type Report = {
  /** The picture begins to move. */
  moving: () => void;
  /** It has come to rest. */
  rest: (scene: Scene) => void;
  /** The focus was left by zooming out, or found again by zooming in. */
  focused: (id: string | undefined) => void;
};

/** Where everything stands on the screen, without what still glides there. */
type Standing = {
  /** How far the net has left the sky for its place around the selection. */
  morph: number;
  /** The zoom of that net, and where the selection stands. */
  z: number;
  focus?: Point;
  stand: (id: string) => Point;
};

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** What is selected, with all lines that are its own. */
const contentOf = (active?: Selection) =>
  [active?.id, wording(active?.own), wording(active?.way?.lines)].join(" ");
/** Before any text has stood anywhere. */
const nowhere: Memory = { sides: new Map(), slots: new Map() };
/** So much closer or further away it counts as zooming, not as a tremble. */
const tremble = 1.05;
/** Up to so many pixels away one still zooms at the same place. */
const reach = 70;

export class Picture {
  private painter: Painter;
  private width = 0;
  private height = 0;
  /** So much of the height a note below covers. */
  private foot = 0;
  private gone = false;
  private graph: Graph;
  private byId: Map<string, Institution>;
  private ids: string[];
  private skies: Skies;
  private nets: Nets;
  /** Where everything stands while nothing is selected. */
  private sky!: OpenSky;
  /** How far down the page the picture begins. */
  private top = 0;
  private camera: Camera = { x: 0, y: 0, k: 0 };
  private shown: Shown = { recorded: [], own: [] };
  /** Lines between the same two run side by side. */
  private lanes: Frame["lanes"] = new Map();
  private aim: Aim = "home";
  private selection?: Selection;
  /** The selection was left: only a faint light of it remains. */
  private released = false;
  /** Zooming in on the last selection opens it again. */
  private findable = false;
  /**
   * Where one zooms in, and whether that is at the selection. It is settled
   * once, until one zooms out again or, still in the sky, turns elsewhere.
   */
  private aimed?: { at: Point; selection: boolean };
  /** The least zoom before that is settled, the greatest since. */
  private turned = 0;
  /** What a step of the wheel or a button has still left to zoom, and where. */
  private zooming?: { left: number; on: Point; then: number };
  /** What stays under the fingers while one zooms, and where they are. */
  private grip?: Grip & { at: Point; closer: boolean };
  /** On the way out to the whole sky. */
  private going = false;
  /** 1 while the net stands around the selection, 0 once it is a mere light. */
  private focusing = 0;
  /** How bright the light of the last selection still is. */
  private light = 0;
  /** Where the texts stand in the last picture. */
  private memory: Memory = nowhere;
  private last?: Frame;
  private tween?: {
    from: ReadonlyMap<string, Point>;
    start: number;
    /** Where the texts are to stand again at the end. */
    texts?: Texts;
  };
  private flight?: {
    from: Camera;
    to: Camera;
    start: number;
    time: number;
    texts: Texts;
  };
  private frame = 0;
  private drawnAt = 0;
  private resting = 0;
  private quiet = true;
  private held = false;
  private text: Lettering;
  private report: Report;

  constructor(
    /** Lights can travel along the lines between the two. */
    below: HTMLCanvasElement,
    above: HTMLCanvasElement,
    /** All institutions with all their relationships. The sky never changes. */
    graph: Graph,
    report: Report,
  ) {
    this.report = report;
    this.painter = new Painter(
      below.getContext("2d")!,
      above.getContext("2d")!,
    );
    this.graph = graph;
    this.byId = new Map(graph.institutions.map((n) => [n.id, n]));
    this.ids = [...this.byId.keys()].sort();
    this.text = new Lettering((id) => hyphenated(this.byId.get(id)!.short));
    this.skies = new Skies(graph, this.text);
    this.nets = new Nets(graph, this.text);
    // WebKit neither loads a font for a canvas nor reports one that is there.
    for (const font of [nameFont, figureFont])
      if (!document.fonts.check(font))
        document.fonts.load(font).then(this.remeasure, () => {});
    document.fonts.addEventListener("loadingdone", this.remeasure);
  }
  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.resting);
    document.fonts.removeEventListener("loadingdone", this.remeasure);
  }
  /** Names take up other room once their font is there. */
  private remeasure = () => {
    if (this.gone) return;
    this.text.forget();
    this.skies.forget();
    this.nets.forget();
    if (!this.width) return;
    this.sky = this.skies.for(this.screen);
    this.rebuild();
    this.draw();
  };
  dress(sprites: Sprites) {
    this.painter.dress(sprites);
    this.draw();
  }

  /**
   * The screen in pixels, how many of its own make up one of them, and how far
   * down the page it begins.
   */
  resize(
    width: number,
    height: number,
    ratio: number,
    foot = this.foot,
    top = this.top,
  ) {
    if (!width || !height) return;
    const raised = this.top - top;
    const { mid, upright } = this;
    this.top = top;
    const before = this.width && this.sky.fit;
    // A way is arranged anew for the screen, so it opens anew as well.
    const anew = !!this.active?.way && !this.away;
    this.foot = foot;
    this.width = width;
    this.height = height;
    this.painter.size(width, height, ratio);
    this.sky = this.skies.for(this.screen);
    const { slots } = this.memory;
    this.rebuild();
    if (before && upright === this.upright && !anew) {
      const by = this.sky.fit / before;
      this.camera.k *= by;
      // The figures stay where they stand, too.
      this.memory = { ...this.memory, slots };
      if (this.flight) {
        const { from } = this.flight;
        const to = this.home();
        const texts = this.textsAt(to);
        this.flight = {
          ...this.flight,
          from: { ...from, k: from.k * by },
          to,
          texts,
        };
      } else if (raised && this.grip && !this.active) {
        // Left by zooming, the selection takes a line of the head with it. What
        // is under the finger stays there all the same.
        const { camera } = this;
        const home = this.home();
        const free = Math.max(
          (this.height / 2) * (1 / home.k - 1 / camera.k),
          Math.abs(camera.y - home.y),
        );
        const y = camera.y + (this.mid.y - mid.y - raised) / camera.k;
        camera.y = clamp(y, home.y - free, home.y + free);
      }
    } else this.go(before ? "opening" : this.aim);
    this.draw();
  }

  private get upright() {
    return this.width <= this.height;
  }
  /** Where the camera looks. */
  private get mid(): Point {
    return { x: this.width / 2, y: (this.height - this.foot) / 2 };
  }
  private get narrow() {
    return this.width <= phoneWidth;
  }
  private get screen(): Screen {
    const { width, height, foot, narrow } = this;
    return { width, height, foot, narrow };
  }
  /** How far the net has left the sky for its place around the selection. */
  private morphAt(k: number) {
    const { sky, net } = this.sky.zooms;
    return smooth(Math.log(k / this.sky.fit / sky) / Math.log(net / sky));
  }

  private home(): Camera {
    return { ...this.sky.middle, k: this.sky.fit };
  }
  private detail(k = this.selection!.opens): Camera {
    const { id, k0, way } = this.selection!;
    const { x, y } = this.sky.places.get(id)!;
    if (!way) return { x, y, k };
    // While it folds into the sky, its middle comes to the selection.
    const w = this.morphAt(k) / k0;
    return { x: x + way.middle.x * w, y: y + way.middle.y * w, k };
  }
  private get active() {
    return this.released ? undefined : this.selection;
  }

  private go(aim: Aim) {
    if (aim === "here" && this.camera.k) return;
    this.flight = this.grip = undefined;
    if (typeof aim === "object" && aim.upright === this.upright) {
      this.camera = {
        x: aim.x,
        y: aim.y,
        k: this.limit(aim.zoom * this.sky.fit),
      };
      const texts =
        aim.texts?.of === contentOf(this.active) ? aim.texts : undefined;
      this.settleTexts(texts);
      if (this.tween) this.tween.texts = texts;
    } else this.camera = this.active ? this.detail() : this.home();
    this.aimAnew();
    this.zooming = undefined;
  }

  /** Where the camera and the texts stand, to come back to it. */
  place(): Place {
    const { x, y, k } = this.camera;
    return {
      x,
      y,
      zoom: k / this.sky.fit,
      upright: this.upright,
      texts: { of: contentOf(this.active), ...this.memory },
    };
  }
  /** Lets the names look for their sides anew, or all texts stand as told. */
  private settleTexts(texts?: Texts) {
    const { sides, slots } = texts ?? { ...this.memory, sides: new Map() };
    this.memory = { sides, slots };
  }
  /** Whether the picture was moved or zoomed since it opened. */
  get away() {
    return !!this.width && this.isAway(this.camera, this.active);
  }
  private isAway(camera: Camera, active?: Selection) {
    const to = active ? this.detail() : this.home();
    return (
      Math.abs(Math.log(camera.k / to.k)) > 0.05 ||
      Math.hypot(camera.x - to.x, camera.y - to.y) * camera.k > 24
    );
  }

  /** Shows something else: everything glides to its new place. */
  show(shown: Shown, aim: Aim) {
    const left = !shown.focus && this.active;
    // Left or found again by zooming, it already shows that.
    const known =
      aim === "here" &&
      !this.going &&
      shown.focus === this.active?.id &&
      shown.recorded === this.shown.recorded &&
      (!shown.focus ||
        (wording(shown.own) === wording(this.selection!.own) &&
          wording(shown.way?.lines) === wording(this.selection!.way?.lines)));
    this.shown = shown;
    this.aim = aim;
    const { mid } = this;
    // A filter can take steps from an open way. All of what is left is shown.
    const shorter =
      aim === "here" &&
      !!shown.way &&
      !!this.active?.way &&
      wording(shown.way.lines) !== wording(this.active.way.lines);
    this.foot = shown.way?.foot ?? shown.foot ?? 0;
    if (!this.width) return;
    // What stands still doesn't move when less or more below it is covered.
    if (aim === "here" && this.camera.k)
      this.camera.y += (this.mid.y - mid.y) / this.camera.k;
    if (known) return this.draw();
    this.settleTexts();
    this.glide();
    if (left && aim === "home") {
      // The net folds back into the sky on the way out.
      this.going = true;
      this.fly(this.home());
      return;
    }
    this.going = false;
    if (shown.focus) this.released = false;
    else if (left) {
      this.released = true;
      this.findable = false;
    }
    this.rebuild();
    if (aim === "home" && !shown.focus) {
      this.tween = undefined;
      this.fly(this.home());
    } else this.go(shorter ? "opening" : aim);
    // However long all of this took, the movement is seen from its beginning.
    if (this.tween) this.tween.start = performance.now();
    this.draw();
  }
  private glide() {
    if (!still() && this.last)
      this.tween = { from: this.last.positions, start: performance.now() };
  }

  private rebuild() {
    this.select();
    this.memory = { ...this.memory, slots: new Map() };
    const { shown, selection } = this;
    this.lanes = lanesOf(shown.recorded, selection?.lines);
  }
  private select() {
    const { shown, selection } = this;
    const id = shown.focus ?? selection?.id;
    if (!id || !this.byId.has(id)) {
      this.selection = undefined;
      this.released = false;
      return;
    }
    const { recorded, foot = 0 } = shown;
    // The light of the last selection keeps the lines it had.
    const { own, way } = shown.focus ? shown : selection!;
    const left = !shown.focus;
    this.selection = this.nets.around(
      { id, own, foot, way: way?.lines, left },
      recorded,
      this.sky,
      this.screen,
    );
  }

  private rowsAt(id: string, lines: readonly Line[] = []): Row[] {
    return !lines.length && this.lone(id)
      ? loneNote.map((text) => ({ text }))
      : lines.flatMap(rowsOf);
  }
  /** Whether it has no line, neither recorded nor calculated. */
  private lone(id: string) {
    return lone(id, { shown: this.shown, sky: this.sky });
  }

  /* Camera */

  private limit(k: number) {
    const ks = this.sky.fit;
    const { selection } = this;
    return clamp(
      k,
      ks,
      Math.max(
        ks * this.sky.closest,
        selection ? selection.k0 * Math.max(2.4, selection.roomy * 1.2) : 0,
      ),
    );
  }

  /** Zooms while what is at `from` comes to `to`. */
  move(factor: number, from: Point, to = from) {
    this.zooming = undefined;
    // Dragged, something else can lie under the fingers.
    if (factor === 1) this.grip = undefined;
    this.zoom(factor, from, to);
  }
  /** Zooms by a step of the wheel or a button, gliding there. */
  zoomBy(factor: number, on = this.mid) {
    const { zooming } = this;
    const step = Math.log(factor);
    // A trackpad already comes in small steps.
    if (still() || (!zooming && Math.abs(step) < Math.log(tremble)))
      return this.move(factor, on);
    const left = zooming && zooming.left * step > 0 ? zooming.left : 0;
    this.zooming = {
      left: left + step,
      on,
      then: zooming?.then ?? performance.now(),
    };
    this.draw();
  }
  /** Zooms on by what the last step has left. */
  private approach(now: number) {
    const { zooming } = this;
    if (!zooming) return false;
    const { left, on, then } = zooming;
    const part = left * (1 - Math.exp(-Math.max(0, now - then) / 90));
    const done = Math.abs(left - part) < 0.003;
    zooming.left -= part;
    zooming.then = now;
    if (done) this.zooming = undefined;
    this.zoom(Math.exp(done ? left : part), on, on);
    return true;
  }
  private zoom(factor: number, from: Point, to: Point) {
    if (!this.width) return;
    const { camera, active } = this;
    const before = this.standing(camera);
    if (this.going) {
      // Stopped on the way out: the selection is gone all the same.
      this.going = false;
      this.glide();
      this.release();
    }
    const ks = this.sky.fit;
    const k = this.limit(camera.k * factor);
    this.settle(k, from);
    this.flight = undefined;
    this.draw();
    if (!active && !this.active) {
      // The place under the fingers stays, not the institution aimed at there.
      // It moves away from them with all the rest, and is still the one meant.
      const closer = k > camera.k;
      const { id, within } = this.gripped(from, closer, before.stand);
      this.grip = { id, within: within * (k / camera.k), at: to, closer };
      this.camera = this.enlarged(k, factor < 1, from, to);
      return;
    }
    const { mid } = this;
    let x = camera.x + (from.x - mid.x) / camera.k - (to.x - mid.x) / k;
    let y = camera.y + (from.y - mid.y) / camera.k - (to.y - mid.y) / k;
    if (k !== camera.k || active !== this.active) {
      // What is under the finger stays there while the net around a selection
      // folds into the sky or comes back out of it, as told by one institution.
      const closer = k > camera.k;
      // Stopped on the way out, the selection stays where it is as well.
      const own = this.active ?? (closer ? undefined : active);
      const { id, within } =
        own && (!closer || this.aimed?.selection)
          ? { id: own.id, within: reach }
          : this.gripped(from, closer, before.stand);
      this.grip = { id, within, at: to, closer };
      const a = before.stand(id),
        b = this.standing({ x, y, k }).stand(id);
      x += (b.x - to.x) / k - (a.x - from.x) / camera.k;
      y += (b.y - to.y) / k - (a.y - from.y) / camera.k;
    }
    this.camera = { x, y, k };
    if (!this.active) return;
    const { opens, way, extent } = this.active;
    const pull = (target: Point, t: number) => {
      x = mix(x, target.x, clamp(t));
      y = mix(y, target.y, clamp(t));
    };
    /** How much of the way from one zoom to another this is. */
    const part = (start: number, end: number) =>
      Math.log(k / start) / (Math.log(end / start) || 1);
    if (k < camera.k) {
      // Zooming out first ends with the whole way in the middle.
      if (way && k >= opens) pull(this.detail(k), part(camera.k, opens));
      else {
        // Then with the whole sky, but not before the net folds back into it.
        const start = Math.min(camera.k, ks * this.sky.zooms.net);
        if (k < start) pull(this.sky.middle, part(start, ks));
      }
    }
    // Zooming in on the selection brings all of it back into the picture.
    else if (this.aimed?.selection && k > camera.k && camera.k < opens)
      pull(this.detail(k), part(camera.k, opens));
    const { left, right, top, bottom } = extent;
    this.camera = { x: clamp(x, left, right), y: clamp(y, top, bottom), k };
  }

  /**
   * The open sky enlarged like a photo: what is under the finger stays there,
   * even where nothing is.
   */
  private enlarged(k: number, out: boolean, from: Point, to: Point): Camera {
    const { camera, mid } = this;
    const { spread } = this.sky;
    const home = this.home();
    const along = (
      at: number,
      finger: number,
      moved: number,
      middle: number,
      half: number,
      low: number,
      high: number,
    ) => {
      const next = at + finger * (1 / camera.k - 1 / k);
      if (out) {
        // Zooming out ends with the whole sky. Only once the picture would reach
        // beyond it, all slides back in, even if the fingers slip meanwhile.
        const free = (at: number) => half * (1 / home.k - 1 / at);
        const over = Math.max(0, Math.abs(at - middle) - free(camera.k));
        const left =
          k < camera.k ? Math.log(k / home.k) / Math.log(camera.k / home.k) : 1;
        const most = free(k) + over * left;
        return clamp(next - moved / k, middle - most, middle + most);
      }
      // One can move the picture as far as something stands in its middle.
      return moved
        ? clamp(next - moved / k, Math.min(low, next), Math.max(high, next))
        : next;
    };
    return {
      x: along(
        camera.x,
        from.x - mid.x,
        to.x - from.x,
        home.x,
        this.width / 2,
        spread.left,
        spread.right,
      ),
      y: along(
        camera.y,
        from.y - mid.y,
        to.y - from.y,
        home.y,
        this.height / 2,
        spread.top,
        spread.bottom,
      ),
      k,
    };
  }

  /**
   * Once the institutions stand in the sky, zooming in either opens the last
   * selection again or leaves it, depending on where one zooms in.
   */
  private settle(k: number, on: Point) {
    if (!this.active && !(this.released && this.findable)) return;
    const zoom = k / this.sky.fit;
    const inSky = (zoom: number) => this.morphAt(zoom * this.sky.fit) < 0.5;
    const { aimed } = this;
    const out = zoom < (aimed ? this.turned / tremble : this.turned);
    // Still in the sky, one may turn to another place. Close by, a selection
    // that one has left stays left.
    const anew = aimed && inSky(zoom) && gap(on, aimed.at) > reach;
    if (anew || (out && (!aimed || !this.released || inSky(zoom))))
      this.aimAnew(zoom);
    if (this.aimed) this.turned = Math.max(this.turned, zoom);
    else if (zoom > this.turned * tremble) {
      // Further out they stand too close to tell which one is meant.
      if (this.released && zoom <= this.sky.zooms.sky) return;
      const wasInSky = inSky(this.turned);
      const selection = this.decide(on, zoom);
      if (selection && this.released) {
        this.released = false;
        this.report.focused(this.selection!.id);
      } else if (!selection && !this.released && wasInSky) {
        this.leave(on);
        this.report.focused(undefined);
      }
    }
  }
  private decide(on: Point, zoom: number) {
    const selection = this.isAt(on);
    this.aimed = { at: on, selection };
    this.turned = zoom;
    return selection;
  }

  private aimAnew(zoom = this.camera.k / this.sky.fit) {
    this.aimed = undefined;
    this.turned = zoom;
  }
  /** Only a light of the selection remains, until one zooms in at it. */
  private release() {
    this.released = this.findable = true;
    this.aimAnew();
  }
  /** Releases the selection by zooming in here. All glides into the sky. */
  private leave(at: Point) {
    this.glide();
    this.release();
    this.aimed = { at, selection: false };
  }
  /**
   * Whether a point of the screen is at the selection. Another one that hardly
   * stands apart from it cannot be told from it.
   */
  private isAt(on: Point) {
    const { stand } = this.standing(this.camera);
    const { id } = this.selection!;
    const grip = this.gripped(on, true, stand);
    if (grip.id === id) return gap(stand(id), on) < grip.within;
    // A finger is less exact than a mouse.
    const apart = this.narrow ? 30 : 16;
    return gap(stand(id), on) < reach && gap(stand(id), stand(grip.id)) < apart;
  }
  /**
   * The institution at a point of the screen: the one that would be hit there,
   * or else the closest. It stays the same one while the fingers stay and don't
   * turn back, though others may come closer. Otherwise the picture would slip
   * away, or something else open than what one aimed at.
   */
  private gripped(on: Point, closer: boolean, stand: Standing["stand"]): Grip {
    const { grip } = this;
    const far = (id: string) => gap(stand(id), on);
    if (
      grip?.closer === closer &&
      gap(grip.at, on) < 10 &&
      far(grip.id) < grip.within
    )
      return grip;
    const hit = this.hit(on);
    if (hit && "institution" in hit) {
      const id = hit.institution;
      // Its name can stand well beside it, and further so from close up.
      return { id, within: Math.max(reach, 2 * far(id)) };
    }
    let best = Infinity,
      closest = this.ids[0];
    for (const id of this.ids) {
      const d = far(id);
      if (d < best) [best, closest] = [d, id];
    }
    return { id: closest, within: reach };
  }

  private fly(to: Camera) {
    this.zooming = this.grip = undefined;
    this.aimAnew(to.k / this.sky.fit);
    const time = still() ? 1 : 1100;
    this.flight = {
      from: this.camera,
      to,
      start: performance.now(),
      time,
      texts: this.textsAt(to),
    };
    this.draw();
  }
  /** Where the texts stand in the sky when it opens there. */
  private textsAt(camera: Camera): Texts {
    const sides = this.flight?.texts.sides;
    const { memory } = this.compose({
      camera,
      focusing: 0,
      memory: nowhere,
      goal: { sides },
    });
    return { of: contentOf(), ...memory };
  }

  /** Moves the camera on along its flight. */
  private travel(now: number) {
    if (!this.flight) return false;
    const { from, to, start, time, texts } = this.flight;
    if (now - start >= time) {
      this.camera = to;
      this.flight = undefined;
      // What had room on the way depends on how often it was drawn.
      this.settleTexts(texts);
      return false;
    }
    const t = smooth((now - start) / time);
    const k = from.k * (to.k / from.k) ** t;
    // Move as if zooming about one fixed point.
    const way =
      Math.abs(from.k - to.k) < 1e-6
        ? t
        : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
    this.camera = { x: mix(from.x, to.x, way), y: mix(from.y, to.y, way), k };
    return true;
  }

  /* What is where */

  /** What a tap at a point of the picture means. */
  hit(p: Point) {
    return this.last && hit(this.touched(this.last), p);
  }
  /** What a pointer on an institution tells, if the picture doesn't. */
  hint(id: string) {
    return this.last && hintAt(this.touched(this.last), id);
  }
  /**
   * The last picture, but with what the map shows and has chosen by now. That
   * can differ until the next one, as when zooming has just released the
   * selection and then asks what it is at. So nobody may keep this.
   */
  private touched(last: Frame): Tappable {
    const { screen, shown, lanes, camera, selection } = this;
    const active = !!this.active;
    return { ...last, screen, shown, lanes, camera, selection, active };
  }

  /**
   * Where an institution stands in the last picture, also far outside of it,
   * its name if it has one there, and with how many others it is connected.
   * Only the tests ask for this.
   */
  look(id: string): (Point & { degree: number; name?: Rect }) | undefined {
    const at = this.last?.positions.get(id);
    if (!at) return;
    const { items, labels } = this.last!;
    const name = labels.get(items.find((item) => item.id === id)!);
    return { x: at.x, y: at.y, degree: this.sky.degree(id), name };
  }

  /* Drawing */

  draw() {
    if (!this.width || this.frame) return;
    if (this.quiet) this.report.moving();
    this.quiet = false;
    clearTimeout(this.resting);
    this.frame = requestAnimationFrame(this.render);
  }
  /** While it is dragged, a pause is no rest: it goes on in a moment. */
  hold(held: boolean) {
    if (held === this.held) return;
    this.held = held;
    if (!held) this.draw();
  }
  private rest = () => {
    if (this.held) return;
    this.quiet = true;
    if (this.last) this.report.rest(sceneOf(this.last));
  };

  private render = (now: number) => {
    this.frame = 0;
    const calm = still();
    const step = calm ? 1 : clamp((now - this.drawnAt) / 130, 0.02, 1);
    this.drawnAt = now;
    let moving = this.approach(now) || this.travel(now);
    const { camera, width, height } = this;
    const ks = this.sky.fit;

    // Zoomed out, the focus is left and nothing is selected any more.
    if (this.active && !this.tween && camera.k < ks * this.sky.zooms.left) {
      if (!this.going) this.report.focused(undefined);
      this.going = false;
      this.release();
    }
    const { selection, active } = this;
    const ease = (from: number, to: number) => {
      if (from === to) return to;
      moving = true;
      return calm ? to : from + clamp(to - from, -step / 3, step / 3);
    };
    // The light of the last selection goes out once one zooms in elsewhere, or
    // looks elsewhere after giving it up.
    if (selection) {
      const { x, y } = this.onScreen(this.sky.places.get(selection.id)!);
      const elsewhere =
        this.released &&
        (this.findable
          ? this.aimed?.selection === false
          : camera.k > ks * 2 &&
            Math.hypot(x - this.mid.x, y - this.mid.y) >
              Math.min(width, height) * 0.45);
      this.light = ease(this.light, elsewhere ? 0 : 1);
    } else this.light = 0;
    this.focusing = ease(this.focusing, active ? this.morphAt(camera.k) : 0);

    let glide: View["glide"];
    if (this.tween) {
      const { from, start, texts } = this.tween;
      glide = { from, part: smooth((now - start) / 650) };
      if (glide.part < 1) moving = true;
      else {
        this.tween = undefined;
        // On the way there, other places had room.
        this.settleTexts(texts);
      }
    }
    const { flight, focusing, memory, tween } = this;
    const { sides } = (flight ?? tween)?.texts ?? {};
    const goal = { sides, slots: tween?.texts?.slots };
    const next = this.compose({
      camera: this.camera,
      active,
      focusing,
      glide,
      memory,
      goal,
    });
    const { frame } = next;
    this.last = frame;
    if (this.painter.paint(frame, step)) moving = true;
    // Once a name has faded out, it may come back on another side.
    const kept = new Map(next.memory.sides);
    for (const { id } of frame.items)
      if (!this.painter.shows(id)) kept.delete(id);
    this.memory = { ...next.memory, sides: kept };
    if (moving) this.draw();
    else this.resting = window.setTimeout(this.rest, 90);
  };

  private onScreen({ x, y }: Point, camera = this.camera): Point {
    const { mid } = this;
    return {
      x: (x - camera.x) * camera.k + mid.x,
      y: (y - camera.y) * camera.k + mid.y,
    };
  }

  /** Where everything stands on the screen for a camera, once it has got there. */
  private standing(camera: Camera, active = this.active): Standing {
    const inSky = (id: string) =>
      this.onScreen(this.sky.places.get(id)!, camera);
    if (!active) return { morph: 0, z: 0, stand: inSky };
    const morph = this.morphAt(camera.k);
    const z = camera.k / active.k0;
    const focus = inSky(active.id);
    const stand = (id: string) => {
      const at = inSky(id);
      const to = active.net.get(id)!;
      return {
        x: mix(at.x, focus.x + to.x * z, morph),
        y: mix(at.y, focus.y + to.y * z, morph),
      };
    };
    return { morph, z, focus, stand: morph ? stand : inSky };
  }

  /**
   * Where everything stands in a picture, and what gets symbol and name. It only
   * looks: the map stays as it is, also when nobody will see that picture.
   */
  private compose(view: View): { frame: Frame; memory: Memory } {
    const { camera, active, focusing, glide, memory, goal } = view;
    const { width, height, mid } = this;
    const small = Math.min(width, height);

    const standing = this.standing(camera, active);
    const { morph, z, focus, stand } = standing;
    let explore = 0;
    if (active && focus) {
      // Away from the selection, what is in the middle gets told. A way stays
      // alone, however close one comes to it.
      const { way } = active;
      const beyond =
        way &&
        Math.hypot(
          Math.max(
            focus.x + way.box.left * z - mid.x,
            0,
            mid.x - focus.x - way.box.right * z,
          ),
          Math.max(
            focus.y + way.box.top * z - mid.y,
            0,
            mid.y - focus.y - way.box.bottom * z,
          ),
        );
      if (way) explore = smooth((beyond! / small - 0.08) / 0.25);
      else
        explore = Math.max(
          smooth(
            (Math.hypot(focus.x - mid.x, focus.y - mid.y) / small - 0.08) /
              0.25,
          ),
          smooth((z - 1.3) / 0.7),
        );
    }

    const positions = new Map(this.ids.map((id) => [id, stand(id)]));
    if (glide)
      for (const [id, p] of positions) {
        const from = glide.from.get(id);
        if (!from) continue;
        p.x = mix(from.x, p.x, glide.part);
        p.y = mix(from.y, p.y, glide.part);
      }

    // Close enough for all names, nothing in the picture stays pale.
    const all = active
      ? smooth((z / Math.max(1.6, active.roomy) - 0.85) / 0.15)
      : 1;
    // Without a selection, nothing is pale.
    const clear = new Map<string, number>();
    const items: Item[] = [];
    for (const id of this.ids) {
      const p = positions.get(id)!;
      let alpha = 1,
        told = 1;
      const member = active?.members.get(id);
      if (active) {
        const d = Math.hypot(p.x - mid.x, p.y - mid.y) / small;
        told = explore * Math.max(all, 1 - smooth((d - 0.3) / 0.3));
        if (id !== active.id && member === undefined)
          alpha = mix(1, mix(active.way ? 0.28 : 0.36, 1, told), morph);
        clear.set(id, told);
      }
      const edge = 40;
      if (
        p.x < -edge ||
        p.y < -edge ||
        p.x > width + edge ||
        p.y > height + edge
      )
        continue;
      const rank =
        id === active?.id
          ? 1e9
          : member !== undefined
            ? 2e6 + member * 1000 + this.sky.degree(id)
            : this.sky.degree(id) + told * 1000;
      items.push({ id, alpha, rank, clear: told, size: 0, ...p });
    }

    // Away from the selection, what one has brought to the middle tells its
    // shares, without a tap.
    let hub: Item | undefined;
    if (active && morph > 0.9 && explore > 0.5) {
      let best = 80;
      for (const item of items) {
        const d = Math.hypot(item.x - mid.x, item.y - mid.y);
        if (active.way?.sides.has(item.id)) continue;
        if (item.id !== active.id && d < best && this.sky.degree(item.id) > 1)
          [hub, best] = [item, d];
      }
    }
    const shares = new Map<string, Line>();
    if (hub) {
      for (const line of this.shown.recorded) {
        const { source, target, value } = line;
        if (source !== hub.id && target !== hub.id) continue;
        const other = source === hub.id ? target : source;
        if (!value || other === active?.id || active?.members.has(other))
          continue;
        if (target === hub.id || !shares.has(other)) shares.set(other, line);
      }
      for (const item of items)
        if (item === hub) item.rank = Math.max(item.rank, 9e5);
        else if (shares.has(item.id))
          item.rank = 8e5 + this.sky.degree(item.id);
    }
    // Those of the same rank stay in the order of their ids.
    items.sort((a, b) => b.rank - a.rank);

    const open = this.openLines(active, camera, positions, clear, morph);
    const grown = this.sky.at(camera.k / this.sky.fit);
    const wants = active
      ? this.netWants(active, items, camera, standing, shares, hub)
      : this.skyWants(items, camera, grown);
    const placed = placeTexts(
      wants,
      {
        screen: this.screen,
        zoom: camera.k / this.sky.fit,
        sparse: this.sky.sparse,
        open,
        net: active && { way: !!active.way, figures: explore >= 0.5 },
        goal,
      },
      memory,
      this.text,
    );
    const byItem = new Map(items.map((item) => [item.id, item]));
    const { large, small: usual } = symbolSizes(this.narrow);
    for (const item of items) {
      const { id } = item;
      const { size } = grown.get(id)!;
      if (!active) item.size = placed.covered.has(id) ? 0 : size;
      else if (placed.symbols.has(id))
        item.size =
          id === active.id
            ? mix(usual, large, morph)
            : active.members.has(id)
              ? usual
              : // On the way back into the sky they shrink to what they are there.
                mix(size, usual, morph);
    }
    const { sky, byId, shown, lanes, selection } = this;
    const frame: Frame = {
      screen: this.screen,
      sky,
      institutions: byId,
      shown,
      lanes,
      // Showing something else moves it in place.
      camera: { ...camera },
      away: this.isAway(camera, active),
      selection,
      active: !!active,
      focusing,
      light: this.light,
      positions,
      items,
      symbols: new Set([...placed.symbols].map((id) => byItem.get(id)!)),
      labels: new Map(
        [...placed.labels].map(([id, label]) => [byItem.get(id)!, label]),
      ),
      names: placed.names,
      figures: placed.figures,
      open,
      clear,
      morph,
    };
    return { frame, memory: placed.memory };
  }

  /** Who asks for symbol and name in the open sky. */
  private skyWants(
    items: Item[],
    camera: Camera,
    grown: ReadonlyMap<string, Grown>,
  ): Want[] {
    const { sky, selection } = this;
    const zoom = camera.k / sky.fit;
    // Close enough, each has its room on the side it has in the end.
    const near = zoom >= sky.near * 0.999;
    // Left on the way, the last selection still stands there by name.
    const left = zoom > sky.zooms.sky ? selection?.id : undefined;
    return items.map(({ id, x, y, alpha }) => {
      const { size, side } = grown.get(id)!;
      const home = sky.sides.get(id) ?? sides[0];
      return {
        id,
        x,
        y,
        alpha,
        size,
        degree: sky.degree(id),
        role: id === left ? "left" : undefined,
        name: true,
        rows: this.rowsAt(id),
        // Beside a hub one is kept free for it.
        first: side,
        promised: near ? home : undefined,
        sides: [home, ...sides],
      };
    });
  }
  /** Who asks for them around a selection. */
  private netWants(
    active: Selection,
    items: Item[],
    camera: Camera,
    { morph, z, focus }: Standing,
    shares: ReadonlyMap<string, Line>,
    hub?: Item,
  ): Want[] {
    const { sky, narrow } = this;
    const { small, large } = symbolSizes(narrow);
    // From afar the sky is stars alone.
    const stars = !sky.sparse && camera.k < sky.fit * 1.3;
    return items.map((item) => {
      const { id, x, y, alpha, clear } = item;
      const share = shares.get(id);
      const own = id === active.id || active.members.has(id);
      const role =
        id === active.id
          ? "chosen"
          : own
            ? "neighbor"
            : item === hub
              ? "middle"
              : share && "share";
      /** On which side of its symbol the name stands on the way. */
      const beside = active.way?.sides.get(id);
      // Close enough, each has its room under its symbol, whatever else is there.
      const certain =
        morph === 1 && (own ? z >= active.roomy - 1e-6 : z >= 1 && clear > 0.5);
      return {
        id,
        x,
        y,
        alpha,
        degree: sky.degree(id),
        role,
        size:
          alpha <= 0.2 || (stars && !own)
            ? 0
            : role === "chosen"
              ? large
              : small,
        // Around a selection, only what one looks at is told.
        name: alpha >= 0.5 && (!!role || morph <= 0.5 || clear >= 0.5),
        rows:
          beside !== undefined
            ? []
            : this.rowsAt(
                id,
                active.members.has(id)
                  ? active.figures.get(id)
                  : share && [share],
              ),
        first: beside,
        promised: certain ? (beside ?? 2) : undefined,
        sides: this.sidesFor(active, item, focus!, morph),
      };
    });
  }

  /** On which sides of its symbol a name looks for room, the best first. */
  private sidesFor(
    active: Selection,
    { id, x, y }: Item,
    focus: Point,
    morph: number,
  ) {
    if (morph > 0.5 && !active.way?.sides.has(id)) {
      if (id === active.id) return active.sides;
      if (active.members.has(id)) {
        // Outward from the selection.
        const dx = x - focus.x,
          dy = y - focus.y;
        const order =
          Math.abs(dx) < (this.narrow ? 45 : 70)
            ? dy < 0
              ? [3, 0, 1, 6, 7, 2]
              : [2, 0, 1, 4, 5, 3]
            : dx > 0
              ? [0, 2, 3, 4, 6, 1, 5, 7]
              : [1, 2, 3, 5, 7, 0, 4, 6];
        return [...order, 8, 9, 10, 11, 12, 13, 14, 15];
      }
    }
    return [0, 1, 2, 3, 4, 5, 6, 7];
  }

  /** The lines that tell what they are and can be opened. */
  private openLines(
    active: Selection | undefined,
    camera: Camera,
    positions: Map<string, Point>,
    clear: Map<string, number>,
    morph: number,
  ): Open[] {
    const { lanes, screen } = this;
    const found: Open[] = [];
    const add = (line: Line, own: boolean) => {
      const [from, to] = ends(line, { positions, lanes });
      if (visible(from, to, screen)) found.push({ line, own, from, to });
    };
    if (active) {
      if (morph > 0.5) for (const line of active.lines) add(line, true);
      if (morph > 0.9)
        for (const line of this.shown.recorded) {
          const { source, target } = line;
          if (isOwn(line, active)) continue;
          if (
            Math.max(clear.get(source)!, clear.get(target)!) > 0.5 ||
            // Between two neighbors a line can be opened from the start.
            (!this.shown.calculated &&
              active.members.has(source) &&
              active.members.has(target))
          )
            add(line, false);
        }
    } else if (this.sky.sparse || camera.k >= this.sky.fit * tellsLines)
      for (const line of this.shown.recorded) add(line, true);
    return found;
  }
}
