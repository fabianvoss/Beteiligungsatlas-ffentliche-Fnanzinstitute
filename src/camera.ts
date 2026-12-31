// Where the map looks, what stays under the finger meanwhile, and when a
// selection is left by zooming out or found again by zooming in.
import type { Camera } from "./frame.ts";
import type { OpenSky, Screen } from "./open-sky.ts";
import { clamp, gap, mix, smooth, type Point } from "./point.ts";
import type { Selection } from "./selection.ts";

/** What the camera has to know of the map, as of now. */
export type Terrain = Readonly<{
  sky: OpenSky;
  /** What is chosen, or was last. */
  net?: Selection;
  screen: Screen;
  /** The reader wants no movement: all is there at once. */
  calm: boolean;
  /** The institution one would hit there, in the last picture shown. */
  meant(p: Point): string | undefined;
}>;

/** What comes of it for the rest of the map. */
export type Told = {
  /** The selection was left, or found again. */
  focused?: { id: string | undefined };
  /** Institutions stand elsewhere all of a sudden, and are to glide there. */
  glides?: boolean;
};

/** Where everything stands on the screen, without what still glides there. */
export type Standing = {
  /** How far the net has left the sky for its place around the selection. */
  morph: number;
  /** The zoom of that net, and where the selection stands. */
  z: number;
  focus?: Point;
  stand: (id: string) => Point;
};

/**
 * How things are with the last selection.
 * - `held`: it is what one looks at.
 * - `leaving`: still so, but on the way out to the whole sky.
 * - `left`: by zooming. Only a faint light of it remains, and zooming in at it
 *   opens it again.
 * - `given up`: only the light remains, and zooming doesn't bring it back.
 */
type Hold = {
  is: "held" | "leaving" | "left" | "given up";
  /**
   * Where one zooms in, and whether that is at the selection. It is settled
   * once, until one zooms out again or, still in the sky, turns elsewhere.
   */
  aimed?: { at: Point; selection: boolean };
  /** The least zoom before that is settled, the greatest since. */
  turned: number;
};
/** An institution one zooms at, and how far off the fingers it may stand. */
type Grip = { id: string; within: number };

/** So much closer or further away it counts as zooming, not as a tremble. */
const tremble = 1.05;
/** Up to so many pixels away one still zooms at the same place. */
const reach = 70;

export const isUpright = ({ width, height }: Screen) => width <= height;
/** Where on the screen the camera looks. */
export const middleOf = ({ width, height, foot }: Screen): Point => ({
  x: width / 2,
  y: (height - foot) / 2,
});
/** From where one sees the whole sky. */
export const wholeSky = ({ middle, fit }: OpenSky): Camera => ({
  ...middle,
  k: fit,
});

/** How far the net has left the sky for its place around the selection. */
function morphAt(k: number, { fit, zooms: { sky, net } }: OpenSky) {
  return smooth(Math.log(k / fit / sky) / Math.log(net / sky));
}

/** Where everything stands on the screen for a camera, once it has got there. */
export function standing(
  { sky, screen, net }: Pick<Terrain, "sky" | "screen" | "net">,
  camera: Camera,
): Standing {
  const mid = middleOf(screen);
  const inSky = (id: string) => {
    const { x, y } = sky.places.get(id)!;
    return {
      x: (x - camera.x) * camera.k + mid.x,
      y: (y - camera.y) * camera.k + mid.y,
    };
  };
  if (!net) return { morph: 0, z: 0, stand: inSky };
  const morph = morphAt(camera.k, sky);
  const z = camera.k / net.k0;
  const focus = inSky(net.id);
  const stand = (id: string) => {
    const at = inSky(id);
    const to = net.net.get(id)!;
    return {
      x: mix(at.x, focus.x + to.x * z, morph),
      y: mix(at.y, focus.y + to.y * z, morph),
    };
  };
  return { morph, z, focus, stand: morph ? stand : inSky };
}

/** From where one sees a selection as it opens, or from another zoom. */
function detail({ sky, net }: Terrain, k = net!.opens): Camera {
  const { id, k0, way, clouds } = net!;
  const { x, y } = sky.places.get(id)!;
  const middle = way?.middle ?? clouds?.middle;
  if (!middle) return { x, y, k };
  // While it folds into the sky, its middle comes to the selection.
  const w = morphAt(k, sky) / k0;
  return { x: x + middle.x * w, y: y + middle.y * w, k };
}

/** The same prospective camera as the real opening. */
export const openingCamera = (terrain: Terrain) => detail(terrain);

function limit(k: number, { sky, net }: Terrain) {
  return clamp(
    k,
    sky.fit,
    Math.max(
      sky.fit * sky.closest,
      net ? net.k0 * Math.max(2.4, net.roomy * 1.2) : 0,
    ),
  );
}

/**
 * The open sky enlarged like a photo: what is under the finger stays there,
 * even where nothing is.
 */
function enlarged(
  camera: Camera,
  { sky, screen }: Terrain,
  k: number,
  out: boolean,
  from: Point,
  to: Point,
): Camera {
  const { spread } = sky;
  const mid = middleOf(screen);
  const home = wholeSky(sky);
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
      screen.width / 2,
      spread.left,
      spread.right,
    ),
    y: along(
      camera.y,
      from.y - mid.y,
      to.y - from.y,
      home.y,
      screen.height / 2,
      spread.top,
      spread.bottom,
    ),
    k,
  };
}

/** The camera on its way over the map, and what it holds on to. */
export class Journey {
  private camera: Camera = { x: 0, y: 0, k: 0 };
  private hold: Hold = { is: "held", turned: 0 };
  /** What a step of the wheel or a button has still left to zoom, and where. */
  private zooming?: { left: number; on: Point; then: number };
  /** What stays under the fingers while one zooms, and where they are. */
  private grip?: Grip & { at: Point; closer: boolean };
  private flight?: { from: Camera; to: Camera; start: number; time: number };
  private lit = 0;
  private around = 0;
  private untouchedOpening = false;
  // An explicit return may hit the zoom ceiling before its header is resized.
  // Keep the requested normalized zoom for that same selection until it fits.
  private returningZoom?: { id: string; zoom: number };
  // The legacy ordinary circle remains centered on the whole canvas when
  // the calculated view first adds its note to an untouched direct cloud.
  private coveredOrdinaryOpening?: string;

  get view(): Readonly<Camera> {
    return this.camera;
  }
  /** Whether a selection is what one looks at, not merely a light. */
  get active() {
    return this.hold.is === "held" || this.leaving;
  }
  /** On the way out to the whole sky, after which it is gone. */
  get leaving() {
    return this.hold.is === "leaving";
  }
  get flying() {
    return !!this.flight;
  }
  /** How bright the light of the last selection still is. */
  get light() {
    return this.lit;
  }
  /** 1 while the net stands around the selection, 0 once it is a mere light. */
  get focusing() {
    return this.around;
  }
  /** Whether the picture was moved or zoomed since it opened. */
  away(t: Terrain) {
    const { camera } = this;
    const to = this.chosen(t) ? detail(t) : wholeSky(t.sky);
    return (
      Math.abs(Math.log(camera.k / to.k)) > 0.05 ||
      Math.hypot(camera.x - to.x, camera.y - to.y) * camera.k > 24
    );
  }

  /* The page chooses */

  /** Something else is chosen, or nothing is left of what was. */
  choose() {
    this.returningZoom = undefined;
    this.hold = { ...this.hold, is: "held" };
  }
  /** The selection is closed: zooming won't find it again. */
  giveUp() {
    this.returningZoom = undefined;
    this.hold = { ...this.hold, is: "given up" };
  }
  /** Is there at once: at a place, or where it all opens. */
  open(t: Terrain, at?: Point & { zoom: number }) {
    this.untouchedOpening = !at;
    this.returningZoom = undefined;
    this.coveredOrdinaryOpening = undefined;
    this.flight = this.grip = this.zooming = undefined;
    if (at) {
      const { x, y, zoom } = at;
      const requested = zoom * t.sky.fit;
      const k = limit(requested, t);
      this.camera = { x, y, k };
      const net = this.chosen(t);
      if (net && k < requested) this.returningZoom = { id: net.id, zoom };
    } else this.camera = this.chosen(t) ? detail(t) : wholeSky(t.sky);
    this.aimAnew(t);
  }
  /** Flies out to the whole sky. A selection folds back into it on the way. */
  flyHome(t: Terrain, now: number) {
    this.returningZoom = undefined;
    if (this.chosen(t)) this.hold = { ...this.hold, is: "leaving" };
    this.zooming = this.grip = undefined;
    const to = wholeSky(t.sky);
    this.aimAnew(t, to.k);
    const time = t.calm ? 1 : 1100;
    this.flight = { from: this.camera, to, start: now, time };
  }

  /* The screen changes */

  /** What stands still doesn't move when less or more below it is covered. */
  covered(before: Screen, after: Screen) {
    const { camera } = this;
    if (camera.k)
      camera.y += (middleOf(after).y - middleOf(before).y) / camera.k;
  }
  /** Exact, untouched ordinary opening before a calculated view covers room.
   * Never infer this from a near-enough camera after somebody moved it. */
  ordinaryOpeningAt(t: Terrain, at = this.camera) {
    const net = this.chosen(t);
    if (
      !this.untouchedOpening ||
      !net ||
      net.clouds ||
      net.way ||
      this.flying ||
      this.leaving ||
      this.grip ||
      this.zooming
    )
      return false;
    return this.atOpening(this.untouchedDetail(t), at);
  }
  private untouchedDetail(t: Terrain) {
    const camera = detail(t);
    if (
      t.net &&
      t.net.id === this.coveredOrdinaryOpening &&
      !t.net.clouds &&
      !t.net.way
    )
      camera.y +=
        (middleOf(t.screen).y - middleOf({ ...t.screen, foot: 0 }).y) /
        camera.k;
    return camera;
  }
  private atOpening(was: Camera, at: Camera) {
    return !(
      Math.abs(Math.log(at.k / was.k)) > 1e-8 ||
      Math.hypot(at.x - was.x, at.y - was.y) * at.k > 1e-6
    );
  }
  /** The measured opening may change between an ordinary circle and clouds
   * after the preview takes just a few pixels. Re-open only a still-exact
   * opening of this same institution, never someone's moved/held camera or
   * an open way. An explicit saved return place is not such a reflow. */
  canReopenCloud(before: Terrain, after: Terrain, at = this.camera) {
    const old = this.chosen(before),
      next = this.chosen(after);
    if (
      !this.untouchedOpening ||
      !old ||
      !next ||
      old.id !== next.id ||
      old.way ||
      next.way ||
      (!old.clouds && !next.clouds) ||
      this.flying ||
      this.leaving ||
      this.grip ||
      this.zooming
    )
      return false;
    const was = this.untouchedDetail(before),
      now = detail(after);
    if (was.x === now.x && was.y === now.y && was.k === now.k) return false;
    return this.atOpening(was, at);
  }
  reopenCloud(
    before: Terrain,
    after: Terrain,
    at = this.camera,
    keepOrdinaryCover = false,
  ) {
    if (!this.canReopenCloud(before, after, at)) return false;
    const covered =
      keepOrdinaryCover &&
      !!before.net?.clouds &&
      !after.net?.clouds &&
      !before.screen.foot &&
      !!after.screen.foot &&
      before.screen.width === after.screen.width &&
      before.screen.height === after.screen.height;
    this.open(after);
    if (covered) {
      this.covered(before.screen, after.screen);
      this.coveredOrdinaryOpening = after.net!.id;
    }
    return true;
  }
  /**
   * The screen has another size, and its upper edge is so much higher on the
   * page. Tells whether one still looks at the same, or all opened anew.
   */
  resized(
    before: Terrain,
    after: Terrain,
    raised = 0,
    allowCloudReopen = true,
  ) {
    if (allowCloudReopen && this.reopenCloud(before, after)) return false;
    // A way is arranged anew for the screen, so it opens anew as well.
    const anew =
      !!this.chosen(before)?.way && !this.flying && !this.away(before);
    if (anew || isUpright(before.screen) !== isUpright(after.screen)) {
      // Rotation ends the flight. Its selection was already closed by the page.
      if (this.leaving) this.leave(after);
      this.open(after);
      return false;
    }
    const by = after.sky.fit / before.sky.fit;
    // Before the first frame, the flight may still start at this camera.
    // Keep that start intact until it is scaled separately below.
    const previous = this.camera;
    // A saved place measures its zoom from the whole sky. Recover that
    // normalized zoom before applying the new fit, just as open() does.
    // Multiplying by the ratio first can lose one bit on a return to the
    // same fit, exchanging a measured cloud marker for a different target.
    // A flight still scales its current camera and its start together.
    let k = this.flight
      ? previous.k * by
      : before.sky.fit === after.sky.fit
        ? previous.k
        : (previous.k / before.sky.fit) * after.sky.fit;
    const saved = this.returningZoom;
    if (saved) {
      if (
        this.chosen(before)?.id === saved.id &&
        this.chosen(after)?.id === saved.id
      ) {
        const requested = saved.zoom * after.sky.fit;
        k = limit(requested, after);
        this.aimAnew(after, k);
        if (k >= requested) this.returningZoom = undefined;
      } else this.returningZoom = undefined;
    }
    const camera = (this.camera = { ...previous, k });
    const home = wholeSky(after.sky);
    if (this.flight) {
      const { from } = this.flight;
      this.flight = {
        ...this.flight,
        from: { ...from, k: from.k * by },
        to: home,
      };
    } else if (raised && this.grip && !this.chosen(after)) {
      // Left by zooming, the selection takes a line of the head with it. What
      // is under the finger stays there all the same.
      const from = middleOf(before.screen),
        to = middleOf(after.screen);
      const at = this.grip.at;
      const along = (axis: "x" | "y", half: number, raised = 0) => {
        const free = Math.max(
          half * (1 / home.k - 1 / camera.k),
          Math.abs(camera[axis] - home[axis]),
        );
        const next =
          camera[axis] +
          ((at[axis] - from[axis]) * by - (at[axis] + raised - to[axis])) /
            camera.k;
        return clamp(next, home[axis] - free, home[axis] + free);
      };
      camera.x = along("x", after.screen.width / 2);
      camera.y = along("y", after.screen.height / 2, raised);
      this.grip = { ...this.grip, at: { x: at.x, y: at.y + raised } };
    }
    return true;
  }

  /* The reader moves it */

  /** Zooms while what is at `from` comes to `to`. */
  zoom(t: Terrain, factor: number, from: Point, to = from): Told {
    this.zooming = undefined;
    // Dragged, something else can lie under the fingers.
    if (factor === 1) this.grip = undefined;
    return this.bring(t, factor, from, to);
  }
  /** Zooms by a step of the wheel or a button, gliding there. */
  glide(t: Terrain, factor: number, on: Point, now: number): Told {
    if (factor !== 1) this.returningZoom = undefined;
    const { zooming } = this;
    const step = Math.log(factor);
    // A trackpad already comes in small steps.
    if (t.calm || (!zooming && Math.abs(step) < Math.log(tremble)))
      return this.zoom(t, factor, on);
    const left = zooming && zooming.left * step > 0 ? zooming.left : 0;
    this.zooming = { left: left + step, on, then: zooming?.then ?? now };
    return {};
  }

  /* From picture to picture */

  /** Goes on to where it is at this time. */
  step(
    t: Terrain,
    now: number,
    /** How much of a fade passes since the last picture. */
    part: number,
    /** Whether institutions still glide to where they stand. */
    gliding: boolean,
  ): Told & {
    /** It is not there yet. */
    moving: boolean;
    /** It just ended its flight. */
    landed: boolean;
  } {
    const { flying } = this;
    const zoomed = this.approach(t, now);
    let moving = !!zoomed || this.travel(now);
    const landed = flying && !moving;
    const told = { ...zoomed };
    const { camera } = this;
    const { sky, net } = t;

    // Zoomed out, the focus is left and nothing is selected any more.
    if (this.chosen(t) && !gliding && camera.k < sky.fit * sky.zooms.left) {
      if (!this.leaving) told.focused = { id: undefined };
      this.leave(t);
    }
    const ease = (from: number, to: number) => {
      if (from === to) return to;
      moving = true;
      return t.calm ? to : from + clamp(to - from, -part / 3, part / 3);
    };
    // The light goes out once one zooms in elsewhere, or looks elsewhere after
    // giving the selection up.
    this.lit = net ? ease(this.lit, this.isElsewhere(t, net) ? 0 : 1) : 0;
    this.around = ease(
      this.around,
      this.chosen(t) ? morphAt(camera.k, sky) : 0,
    );
    return { ...told, moving, landed };
  }
  private isElsewhere({ sky, screen }: Terrain, { id }: Selection) {
    const { is, aimed } = this.hold;
    if (is === "left") return aimed?.selection === false;
    if (is !== "given up" || this.camera.k <= sky.fit * 2) return false;
    const at = standing({ sky, screen }, this.camera).stand(id);
    const { width, height } = screen;
    return gap(at, middleOf(screen)) > Math.min(width, height) * 0.45;
  }
  /** Zooms on by what the last step of the wheel has left. */
  private approach(t: Terrain, now: number) {
    const { zooming } = this;
    if (!zooming) return;
    const { left, on, then } = zooming;
    const part = left * (1 - Math.exp(-Math.max(0, now - then) / 90));
    const done = Math.abs(left - part) < 0.003;
    this.zooming = done ? undefined : { left: left - part, on, then: now };
    return this.bring(t, Math.exp(done ? left : part), on, on);
  }
  /** Moves on along its flight. */
  private travel(now: number) {
    if (!this.flight) return false;
    const { from, to, start, time } = this.flight;
    if (now - start >= time) {
      this.camera = to;
      this.flight = undefined;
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

  private chosen({ net }: Terrain) {
    return this.active ? net : undefined;
  }
  private standing(t: Terrain, camera = this.camera) {
    return standing({ ...t, net: this.chosen(t) }, camera);
  }

  private bring(t: Terrain, factor: number, from: Point, to: Point): Told {
    if (factor !== 1 || from.x !== to.x || from.y !== to.y) {
      this.untouchedOpening = false;
      this.returningZoom = undefined;
    }
    const { camera } = this;
    const { sky } = t;
    const active = this.chosen(t);
    const before = this.standing(t);
    let told: Told = {};
    if (this.leaving) {
      // Stopped on the way out: the selection is gone all the same.
      this.leave(t);
      told.glides = true;
    }
    const k = limit(camera.k * factor, t);
    told = { ...told, ...this.settle(t, k, from) };
    this.flight = undefined;
    const now = this.chosen(t);
    if (!active && !now) {
      // The place under the fingers stays, not the institution aimed at there.
      // It moves away from them with all the rest, and is still the one meant.
      const closer = k > camera.k;
      const { id, within } = this.gripped(t, from, closer, before.stand);
      this.grip = { id, within: within * (k / camera.k), at: to, closer };
      this.camera = enlarged(camera, t, k, factor < 1, from, to);
      return told;
    }
    const mid = middleOf(t.screen);
    let x = camera.x + (from.x - mid.x) / camera.k - (to.x - mid.x) / k;
    let y = camera.y + (from.y - mid.y) / camera.k - (to.y - mid.y) / k;
    if (k !== camera.k || active !== now) {
      // What is under the finger stays there while the net around a selection
      // folds into the sky or comes back out of it, as told by one institution.
      const closer = k > camera.k;
      // Stopped on the way out, the selection stays where it is as well.
      const own = now ?? (closer ? undefined : active);
      const { id, within } =
        own && (!closer || this.hold.aimed?.selection)
          ? { id: own.id, within: reach }
          : this.gripped(t, from, closer, before.stand);
      this.grip = { id, within, at: to, closer };
      const a = before.stand(id),
        b = this.standing(t, { x, y, k }).stand(id);
      x += (b.x - to.x) / k - (a.x - from.x) / camera.k;
      y += (b.y - to.y) / k - (a.y - from.y) / camera.k;
    }
    this.camera = { x, y, k };
    if (!now) return told;
    const { opens, way, extent } = now;
    const pull = (target: Point, t: number) => {
      x = mix(x, target.x, clamp(t));
      y = mix(y, target.y, clamp(t));
    };
    /** How much of the way from one zoom to another this is. */
    const part = (start: number, end: number) =>
      Math.log(k / start) / (Math.log(end / start) || 1);
    if (k < camera.k) {
      // Zooming out first ends with the whole way in the middle.
      if (way && k >= opens) pull(detail(t, k), part(camera.k, opens));
      else {
        // Then with the whole sky, but not before the net folds back into it.
        const start = Math.min(camera.k, sky.fit * sky.zooms.net);
        if (k < start) pull(sky.middle, part(start, sky.fit));
      }
    }
    // Zooming in on the selection brings all of it back into the picture.
    else if (this.hold.aimed?.selection && k > camera.k && camera.k < opens)
      pull(detail(t, k), part(camera.k, opens));
    const { left, right, top, bottom } = extent;
    this.camera = { x: clamp(x, left, right), y: clamp(y, top, bottom), k };
    return told;
  }

  /* Leaving the selection and finding it again */

  /**
   * Once the institutions stand in the sky, zooming in either opens the last
   * selection again or leaves it, depending on where one zooms in.
   */
  private settle(t: Terrain, k: number, on: Point): Told {
    const { sky, net } = t;
    const { is, aimed, turned } = this.hold;
    if (!net || is === "given up") return {};
    const left = is === "left";
    const zoom = k / sky.fit;
    const inSky = (zoom: number) => morphAt(zoom * sky.fit, sky) < 0.5;
    const out = zoom < (aimed ? turned / tremble : turned);
    // Still in the sky, one may turn to another place. Close by, a selection
    // that one has left stays left.
    const anew = aimed && inSky(zoom) && gap(on, aimed.at) > reach;
    if (anew || (out && (!aimed || !left || inSky(zoom)))) {
      this.aimAnew(t, k);
      return {};
    }
    if (aimed) {
      this.hold = { is, aimed, turned: Math.max(turned, zoom) };
      return {};
    }
    if (zoom <= turned * tremble) return {};
    // Further out they stand too close to tell which one is meant.
    if (left && zoom <= sky.zooms.sky) return {};
    const selection = this.isAt(t, net, on);
    this.hold = { is, aimed: { at: on, selection }, turned: zoom };
    if (selection && left) {
      this.hold.is = "held";
      return { focused: { id: net.id } };
    }
    if (!selection && !left && inSky(turned)) {
      // Everything glides into the sky.
      this.leave(t);
      this.hold.aimed = { at: on, selection };
      return { focused: { id: undefined }, glides: true };
    }
    return {};
  }
  private aimAnew({ sky }: Terrain, k = this.camera.k) {
    this.hold = { is: this.hold.is, turned: k / sky.fit };
  }
  /** Only a light of the selection remains, until one zooms in at it. */
  private leave(t: Terrain) {
    this.returningZoom = undefined;
    this.hold.is = "left";
    this.aimAnew(t);
  }
  /**
   * Whether a point of the screen is at the selection. Another one that hardly
   * stands apart from it cannot be told from it.
   */
  private isAt(t: Terrain, { id }: Selection, on: Point) {
    const { stand } = this.standing(t);
    const grip = this.gripped(t, on, true, stand);
    if (grip.id === id) return gap(stand(id), on) < grip.within;
    // A finger is less exact than a mouse.
    const apart = t.screen.narrow ? 30 : 16;
    return gap(stand(id), on) < reach && gap(stand(id), stand(grip.id)) < apart;
  }
  /**
   * The institution at a point of the screen: the one that would be hit there,
   * or else the closest. It stays the same one while the fingers stay and don't
   * turn back, though others may come closer. Otherwise the picture would slip
   * away, or something else open than what one aimed at.
   */
  private gripped(
    { sky, meant }: Terrain,
    on: Point,
    closer: boolean,
    stand: Standing["stand"],
  ): Grip {
    const { grip } = this;
    const far = (id: string) => gap(stand(id), on);
    if (
      grip?.closer === closer &&
      gap(grip.at, on) < 10 &&
      far(grip.id) < grip.within
    )
      return grip;
    const id = meant(on);
    // Its name can stand well beside it, and further so from close up.
    if (id !== undefined) return { id, within: Math.max(reach, 2 * far(id)) };
    let best = Infinity,
      closest = "";
    for (const id of sky.places.keys()) {
      const d = far(id);
      // Of two just as close, always the same one.
      if (d < best || (d === best && id < closest)) [best, closest] = [d, id];
    }
    return { id: closest, within: reach };
  }
}
