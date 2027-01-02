import { qualifyDissolveGrid } from "./dissolve-grid.ts";
import { spots } from "../src/closeup.ts";
import type { Measure, Grown } from "../src/open-sky.ts";
import type { Want } from "../src/texts.ts";
import type { Camera, Item } from "../src/frame.ts";
import {
  releasedFocusCases,
  releasedNameQualification,
  releasedNameSpace,
  protectedNameSlots,
} from "./released-name-space.ts";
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
import { seatDirection } from "../src/seat-anchor.ts";
import { Picture, type Scene } from "../src/picture.ts";
import { hubDegree, fullSize, symbolSizes } from "../src/sizes.ts";
import { loneNote } from "../src/frame.ts";
import { closestLimit } from "./closeup-policy.ts";
import {
  physicalBinding,
  type PhysicalBody,
  type BindingPair,
} from "./synthetic-closeup-bound.ts";
import { center, gap, square, type Point, type Rect } from "../src/point.ts";
import { within } from "../src/way-layout.ts";
import { ends, type Frame } from "../src/frame.ts";
import { cloudOpeningErrors, cloudWitnesses } from "./cloud-net-proof.ts";
import { figureText, wayDestination, type Line } from "../src/lines.ts";
import { foreignStations, visibleLength, type Stroke } from "./physical-way.ts";
import { loadSprites } from "../src/sprites.tsx";
import { grown, plain } from "./graphs.ts";
import {
  matchesNet,
  matchesSteps,
  type NetIdentity,
  type WayIdentity,
} from "./representative-identity.ts";
import { measureClosest } from "./closeup-native.ts";
import { completeMapName } from "./selected-name.ts";
import { closeupWitnesses, type CloseupWitness } from "./closeup-witness.ts";
import type { GestureObservation } from "./representative-gestures.ts";
import {
  compositedStrokePixels,
  observeNet,
  paintedCloudMembers,
  watchNet,
} from "./net-observation.ts";
import { openingSpace } from "./net-opening-space.ts";
import { reachability, type NetObservation } from "./net-reachability.ts";
import {
  auditNamedWay,
  deferredEndpointControl,
  deferredWayMember,
} from "./named-way-audit.ts";
import {
  anchorQualification,
  integerAnchorQualification,
  occludedAnchorQualification,
  stableCenterAnchor,
  type IntegerAnchorQualification,
  type AnchorQualification,
  type AnchorWitness,
} from "./anchor-proof.ts";
import {
  compactOpening,
  geometryOf,
  openingWay,
  visitWay,
  wayDetailShortage,
} from "./way-observation.ts";

export type View = "direct" | "influence" | "assets";
/** Every so many-th institution, dealt out to so many parts, and which part this is. */
export type Part = { every: number; parts: number; part: number };
export type Survey = {
  width: number;
  height: number;
  /** So many institutions, by copies of the recorded ones. */
  count?: number;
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

async function open({ width, height, count }: Survey) {
  await document.fonts.load("500 12px Plex");
  await document.fonts.load("400 11px Plex");
  const full = count ? grown(plain(atlas.graph), count) : atlas.graph;
  const seat = count ? undefined : seatDirection;
  const recorded = recordedLines(full);
  const [below, above] = [0, 1].map(() => document.createElement("canvas"));
  let scene!: Scene;
  const picture = new Picture(
    below,
    above,
    full,
    {
      moving() {},
      rest: (next) => (scene = next),
      focused: (id) => zoomed(id),
    },
    seat,
  );
  /** What the page does when zooming leaves the selection or finds it again. */
  let zoomed: (id?: string) => void = () => {};
  const sprites = await loadSprites();
  rest(() => {
    picture.show({ recorded, own: [] }, "home");
    picture.resize(width, height, 1);
    picture.dress(sprites);
  });
  const short = new Map(full.institutions.map((n) => [n.id, n.short]));

  /** Match the camera of the app when it switches from its immediate view. */
  function beforeCalculatedView(id: string, view: View, foot: number) {
    const direct = recorded.filter((l) => touches(l, id));
    rest(() =>
      picture.show(
        { recorded, focus: id, own: direct, calculated: false, foot: 0 },
        "home",
      ),
    );
    if (view === "assets") {
      const influence = calculatedLines(sightNets(id)!.influence.net).filter(
        (l) => touches(l, id),
      );
      rest(() =>
        picture.show(
          { recorded, focus: id, own: influence, calculated: true, foot },
          "here",
        ),
      );
    }
  }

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

  /** Opt-in named risks: real per-ID observations even on a legacy opening. */
  async function strictWayAudit(
    openPath: () => void,
    leavePath: () => void,
    identity: Parameters<typeof auditNamedWay>[3],
    requiredNearMembers: readonly string[] = [],
  ) {
    let paint = watchNet(below, above, sprites, () =>
      rest(() => picture.draw()),
    );
    const current = () => ({
      frame: (picture as unknown as { last: Frame }).last,
      paint,
      picture,
      scene,
    });
    return auditNamedWay(
      current,
      (factor, from, to) => {
        paint = watchNet(below, above, sprites, () =>
          rest(() => picture.move(factor, from, to)),
        );
      },
      () => {
        rest(leavePath);
        paint = watchNet(below, above, sprites, () => rest(openPath));
      },
      identity,
      requiredNearMembers,
    );
  }

  /** What covers something else, is cut off or cannot be opened. */
  function flaws(foot = 0, lineHits = true) {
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
    for (const { line, box, own } of lineHits ? lines : []) {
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

  /** Targeted diagnostic: actual zoom and bounded pan, no saved-place teleport. */
  function namedClosest(ids: string[], allowEdgePan = false) {
    const poses: Record<string, CloseupWitness[]> = {};
    const passes: string[] = [];
    const sky = { recorded, own: [] };
    const mid = { x: width / 2, y: height / 2 };
    for (const id of ids) {
      const records: CloseupWitness[] = [];
      poses[id] = records;
      rest(() => picture.show(sky, "home"));
      const frame = () => (picture as unknown as { last: Frame }).last;
      const initial = [...frame().sky.places].map(([key, p]) => [
        key,
        { ...p },
      ]);
      const start = picture.look(id);
      if (!start) throw Error("missing diagnostic target " + id);
      // Actual opening position supplies the pinch anchor.
      for (let i = 0; i < 20; i++) {
        const p = picture.look(id)!;
        const before = picture.place().zoom;
        rest(() =>
          picture.move(2, {
            x: Math.max(12, Math.min(width - 12, p.x)),
            y: Math.max(12, Math.min(height - 12, p.y)),
          }),
        );
        if (picture.place().zoom === before) break;
      }
      const observe = (label: string) => {
        const paint = watchNet(below, above, sprites, () =>
          rest(() => picture.draw()),
        );
        const observed = observeNet(picture, scene, paint, [], [id], label);
        const member = observed.members[0];
        const place = scene.institutions.find((n) => n.id === id);
        const p = picture.look(id);
        const fullName =
          !!member?.name && completeMapName(member.name, short.get(id)!);
        const f = frame();
        const world = f.sky.places.get(id)!;
        const projected = {
          x: (world.x - f.camera.x) * f.camera.k + mid.x,
          y: (world.y - f.camera.y) * f.camera.k + mid.y,
        };
        const stable =
          !f.active &&
          f.morph === 0 &&
          !!p &&
          gap(p, projected) < 1e-6 &&
          same(initial, [...f.sky.places]);
        records.push({
          label,
          stable,
          camera: picture.place(),
          p,
          member,
          fullName,
          place,
          nearby: p
            ? scene.institutions
                .filter((n) => n.id !== id && gap(p, n) < 160)
                .map((n) => ({
                  id: n.id,
                  x: n.x,
                  y: n.y,
                  name: n.name,
                  symbol: n.symbol,
                  size: n.size,
                }))
            : [],
        });
        return closeupWitnesses(id, short.get(id)!, records);
      };
      let success = observe("max zoom around original position");
      const offsets: [number, number][] = [
        [0, 0],
        [-60, 0],
        [60, 0],
        [0, -60],
        [0, 60],
        [-90, -65],
        [90, 65],
        [-90, 65],
        [90, -65],
      ];
      // Synthetic overflow must prove every identity; an alternate name side
      // at a real viewport edge can keep the whole symbol clear. The same
      // strict observation still applies, not an exception for diagonal names.
      if (allowEdgePan)
        offsets.push(
          [width / 2 - 35, 0],
          [-width / 2 + 35, 0],
          [0, height / 2 - 50],
          [0, -height / 2 + 50],
          [width / 2 - 35, height / 2 - 50],
          [width / 2 - 35, -height / 2 + 50],
        );
      for (const [ox, oy] of offsets) {
        if (success) break;
        for (let i = 0; i < 12; i++) {
          const p = picture.look(id);
          if (!p) throw Error("position lost " + id);
          const dx = Math.max(
            24 - width,
            Math.min(width - 24, mid.x + ox - p.x),
          );
          const dy = Math.max(
            24 - height,
            Math.min(height - 24, mid.y + oy - p.y),
          );
          if (Math.hypot(dx, dy) < 1) break;
          rest(() =>
            picture.move(
              1,
              { x: mid.x - dx / 2, y: mid.y - dy / 2 },
              { x: mid.x + dx / 2, y: mid.y + dy / 2 },
            ),
          );
        }
        success = observe("bounded pan " + ox + "," + oy);
      }
      if (success) passes.push(id);
    }
    return { graphCount: full.institutions.length, passes, poses };
  }

  return {
    ids: full.institutions.map((n) => n.id),
    /** The institutions that one part of a check looks at. */
    some: ({ every, parts, part }: Part) =>
      full.institutions
        .map((n) => n.id)
        .filter((_, i) => i % (every * parts) === every * part),
    /** Every net of these institutions in a view. */
    nets(ids: string[], view: View, expected?: NetIdentity) {
      if (expected && ids.length !== 1)
        throw Error("Expected one selected net");
      const found: string[] = [];
      for (const id of ids) {
        const sight = view === "direct" ? undefined : sightNets(id)?.[view];
        if (view !== "direct" && !sight) {
          if (expected) found.push(`Missing selected net: ${view}/${id}`);
          continue;
        }
        const own = (sight ? calculatedLines(sight.net) : recorded).filter(
          (l) => l.source === id || l.target === id,
        );
        const foot = sight && width <= 760 ? 28 : 0;
        const calculated = !!sight;
        const shown = { recorded, focus: id, own, calculated, foot };
        rest(() => picture.show(shown, "home"));
        const at = `${short.get(id)}, ${view}: `;
        found.push(...flaws(foot).map((flaw) => at + flaw));
        const places = new Map(scene.institutions.map((n) => [n.id, n]));
        const members = new Set(own.flatMap((l) => [l.source, l.target]));
        members.add(id);
        if (
          expected &&
          !matchesNet(
            own.map((l) => l.id),
            [...members],
            expected,
          )
        )
          found.push(at + "selected net identity differs");
        let without = 0;
        for (const member of members) {
          const place = places.get(member);
          if (!place) {
            found.push(at + short.get(member) + " fehlt");
            continue;
          }
          const { x, y, name } = place;
          if (!name) without++;
          if (x < 12 || y < 12 || x > width - 12 || y > height - foot - 12)
            found.push(at + short.get(member) + " steht am Rand");
          const hit = picture.hit({ x, y });
          if (!hit || !("institution" in hit) || hit.institution !== member)
            found.push(at + short.get(member) + " ist nicht zu treffen");
        }
        if (!places.get(id)?.name) found.push(at + "ohne eigenen Namen");
        // With more, a line below says that some names are missing.
        if (without && members.size <= 9)
          found.push(at + without + " von " + members.size + " ohne Namen");
        const open = new Set(scene.lines.map((l) => l.line));
        for (const line of own)
          if (!open.has(line)) found.push(at + line.name + " fehlt");
      }
      return found;
    },
    /** A star cloud advertises details individually, not every control at opening. */
    cloudNetReachability(
      id: string,
      view: View,
      expected: NetIdentity,
      viaDirect = false,
    ) {
      const sight = view === "direct" ? undefined : sightNets(id)?.[view];
      if (view !== "direct" && !sight) return undefined;
      const own = (sight ? calculatedLines(sight.net) : recorded).filter((l) =>
        touches(l, id),
      );
      const ids = [
        ...new Set([id, ...own.flatMap((l) => [l.source, l.target])]),
      ];
      const shown = {
        recorded,
        focus: id,
        own,
        calculated: !!sight,
        foot: sight && width <= 760 ? 28 : 0,
      };
      const frame = () => (picture as unknown as { last: Frame }).last;
      if (viaDirect && sight) beforeCalculatedView(id, view, shown.foot);
      let paint = watchNet(below, above, sprites, () =>
        rest(() => picture.show(shown, viaDirect && sight ? "here" : "home")),
      );
      const first = frame();
      if (!first.selection?.clouds) return undefined;
      if (
        !matchesNet(
          own.map((l) => l.id),
          ids,
          expected,
        )
      )
        throw Error("Selected cloud identity differs");
      const wanted = {
        members: ids.map((id) => ({ id, name: short.get(id)! })),
        lines: own.map((l) => ({
          id: l.id,
          quote: l.value ? figureText(l) : undefined,
        })),
      };
      const ground = {
        left: 0,
        top: 0,
        right: width,
        bottom: height - shown.foot,
      };
      const inside = (p: Point) =>
        p.x >= 0 && p.x < width && p.y >= 0 && p.y < ground.bottom;
      const key = (p: Point) => [p.x, p.y].map((n) => n.toFixed(3)).join();
      const rounded = (p: Point) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
      });
      const places = new Map(scene.institutions.map((p) => [p.id, p]));
      const stationHit = (id: string, at: Point) => {
        const h = inside(at) && picture.hit(at);
        return !!h && "institution" in h && h.institution === id;
      };
      const erased = [
        ...first.labels.values(),
        ...first.figures,
        ...(first.headings ?? []).filter((h) =>
          paint.words.some((w) => w.text === h.text),
        ),
        ...scene.institutions.flatMap((p) => {
          const tiles = paint.marks.get(key(p));
          return tiles?.length
            ? [square(p, Math.max(...tiles.map((t) => (t.diameter ?? 0) / 2)))]
            : [];
        }),
      ];
      const painted = paintedCloudMembers(
        scene.institutions,
        first.institutions,
        paint.marks,
      );
      const opening = {
        members: ids.flatMap((id) => {
          const p = places.get(id);
          if (!p) return [];
          return [
            {
              id,
              symbol: p.symbol,
              painted: inside(p) && painted.has(id),
              exact: stationHit(id, p),
              rounded: stationHit(id, rounded(p)),
            },
          ];
        }),
        lines: own.map((l) => {
          const [from, to] = ends(l, first);
          const matches = paint.strokes.filter(
            (s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6,
          );
          const stroke = matches.length === 1 ? matches[0] : undefined;
          const dash = stroke?.dash ?? [];
          const expectedDash =
            l.style === "computed"
              ? [6, 4]
              : l.style === "unproven"
                ? [1, 4]
                : [];
          const residual = stroke ? visibleLength(stroke, ground, erased) : 0;
          const paintedPixels =
            stroke && residual < 1 && dash.join(",") === expectedDash.join(",")
              ? compositedStrokePixels(
                  below,
                  above,
                  sprites,
                  stroke,
                  { width, height, foot: shown.foot },
                  () => rest(() => picture.draw()),
                )
              : undefined;
          return {
            id: l.id,
            painted: !!stroke,
            residual,
            paintedPixels,
            dash,
            expectedDash,
          };
        }),
      };
      const errors = [
        ...flaws(shown.foot),
        ...cloudOpeningErrors(wanted, opening),
      ];
      for (const id of ids) {
        const p = places.get(id);
        if (
          !p ||
          p.x < 12 ||
          p.y < 12 ||
          p.x > width - 12 ||
          p.y > ground.bottom - 12
        )
          errors.push("rim:" + id);
      }
      const selected = scene.institutions.find((p) => p.id === id);
      if (!selected?.name) errors.push("selected name");
      if (!selected?.symbol) errors.push("selected full symbol");
      const rawMissingControls = own
        .filter((l) => !scene.lines.some((s) => s.own && s.line === l))
        .map((l) => l.id);
      const witnesses = cloudWitnesses(wanted);
      // Measure selected-name shortage on this very opening, and retain only
      // the selected identity's observations for its independent near proof.
      const selectedNameObservations: NetObservation[] = [];
      let selectedNameSpace: ReturnType<typeof openingSpace> | undefined;
      const idSet = new Set(ids);
      const capture = (pose: string) => {
        if (scene.focus !== id || !frame().selection?.clouds)
          throw Error("Lost actual selected cloud");
        const visible = scene.institutions
          .filter((p) => idSet.has(p.id) && inside(p))
          .map((p) => p.id);
        const visibleSet = new Set(visible);
        const relations = own.filter((l) =>
          visibleSet.has(l.source === id ? l.target : l.source),
        );
        const obs = observeNet(picture, scene, paint, relations, visible, pose);
        if (!selected?.name) {
          const selectedObservation = {
            ...obs,
            members: obs.members.filter((member) => member.id === id),
          };
          if (!selectedNameObservations.length)
            selectedNameSpace = openingSpace(
              picture,
              scene,
              selectedObservation,
              own,
              ids,
            );
          selectedNameObservations.push(selectedObservation);
        }
        witnesses.add(obs, (id, at) => {
          const good = (p: Point) => {
            for (let dx = -1; dx <= 1; dx++)
              for (let dy = -1; dy <= 1; dy++) {
                const q = { x: Math.round(p.x) + dx, y: Math.round(p.y) + dy };
                const h = inside(q) && picture.hit(q);
                if (!h || !("line" in h) || h.line.id !== id) return false;
              }
            return true;
          };
          const control = scene.lines.find((l) => l.line.id === id);
          const hit = [at, ...(control ? [center(control.box)] : [])].find(
            good,
          );
          return hit && rounded(hit);
        });
      };
      capture("opening details");
      const saved = picture.place();
      const focus = picture.look(id)!;
      const middle = center(ground);
      const seen = new Set<string>();
      let poses = 0;
      for (;;) {
        const pending = witnesses.missing();
        const target = [
          ...pending.pendingMembers,
          ...own
            .filter((l) => pending.pendingLines.includes(l.id))
            .map((l) => (l.source === id ? l.target : l.source)),
        ].find((t) => !seen.has(t));
        if (!target) break;
        seen.add(target);
        const at = places.get(target);
        if (!at || !inside(at)) continue;
        const dx = at.x - focus.x,
          dy = at.y - focus.y,
          d = Math.hypot(dx, dy) || 1;
        const room = Math.min(width, ground.bottom) * 0.2;
        const threshold = first.selection.clouds.opens.get(target)?.name ?? 1;
        const variants = [
          { factor: Math.max(1.05, threshold * 1.12), to: middle },
          { factor: 1e6, to: middle },
          {
            factor: 1e6,
            to: {
              x: middle.x + (dx / d) * room,
              y: middle.y + (dy / d) * room,
            },
          },
          {
            factor: 1e6,
            to: {
              x: middle.x - (dy / d) * room,
              y: middle.y + (dx / d) * room,
            },
          },
          {
            factor: 1e6,
            to: {
              x: middle.x + (dy / d) * room,
              y: middle.y - (dx / d) * room,
            },
          },
        ];
        for (const v of variants) {
          const current = witnesses.missing();
          if (
            !current.pendingMembers.includes(target) &&
            !own.some(
              (l) =>
                target !== id &&
                touches(l, target) &&
                current.pendingLines.includes(l.id),
            )
          )
            break;
          rest(() => picture.show(shown, saved));
          const from = picture.look(target);
          if (!from || !inside(from) || gap(at, from) > 1e-5)
            throw Error("Saved opening changed before actual move " + target);
          paint = watchNet(below, above, sprites, () =>
            rest(() => picture.move(v.factor, from, v.to)),
          );
          capture(
            "near:" + target + ":" + v.factor + ":" + v.to.x + "," + v.to.y,
          );
          poses++;
        }
      }
      rest(() => picture.show(shown, saved));
      return {
        openingErrors: errors,
        ...witnesses.missing(),
        opening,
        camera: first.camera,
        positions: ids.flatMap((id) => {
          const p = places.get(id);
          return p ? [{ id, x: p.x, y: p.y }] : [];
        }),
        rawMissingControls,
        poses,
        selectedNameProof: selectedNameSpace && {
          space: selectedNameSpace.evidence,
          openingErrors: [...errors, ...selectedNameSpace.errors],
          observations: selectedNameObservations,
        },
        evidence: witnesses.evidence(),
      };
    },
    /** One risk net. Every detail is observed in an actual reachable picture. */
    netReachability(
      id: string,
      view: View,
      expected: NetIdentity,
      viaDirect = false,
    ) {
      const sight = view === "direct" ? undefined : sightNets(id)?.[view];
      if (view !== "direct" && !sight)
        throw Error(`Missing selected net: ${view}/${id}`);
      const own = (sight ? calculatedLines(sight.net) : recorded).filter((l) =>
        touches(l, id),
      );
      const members = [
        ...new Set([id, ...own.flatMap((l) => [l.source, l.target])]),
      ];
      if (
        !matchesNet(
          own.map((l) => l.id),
          members,
          expected,
        )
      )
        throw Error("Selected net identity differs");
      const foot = sight && width <= 760 ? 28 : 0;
      const observations: NetObservation[] = [];
      const wanted = {
        members: members.map((id) => ({ id, name: short.get(id)! })),
        lines: own.map((l) => ({
          id: l.id,
          quote: l.value ? figureText(l) : undefined,
        })),
      };
      const coverage = () => reachability(wanted, observations);
      const middle = { x: width / 2, y: (height - foot) / 2 };
      const take = (pose: string, act: () => void) => {
        const paint = watchNet(below, above, sprites, () => rest(act));
        if (scene.focus !== id)
          throw Error("Lost selected net while inspecting " + pose);
        observations.push(
          observeNet(
            picture,
            scene,
            paint,
            own,
            members,
            `${pose} ${JSON.stringify(picture.place())}`,
          ),
        );
      };
      // The public view switch preserves the opening camera as the note
      // starts covering bottom space. Reproduce the actual navigation when
      // comparing a switched view against the independent paint witness:
      // entering a calculated view directly at "home" shifts the net by half
      // the note height, even though its size and identities are unchanged.
      if (viaDirect && sight) beforeCalculatedView(id, view, foot);
      take("opening", () =>
        picture.show(
          { recorded, focus: id, own, calculated: !!sight, foot },
          viaDirect && sight ? "here" : "home",
        ),
      );
      const space = openingSpace(picture, scene, observations[0], own, members);
      const openingErrors = [...flaws(foot, false), ...space.errors];
      for (const id of members) {
        const place = scene.institutions.find((n) => n.id === id);
        if (
          !place ||
          place.x < 12 ||
          place.y < 12 ||
          place.x > width - 12 ||
          place.y > height - foot - 12
        )
          openingErrors.push("rim:" + id);
      }
      const complete = () =>
        !coverage().pendingMembers.length && !coverage().pendingLines.length;
      for (const factor of [1.25, 1.25, 1.28]) {
        if (complete()) break;
        take(`zoom ${factor}`, () => picture.move(factor, middle));
      }
      // Each pan is a drag entirely inside the screen; the next position is
      // measured anew. Only pending identities get further gestures. The
      // finite budget cannot make an unobserved detail pass.
      const pan = (point: Point) => {
        // A drag from one side of the viewport to the other is a genuine
        // gesture; clamp both endpoints inside its usable part.
        const dx = Math.max(
          24 - width,
          Math.min(width - 24, middle.x - point.x),
        );
        const dy = Math.max(
          24 - height + foot,
          Math.min(height - foot - 24, middle.y - point.y),
        );
        picture.move(
          1,
          { x: middle.x - dx / 2, y: middle.y - dy / 2 },
          { x: middle.x + dx / 2, y: middle.y + dy / 2 },
        );
      };
      const targets = () => {
        const pending = coverage();
        return [
          ...pending.pendingMembers.map((id) => ({
            key: "station:" + id,
            point: () => picture.look(id),
          })),
          ...pending.pendingLines.map((lineId) => {
            const line = own.find((l) => l.id === lineId)!;
            return {
              key: "line:" + lineId,
              point: () => {
                // The exact quote belongs to the neighbor's label. Centering
                // the line midpoint may leave that label outside the picture.
                if (line.value)
                  return picture.look(
                    line.source === id ? line.target : line.source,
                  );
                const placed = scene.lines.find(
                  (l) => l.own && l.line.id === lineId,
                );
                const from = picture.look(line.source),
                  to = picture.look(line.target);
                return placed
                  ? center(placed.box)
                  : from && to
                    ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
                    : undefined;
              },
            };
          }),
        ];
      };
      for (const factor of [1, 1.5, 1.5]) {
        if (complete()) break;
        if (factor !== 1)
          take(`zoom ${factor}`, () => picture.move(factor, middle));
        const visited = new Set<string>();
        let moves = 0;
        // A bounded pass over pending details, not a camera grid. Re-read
        // the actual position after every drag; a single drag from a distant
        // neighbor may not have reached the intended institution at all.
        for (const target of targets()) {
          if (visited.has(target.key)) continue;
          visited.add(target.key);
          for (let i = 0; i < 4 && moves < 12 && !complete(); i++) {
            if (!targets().some((t) => t.key === target.key)) break;
            const point = target.point();
            if (!point || gap(point, middle) < 2) break;
            take(`pan ${target.key}`, () => pan(point));
            moves++;
            const reached = target.point();
            if (!reached || gap(point, reached) < 1) break;
          }
          if (moves >= 12 || complete()) break;
        }
      }
      return {
        openingErrors,
        ...coverage(),
        space: space.evidence,
        observations,
      };
    },
    /** A separate observation after all opening checks have completed. */
    selectedNameNear(id: string) {
      const shown = () =>
        scene.focus === id && scene.institutions.find((n) => n.id === id);
      const opening = shown();
      if (!opening) throw Error("Missing selected net at opening");
      const zoom = picture.place().zoom;
      const visible = (p: Point) =>
        p.x >= 0 && p.y >= 0 && p.x < width && p.y < height - scene.foot;
      const lines = () => scene.lines.filter((l) => l.own);
      const openingLines = lines();
      const figures = new Set(
        openingLines.filter((l) => l.figure && visible(center(l.box))),
      );
      const observation = () => {
        const focus = shown();
        const name = focus ? focus.name : undefined;
        const visibleName =
          name &&
          visible({ x: name.left, y: name.top }) &&
          visible({ x: name.right, y: name.bottom });
        const near = lines();
        return {
          factor: picture.place().zoom / zoom,
          name: visibleName ? name.lines : [],
          missingRoundedHits: openingLines.flatMap(({ line }) => {
            const target = near.find((l) => l.line === line);
            if (!target) return [line.id];
            const { x, y } = center(target.box);
            const p = { x: Math.round(x), y: Math.round(y) };
            const hit = visible(p) && picture.hit(p);
            return hit && "line" in hit && hit.line === line ? [] : [line.id];
          }),
          missingVisibleFigures: [...figures].flatMap(({ line }) =>
            near.some(
              (l) => l.line === line && l.figure && visible(center(l.box)),
            )
              ? []
              : [line.id],
          ),
        };
      };
      rest(() => picture.move(1.5, opening));
      const first = observation();
      const nearer = shown();
      if (!nearer) return [first];
      rest(() => picture.move(2 / 1.5, nearer));
      return [first, observation()];
    },
    /** Strict opening geometry of the two historical Desktop OEV cases. */
    async physicalWay(
      id: string,
      target: string,
      expected: WayIdentity,
      namedAudit = false,
    ) {
      if (width !== 1264 || height !== 418 || count !== undefined)
        throw Error("Physical way requires the actual Desktop frame");
      const sight = sightNets(id)?.assets;
      const route = sight?.net.lines.find(
        (line) => line.source === id && line.target === target,
      );
      if (
        !sight ||
        !route?.steps ||
        !matchesSteps(route.steps, expected.expectedSteps)
      )
        throw Error("Physical way differs from manifest steps");
      const foot = 79 + (route.stake?.elsewhere.length ? 19 : 0);
      const lines = stepLines(route.steps);
      const members = new Set(
        route.steps.flatMap((step) => [step.from, step.to]),
      );
      const strokes: Stroke[] = [];
      const bottom = below.getContext("2d")!;
      const top = above.getContext("2d")!;
      const original = {
        clearRect: bottom.clearRect,
        beginPath: bottom.beginPath,
        moveTo: bottom.moveTo,
        lineTo: bottom.lineTo,
        stroke: bottom.stroke,
      };
      let path: Point[] = [];
      bottom.clearRect = function (...args) {
        strokes.length = 0;
        original.clearRect.apply(this, args);
      };
      bottom.beginPath = function () {
        path = [];
        original.beginPath.call(this);
      };
      bottom.moveTo = function (x, y) {
        path.push({ x, y });
        original.moveTo.call(this, x, y);
      };
      bottom.lineTo = function (x, y) {
        path.push({ x, y });
        original.lineTo.call(this, x, y);
      };
      bottom.stroke = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        if (!args.length && path.length === 2 && this.globalAlpha > 0)
          strokes.push({ from: path[0], to: path[1], width: this.lineWidth });
        Reflect.apply(original.stroke, this, args);
      } as typeof bottom.stroke;
      type Tile = { kind: string; symbol: boolean };
      let painted = new Map<string, (Tile & { diameter: number })[]>();
      const topOriginal = {
        clearRect: top.clearRect,
        drawImage: top.drawImage,
      };
      const tiles = new Map<HTMLCanvasElement, Tile>();
      for (const [kind, tile] of sprites.stars)
        tiles.set(tile, { kind, symbol: false });
      for (const [kind, tile] of sprites.symbols)
        tiles.set(tile, { kind, symbol: true });
      const pixelKey = (p: Point) => [p.x, p.y].map((n) => n.toFixed(3)).join();
      top.clearRect = function (...args) {
        painted = new Map();
        topOriginal.clearRect.apply(this, args);
      };
      top.drawImage = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        const tile = tiles.get(args[0] as HTMLCanvasElement);
        if (args.length === 5 && tile && this.globalAlpha > 0.3) {
          const [, x, y, w, h] = args as [
            HTMLCanvasElement,
            number,
            number,
            number,
            number,
          ];
          const key = pixelKey({ x: x + w / 2, y: y + h / 2 });
          const at = painted.get(key) ?? [];
          at.push({ ...tile, diameter: w });
          painted.set(key, at);
        }
        Reflect.apply(topOriginal.drawImage, this, args);
      } as typeof top.drawImage;
      const shown = {
        recorded,
        focus: id,
        own: calculatedLines(sight.net),
        calculated: true,
      };
      const openPath = () =>
        picture.show(
          {
            ...shown,
            way: { lines, foot, destination: wayDestination(route, id) },
          },
          "home",
        );
      try {
        // The real way opens with the actual opposite endpoint and ordered steps.
        rest(openPath);
      } finally {
        Object.assign(bottom, original);
        Object.assign(top, topOriginal);
      }
      const frame = (picture as unknown as { last: Frame }).last;
      const places = scene.institutions.filter((station) =>
        members.has(station.id),
      );
      const strokeOf = ({ from, to }: Pick<Stroke, "from" | "to">) =>
        strokes.find((s) => gap(s.from, from) < 1e-6 && gap(s.to, to) < 1e-6);
      const foreignStationErrors = (stroke: Stroke, line: Line) =>
        foreignStations(stroke, line.source, line.target, places).map(
          (id) => "foreign station on " + line.id + ":" + id,
        );
      const auditPath = () =>
        strictWayAudit(openPath, () => picture.show(shown, "home"), {
          focus: id,
          destination: target,
          members: [...members],
          lines: lines.map((l) => l.id),
        });
      if (compactOpening(frame)) {
        // Keep the historical painted-stroke clearance check on compact ways.
        const crossings = frame.open.flatMap((step) => {
          const stroke = step.own && strokeOf(step);
          return stroke ? foreignStationErrors(stroke, step.line) : [];
        });
        if (namedAudit) {
          const audit = await auditPath();
          return {
            members: audit.before.opening.observation.members.length,
            lines: audit.before.opening.observation.lines.length,
            errors: [...audit.errors, ...crossings],
            evidence: audit,
          };
        }
        let paint = watchNet(below, above, sprites, () =>
          rest(() => picture.draw()),
        );
        const current = () => ({
          frame: (picture as unknown as { last: Frame }).last,
          paint,
          picture,
          scene,
        });
        const opening = openingWay(picture, scene, paint);
        const geometry = geometryOf(current().frame);
        const identity =
          geometry.focus === id &&
          geometry.destination === target &&
          same(
            opening.expected.lines.map((l) => l.id),
            lines.map((l) => l.id),
          ) &&
          same(
            opening.expected.members.map((m) => m.id).sort(),
            [...members].sort(),
          );
        const near = await visitWay(current, (factor, from, to) => {
          paint = watchNet(below, above, sprites, () =>
            rest(() => picture.move(factor, from, to)),
          );
        });
        return {
          members: opening.observation.members.length,
          lines: opening.observation.lines.length,
          errors: [
            ...opening.errors,
            ...crossings,
            ...(!identity ? ["route identity"] : []),
            ...(!same(geometry, near.geometry)
              ? ["route rearranged near"]
              : []),
            ...near.pendingMembers.map((id) => "near station:" + id),
            ...near.pendingLines.map((id) => "near line:" + id),
          ],
          evidence: { opening, near },
        };
      }
      const errors = flaws(foot);
      if (frame.selection?.way?.destination !== target)
        errors.push("destination:" + target);
      const rounded = (p: Point) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
      });
      const hitId = (p: Point) => {
        const hit = picture.hit(p);
        return (
          hit &&
          ("institution" in hit
            ? "institution:" + hit.institution
            : "line:" + hit.line.id)
        );
      };
      const exact = (p: Point, want: string) =>
        [hitId(p), hitId(rounded(p))].every((h) => h === want);
      const normalizeName = (name: string) => name.replace(/[\s\u00ad-]/g, "");
      for (const member of members) {
        const place = places.find((p) => p.id === member);
        if (!place) {
          errors.push("missing station:" + member);
          continue;
        }
        const { x, y } = rounded(place);
        const inside = x >= 0 && y >= 0 && x < width && y < height - foot;
        const tile = painted
          .get(pixelKey(place))
          ?.find(
            (t) =>
              t.symbol === place.symbol &&
              t.kind === frame.institutions.get(member)?.kind &&
              t.diameter > 0,
          );
        if (
          place.pale ||
          !tile ||
          !inside ||
          !top.getImageData(x, y, 1, 1).data[3] ||
          !exact(place, "institution:" + member)
        )
          errors.push("station not actually drawn/tappable:" + member);
        if (
          place.x < 16 ||
          place.y < 16 ||
          place.x > width - 16 ||
          place.y > height - foot - 16
        )
          errors.push("rim:" + member);
        const name = place.name;
        if (
          (member === id || member === target) &&
          (!place.symbol ||
            !name ||
            normalizeName(name.lines.join("")) !==
              normalizeName(short.get(member)!))
        )
          errors.push("endpoint:" + member);
        if (name && !exact(center(name), "institution:" + member))
          errors.push("name target:" + member);
      }
      const visible = { left: 0, top: 0, right: width, bottom: height - foot };
      const masked = [
        ...frame.labels.values(),
        ...frame.figures,
        ...places.map((p) => square(p, p.symbol ? p.size / 2 : 9)),
      ];
      for (const line of lines) {
        const open = frame.open.find((o) => o.own && o.line === line);
        if (!open) {
          errors.push("missing line:" + line.id);
          continue;
        }
        const stroke = strokeOf(open);
        if (!stroke || visibleLength(stroke, visible, masked) <= 1e-6)
          errors.push("line not individually visible:" + line.id);
        const drawn = scene.lines.find((l) => l.own && l.line === line);
        if (!drawn || !exact(center(drawn.box), "line:" + line.id))
          errors.push("line target:" + line.id);
        const figure = frame.figures.find((f) => f.line === line);
        if (line.value && (!drawn?.figure || figure?.text !== figureText(line)))
          errors.push("exact figure:" + line.id);
        if (open.from.x >= open.to.x) errors.push("route order:" + line.id);
        if (stroke) errors.push(...foreignStationErrors(stroke, line));
        for (const [member, name] of frame.labels)
          if (
            members.has(member.id) &&
            !touches(line, member.id) &&
            within(open.from, open.to, name)
          )
            errors.push("foreign name on " + line.id + ":" + member.id);
        for (const f of frame.figures)
          if (f.line !== line && within(open.from, open.to, f))
            errors.push("foreign figure on " + line.id + ":" + f.line.id);
      }
      // Preserve the original physical observations above before any movement.
      const audit = namedAudit ? await auditPath() : undefined;
      return {
        members: places.length,
        lines: lines.length,
        errors: [...errors, ...(audit?.errors ?? [])],
        ...(audit ? { evidence: audit } : {}),
      };
    },
    /**
     * Every way that opens from the nets of these institutions. Between the
     * same two another way can lead in another net, so each net counts.
     */
    async ways(
      ids: string[],
      view: Exclude<View, "direct">,
      /** What the result covers, and how much more with a sentence above it. */
      result: { foot: number; sentence: number },
      only?: WayIdentity,
      namedAudit = false,
    ) {
      if (only && ids.length !== 1)
        throw Error("Expected one selected way focus");
      if (namedAudit && !only)
        throw Error("Named audit requires one exact way identity");
      const audits: Awaited<ReturnType<typeof strictWayAudit>>[] = [];
      const qualified: { index: number; id: string }[] = [];
      const found: string[] = [];
      let count = 0;
      const down = width <= height;
      for (const id of ids) {
        const sight = sightNets(id)?.[view];
        if (!sight) continue;
        const own = calculatedLines(sight.net);
        for (const { source, target, steps, stake } of sight.net.lines) {
          if (!steps) continue;
          if (only && (source !== only.source || target !== only.target))
            continue;
          count++;
          if (only && !matchesSteps(steps, only.expectedSteps))
            found.push(
              `Selected way step identity differs: ${view}/${id}/${source}/${target}`,
            );
          const foot =
            result.foot + (stake?.elsewhere.length ? result.sentence : 0);
          const at = `${short.get(id)}, ${view}, ${short.get(source)} → ${short.get(target)}: `;
          const lines = stepLines(steps);
          const all = new Set(steps.flatMap((s) => [s.from, s.to]));
          const shown = { recorded, focus: id, own, calculated: true };
          const destination = wayDestination({ source, target }, id);
          const openPath = () =>
            picture.show(
              { ...shown, way: { lines, foot, destination } },
              "home",
            );
          const originalPaint =
            namedAudit || only
              ? watchNet(below, above, sprites, () => rest(openPath))
              : undefined;
          if (!originalPaint) rest(openPath);
          const frameOf = () => (picture as unknown as { last: Frame }).last;
          const compact = compactOpening(frameOf());
          const original =
            originalPaint && !compact
              ? structuredClone({
                  geometry: geometryOf(frameOf()),
                  camera: frameOf().camera,
                  compact,
                  opening: openingWay(picture, scene, originalPaint),
                })
              : undefined;
          const missingDetails: {
            index: number;
            id: string;
            kind: "symbol" | "name";
            slots: ReturnType<typeof wayDetailShortage>;
          }[] = [];
          const detail = (
            id: string,
            kind: "symbol" | "name",
            error: string,
          ) => {
            if (only)
              missingDetails.push({
                index: found.length,
                id,
                kind,
                slots: wayDetailShortage(picture, scene, id, kind),
              });
            found.push(error);
          };
          const missingControls: { index: number; line: Line }[] = [];
          const auditPath = async () => {
            const audit = await strictWayAudit(
              openPath,
              () => picture.show(shown, "home"),
              {
                focus: id,
                destination,
                members: [...all],
                lines: lines.map((l) => l.id),
              },
              missingDetails.map((d) => d.id),
            );
            audits.push(audit);
            found.push(...audit.errors.map((error) => at + error));
            for (const { index, line } of missingControls)
              if (
                original &&
                same(original, audit.before) &&
                deferredEndpointControl(audit, line.id, [
                  line.source,
                  line.target,
                ])
              )
                qualified.push({ index, id: line.id });
            for (const { index, id, kind, slots } of missingDetails)
              if (
                original &&
                same(original, audit.before) &&
                deferredWayMember(audit, id, kind, slots)
              )
                qualified.push({ index, id });
            if (missingDetails.length)
              console.log(
                "LEGACY_WAY_DETAIL_EVIDENCE",
                JSON.stringify({ missingDetails, qualified, audit }),
              );
          };
          // Strict audit is a superset of the compact branch. For legacy
          // openings the unchanged raw checks must run before the audit.
          if (namedAudit && compact) {
            await auditPath();
            continue;
          }
          if (compact) {
            let paint = watchNet(below, above, sprites, () =>
              rest(() => picture.draw()),
            );
            const current = () => ({ frame: frameOf(), paint, picture, scene });
            const opening = openingWay(picture, scene, paint);
            const geometry = geometryOf(current().frame);
            if (
              geometry.focus !== id ||
              geometry.destination !== wayDestination({ source, target }, id) ||
              !same(
                opening.expected.lines.map((l) => l.id),
                lines.map((l) => l.id),
              ) ||
              !same(
                opening.expected.members.map((m) => m.id).sort(),
                [...all].sort(),
              )
            )
              found.push(at + "route identity");
            found.push(...opening.errors.map((error) => at + error));
            const near = await visitWay(current, (factor, from, to) => {
              paint = watchNet(below, above, sprites, () =>
                rest(() => picture.move(factor, from, to)),
              );
            });
            if (!same(geometry, near.geometry))
              found.push(at + "route rearranged near");
            found.push(
              ...near.pendingMembers.map(
                (id) => at + "nah: " + id + " ohne vollständiges Zeichen/Namen",
              ),
            );
            found.push(
              ...near.pendingLines.map(
                (id) => at + "nah: " + id + " ohne erreichbaren Anteil",
              ),
            );
            if (
              opening.errors.length ||
              near.pendingMembers.length ||
              near.pendingLines.length
            )
              console.log(
                "COMPACT_WAY_EVIDENCE",
                JSON.stringify({ opening, near }),
              );
            continue;
          }
          const places = new Map(scene.institutions.map((n) => [n.id, n]));
          for (const member of all) {
            const place = places.get(member);
            const say = (what: string) =>
              found.push(at + short.get(member) + " " + what);
            if (!place) {
              say("fehlt");
              continue;
            }
            const { x, y, symbol, pale, name } = place;
            if (!symbol && !pale)
              detail(
                member,
                "symbol",
                at + short.get(member) + " ist nicht hervorgehoben",
              );
            else if (pale) say("ist nicht hervorgehoben");
            if (!name && !scene.unnamed) say("ohne Namen");
            if (x < 16 || y < 16 || x > width - 16 || y > height - foot - 16)
              say("steht am Rand");
            const hit = picture.hit({ x, y });
            if (!hit || !("institution" in hit) || hit.institution !== member)
              say("ist nicht zu treffen");
          }
          // The order can be seen: every step leads on.
          for (const { from, to } of steps) {
            const [a, b] = [places.get(from), places.get(to)];
            if (a && b && (down ? a.y >= b.y : a.x >= b.x))
              found.push(`${at}${short.get(from)} → ${short.get(to)} zurück`);
          }
          const complete = () => {
            const drawn = new Map(scene.lines.map((l) => [l.line, l]));
            for (const line of lines) {
              const l = drawn.get(line);
              if (!l) {
                if (only) missingControls.push({ index: found.length, line });
                found.push(at + line.name + " fehlt");
              } else if (line.value && !l.figure && !scene.unnamed)
                found.push(at + line.name + " ohne Zahl");
            }
          };
          complete();
          /** No step runs through the name or the figure of another. */
          const free = () => {
            const steps = scene.lines.filter((l) => l.own);
            const texts = [
              ...scene.institutions.flatMap(({ id, name }) =>
                name && all.has(id)
                  ? [{ what: short.get(id)!, box: name, ends: [id] }]
                  : [],
              ),
              ...steps.flatMap(({ line, figure, box }) =>
                figure ? [{ what: line.name, box, line }] : [],
              ),
            ];
            for (const { line, from, to } of steps)
              for (const { what, box, ...of } of texts) {
                const own =
                  "line" in of
                    ? of.line === line
                    : of.ends.some((id) => touches(line, id));
                if (!own && within(from, to, box))
                  found.push(`${at}${line.name} durch ${what}`);
              }
          };
          free();
          found.push(...flaws(foot).map((flaw) => at + flaw));
          // From closer up everything carries its name, and moving the picture
          // rearranges nothing.
          if (!scene.unnamed) {
            if (namedAudit || missingDetails.length || missingControls.length)
              await auditPath();
            continue;
          }
          const middle = { x: width / 2, y: (height - foot) / 2 };
          for (let i = 0; i < 20 && scene.unnamed; i++)
            rest(() => picture.move(1.1, middle));
          // Names at the edge would be cut off, and a figure stands anywhere on
          // its line.
          const near = ({ x, y }: Point) =>
            x > 130 && x < width - 130 && y > 60 && y < height - foot - 60;
          for (const n of scene.institutions)
            if (all.has(n.id) && !n.name && near(n))
              detail(
                n.id,
                "name",
                at + "nah: " + short.get(n.id) + " ohne Namen",
              );
          for (const { line, from, to, figure, own } of scene.lines)
            if (own && line.value && !figure && near(from) && near(to))
              found.push(at + "nah: " + line.name + " ohne Zahl");
          free();
          found.push(...flaws(foot).map((flaw) => at + "nah: " + flaw));
          if (namedAudit || missingDetails.length || missingControls.length) {
            // The original legacy opening and central-near checks ran above.
            // Start the independent per-ID audit from a fresh opening.
            rest(() => picture.show(shown, "home"));
            rest(openPath);
            await auditPath();
          }
        }
      }
      return {
        count,
        found: found.filter(
          (_, index) => !qualified.some((q) => q.index === index),
        ),
        audits,
        raw: found,
        qualified,
      };
    },
    /**
     * Zooms out of a way until it dissolves, then in again at each of its
     * institutions in the sky. At the selection that brings it back, at the
     * others the usual net comes. Tells where that went wrong, and how many
     * could be told apart.
     */
    dissolved(
      from: string,
      to: string,
      view: Exclude<View, "direct">,
      foot: number,
      step: number,
    ) {
      const id = full.institutions.find((n) => n.short === from)!.id;
      const { net } = sightNets(id)![view]!;
      const route = net.lines.find((l) => short.get(l.target) === to)!;
      const { steps } = route;
      const own = calculatedLines(net);
      const way = {
        lines: stepLines(steps!),
        foot,
        destination: wayDestination(route, id),
      };
      const members = [...new Set(steps!.flatMap((s) => [s.from, s.to]))];
      const chosen = { recorded, focus: id, own, calculated: true, way };
      let focus: string | undefined = id;
      zoomed = (next) => {
        focus = next;
        picture.show(next ? chosen : { recorded, own: [] }, "here");
      };
      const middle = { x: width / 2, y: height / 2 };
      const wrong: string[] = [];
      /** So many stood apart from the others. */
      let apart = 0;
      const qualified: {
        id: string;
        raw: string;
        center: Point;
        rounded: Point;
        anchor?: Point;
        witnessCount: number;
        near?: NetObservation["members"][number];
      }[] = [];
      type Star = {
        grid: Point[];
        obscured?: {
          center: Point;
          rounded: Point;
          anchor: Point;
          witnessCount: number;
        };
      };
      const visibleStar = (member: string): Star => {
        const grid = starOf(member);
        if (grid.length) return { grid };
        // A 3px grid can miss an actual selectable star. First check whether
        // the painted center and its browser-rounded point select the exact
        // institution. A crowded star needs separate evidence below.
        const paint = watchNet(below, above, sprites, () =>
          rest(() => picture.draw()),
        );
        const frame = (picture as unknown as { last: Frame }).last;
        const item = frame.items.find((item) => item.id === member);
        if (!item) return { grid };
        const center = { x: item.x, y: item.y };
        const rounded = { x: Math.round(center.x), y: Math.round(center.y) };
        const visible = (p: Point) =>
          p.x >= 0 &&
          p.x < width &&
          p.y >= 0 &&
          p.y < height - scene.foot - (scene.unnamed ? 18 : 0);
        const exact = (p: Point) => {
          const hit = picture.hit(p);
          return !!hit && "institution" in hit && hit.institution === member;
        };
        const symbol = frame.symbols.has(item);
        const mark = paint.marks
          .get([center.x, center.y].map((n) => n.toFixed(3)).join())
          ?.find(
            (m) =>
              m.kind === frame.institutions.get(member)?.kind &&
              m.symbol === symbol,
          );
        const pixels = starOf(member, 1).filter(visible);
        const qualifiedPoints = qualifyDissolveGrid({
          painted: !!mark,
          visible: visible(center) && visible(rounded),
          exact: exact(center),
          roundedHit: exact(rounded),
          rounded,
          pixels,
        });
        if (!qualifiedPoints.length) {
          const other = picture.hit(rounded);
          if (
            mark &&
            !symbol &&
            visible(center) &&
            visible(rounded) &&
            exact(center) &&
            other &&
            "institution" in other &&
            other.institution !== member
          ) {
            // A nearby pixel can hit the star even though the rounded center
            // hits its neighbor. Prefer that exact physical zoom anchor.
            const radius = (mark.diameter ?? 0) / 2;
            const pixel = pixels
              .filter((p) => gap(center, p) <= radius)
              .sort((a, b) => gap(center, a) - gap(center, b))[0];
            return {
              grid,
              obscured: {
                center,
                rounded,
                anchor: pixel ?? rounded,
                witnessCount: pixels.length,
              },
            };
          }
          return { grid };
        }
        qualified.push({
          id: member,
          raw: short.get(member)! + " ist unsichtbar",
          center,
          rounded,
          witnessCount: pixels.length,
        });
        return { grid: qualifiedPoints };
      };
      const visibleNear = (member: string) => {
        for (let i = 0; i < 24 && !focus; i++) {
          const at = picture.look(member)!;
          if (gap(at, middle) > Math.min(width, height) / 4) {
            const shift = (distance: number, size: number) =>
              Math.max(-size / 4, Math.min(size / 4, distance));
            rest(() =>
              picture.move(1, middle, {
                x: middle.x + shift(middle.x - at.x, width),
                y: middle.y + shift(middle.y - at.y, height),
              }),
            );
          }
          const center = picture.look(member)!;
          const previous = picture.place().zoom;
          const paint = watchNet(below, above, sprites, () =>
            rest(() =>
              picture.move(1.25, {
                x: Math.max(12, Math.min(width - 12, center.x)),
                y: Math.max(12, Math.min(height - 12, center.y)),
              }),
            ),
          );
          const near = observeNet(picture, scene, paint, [], [member], "near")
            .members[0];
          if (
            !focus &&
            near?.painted &&
            near.hit &&
            near.name &&
            completeMapName(near.name, short.get(member)!)
          ) {
            if (near.symbol) return near;
            const measured = observeNet(
              picture,
              scene,
              paint,
              [],
              [member],
              "near",
              {
                canvas: above,
                redraw: () => rest(() => picture.draw()),
              },
            ).members[0];
            if (measured?.symbol) return measured;
          }
          if (picture.place().zoom === previous && gap(center, middle) <= 1)
            break;
        }
      };
      for (const member of members) {
        rest(() => picture.show(chosen, "home"));
        focus = id;
        for (let i = 0; i < 30 && focus; i++)
          rest(() => picture.move(0.8, middle));
        if (focus) return { wrong: ["löst sich nicht auf"], apart, qualified };
        const { grid: star, obscured } = visibleStar(member);
        const { grid: selection } = visibleStar(id);
        // A drawn nearby star can lack an integer hit in a crowded sky. This
        // only supplies a zoom anchor away from the original selection. The
        // same station must still be readable and exactly tappable nearer in.
        const separate =
          member !== id &&
          obscured &&
          selection.every(
            (p) =>
              gap(obscured.center, p) >= 30 && gap(obscured.anchor, p) >= 30,
          )
            ? obscured
            : undefined;
        const anchor = star[0] ?? separate?.anchor;
        if (!anchor || !selection.length)
          return {
            wrong: [short.get(member)! + " ist unsichtbar"],
            apart,
            qualified,
          };
        // So close, zooming in cannot tell which of both one means.
        const close = star.some((a) => selection.some((b) => gap(a, b) < 30));
        if (member !== id && close) continue;
        apart++;
        const whole = () => {
          const shown = new Map(scene.institutions.map((n) => [n.id, n]));
          return !!focus && members.every((m) => shown.get(m)?.pale === false);
        };
        // A trackpad zooms in small steps, a button in large ones.
        for (let i = 0; i < 60 && !whole(); i++)
          rest(() => picture.move(step, anchor));
        if (member === id ? !whole() : focus) wrong.push(short.get(member)!);
        else if (separate) {
          const raw = short.get(member)! + " ist unsichtbar";
          const near = visibleNear(member);
          if (near)
            qualified.push({
              id: member,
              raw,
              ...separate,
              near,
            });
          else wrong.push(raw);
        }
      }
      zoomed = () => {};
      return { wrong, apart, qualified };
    },
    /**
     * Opens the first way of each of these institutions, or its net, comes
     * closer and goes to another net. Tells where coming back shows anything
     * other than before.
     */
    returned(
      ids: string[],
      view: View,
      foot: number,
      intervening?: Record<string, string>,
    ) {
      const visits: { focus: string; other?: string }[] = [];
      const found: string[] = [];
      let count = 0;
      for (const id of ids) {
        const sight = view === "direct" ? undefined : sightNets(id)?.[view];
        const route = sight?.net.lines.find((l) => l.steps);
        const steps = route?.steps;
        if (view !== "direct" && !steps) continue;
        // The page draws up the lines of a net anew each time.
        const chosen = () => ({
          recorded,
          focus: id,
          own: sight
            ? calculatedLines(sight.net)
            : recorded.filter((line) => touches(line, id)),
          calculated: !!sight,
          way: route &&
            steps && {
              lines: stepLines(steps),
              foot,
              destination: wayDestination(route, id),
            },
        });
        rest(() => picture.show(chosen(), "home"));
        for (const factor of [1.25, 1.1])
          rest(() =>
            picture.move(factor, { x: width * 0.4, y: height * 0.45 }),
          );
        const before = [scene.institutions, scene.lines];
        const place = picture.place();
        const other =
          intervening?.[id] ?? ids[(ids.indexOf(id) + 1) % ids.length];
        if (intervening && (other === id || scene.focus !== id))
          found.push(`Wrong opening focus ${id} → ${other}: ${scene.focus}`);
        const own = recorded.filter((line) => touches(line, other));
        // The other net can have more or less above it, so the map changes its
        // height, and changes it back right after coming back.
        rest(() => {
          picture.show({ recorded, focus: other, own }, "home");
          picture.resize(width, height + 6, 1);
        });
        visits.push({ focus: id, other: scene.focus });
        if (intervening && scene.focus !== other)
          found.push(
            `Wrong intervening focus ${id} → ${other}: ${scene.focus}`,
          );
        rest(() => {
          picture.show(chosen(), place);
          picture.resize(width, height, 1);
        });
        count++;
        if (!same(before, [scene.institutions, scene.lines]))
          found.push(short.get(id)!);
        if (intervening && scene.focus !== id)
          found.push(`Wrong restored focus ${id}: ${scene.focus}`);
      }
      return { count, found, visits };
    },
    /**
     * Opens each of these nets and returns to the whole sky, with so many
     * milliseconds from picture to picture. Tells after which of them the sky
     * is another than at first.
     */
    left(ids: string[], paces: number[]) {
      const found: string[] = [];
      const before = scene.institutions;
      for (const id of ids)
        for (pace of paces) {
          const own = recorded.filter((line) => touches(line, id));
          rest(() => {
            picture.show({ recorded, focus: id, own }, "home");
            picture.resize(width, height + 6, 1);
          });
          rest(() => {
            picture.show({ recorded, own: [] }, "home");
            picture.resize(width, height, 1);
          });
          if (!same(before, scene.institutions))
            found.push(`${short.get(id)}, ${pace} ms`);
        }
      return found;
    },
    /**
     * Zooms out of the first way of each of these institutions until it
     * dissolves, then in again wherever the institution can be hit. Tells where
     * that does not bring the way back.
     */
    regained(
      ids: string[],
      view: Exclude<View, "direct">,
      foot: number,
      step: number,
      selected = false,
    ) {
      const observations: GestureObservation[] = [];
      const lost: string[] = [];
      const recovery = [];
      let count = 0;
      const middle = { x: width / 2, y: height / 2 };
      for (const id of ids) {
        const net = sightNets(id)?.[view]?.net;
        const route = net?.lines.find((l) => l.steps);
        const steps = route?.steps;
        if (!net || !route || !steps) {
          if (selected)
            observations.push({
              id,
              gesture: "regained",
              status: "skipped",
              reason: "no opening way",
            });
          continue;
        }
        const way = {
          lines: stepLines(steps),
          foot,
          destination: wayDestination(route, id),
        };
        const own = calculatedLines(net);
        const chosen = { recorded, focus: id, own, calculated: true, way };
        let focus: string | undefined;
        zoomed = (next) => {
          focus = next;
          picture.show(next ? chosen : { recorded, own: [] }, "here");
        };
        const out = () => {
          rest(() => picture.show(chosen, "home"));
          focus = id;
          for (let i = 0; i < 30 && focus; i++)
            rest(() => picture.move(0.8, middle));
        };
        const recover = () => {
          const attempts: { zoom: number; focus?: string; hits: number }[] = [];
          for (let i = 0; i <= (selected ? 5 : 0); i++) {
            if (i) rest(() => picture.move(0.8, middle));
            let spots = starOf(id, 9);
            if (selected && !spots.length) spots = starOf(id, 1);
            attempts.push({
              zoom: picture.place().zoom,
              focus,
              hits: spots.length,
            });
            if (focus || spots.length) return { spots, attempts };
          }
          return { spots: [], attempts };
        };
        out();
        const { spots, attempts } = recover();
        if (attempts.length > 1) recovery.push({ id, attempts });
        let exercised = false;
        let reason = "no exact hit after zooming out";
        // In a crowd it cannot be hit. The first and the last are at its edge.
        for (const on of new Set([spots[0], spots.at(-1)])) {
          if (!on) continue;
          if (on !== spots[0]) {
            out();
            recover();
          }
          if (focus) lost.push(short.get(id)! + " löst sich nicht auf");
          if (selected) {
            const hit = picture.hit(on);
            const problem = focus
              ? "way did not dissolve"
              : !hit || !("institution" in hit) || hit.institution !== id
                ? "edge no longer hits selected focus"
                : picture.place().zoom >= 3
                  ? "already at zoom limit"
                  : undefined;
            if (problem) {
              reason = problem;
              // Another edge may be executable, but this failed attempt must remain red.
              lost.push(`${id}: ${problem}`);
              continue;
            }
            exercised = true;
          }
          count++;
          for (let i = 0; i < 60 && picture.place().zoom < 3; i++)
            rest(() => picture.move(step, on));
          const restored = (picture as unknown as { last: Frame }).last;
          if (
            selected
              ? focus !== id ||
                !restored.active ||
                restored.selection?.id !== id ||
                restored.selection.way?.destination !== way.destination ||
                !same(
                  restored.selection.way?.lines.map((l) => l.id),
                  way.lines.map((l) => l.id),
                )
              : !focus
          )
            lost.push(short.get(id)!);
        }
        if (selected)
          observations.push(
            exercised
              ? { id, gesture: "regained", status: "exercised" }
              : { id, gesture: "regained", status: "skipped", reason },
          );
      }
      zoomed = () => {};
      return { count, lost, ...(selected ? { observations, recovery } : {}) };
    },
    /**
     * Leaves the first way of each of these institutions, zooms in a little in
     * the middle, drags another institution there and zooms on. Tells where it
     * did not count what then stood in the middle.
     */
    dragged(ids: string[], view: Exclude<View, "direct">, selected = false) {
      const observations: GestureObservation[] = [];
      const wrong: string[] = [];
      const count = { back: 0, away: 0 };
      const middle = { x: width / 2, y: height / 2 };
      const star = (id: string) => picture.look(id)!;
      for (const id of ids) {
        const net = sightNets(id)?.[view]?.net;
        const route = net?.lines.find((l) => l.steps);
        const steps = route?.steps;
        if (!net || !route || !steps) {
          if (selected)
            for (const gesture of ["back", "away"] as const)
              observations.push({
                id,
                gesture,
                status: "skipped",
                reason: "no opening way",
              });
          continue;
        }
        const way = {
          lines: stepLines(steps),
          foot: 0,
          destination: wayDestination(route, id),
        };
        const own = calculatedLines(net);
        const chosen = { recorded, focus: id, own, calculated: true, way };
        let focus: string | undefined;
        zoomed = (next) => {
          focus = next;
          picture.show(next ? chosen : { recorded, own: [] }, "here");
        };
        const others = () =>
          full.institutions
            .map((n) => n.id)
            .filter((other) => gap(star(other), star(id)) > 40)
            .sort((a, b) => gap(star(a), star(id)) - gap(star(b), star(id)));
        for (const to of ["back", "away"] as const) {
          rest(() => picture.show(chosen, "home"));
          focus = id;
          for (let i = 0; i < 30 && focus; i++)
            rest(() => picture.move(0.8, middle));
          if (selected && focus) {
            observations.push({
              id,
              gesture: to,
              status: "skipped",
              reason: "way did not dissolve",
            });
            continue;
          }
          // First what is aimed at then, and at last what is dragged there.
          const bring = (id: string) =>
            rest(() => picture.move(1, star(id), middle));
          const first = to === "back" ? others()[0] : id;
          if (selected && !first) {
            observations.push({
              id,
              gesture: to,
              status: "skipped",
              reason: "no distinct initial drag target",
            });
            continue;
          }
          bring(first);
          rest(() => picture.move(1.1, middle));
          const last = to === "back" ? id : others()[0];
          if (selected && !last) {
            observations.push({
              id,
              gesture: to,
              status: "skipped",
              reason: "no distinct final drag target",
            });
            continue;
          }
          bring(last);
          const hit = picture.hit(middle);
          // In a crowd another one is hit.
          if (!hit || !("institution" in hit) || hit.institution !== last) {
            if (selected)
              observations.push({
                id,
                gesture: to,
                status: "skipped",
                reason: `centre expected ${last}; hit ${!hit ? "nothing" : "institution" in hit ? hit.institution : "a line"}`,
              });
            continue;
          }
          if (selected && picture.place().zoom >= 3) {
            observations.push({
              id,
              gesture: to,
              status: "skipped",
              reason: "already at zoom limit",
            });
            continue;
          }
          count[to]++;
          for (let i = 0; i < 40 && picture.place().zoom < 3; i++)
            rest(() => picture.move(1.1, middle));
          if ((to === "back") !== !!focus)
            wrong.push(`${short.get(id)}, ${to}`);
          if (selected)
            observations.push({ id, gesture: to, status: "exercised" });
        }
      }
      zoomed = () => {};
      return { count, wrong, ...(selected ? { observations } : {}) };
    },
    /**
     * Comes back to a place of one view in the other. Tells where the texts
     * stand elsewhere than without having been there.
     */
    switched(ids: string[]) {
      const found: string[] = [];
      let count = 0;
      for (const id of ids) {
        const sight = sightNets(id)?.assets;
        if (!sight) continue;
        count++;
        const direct = {
          recorded,
          focus: id,
          own: recorded.filter((line) => touches(line, id)),
        };
        const own = calculatedLines(sight.net);
        const assets = { recorded, focus: id, own, calculated: true };
        rest(() => picture.show(direct, "home"));
        const place = picture.place();
        const [there, plain] = [place, { ...place, texts: undefined }].map(
          (aim) => {
            rest(() => picture.show({ recorded, own: [] }, "home"));
            rest(() => picture.show(assets, aim));
            return [scene.institutions, scene.lines];
          },
        );
        if (!same(there, plain)) found.push(short.get(id)!);
      }
      return { count, found };
    },
    /**
     * Zooms half way out of the net of an institution, then in again at the
     * same place right beside it. Tells which stars did not stay there.
     */
    slipped(name: string) {
      const id = full.institutions.find((n) => n.short === name)!.id;
      const chosen = {
        recorded,
        focus: id,
        own: recorded.filter((line) => touches(line, id)),
      };
      let focus: string | undefined;
      zoomed = (next) => {
        focus = next;
        picture.show(next ? chosen : { recorded, own: [] }, "here");
      };
      const slipped: string[] = [];
      const rawSlipped: string[] = [];
      const qualified: (AnchorQualification | IntegerAnchorQualification)[] =
        [];
      const actualHit = (p: Point) => {
        const h = picture.hit(p);
        return h && "institution" in h ? h.institution : undefined;
      };
      const rounded = (p: Point) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
      });
      const anchorFrame = (
        id: string,
        on: Point,
        paint: ReturnType<typeof watchNet>,
      ) => {
        const f = (picture as unknown as { last: Frame }).last;
        const p = f.positions.get(id)!;
        const at = [p.x, p.y].map((n) => n.toFixed(3)).join();
        const kind = f.institutions.get(id)?.kind;
        const anchorHit = actualHit(on);
        const covered =
          anchorHit && anchorHit !== id
            ? f.positions.get(anchorHit)
            : undefined;
        const coveredKey =
          covered && [covered.x, covered.y].map((n) => n.toFixed(3)).join();
        const paintAtAnchor =
          coveredKey &&
          paint.marks
            .get(coveredKey)
            ?.some((m) => m.kind === f.institutions.get(anchorHit!)?.kind)
            ? anchorHit
            : undefined;
        return {
          id,
          offset: { x: p.x - on.x, y: p.y - on.y },
          k: f.camera.k,
          paintAtAnchor,
          gap: gap(p, on),
          painted:
            p.x >= 0 &&
            p.x < width &&
            p.y >= 0 &&
            p.y < height &&
            !!paint.marks.get(at)?.some((m) => m.kind === kind),
          centerHit: actualHit(p),
          roundedCenterHit: actualHit(rounded(p)),
          anchorHit,
          roundedAnchorHit: actualHit(rounded(on)),
        };
      };
      const supplemental: AnchorWitness[] = [];
      const completed = new Set<string>();
      let count = 0;
      // Without room for its name a star is drawn all the same, but the scene
      // doesn't list it. So this asks for its place itself.
      const star = (id: string) => picture.look(id)!;
      const out = () => {
        rest(() => picture.show(chosen, "home"));
        for (let i = 0; i < 3; i++)
          rest(() => picture.move(0.8, { x: width / 2, y: height / 2 }));
      };
      out();
      const at = star(id);
      const around = scene.institutions
        .filter((n) => n.id !== id && gap(n, at) > 30 && gap(n, at) < 150)
        .sort((a, b) => gap(a, at) - gap(b, at))
        .slice(0, 6)
        .map((n) => n.id);
      const openAt = (beside: string) => {
        // Where the star comes to stand under the finger.
        out();
        let on = star(beside);
        for (let i = 0; i < 2; i++) {
          out();
          rest(() => picture.move(0.8, on));
          on = star(beside);
        }
        out();
        const paint = watchNet(below, above, sprites, () =>
          rest(() => picture.move(0.8, on)),
        );
        const f = (picture as unknown as { last: Frame }).last;
        const identity = structuredClone({
          camera: f.camera,
          screen: f.screen,
          active: f.active,
          morph: f.morph,
          positions: [...f.positions],
        });
        return { on, paint, identity };
      };
      for (const beside of around) {
        const { on, paint, identity } = openAt(beside);
        const before = gap(star(beside), on);
        const other = actualHit(on);
        const interpreted:
          | {
              initial: ReturnType<typeof anchorFrame>;
              frames: ReturnType<typeof anchorFrame>[];
              released: boolean;
            }
          | undefined =
          other && other !== beside
            ? {
                initial: anchorFrame(other, on, paint),
                frames: [],
                released: false,
              }
            : undefined;
        focus = id;
        let away = 0;
        for (let i = 1; i <= 8; i++) {
          const act = () => rest(() => picture.move(1.25, on));
          if (interpreted && other) {
            const actualPaint = watchNet(below, above, sprites, act);
            interpreted.frames.push(anchorFrame(other, on, actualPaint));
          } else act();
          // It moves off no more than all the net grows.
          away = Math.max(away, gap(star(beside), on) / 1.25 ** i);
        }
        // Too close to it, the selection comes back.
        if (focus) continue;
        count++;
        completed.add(beside);
        if (away <= before + 8) continue;
        rawSlipped.push(short.get(beside)!);
        if (interpreted) {
          interpreted.released = true;
          // The old point opened a different actual institution. Reopen
          // exactly the same setup, then test the painted intended center.
          const again = openAt(beside);
          const center = star(beside);
          const actual: AnchorWitness = {
            initial: anchorFrame(beside, center, again.paint),
            frames: [],
            released: false,
          };
          focus = id;
          for (let i = 1; i <= 8; i++) {
            const newPaint = watchNet(below, above, sprites, () =>
              rest(() => picture.move(1.25, center)),
            );
            actual.frames.push(anchorFrame(beside, center, newPaint));
          }
          actual.released = !focus;
          const proof = {
            intended: beside,
            before,
            away,
            replayed: same(identity, again.identity),
            interpreted,
            actual,
          };
          if (
            anchorQualification(proof) ||
            occludedAnchorQualification(
              proof,
              interpreted.initial,
              interpreted.frames,
            )
          ) {
            qualified.push(proof);
            continue;
          }
          // A subpixel centre can round onto a different painted star.
          // Keep the original raw proof and repeat the same opening with an
          // actual integer hit inside the intended painted symbol.
          if (
            actual.initial.centerHit === beside &&
            actual.initial.roundedCenterHit === other &&
            actual.initial.roundedAnchorHit === other
          ) {
            const replay = openAt(beside);
            const center = star(beside);
            const frame = (picture as unknown as { last: Frame }).last;
            const key = [center.x, center.y].map((n) => n.toFixed(3)).join();
            const marks =
              replay.paint.marks
                .get(key)
                ?.filter(
                  (m) => m.kind === frame.institutions.get(beside)?.kind,
                ) ?? [];
            const radius = Math.max(
              0,
              ...marks.map((m) => (m.diameter ?? 0) / 2),
            );
            const pixels: Point[] = [];
            for (
              let x = Math.ceil(center.x - radius);
              x <= Math.floor(center.x + radius);
              x++
            )
              for (
                let y = Math.ceil(center.y - radius);
                y <= Math.floor(center.y + radius);
                y++
              ) {
                const p = { x, y };
                if (
                  gap(p, center) <= radius &&
                  x >= 0 &&
                  x < width &&
                  y >= 0 &&
                  y < height &&
                  actualHit(p) === beside
                )
                  pixels.push(p);
              }
            pixels.sort((a, b) => gap(a, center) - gap(b, center));
            const anchor = pixels[0];
            if (anchor) {
              const witness: AnchorWitness = {
                initial: anchorFrame(beside, anchor, replay.paint),
                frames: [],
                released: false,
              };
              focus = id;
              for (let i = 1; i <= 8; i++) {
                const paint = watchNet(below, above, sprites, () =>
                  rest(() => picture.move(1.25, anchor)),
                );
                witness.frames.push(anchorFrame(beside, anchor, paint));
              }
              witness.released = !focus;
              const integer = {
                original: proof,
                replayed: same(identity, replay.identity),
                anchor,
                center: { x: center.x, y: center.y },
                radius,
                actual: witness,
              };
              if (integerAnchorQualification(integer)) {
                qualified.push(integer);
                continue;
              }
            }
          }
        }
        slipped.push(short.get(beside)!);
      }
      // Early trials near the old focus can correctly select it again. Look
      // for additional exact painted anchors in the same measured distance
      // band after the normal fourth zoom-out, including stars without buttons.
      if (count <= 1) {
        const prepare = () => {
          out();
          const paint = watchNet(below, above, sprites, () =>
            rest(() => picture.move(0.8, { x: width / 2, y: height / 2 })),
          );
          const frame = (picture as unknown as { last: Frame }).last;
          focus = frame.active ? id : undefined;
          return { frame, paint };
        };
        const { frame, paint } = prepare();
        const selected = star(id);
        const candidates = frame.items
          .filter((item) => item.id !== id && !completed.has(item.id))
          .map((item) => ({
            id: item.id,
            p: item,
            distance: gap(item, selected),
          }))
          .filter(({ distance }) => distance > 30 && distance < 150)
          .sort((a, b) => b.distance - a.distance)
          .filter(({ id, p }) => {
            const seen = anchorFrame(id, p, paint);
            return (
              seen.painted &&
              seen.anchorHit === id &&
              seen.roundedAnchorHit === id
            );
          })
          .slice(0, 3);
        for (const [i, { id: beside }] of candidates.entries()) {
          const opening = i === 0 ? paint : prepare().paint;
          const center = star(beside);
          const initial = anchorFrame(beside, center, opening);
          const witness: AnchorWitness = {
            initial,
            frames: [],
            released: false,
          };
          for (let i = 0; i < 8; i++) {
            const next = watchNet(below, above, sprites, () =>
              rest(() => picture.move(1.25, center)),
            );
            witness.frames.push(anchorFrame(beside, center, next));
          }
          witness.released =
            !focus && !(picture as unknown as { last: Frame }).last.active;
          if (!stableCenterAnchor(witness)) {
            if (witness.released) slipped.push(short.get(beside)!);
            continue;
          }
          count++;
          supplemental.push(witness);
          if (count > 1) break;
        }
      }
      zoomed = () => {};
      return { count, slipped, rawSlipped, qualified, supplemental };
    },
    /** How many institutions the sky shows at first. */
    stars: () => drawn(() => picture.show({ recorded, own: [] }, "home")).size,
    /** Actual opening name shortage and per-ID near proof for a ranked hub. */
    hubOpeningTrace(id: string, ranks: readonly string[]) {
      const paint = watchNet(below, above, sprites, () =>
        rest(() => picture.show({ recorded, own: [] }, "home")),
      );
      const actual = picture as unknown as {
        last: Frame;
        text: Measure;
        skyWants(
          items: Item[],
          camera: Camera,
          grown: ReadonlyMap<string, Grown>,
        ): Want[];
      };
      const f = actual.last;
      const zoom = f.camera.k / f.sky.fit;
      const grown = f.sky.at(zoom);
      const wants = actual.skyWants([...f.items], f.camera, grown);
      const want = wants.find((w) => w.id === id)!;
      const block = actual.text.block(id, want.rows);
      const marked = (item: Point & { id: string }) =>
        paint.marks
          .get([item.x, item.y].map((n) => n.toFixed(3)).join())
          ?.filter((m) => m.kind === f.institutions.get(item.id)?.kind) ?? [];
      const hubs = wants
        .filter((w) => w.id !== id && w.degree >= hubDegree && marked(w).length)
        .map((w) => ({ id: w.id, box: square(w, Math.max(5, w.size / 2)) }));
      const named = observeNet(
        picture,
        scene,
        paint,
        [],
        [...f.labels.keys()].map((i) => i.id),
        "opening",
      ).members;
      const labels = [...f.labels].map(([i, box]) => ({
        id: i.id,
        degree: f.sky.degree(i.id),
        box,
        painted: named.some(
          (m) =>
            m.id === i.id &&
            !!m.name &&
            completeMapName(m.name, short.get(i.id)!),
        ),
      }));
      const roundedHit = ({ x, y }: Point) =>
        picture.hit({ x: Math.round(x), y: Math.round(y) });
      const leaders = wants
        .slice()
        .sort((a, b) => b.degree - a.degree || a.id.localeCompare(b.id))
        .filter((w) => ranks.includes(w.id))
        .map((w) => {
          const label = labels.find((label) => label.id === w.id);
          return {
            id: w.id,
            degree: w.degree,
            x: w.x,
            y: w.y,
            size: w.size,
            promised: w.promised,
            label: label?.box,
            marks: marked(w),
            hit: picture.hit(w),
            rounded: roundedHit(w),
            paintedNameHit: label?.painted
              ? roundedHit(center(label.box))
              : undefined,
          };
        });
      const rooms = spots(
        want,
        Math.max(5, want.size / 2),
        block.width,
        block.height,
      )
        .slice(0, 8)
        .map(([left, top], side) => ({
          side,
          left,
          top,
          right: left + block.width,
          bottom: top + block.height,
        }));
      const slots = rooms.map((room) => ({
        room,
        edge:
          room.left < 2 ||
          room.top < 2 ||
          room.right > width - 2 ||
          room.bottom > height - scene.foot - 2,
        hubs: protectedNameSlots([room], hubs)[0],
        labels: protectedNameSlots([room], labels)[0].map((l) => ({
          id: l.id,
          degree: f.sky.degree(l.id),
          box: l.box,
          painted: labels.find((label) => label.id === l.id)!.painted,
        })),
      }));
      const floor = height - scene.foot;
      const context = above.getContext("2d")!;
      const pixel = (w: Point) =>
        Array.from(
          context.getImageData(Math.round(w.x), Math.round(w.y), 1, 1).data,
        );
      const home = {
        id,
        screen: f.screen,
        camera: f.camera,
        zoom,
        active: f.active,
        morph: f.morph,
        block,
        point: { x: want.x, y: want.y },
        degree: want.degree,
        size: want.size,
        side: want.promised,
        marks: marked(want),
        label: picture.look(id)?.name,
        hit: picture.hit(want),
        rounded: picture.hit({ x: Math.round(want.x), y: Math.round(want.y) }),
        visible: want.x >= 0 && want.x < width && want.y >= 0 && want.y < floor,
        rgba: pixel(want),
        leaders,
        slots,
        labels: labels.map((l) => ({ id: l.id, degree: l.degree })),
      };
      const near = namedClosest([id]);
      return { home, near };
    },
    /** Exact hit at every actually painted star center, not a coarse grid. */
    starCenters() {
      const paint = watchNet(below, above, sprites, () =>
        rest(() => picture.show({ recorded, own: [] }, "home")),
      );
      const frame = (picture as unknown as { last: Frame }).last;
      const exact = (p: Point) => {
        const h = picture.hit(p);
        return h && ("institution" in h ? h.institution : "line:" + h.line.id);
      };
      const missing: string[] = [];
      const wrong: {
        id: string;
        p: Point;
        hit?: string;
        nearest?: string;
        distance: number;
      }[] = [];
      const rounded: typeof wrong = [];
      let count = 0;
      for (const id of frame.institutions.keys()) {
        const p = frame.items.find((n) => n.id === id);
        if (
          !p ||
          !paint.marks
            .get([p.x, p.y].map((n) => n.toFixed(3)).join())
            ?.some(
              (m) =>
                m.kind === frame.institutions.get(id)!.kind &&
                m.symbol === frame.symbols.has(p),
            )
        ) {
          missing.push(id);
          continue;
        }
        if (frame.symbols.has(p)) continue;
        count++;
        const other = frame.items
          .filter((n) => n.id !== id)
          .reduce((a, b) => (gap(p, a) < gap(p, b) ? a : b));
        const row = {
          id,
          p: { x: p.x, y: p.y },
          nearest: other.id,
          distance: gap(p, other),
        };
        const target = exact(p);
        if (target !== id) wrong.push({ ...row, hit: target });
        const snapped = exact({ x: Math.round(p.x), y: Math.round(p.y) });
        if (snapped !== id) rounded.push({ ...row, hit: snapped });
      }
      return {
        count,
        missing,
        wrong,
        rounded,
        total: frame.institutions.size,
        painted: paint.marks.size,
        camera: frame.camera,
        fit: frame.sky.fit,
        active: frame.active,
        figures: frame.figures.length,
        historical: frame.items
          .filter((n) =>
            /sparkasse-saarbruecken|brandkasse-hannover/.test(n.id),
          )
          .map((n) => ({
            id: n.id,
            x: n.x,
            y: n.y,
            hit: exact(n),
            rounded: exact({ x: Math.round(n.x), y: Math.round(n.y) }),
          })),
      };
    },
    /**
     * Zooms in the open sky at a point, given in parts of the picture, by these
     * steps. Tells which stars or symbols do not stand where a photo would show
     * them, and which are missing.
     */
    shape(at: Point, steps: number[]) {
      const on = { x: at.x * width, y: at.y * height };
      const wrong: string[] = [];
      const whole = drawn(() => picture.show({ recorded, own: [] }, "home"));
      let grown = 1;
      for (const step of steps) {
        const before = picture.place().zoom;
        const now = drawn(() => picture.move(step, on));
        grown *= picture.place().zoom / before;
        for (const p of whole.values()) {
          const x = on.x + (p.x - on.x) * grown,
            y = on.y + (p.y - on.y) * grown;
          // At the edge they fade.
          if (x < 10 || y < 14 || x > width - 10 || y > height - 14) continue;
          const near = [...now.values()].some(
            (q) => Math.hypot(q.x - x, q.y - y) < 0.5,
          );
          if (!near)
            wrong.push(
              `${grown.toFixed(1)}-fach: niemand bei ${x.toFixed()}, ${y.toFixed()}`,
            );
        }
      }
      return { wrong, count: whole.size };
    },
    /**
     * Zooms in the open sky at each of these institutions. Tells which symbols
     * turn back into stars meanwhile.
     */
    shrunk(ids: string[]) {
      const found: string[] = [];
      for (const id of ids) {
        rest(() => picture.show({ recorded, own: [] }, "home"));
        const on = picture.look(id)!;
        const symbols = new Set<string>();
        for (let i = 0; i < 45; i++) {
          rest(() => picture.move(1.08, on));
          const now = new Set(
            scene.institutions.filter((n) => n.symbol).map((n) => n.id),
          );
          for (const { id: other } of full.institutions) {
            const { x, y } = picture.look(other)!;
            if (now.has(other)) symbols.add(other);
            else if (
              symbols.delete(other) &&
              x > 10 &&
              y > 10 &&
              x < width - 10 &&
              y < height - 10
            )
              found.push(`${short.get(other)}, bei ${short.get(id)}`);
          }
        }
      }
      return found;
    },
    /**
     * Zooms in the open sky at every hub, or at those of one part. Tells how
     * many hubs have a symbol on the way, well within the picture, and which of
     * them have no name there.
     */
    hubs(part = 0, parts = 1) {
      const nameless: string[] = [];
      let count = 0;
      const all = full.institutions.filter(
        ({ id }) => picture.look(id)!.degree >= hubDegree,
      );
      for (const { id } of all.filter((_, i) => i % parts === part)) {
        rest(() => picture.show({ recorded, own: [] }, "home"));
        const on = picture.look(id)!;
        for (let i = 0; i < 8; i++) {
          rest(() => picture.move(1.4, on));
          for (const n of scene.institutions) {
            if (!n.symbol || picture.look(n.id)!.degree < hubDegree) continue;
            if (n.x < 110 || n.x > width - 110) continue;
            if (n.y < 70 || n.y > height - 70) continue;
            count++;
            if (!n.name) nameless.push(short.get(n.id)!);
          }
        }
      }
      return { count, nameless };
    },
    /** Opens each of these nets and lets go of it. Tells who then has no name. */
    nameless(ids: string[]) {
      return ids
        .filter((id) => {
          const own = recorded.filter((line) => touches(line, id));
          rest(() => picture.show({ recorded, focus: id, own }, "home"));
          rest(() => picture.show({ recorded, own: [] }, "here"));
          return !scene.institutions.find((n) => n.id === id)?.name;
        })
        .map((id) => short.get(id)!);
    },
    /** Preserve old missing-label evidence; require actual protected space and near identity. */
    namelessAudited(ids: string[]) {
      const wrong: string[] = [];
      const qualified: unknown[] = [];
      for (const id of ids) {
        const own = recorded.filter((line) => touches(line, id));
        rest(() => picture.show({ recorded, focus: id, own }, "home"));
        const opening = (picture as unknown as { last: Frame }).last;
        rest(() => picture.show({ recorded, own: [] }, "here"));
        if (scene.institutions.find((n) => n.id === id)?.name) continue;
        const raw = short.get(id)!;
        wrong.push(raw);
        // A programmatic near view alone cannot prove a physical tap.
        if (!releasedFocusCases.some(([covered]) => covered === id)) continue;
        const original = (picture as unknown as { last: Frame }).last;
        // Use the actual canvas marks without changing the missing-name frame.
        let paint = watchNet(below, above, sprites, () =>
          rest(() => picture.draw()),
        );
        const frame = (picture as unknown as { last: Frame }).last;
        if (
          !same(original.camera, frame.camera) ||
          !same([...original.positions], [...frame.positions]) ||
          !same(
            [...original.labels].map(([i, l]) => [i.id, l]),
            [...frame.labels].map(([i, l]) => [i.id, l]),
          )
        )
          continue;
        const space = releasedNameSpace(picture, frame, paint, id);
        if (!space) continue;
        const { point } = space;
        const stable =
          same(opening.camera, frame.camera) &&
          same(opening.positions.get(id), point);
        if (!stable || !space.painted || !space.visible) continue;
        const exactAt = (p: Point) => {
          const hit = picture.hit(p);
          return !!hit && "institution" in hit && hit.institution === id;
        };
        const both = (p: Point) =>
          exactAt(p) && exactAt({ x: Math.round(p.x), y: Math.round(p.y) });
        const hit = both(point);
        const near: unknown[] = [];
        let reached = false;
        for (let i = 0; i < 16; i++) {
          paint = watchNet(below, above, sprites, () =>
            rest(() => picture.move(1.25, point)),
          );
          const item = scene.institutions.find((n) => n.id === id);
          const member = observeNet(
            picture,
            scene,
            paint,
            [],
            [id],
            `near-${i}`,
          ).members.find((m) => m.id === id);
          const exact = !!item && both(item);
          const name = !!member?.name && completeMapName(member.name, raw);
          near.push({ i, member, exact, name });
          if (member?.painted && member.symbol && member.hit && exact && name) {
            reached = true;
            break;
          }
        }
        if (releasedNameQualification({ ...space, stable, reached })) {
          wrong.pop();
          qualified.push({
            id,
            raw,
            ...space,
            hit,
            stable,
            near,
          });
        }
      }
      return { wrong, qualified };
    },
    /** How far the lines around one institution differ once another was chosen. */
    trace(name: string, chosen: string) {
      const find = (short: string) =>
        full.institutions.find((n) => n.short === short)!.id;
      const sky = { recorded, own: [] };
      const target = find(name);
      const from = picture.look(target);
      if (!from) throw Error(`Missing trace target: ${name}`);
      // The sky can paint the target as a star without a scene entry. Bring
      // that target to the middle, using the same camera for both samples.
      const to = scene.institutions.some((n) => n.id === target)
        ? from
        : { x: width / 2, y: height / 2 };
      const close = () => {
        rest(() => picture.show(sky, "home"));
        rest(() => picture.move(1e6, from, to));
        return below
          .getContext("2d")!
          .getImageData(0, 0, below.width, below.height).data;
      };
      const before = close();
      const id = find(chosen);
      const own = recorded.filter((l) => l.source === id || l.target === id);
      rest(() => picture.show({ recorded, focus: id, own }, "home"));
      const after = close();
      let [drawn, other] = [0, 0];
      for (let i = 3; i < before.length; i += 4) {
        if (before[i] > 10) drawn++;
        if (Math.abs(before[i] - after[i]) > 10) other++;
      }
      return { drawn, other };
    },
    /** What the pale lines around a selection open, wherever they lie. */
    pale(name: string) {
      const id = full.institutions.find((n) => n.short === name)!.id;
      const own = recorded.filter((l) => l.source === id || l.target === id);
      rest(() => picture.show({ recorded, focus: id, own }, "home"));
      const told = new Set(scene.lines.map((l) => l.line));
      const found = new Set<string>();
      let tried = 0,
        met = 0;
      for (let x = 10; x < width; x += 7)
        for (let y = 10; y < height; y += 7) {
          tried++;
          const hit = picture.hit({ x, y });
          if (!hit || !("line" in hit) || told.has(hit.line)) continue;
          met++;
          found.add(hit.line.name);
        }
      return { lines: found.size, share: met / tried };
    },
    /** Around every institution, as close as one gets. */
    closest() {
      const found: string[] = [];
      const physical = new Set<string>();
      const omissions: { id: string; index: number }[] = [];
      const seen = new Map<string, Point>();
      const sky = { recorded, own: [] };
      const middle = { x: width / 2, y: height / 2 };
      const whole = drawn(() => picture.show(sky, "home"));
      const home = picture.place();
      /** Where this point of the screen lies in the sky, whatever its zoom. */
      const inSky = ({ x, y }: Point) => {
        const { zoom, ...at } = picture.place();
        return {
          x: at.x + ((x - middle.x) * unit) / zoom,
          y: at.y + ((y - middle.y) * unit) / zoom,
        };
      };
      rest(() => picture.move(1, middle, { x: middle.x + 10, y: middle.y }));
      const unit = ((home.x - picture.place().x) / 10) * home.zoom;
      rest(() => picture.show(sky, "home"));
      const stars = [...whole.values()].map(inSky);
      rest(() => picture.move(1e6, middle));
      const { zoom } = picture.place();
      const actualZoom = zoom / home.zoom;
      const qualifySynthetic =
        !!count &&
        count > atlas.graph.institutions.length &&
        actualZoom >= closestLimit(full.institutions.length);
      for (const at of stars) {
        const near = (p: Point) => gap(p, at) * (zoom / unit) < 1;
        if ([...seen.values()].some(near)) continue;
        const visit = () =>
          rest(() => picture.show(sky, { ...home, ...at, zoom }));
        const paint = qualifySynthetic
          ? watchNet(below, above, sprites, visit)
          : (visit(), undefined);
        found.push(...flaws());
        if (paint) {
          const ids = scene.institutions
            .filter(
              (n) =>
                !physical.has(n.id) &&
                n.x >= 140 &&
                n.y >= 80 &&
                n.x <= width - 140 &&
                n.y <= height - 80,
            )
            .map((n) => n.id);
          const measured = observeNet(
            picture,
            scene,
            paint,
            [],
            ids,
            "synthetic-closeup",
          );
          for (const m of measured.members)
            if (
              m.painted &&
              m.symbol &&
              m.hit &&
              m.name &&
              completeMapName(m.name, short.get(m.id)!)
            )
              physical.add(m.id);
        }
        for (const { id, x, y, name, symbol } of scene.institutions) {
          // At the edge a name would be cut off.
          if (x < 140 || y < 80 || x > width - 140 || y > height - 80) continue;
          seen.set(id, inSky({ x, y }));
          if (!symbol || !name) {
            omissions.push({ id, index: found.length });
            found.push(short.get(id) + " ohne Zeichen oder Namen");
          }
        }
      }
      const missing = full.institutions.filter((n) => !seen.has(n.id));
      found.push(...missing.map((n) => n.short + " nie zu sehen"));
      const raw = [...found];
      const proof = namedClosest([...new Set(omissions.map((o) => o.id))]);
      const qualified = omissions.filter((o) => proof.passes.includes(o.id));
      const missingPhysical = qualifySynthetic
        ? full.institutions.filter((n) => !physical.has(n.id)).map((n) => n.id)
        : [];
      const fallbackPhysical = missingPhysical.length
        ? namedClosest(missingPhysical, true)
        : undefined;
      for (const id of fallbackPhysical?.passes ?? []) physical.add(id);
      let binding: BindingPair | undefined;
      let witnessed = false;
      let bindingObservation:
        | { camera: ReturnType<Picture["place"]>; observation: NetObservation }
        | undefined;
      if (qualifySynthetic) {
        // Preselect possible binding pairs from measured browser lettering and
        // fixed planned sides. Qualification is from a later actual painted
        // pair; the model's near/closest value never supplies the bound.
        const actual = picture as unknown as { last: Frame; text: Measure };
        const layout = actual.last.sky;
        const small = symbolSizes(width <= height).small;
        const bodies: PhysicalBody[] = [...layout.places].map(([id, p]) => {
          const radius = fullSize(layout.degree(id), small) / 2;
          const measured = actual.text.block(
            id,
            layout.degree(id) ? [] : loneNote.map((text) => ({ text })),
          );
          const [left, top] = spots(
            { x: 0, y: 0 },
            radius,
            measured.width,
            measured.height,
          )[layout.sides.get(id)!];
          return {
            id,
            center: { x: p.x * layout.fit, y: p.y * layout.fit },
            radius,
            name: {
              left,
              top,
              right: left + measured.width,
              bottom: top + measured.height,
            },
          };
        });
        const low = closestLimit(full.institutions.length) / 1.25;
        const candidates: BindingPair[] = [];
        for (let i = 0; i < bodies.length; i++)
          for (let j = 0; j < i; j++) {
            const a = bodies[i],
              b = bodies[j];
            if (gap(a.center, b.center) * low > 500) continue;
            const candidate = physicalBinding(a, b, low, actualZoom);
            if (!candidate) continue;
            if (
              candidates.length < 8 ||
              candidate.required > candidates.at(-1)!.required
            ) {
              candidates.push(candidate);
              candidates.sort((a, b) => b.required - a.required);
              candidates.splice(8);
            }
          }
        // Reach both anchors through ordinary zoom and bounded pan, then
        // measure the actual painted labels/marks and exact rounded hits.
        for (const candidate of candidates) {
          rest(() => picture.show(sky, "home"));
          const ids = [candidate.first.id, candidate.second.id];
          const midpoint = () =>
            center({
              left: picture.look(ids[0])!.x,
              top: picture.look(ids[0])!.y,
              right: picture.look(ids[1])!.x,
              bottom: picture.look(ids[1])!.y,
            });
          const initial = midpoint();
          const anchor = {
            x: Math.max(12, Math.min(width - 12, initial.x)),
            y: Math.max(12, Math.min(height - 12, initial.y)),
          };
          for (let i = 0; i < 20; i++) {
            const before = picture.place().zoom;
            rest(() => picture.move(2, anchor));
            if (picture.place().zoom === before) break;
          }
          for (let i = 0; i < 50; i++) {
            const p = midpoint(),
              dx = middle.x - p.x,
              dy = middle.y - p.y;
            if (Math.hypot(dx, dy) < 0.1) break;
            rest(() =>
              picture.move(1, middle, {
                x: middle.x + Math.max(-width / 4, Math.min(width / 4, dx)),
                y: middle.y + Math.max(-height / 4, Math.min(height / 4, dy)),
              }),
            );
          }
          const painted = watchNet(below, above, sprites, () =>
            rest(() => picture.draw()),
          );
          const measured = observeNet(
            picture,
            scene,
            painted,
            [],
            ids,
            "synthetic-binding-pair",
          );
          if (
            Math.abs(picture.place().zoom / home.zoom - actualZoom) > 1e-6 ||
            !ids.every((id) =>
              measured.members.some(
                (m) =>
                  m.id === id &&
                  m.painted &&
                  m.symbol &&
                  m.hit &&
                  m.name &&
                  completeMapName(m.name, short.get(id)!),
              ),
            )
          )
            continue;
          const pair = ids.map((id) => {
            const n = scene.institutions.find((n) => n.id === id)!;
            const name = n.name!;
            return {
              id,
              center: { x: n.x / actualZoom, y: n.y / actualZoom },
              radius: n.size / 2,
              name: {
                left: name.left - n.x,
                top: name.top - n.y,
                right: name.right - n.x,
                bottom: name.bottom - n.y,
              },
            };
          });
          const observed = physicalBinding(pair[0], pair[1], low, actualZoom);
          if (observed && (!binding || observed.required > binding.required)) {
            binding = observed;
            witnessed = true;
            bindingObservation = {
              camera: picture.place(),
              observation: measured,
            };
          }
          if (binding && actualZoom <= binding.required * 1.25 + 1e-6) break;
        }
      }
      return {
        physicalProof: {
          count: full.institutions.length,
          actualStock: atlas.graph.institutions.length,
          physicalIds: physical.size,
          missingPhysical,
          fallbackPhysical,
          binding,
          witnessed,
          bindingObservation,
        },
        raw,
        qualified,
        proof,
        found: found.filter(
          (_, index) => !qualified.some((o) => o.index === index),
        ),
        zoom: zoom / home.zoom,
        ...measureClosest(full, width, height, seat),
        graphCount: full.institutions.length,
      };
    },
  };
}
declare global {
  interface Window {
    openMap: typeof open;
  }
}
window.openMap = open;
