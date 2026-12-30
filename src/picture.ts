// The map as one picture with one camera. In the sky an institution always
// stands in the same place, and zooming enlarges it like a photo. Around a
// selection its place depends on the selection and the lines shown. Neither
// zooming nor moving the picture rearranges anything.
import type { Graph, Institution } from "./atlas.ts";
import {
  isUpright,
  Journey,
  middleOf,
  openingCamera,
  standing,
  wholeSky,
  type Standing,
  type Terrain,
  type Told,
} from "./camera.ts";
import { sides } from "./closeup.ts";
import { cloudHeadings, cloudLanes } from "./cloud-render.ts";
import { Skies, type Grown, type OpenSky, type Screen } from "./open-sky.ts";
import { Painter } from "./paint.ts";
import {
  clamp,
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
import { outwardSides } from "./selection-names.ts";
import type { Sprites } from "./sprites.tsx";
import { symbolSizes } from "./sizes.ts";
import {
  chooseCompact,
  cloudRelationFigures,
  hintAt,
  hit,
  sceneOf,
  tangentFrameKeepsTargets,
  type Scene,
  type Tappable,
} from "./touch.ts";
import {
  keepsSides,
  placeTexts,
  type Ground,
  type Memory,
  type Placed as BoardPlaced,
  type Want,
} from "./texts.ts";

import { tangentWayStars } from "./way-stars.ts";
import {
  clippedWayOpening,
  denseWayOpeningProof,
  protectedWayFigures,
} from "./dense-way-opening.ts";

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
/** Of what selection, for around another one they stand elsewhere. */
type Texts = Memory & { of: string };
/** What a picture is put together from that differs from one to the next. */
type View = {
  camera: Readonly<Camera>;
  /** Whether that is anywhere but where it opened. */
  away: boolean;
  /** What is chosen, unless it was left. */
  active?: Selection;
  /** 1 while the net stands around it, 0 once it is a mere light. */
  focusing: number;
  /** From where everything comes, and which part of that way it has made. */
  glide?: { from: ReadonlyMap<string, Point>; part: number };
  /** Where the texts stood last, and where they will in the end. */
  memory: Memory;
  compactSky?: boolean;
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

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** What is selected, with all lines that are its own. */
const contentOf = (active?: Selection) =>
  [
    active?.id,
    wording(active?.own),
    wording(active?.way?.lines),
    ...(active?.way?.dense ? [active.way.destination] : []),
  ].join(" ");
/** Before any text has stood anywhere. */
const nowhere: Memory = { sides: new Map(), slots: new Map() };

export class Picture {
  private painter: Painter;
  private width = 0;
  private height = 0;
  /** So much of the height a note below covers. */
  private foot = 0;
  private gone = false;
  private byId: Map<string, Institution>;
  private ids: string[];
  private skies: Skies;
  private nets: Nets;
  /** Where everything stands while nothing is selected. */
  private sky!: OpenSky;
  /** How far down the page the picture begins. */
  private top = 0;
  private journey = new Journey();
  private shown: Shown = { recorded: [], own: [] };
  /** Lines between the same two run side by side. */
  private lanes: Frame["lanes"] = new Map();
  private aim: Aim = "home";
  private selection?: Selection;
  private denseOpening?: { selection: Selection; camera: Camera; texts: Texts };
  /** Where the texts stand in the last picture. */
  private memory: Memory = nowhere;
  private last?: Frame;
  private tween?: {
    from: ReadonlyMap<string, Point>;
    start: number;
    /** Where the texts are to stand again at the end. */
    texts?: Texts;
  };
  /** Where the texts are to stand once it has landed. */
  private landing?: Texts;
  private frame = 0;
  private drawnAt = 0;
  private resting = 0;
  private quiet = true;
  private held = false;
  // A raw pointer-down may precede the Journey's first grip. Defer only a
  // formerly exact cloud opening, then discard it at the very first move.
  private delayedCloud?: { before: Terrain; at: Camera };
  // An untouched direct/ordinary opening may pass through another ordinary
  // calculated view whose note settles the picture 14px away from its exact
  // detail. Remember the original only until a genuine cloud view or gesture.
  private viewOpening?: { before: Terrain; at: Camera };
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
    this.byId = new Map(graph.institutions.map((n) => [n.id, n]));
    this.ids = [...this.byId.keys()].sort();
    const compact = graph.institutions.some((i) => i.compactDisplay)
      ? (id: string) => {
          const label = this.byId.get(id)?.compactDisplay;
          return label && hyphenated(label.text);
        }
      : undefined;
    this.text = new Lettering(
      (id) => hyphenated(this.byId.get(id)!.short),
      undefined,
      compact,
    );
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
  /**
   * Names take up other room once their font is there. The page tells that more
   * than once, and also of fonts that the map has nothing to do with. The sky
   * takes long to work out, so that happens only where a width has changed.
   */
  private remeasure = () => {
    if (this.gone) return;
    if (this.text.remeasure()) {
      this.skies.forget();
      this.nets.forget();
      if (this.width) {
        const before = this.terrain;
        this.sky = this.skies.for(this.screen);
        this.rebuild();
        this.reframeCloud(before);
      }
    }
    // The letters may look different even where they are as wide as before.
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
    if (width !== this.width || height !== this.height)
      this.viewOpening = undefined;
    const raised = this.top - top;
    this.top = top;
    const before = this.width ? this.terrain : undefined;
    const cameraBefore = { ...this.journey.view };
    this.foot = foot;
    this.width = width;
    this.height = height;
    this.painter.size(width, height, ratio);
    this.sky = this.skies.for(this.screen);
    const { slots } = this.memory;
    this.rebuild();
    if (
      before &&
      this.held &&
      this.journey.canReopenCloud(before, this.terrain, cameraBefore)
    )
      this.delayedCloud ??= { before, at: cameraBefore };
    if (!before) this.go(this.aim);
    else if (this.journey.resized(before, this.terrain, raised, !this.held)) {
      // The figures stay where they stand, too.
      this.memory = { ...this.memory, slots };
      if (this.journey.flying) this.landing = this.textsAtHome();
    }
    this.draw();
  }

  /** Where the camera looks. */
  private get mid(): Point {
    return middleOf(this.screen);
  }
  private get narrow() {
    return this.width <= phoneWidth;
  }
  private get screen(): Screen {
    const { width, height, foot, narrow } = this;
    return { width, height, foot, narrow };
  }
  /** What the camera has to know, only for as long as nothing changes. */
  private get terrain(): Terrain {
    const { sky, screen, selection: net } = this;
    const meant = (p: Point) => {
      const hit = this.hit(p);
      return hit && "institution" in hit ? hit.institution : undefined;
    };
    return { sky, net, screen, calm: still(), meant };
  }

  private get active() {
    return this.journey.active ? this.selection : undefined;
  }

  private go(aim: Aim) {
    const { journey, terrain } = this;
    if (aim === "here" && journey.view.k) return;
    if (typeof aim !== "object" || aim.upright !== isUpright(this.screen)) {
      journey.open(terrain);
      if (this.denseOpening && this.denseOpening.selection === this.active) {
        this.settleTexts(this.denseOpening.texts);
        if (this.tween) this.tween.texts = this.denseOpening.texts;
      }
      return;
    }
    journey.open(terrain, aim);
    const texts =
      aim.texts?.of === contentOf(this.active) ? aim.texts : undefined;
    this.settleTexts(texts);
    if (this.tween) this.tween.texts = texts;
  }

  /** Where the camera and the texts stand, to come back to it. */
  place(): Place {
    const { x, y, k } = this.journey.view;
    return {
      x,
      y,
      zoom: k / this.sky.fit,
      upright: isUpright(this.screen),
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
    return !!this.width && this.journey.away(this.terrain);
  }

  /** Shows something else: everything glides to its new place. */
  show(shown: Shown, aim: Aim) {
    const left = !shown.focus && this.active;
    const before = this.width && this.active ? this.terrain : undefined;
    const cameraBefore = { ...this.journey.view };
    const changingView =
      aim === "here" &&
      !!before?.net &&
      shown.focus === before.net.id &&
      shown.recorded === this.shown.recorded &&
      !shown.way &&
      !before.net.way &&
      (shown.calculated || this.shown.calculated) &&
      wording(shown.own) !== wording(before.net.own);
    const originalOpening =
      changingView && !this.held && before
        ? this.journey.ordinaryOpeningAt(before, cameraBefore)
          ? { before, at: cameraBefore }
          : this.viewOpening
        : undefined;
    if (aim !== "here" || shown.focus !== this.active?.id)
      this.delayedCloud = undefined;
    if (
      aim !== "here" ||
      shown.focus !== this.active?.id ||
      shown.recorded !== this.shown.recorded ||
      shown.way ||
      this.active?.way
    )
      this.viewOpening = undefined;
    // Left or found again by zooming, it already shows that.
    const known =
      aim === "here" &&
      !this.journey.leaving &&
      shown.focus === this.active?.id &&
      shown.recorded === this.shown.recorded &&
      (!shown.focus ||
        (wording(shown.own) === wording(this.selection!.own) &&
          wording(shown.way?.lines) === wording(this.selection!.way?.lines) &&
          shown.way?.destination === this.selection!.way?.destination));
    this.shown = shown;
    this.aim = aim;
    const { screen } = this;
    // A filter can take steps from an open way. All of what is left is shown.
    const shorter =
      aim === "here" &&
      !!shown.way &&
      !!this.active?.way &&
      (wording(shown.way.lines) !== wording(this.active.way.lines) ||
        shown.way.destination !== this.active.way.destination);
    this.foot = shown.way?.foot ?? shown.foot ?? 0;
    if (!this.width) return;
    // What stands still doesn't move when less or more below it is covered.
    if (aim === "here") this.journey.covered(screen, this.screen);
    if (known) {
      // The note alone may cross the measured density boundary. Compute a
      // prospective arrangement, retaining the exact former ordinary circle
      // and its cache if the new one still has no clouds.
      if (before?.net && !before.net.way && screen.foot !== this.foot) {
        this.rebuild(before.net);
        if (
          this.selection !== before.net &&
          !this.reframeCloud(before, cameraBefore) &&
          !before.net.clouds &&
          this.selection?.clouds &&
          !this.held &&
          this.viewOpening
        )
          this.reframeCloud(this.viewOpening.before, this.viewOpening.at);
      }
      if (this.selection?.clouds) this.viewOpening = undefined;
      return this.draw();
    }
    this.settleTexts();
    this.glide();
    // The net folds back into the sky on the way out.
    if (left && aim === "home") return this.flyHome();
    if (shown.focus) this.journey.choose();
    else if (left) this.journey.giveUp();
    this.rebuild();
    if (aim === "home" && !shown.focus) {
      this.tween = undefined;
      this.flyHome();
    } else {
      const reframed =
        aim === "here" &&
        before &&
        (this.reframeCloud(before, cameraBefore) ||
          (!!originalOpening &&
            !!this.selection?.clouds &&
            this.reframeCloud(originalOpening.before, originalOpening.at)));
      if (!reframed) this.go(shorter ? "opening" : aim);
      this.viewOpening =
        !reframed && !this.selection?.clouds ? originalOpening : undefined;
    }
    // However long all of this took, the movement is seen from its beginning.
    if (this.tween) this.tween.start = performance.now();
    this.draw();
  }
  private glide() {
    if (!still() && this.last)
      this.tween = { from: this.last.positions, start: performance.now() };
  }

  private reframeCloud(before: Terrain, at = this.journey.view) {
    if (!this.journey.canReopenCloud(before, this.terrain, at)) return false;
    if (this.held) {
      this.delayedCloud ??= { before, at: { ...at } };
      return false;
    }
    return this.journey.reopenCloud(before, this.terrain, at);
  }
  private rebuild(retainOrdinary?: Selection) {
    let selection = this.select(retainOrdinary);
    if (retainOrdinary && selection === retainOrdinary) {
      this.selection = selection;
      return;
    }
    this.denseOpening = undefined;
    this.memory = { ...this.memory, slots: new Map() };
    const lanes = lanesOf(this.shown.recorded, selection?.lines);
    if (
      selection?.way?.destination &&
      clippedWayOpening({ ...this.terrain, net: selection })
    ) {
      const prospect = (active: Selection) => {
        const camera = openingCamera({ ...this.terrain, net: active });
        return this.compose(
          {
            camera,
            active,
            away: false,
            focusing: 1,
            memory: nowhere,
            compactSky: true,
          },
          { selection: active, lanes },
        );
      };
      const before = prospect(selection).frame;
      const alternate = this.select(undefined, protectedWayFigures(before));
      if (alternate?.way?.dense) {
        const proposed = prospect(alternate),
          deferred = denseWayOpeningProof(before, proposed.frame, this.text);
        if (deferred) {
          selection = {
            ...alternate,
            way: {
              ...alternate.way,
              dense: { ...alternate.way.dense, deferred },
            },
          };
          this.denseOpening = {
            selection,
            camera: { ...proposed.frame.camera },
            texts: { of: contentOf(selection), ...proposed.memory },
          };
        }
      }
    }
    this.selection = selection;
    this.lanes = lanes;
  }
  private select(
    retainOrdinary?: Selection,
    dense?: ReadonlySet<string>,
  ): Selection | undefined {
    const { shown, selection } = this;
    const id = shown.focus ?? selection?.id;
    if (!id || !this.byId.has(id)) {
      this.journey.choose();
      return;
    }
    const { recorded, foot = 0 } = shown;
    // The light of the last selection keeps the lines it had.
    const { own, way } = shown.focus ? shown : selection!;
    const left = !shown.focus;
    return this.nets.around(
      { id, own, foot, way: way?.lines, destination: way?.destination, left },
      recorded,
      this.sky,
      this.screen,
      retainOrdinary,
      dense,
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

  /** Zooms while what is at `from` comes to `to`. */
  move(factor: number, from: Point, to = from) {
    if (!this.width) return;
    this.delayedCloud = undefined;
    this.viewOpening = undefined;
    this.tell(this.journey.zoom(this.terrain, factor, from, to));
    this.draw();
  }
  /** Zooms by a step of the wheel or a button, gliding there. */
  zoomBy(factor: number, on = this.mid) {
    if (!this.width) return;
    this.delayedCloud = undefined;
    this.viewOpening = undefined;
    const now = performance.now();
    this.tell(this.journey.glide(this.terrain, factor, on, now));
    this.draw();
  }
  /** The camera left the selection, or found it again. */
  private tell({ focused, glides }: Told) {
    if (glides) this.glide();
    if (focused) this.report.focused(focused.id);
  }

  private flyHome() {
    const now = performance.now();
    const landing = this.textsAtHome();
    this.journey.flyHome(this.terrain, now);
    this.landing = landing;
    this.draw();
  }
  /** Where the texts are to stand at the end of what still moves. */
  private get coming() {
    return this.journey.flying ? this.landing : this.tween?.texts;
  }
  /**
   * Where the texts stand in the sky when it opens there. Those of a flight that
   * is still under way have a say in it.
   */
  private textsAtHome(): Texts {
    const { sides } = (this.journey.flying && this.landing) || {};
    const { memory } = this.compose({
      camera: wholeSky(this.sky),
      away: false,
      focusing: 0,
      memory: nowhere,
      goal: { sides },
    });
    return { of: contentOf(), ...memory };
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
    const { screen, shown, lanes, selection } = this;
    const active = !!this.active;
    const camera = this.journey.view;
    return {
      ...last,
      screen,
      shown,
      lanes: last.selection?.clouds ? last.lanes : lanes,
      camera,
      selection,
      active,
    };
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
    if (held) this.viewOpening = undefined;
    if (!held) {
      const delayed = this.delayedCloud;
      this.delayedCloud = undefined;
      if (delayed) this.reframeCloud(delayed.before, delayed.at);
      this.draw();
    }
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
    const { journey, terrain } = this;
    const told = journey.step(terrain, now, step, !!this.tween);
    let { moving } = told;
    // What had room on the way depends on how often it was drawn.
    if (told.landed) this.settleTexts(this.landing);
    this.tell(told);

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
    const dense = this.denseOpening;
    const canonical =
      dense &&
      dense.selection === this.active &&
      !glide &&
      dense.camera.k === journey.view.k &&
      dense.camera.x === journey.view.x &&
      dense.camera.y === journey.view.y
        ? dense.texts
        : undefined;
    const next = this.compose({
      camera: journey.view,
      away: journey.away(terrain),
      active: this.active,
      focusing: journey.focusing,
      glide,
      compactSky: !moving && !this.held && !glide,
      memory: canonical ?? this.memory,
      goal: canonical ?? {
        sides: this.coming?.sides,
        slots: this.tween?.texts?.slots,
      },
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

  /**
   * Where everything stands in a picture, and what gets symbol and name. It only
   * looks: the map stays as it is, also when nobody will see that picture.
   */
  private compose(
    view: View,
    prospective?: { selection: Selection; lanes: Frame["lanes"] },
  ): { frame: Frame; memory: Memory } {
    const { camera, active, focusing, glide, memory, goal } = view;
    const { width, height, mid, screen, sky } = this;
    const small = Math.min(width, height);

    const standings = standing({ sky, screen, net: active }, camera);
    const { morph, z, focus, stand } = standings;
    // In the dense sky the choice remains held for a while after its net has
    // folded away. Use the sky's rooms and name order on both sides of release.
    // The light and the choice itself still belong to the Journey.
    const netNames = active && (sky.sparse || morph > 0) ? active : undefined;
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
        id === netNames?.id
          ? 1e9
          : netNames && member !== undefined
            ? 2e6 + member * 1000 + this.sky.degree(id)
            : this.sky.degree(id) + (netNames ? told : 1) * 1000;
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

    const cloudPart = morph * (glide?.part ?? 1);
    const lanes = cloudLanes(
      active,
      prospective?.lanes ?? this.lanes,
      cloudPart,
    );
    const open = this.openLines(active, camera, positions, clear, morph, lanes);
    const grown = this.sky.at(camera.k / this.sky.fit);
    const wants = netNames
      ? this.netWants(netNames, items, camera, standings, shares, hub)
      : this.skyWants(items, camera, grown);
    const unfolding =
      netNames && !sky.sparse && morph < 1
        ? {
            sky: this.skyWants(
              [...items].sort(
                (a, b) =>
                  sky.degree(b.id) - sky.degree(a.id) ||
                  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
              ),
              camera,
              grown,
            ),
            part: morph,
          }
        : undefined;
    const lineStars =
      netNames?.way &&
      this.shown.focus === netNames.id &&
      this.shown.way?.destination &&
      !netNames.way.dense &&
      morph === 1 &&
      !glide
        ? tangentWayStars(netNames, {
            destination: this.shown.way.destination,
            positions,
            lanes,
            narrow: this.narrow,
            z,
          })
        : undefined;
    const placed = placeTexts(
      wants,
      {
        screen: this.screen,
        zoom: camera.k / this.sky.fit,
        nearSky: !active && !glide && camera.k / sky.fit >= sky.near * 0.999,
        compactSky: view.compactSky && !active && !glide,
        sparse: this.sky.sparse,
        open,
        headings:
          active &&
          focus &&
          cloudHeadings(
            active,
            positions.get(active.id)!,
            z,
            cloudPart,
            this.text,
            this.narrow,
          ),
        net: netNames && {
          way: !!netNames.way,
          figures: explore >= 0.5,
          ...(lineStars?.size && { lineStars }),
          ...(netNames.way?.dense && {
            denseWay: {
              protectedFigures: netNames.way.dense.protectedFigures,
              opening: z + 1e-6 < netNames.way.dense.detailAt,
            },
          }),
        },
        unfolding,
        goal,
      },
      memory,
      this.text,
    );
    const frameFor = (given: BoardPlaced, frameItems: Item[]): Frame => {
      const byItem = new Map(frameItems.map((item) => [item.id, item]));
      const { large, small: usual } = symbolSizes(this.narrow);
      for (const item of frameItems) {
        const { id } = item;
        const { size } = grown.get(id)!;
        if (given.unfoldingSizes) item.size = given.unfoldingSizes.get(id)!;
        else if (!netNames) item.size = given.shrunk.get(id)?.[0] ?? size;
        else if (given.symbols.has(id))
          item.size =
            id === netNames.id
              ? mix(usual, large, morph)
              : netNames.members.has(id)
                ? usual
                : // On the way back into the sky they shrink to what they are there.
                  mix(size, usual, morph);
      }
      const { byId, shown } = this;
      const selection = prospective?.selection ?? this.selection;
      return {
        screen: this.screen,
        sky,
        institutions: byId,
        shown,
        lanes,
        // Showing something else moves it in place.
        camera: { ...camera },
        away: view.away,
        selection,
        active: !!active,
        focusing,
        light: this.journey.light,
        positions,
        items: frameItems,
        symbols: new Set([...given.symbols].map((id) => byItem.get(id)!)),
        ...(given.lineStarReservations && {
          lineStarReservations: given.lineStarReservations,
        }),
        labels: new Map(
          [...given.labels].map(([id, label]) => [byItem.get(id)!, label]),
        ),
        names: given.names,
        figures: given.figures,
        ...(given.headings && { headings: given.headings }),
        open,
        clear,
        morph,
      };
    };
    const baseline = placed.tangentBaseline;
    const frame = frameFor(
      placed,
      baseline ? items.map((item) => ({ ...item })) : items,
    );
    if (baseline) {
      const old = frameFor(
        baseline,
        items.map((item) => ({ ...item })),
      );
      if (!tangentFrameKeepsTargets(old, frame))
        return { frame: old, memory: baseline.memory };
    }
    const byItem = new Map(frame.items.map((item) => [item.id, item]));
    const compact =
      placed.compactCandidates &&
      chooseCompact(frame, placed.compactCandidates);
    if (compact)
      return {
        frame: {
          ...frame,
          labels: new Map([
            ...frame.labels,
            [byItem.get(compact.id)!, compact.label],
          ]),
          names: [...frame.names, compact.label],
        },
        memory: placed.memory,
      };
    // Resting, actually painted relation markers are generated from the
    // real finished Board and the same tap oracle as every other line.
    const markers =
      view.compactSky && active?.clouds
        ? cloudRelationFigures(frame, this.text)
        : [];
    if (markers.length)
      return {
        frame: {
          ...frame,
          figures: [...frame.figures, ...markers],
          names: [...frame.names, ...markers],
        },
        memory: placed.memory,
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
    // The last selection keeps its name while the sky still remembers sides.
    const left =
      zoom > (sky.sparse ? sky.zooms.sky : keepsSides)
        ? selection?.id
        : undefined;
    return items.map(({ id, x, y, alpha }) => {
      const { size, side } = grown.get(id)!;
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
        promised: side,
        sides: [sky.sides.get(id) ?? 2, ...sides],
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
      const opening = active.clouds?.opens.get(id);
      const deferredDense =
        active.way?.dense &&
        id !== active.id &&
        id !== active.way.dense.destination &&
        own &&
        z + 1e-6 < active.way.dense.detailAt;
      const nameReady =
        (!opening || z + 1e-6 >= opening.name) && !deferredDense;
      const signReady =
        (!opening || z + 1e-6 >= opening.sign) && !deferredDense;
      // Close enough, each has its room under its symbol, whatever else is there.
      const certain =
        morph === 1 &&
        (opening
          ? nameReady
          : own
            ? z >= active.roomy - 1e-6
            : z >= 1 && clear > 0.5);
      return {
        id,
        x,
        y,
        alpha,
        degree: sky.degree(id),
        role,
        size:
          alpha <= 0.2 || (stars && !own) || !signReady
            ? 0
            : role === "chosen"
              ? large
              : small,
        // Around a selection, only what one looks at is told.
        name:
          nameReady && alpha >= 0.5 && (!!role || morph <= 0.5 || clear >= 0.5),
        rows:
          beside !== undefined
            ? []
            : this.rowsAt(
                id,
                active.members.has(id)
                  ? active.figures.get(id)
                  : share && [share],
              ),
        first:
          beside ??
          (opening || (active.clouds && narrow && role === "chosen")
            ? 2
            : undefined),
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
        return outwardSides(x - focus.x, y - focus.y, this.narrow);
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
    lanes: ReadonlyMap<Line, number>,
  ): Open[] {
    const { screen } = this;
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
