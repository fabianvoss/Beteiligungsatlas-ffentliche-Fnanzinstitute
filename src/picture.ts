// The map as one picture with one camera. In the sky an institution always
// stands in the same place, and zooming enlarges it like a photo. Around a
// selection its place depends on the selection and the lines shown. Neither
// zooming nor moving the picture rearranges anything.
import type { Graph, Institution } from "./atlas.ts";
import {
  detail,
  isUpright,
  Journey,
  middleOf,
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
  type Scene,
  type Tappable,
} from "./touch.ts";
import {
  keepsSides,
  placeTexts,
  type Ground,
  type Memory,
  type Want,
  type WayOpening,
} from "./texts.ts";
import {
  acceptOpening,
  provesDeferredName,
  SavedWayOpenings,
  type AcceptedOpening,
  type OpeningIdentity,
} from "./way-opening.ts";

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
type FrameContext = Pick<
  Frame,
  "shown" | "selection" | "lanes" | "screen" | "sky"
>;
type Composed = {
  frame: Frame;
  memory: Memory;
  textBlockedOwn?: ReadonlyMap<string, ReadonlySet<string>>;
  deferrableOwn?: ReadonlySet<string>;
};
type PreparedWay = {
  selection: Selection;
  lanes: Frame["lanes"];
  accepted?: AcceptedOpening;
};
type View = {
  context?: FrameContext;
  wayOpening?: WayOpening;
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
    ...(active?.way?.destination ? [active.way.destination] : []),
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
  private acceptedWayOpening?: AcceptedOpening;
  private lastAcceptedWay?: AcceptedOpening;
  private readonly savedWayOpenings = new SavedWayOpenings();
  private measureGeneration = 0;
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
      this.measureGeneration++;
      this.acceptedWayOpening = undefined;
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
    if (width !== this.width || height !== this.height || foot !== this.foot) {
      this.acceptedWayOpening = undefined;
      if (width !== this.width || height !== this.height)
        this.viewOpening = undefined;
    }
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
    if (typeof aim !== "object" || aim.upright !== isUpright(this.screen))
      return journey.open(terrain);
    const identity = !this.held && this.openingIdentity;
    const replay =
      identity && this.savedWayOpenings.replay(aim, identity, detail(terrain));
    // A verified saved opening is its original canonical camera, not a fresh
    // choice of mode. All ordinary saved Places follow the unchanged path.
    journey.open(terrain, replay ? undefined : aim);
    if (replay) this.acceptedWayOpening = replay;
    const texts =
      aim.texts?.of === contentOf(this.active) ? aim.texts : undefined;
    this.settleTexts(texts);
    if (this.tween) this.tween.texts = texts;
  }

  /** Where the camera and the texts stand, to come back to it. */
  place(): Place {
    const { x, y, k } = this.journey.view;
    const place: Place = {
      x,
      y,
      zoom: k / this.sky.fit,
      upright: isUpright(this.screen),
      texts: { of: contentOf(this.active), ...this.memory },
    };
    const accepted = this.acceptedWayOpening;
    const identity =
      this.quiet &&
      !this.held &&
      accepted &&
      this.lastAcceptedWay === accepted &&
      this.openingIdentity;
    if (accepted && identity)
      this.savedWayOpenings.remember(place, accepted, identity);
    return place;
  }
  private get openingIdentity(): OpeningIdentity | undefined {
    const selection = this.active;
    if (!selection?.way?.destination) return;
    return {
      selection,
      screen: this.screen,
      recorded: this.shown.recorded,
      fit: this.sky.fit,
      measure: this.measureGeneration,
      content: contentOf(selection),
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
    const prepared =
      !known &&
      aim === "opening" &&
      this.width &&
      !this.held &&
      shown.focus &&
      shown.way?.destination
        ? this.prepareWayOpening(shown, {
            ...this.screen,
            foot: shown.way.foot,
          })
        : undefined;
    if (!known || (shown.way && shown.way.foot !== this.foot))
      this.acceptedWayOpening = prepared?.accepted;
    this.shown = shown;
    this.aim = aim;
    const { screen } = this;
    // A filter can take steps from an open way. All of what is left is shown.
    const shorter =
      aim === "here" &&
      !!shown.way &&
      !!this.active?.way &&
      wording(shown.way.lines) !== wording(this.active.way.lines);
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
    this.rebuild(undefined, prepared);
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
  /** A true user opening: the candidate context and camera stay local until
   * the original Board and (only if needed) one alternative have been tested. */
  private prepareWayOpening(shown: Shown, screen: Screen): PreparedWay {
    const { focus: id, way, own, recorded, foot = 0 } = shown;
    const selection = this.nets.around(
      { id: id!, own, foot, way: way!.lines, wayDestination: way!.destination },
      recorded,
      this.sky,
      screen,
    );
    const lanes = lanesOf(recorded, selection.lines);
    const prepared: PreparedWay = { selection, lanes };
    const destination = selection.way?.destination;
    if (
      !destination ||
      destination === id ||
      !selection.way?.sides.has(destination)
    )
      return prepared;
    const context: FrameContext = {
      shown,
      selection,
      lanes,
      screen,
      sky: this.sky,
    };
    const camera = detail({ ...this.terrain, net: selection, screen });
    const view: View = {
      context,
      camera,
      active: selection,
      away: false,
      focusing: 1,
      memory: nowhere,
    };
    const baseline = this.compose({
      ...view,
      wayOpening: { kind: "inspect", destination },
    });
    if (!baseline.textBlockedOwn?.size) return prepared;
    const mode: AcceptedOpening["mode"] = {
      kind: "symbols-first",
      destination,
      priorNamed: new Set(
        [...baseline.frame.labels.keys()].map((item) => item.id),
      ),
    };
    const alternative = this.compose({ ...view, wayOpening: mode });
    const deferred = acceptOpening(baseline, alternative, destination);
    if (!deferred) return prepared;
    if (deferred.length) {
      // Only a single demonstrably geometry-blocked name can be deferred by
      // this bounded correction. The actual pan center is part of the net's
      // extent, and zoom 2*k0 is within the existing Journey limit (>=2.4*k0).
      if (deferred.length !== 1) return prepared;
      const at = selection.net.get(deferred[0])!;
      const origin = this.sky.places.get(selection.id)!;
      const near = {
        x: origin.x + at.x / selection.k0,
        y: origin.y + at.y / selection.k0,
        k: selection.k0 * 2,
      };
      const close = this.compose({
        ...view,
        camera: near,
        away: true,
        memory: alternative.memory,
      });
      if (!provesDeferredName(baseline.frame, close.frame, deferred[0]))
        return prepared;
    }
    prepared.accepted = { camera, mode, memory: nowhere };
    return prepared;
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
  private rebuild(retainOrdinary?: Selection, prepared?: PreparedWay) {
    if (prepared) {
      this.selection = prepared.selection;
      this.memory = { ...this.memory, slots: new Map() };
      this.lanes = prepared.lanes;
      return;
    }
    this.select(retainOrdinary);
    if (retainOrdinary && this.selection === retainOrdinary) return;
    this.memory = { ...this.memory, slots: new Map() };
    const { shown, selection } = this;
    this.lanes = lanesOf(shown.recorded, selection?.lines);
  }
  private select(retainOrdinary?: Selection) {
    const { shown, selection } = this;
    const id = shown.focus ?? selection?.id;
    if (!id || !this.byId.has(id)) {
      this.selection = undefined;
      this.journey.choose();
      return;
    }
    const { recorded, foot = 0 } = shown;
    // The light of the last selection keeps the lines it had.
    const { own, way } = shown.focus ? shown : selection!;
    const left = !shown.focus;
    this.selection = this.nets.around(
      {
        id,
        own,
        foot,
        way: way?.lines,
        wayDestination: way?.destination,
        left,
      },
      recorded,
      this.sky,
      this.screen,
      retainOrdinary,
    );
  }

  private rowsAt(
    id: string,
    lines: readonly Line[] = [],
    context?: FrameContext,
  ): Row[] {
    return !lines.length && (context ? lone(id, context) : this.lone(id))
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
    this.acceptedWayOpening = undefined;
    this.tell(this.journey.zoom(this.terrain, factor, from, to));
    this.draw();
  }
  /** Zooms by a step of the wheel or a button, gliding there. */
  zoomBy(factor: number, on = this.mid) {
    if (!this.width) return;
    this.delayedCloud = undefined;
    this.viewOpening = undefined;
    this.acceptedWayOpening = undefined;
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
    const accepted = this.acceptedWayOpening;
    const atOpening =
      accepted &&
      !glide &&
      !moving &&
      this.active?.way?.destination === accepted.mode.destination &&
      journey.view.x === accepted.camera.x &&
      journey.view.y === accepted.camera.y &&
      journey.view.k === accepted.camera.k;
    const next = this.compose({
      ...(atOpening && { wayOpening: accepted.mode }),
      camera: journey.view,
      away: journey.away(terrain),
      active: this.active,
      focusing: journey.focusing,
      glide,
      compactSky: !moving && !this.held && !glide,
      memory: atOpening ? accepted.memory : this.memory,
      goal: {
        sides: this.coming?.sides,
        slots: this.tween?.texts?.slots,
      },
    });
    const { frame } = next;
    this.last = frame;
    this.lastAcceptedWay = atOpening ? accepted : undefined;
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
  private compose(view: View): Composed {
    const { camera, active, focusing, glide, memory, goal } = view;
    const context: FrameContext = view.context ?? {
      shown: this.shown,
      selection: this.selection,
      lanes: this.lanes,
      screen: this.screen,
      sky: this.sky,
    };
    const { screen, sky, shown, selection } = context;
    const { width, height, narrow } = screen;
    const mid = middleOf(screen);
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
            ? 2e6 + member * 1000 + sky.degree(id)
            : sky.degree(id) + (netNames ? told : 1) * 1000;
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
        if (item.id !== active.id && d < best && sky.degree(item.id) > 1)
          [hub, best] = [item, d];
      }
    }
    const shares = new Map<string, Line>();
    if (hub) {
      for (const line of shown.recorded) {
        const { source, target, value } = line;
        if (source !== hub.id && target !== hub.id) continue;
        const other = source === hub.id ? target : source;
        if (!value || other === active?.id || active?.members.has(other))
          continue;
        if (target === hub.id || !shares.has(other)) shares.set(other, line);
      }
      for (const item of items)
        if (item === hub) item.rank = Math.max(item.rank, 9e5);
        else if (shares.has(item.id)) item.rank = 8e5 + sky.degree(item.id);
    }
    // Those of the same rank stay in the order of their ids.
    items.sort((a, b) => b.rank - a.rank);

    const cloudPart = morph * (glide?.part ?? 1);
    const lanes = cloudLanes(active, context.lanes, cloudPart);
    const open = this.openLines(
      active,
      camera,
      positions,
      clear,
      morph,
      lanes,
      context,
    );
    const grown = sky.at(camera.k / sky.fit);
    const wants = netNames
      ? this.netWants(netNames, items, camera, standings, shares, context, hub)
      : this.skyWants(items, camera, grown, context);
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
              context,
            ),
            part: morph,
          }
        : undefined;
    const placed = placeTexts(
      wants,
      {
        screen,
        zoom: camera.k / sky.fit,
        nearSky: !active && !glide && camera.k / sky.fit >= sky.near * 0.999,
        compactSky: view.compactSky && !active && !glide,
        sparse: sky.sparse,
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
            narrow,
          ),
        net: netNames && { way: !!netNames.way, figures: explore >= 0.5 },
        unfolding,
        goal,
        wayOpening: view.wayOpening,
      },
      memory,
      this.text,
    );
    const byItem = new Map(items.map((item) => [item.id, item]));
    const { large, small: usual } = symbolSizes(narrow);
    for (const item of items) {
      const { id } = item;
      const { size } = grown.get(id)!;
      if (placed.unfoldingSizes) item.size = placed.unfoldingSizes.get(id)!;
      else if (!netNames) item.size = placed.shrunk.get(id)?.[0] ?? size;
      else if (placed.symbols.has(id))
        item.size =
          id === netNames.id
            ? mix(usual, large, morph)
            : netNames.members.has(id)
              ? usual
              : // On the way back into the sky they shrink to what they are there.
                mix(size, usual, morph);
    }
    const { byId } = this;
    const frame: Frame = {
      screen,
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
      items,
      symbols: new Set([...placed.symbols].map((id) => byItem.get(id)!)),
      labels: new Map(
        [...placed.labels].map(([id, label]) => [byItem.get(id)!, label]),
      ),
      names: placed.names,
      figures: placed.figures,
      ...(placed.headings && { headings: placed.headings }),
      open,
      clear,
      morph,
    };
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
    return {
      frame,
      memory: placed.memory,
      ...(placed.textBlockedOwn && { textBlockedOwn: placed.textBlockedOwn }),
      ...(placed.deferrableOwn && { deferrableOwn: placed.deferrableOwn }),
    };
  }

  /** Who asks for symbol and name in the open sky. */
  private skyWants(
    items: Item[],
    camera: Camera,
    grown: ReadonlyMap<string, Grown>,
    context: FrameContext,
  ): Want[] {
    const { sky, selection } = context;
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
        rows: this.rowsAt(id, [], context),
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
    context: FrameContext,
    hub?: Item,
  ): Want[] {
    const {
      sky,
      screen: { narrow },
    } = context;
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
      const nameReady = !opening || z + 1e-6 >= opening.name;
      const signReady = !opening || z + 1e-6 >= opening.sign;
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
                context,
              ),
        first:
          beside ??
          (opening || (active.clouds && narrow && role === "chosen")
            ? 2
            : undefined),
        promised: certain ? (beside ?? 2) : undefined,
        sides: this.sidesFor(active, item, focus!, morph, narrow),
      };
    });
  }

  /** On which sides of its symbol a name looks for room, the best first. */
  private sidesFor(
    active: Selection,
    { id, x, y }: Item,
    focus: Point,
    morph: number,
    narrow: boolean,
  ) {
    if (morph > 0.5 && !active.way?.sides.has(id)) {
      if (id === active.id) return active.sides;
      if (active.members.has(id)) {
        return outwardSides(x - focus.x, y - focus.y, narrow);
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
    context: FrameContext,
  ): Open[] {
    const { screen, shown, sky } = context;
    const found: Open[] = [];
    const add = (line: Line, own: boolean) => {
      const [from, to] = ends(line, { positions, lanes });
      if (visible(from, to, screen)) found.push({ line, own, from, to });
    };
    if (active) {
      if (morph > 0.5) for (const line of active.lines) add(line, true);
      if (morph > 0.9)
        for (const line of shown.recorded) {
          const { source, target } = line;
          if (isOwn(line, active)) continue;
          if (
            Math.max(clear.get(source)!, clear.get(target)!) > 0.5 ||
            // Between two neighbors a line can be opened from the start.
            (!shown.calculated &&
              active.members.has(source) &&
              active.members.has(target))
          )
            add(line, false);
        }
    } else if (sky.sparse || camera.k >= sky.fit * tellsLines)
      for (const line of shown.recorded) add(line, true);
    return found;
  }
}
