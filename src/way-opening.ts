// The single bounded alternative is only an opening choice. It must keep the
// actual way's geometry, values, names that have room, and exact hit targets.
import type { Camera, Frame, Item, Label, Selection } from "./frame.ts";
import type { Line } from "./lines.ts";
import type { Screen } from "./open-sky.ts";
import type { Place } from "./picture.ts";
import { center, gap, square, overlaps, type Point } from "./point.ts";
import { hit, hitReference, sceneOf } from "./touch.ts";
import { visibleStrokeLength, type Memory, type WayOpening } from "./texts.ts";
import { symbolSizes } from "./sizes.ts";

type Evidence = {
  frame: Frame;
  textBlockedOwn?: ReadonlyMap<string, ReadonlySet<string>>;
  deferrableOwn?: ReadonlySet<string>;
};
const sameBox = (
  a: { left: number; right: number; top: number; bottom: number },
  b: typeof a,
) =>
  a.left === b.left &&
  a.right === b.right &&
  a.top === b.top &&
  a.bottom === b.bottom;
const sameName = (a: Label, b: Label) =>
  JSON.stringify(a.lines) === JSON.stringify(b.lines) &&
  JSON.stringify(a.rows) === JSON.stringify(b.rows);
function exactHit(
  frame: Frame,
  p: Point,
  matches: (found: ReturnType<typeof hit>) => boolean,
) {
  const rounded = { x: Math.round(p.x), y: Math.round(p.y) };
  return [p, rounded].every(
    (at) => matches(hit(frame, at)) && matches(hitReference(frame, at)),
  );
}
function owns(frame: Frame, item: Item, p: Point = item) {
  return exactHit(
    frame,
    p,
    (found) =>
      !!found && "institution" in found && found.institution === item.id,
  );
}
function hitsLine(frame: Frame, line: Line, p: Point) {
  return exactHit(
    frame,
    p,
    (found) => !!found && "line" in found && found.line === line,
  );
}
function names(frame: Frame) {
  return new Map(
    [...frame.labels].map(([item, label]) => [item.id, { item, label }]),
  );
}
export function acceptOpening(
  before: Evidence,
  after: Evidence,
  destination: string,
): string[] | undefined {
  const a = before.frame,
    b = after.frame;
  const way = b.selection?.way;
  if (!way || !before.textBlockedOwn?.size || a.morph !== 1 || b.morph !== 1)
    return;
  const oldNames = names(a),
    newNames = names(b);
  const own = b.items.filter((item) => way.sides.has(item.id));
  const size = symbolSizes(b.screen.narrow);
  const rim = {
    left: 0,
    top: 0,
    right: b.screen.width,
    bottom: b.screen.height - b.screen.foot,
  };
  if (
    own.length !== way.sides.size ||
    own.some((item) => {
      const radius = item.size / 2;
      return (
        !b.symbols.has(item) ||
        item.size !== (item.id === b.selection!.id ? size.large : size.small) ||
        item.x - radius < rim.left ||
        item.y - radius < rim.top ||
        item.x + radius > rim.right ||
        item.y + radius > rim.bottom ||
        !owns(b, item)
      );
    })
  )
    return;
  if (!newNames.has(b.selection!.id) || !newNames.has(destination)) return;
  if (
    a.positions.size !== b.positions.size ||
    [...a.positions].some(([id, p]) => gap(p, b.positions.get(id)!) !== 0)
  )
    return;
  const restored = own.filter(
    (item) =>
      before.textBlockedOwn!.has(item.id) &&
      ![...a.symbols].some((old) => old.id === item.id),
  );
  const deferred: string[] = [];
  for (const [id, { item, label }] of oldNames) {
    const next = newNames.get(id);
    if (!next) {
      // A prior optional name is eligible only if it was itself a restored
      // point's too-close name, or the actual earlier blocker of that glyph.
      // Its *finished* old box must intersect the restored full square;
      // otherwise earlier transient Board placement proves no causal loss.
      if (
        !after.deferrableOwn?.has(id) ||
        !restored.some(
          (glyph) =>
            (glyph.id === id ||
              before.textBlockedOwn!.get(glyph.id)?.has(id)) &&
            overlaps(label, square(glyph, glyph.size / 2)),
        )
      )
        return;
      deferred.push(id);
    } else if (
      !sameName(label, next.label) ||
      (owns(a, item, center(label)) && !owns(b, next.item, center(next.label)))
    )
      return;
  }
  for (const { item, label } of newNames.values())
    if (way.sides.has(item.id) && !owns(b, item, center(label))) return;
  // No change in any line or measured figure. Each actual hit remains exact.
  if (
    a.open.length !== b.open.length ||
    a.open.some(
      (o, i) =>
        o.line !== b.open[i].line ||
        o.own !== b.open[i].own ||
        gap(o.from, b.open[i].from) !== 0 ||
        gap(o.to, b.open[i].to) !== 0,
    )
  )
    return;
  if (
    a.figures.length !== b.figures.length ||
    a.figures.some(
      (f) =>
        !b.figures.some(
          (g) => g.line === f.line && g.text === f.text && sameBox(f, g),
        ),
    )
  )
    return;
  const drawn = sceneOf(b);
  for (const line of way.lines) {
    const found = drawn.lines.find((l) => l.line === line);
    if (!found || (line.value && !found.figure)) return;
    if (!hitsLine(b, line, center(found.box))) return;
  }
  for (const previous of sceneOf(a).lines) {
    if (!hitsLine(a, previous.line, center(previous.box))) continue;
    const next = drawn.lines.find((l) => l.line === previous.line);
    if (!next || !hitsLine(b, next.line, center(next.box))) return;
  }
  const erased = (frame: Frame) => [
    ...frame.labels.values(),
    ...frame.figures,
    ...(frame.headings ?? []),
  ];
  const oldErase = erased(a),
    newErase = erased(b);
  if (
    b.open.some(
      (o) =>
        o.own &&
        visibleStrokeLength(o, rim, newErase) + 1e-6 <
          visibleStrokeLength(o, rim, oldErase),
    )
  )
    return;
  const full = own.map((item) => square(item, item.size / 2));
  if (
    full.some((box, i) =>
      full.slice(i + 1).some((other) => overlaps(box, other)),
    ) ||
    full.some((box) => newErase.some((other) => overlaps(box, other)))
  )
    return;
  if (
    newErase.some((box, i) =>
      newErase.slice(i + 1).some((other) => overlaps(box, other)),
    )
  )
    return;
  return deferred;
}
export function provesDeferredName(before: Frame, near: Frame, id: string) {
  const original = names(before).get(id),
    next = names(near).get(id);
  return (
    !!original &&
    !!next &&
    near.symbols.has(next.item) &&
    sameName(original.label, next.label) &&
    owns(near, next.item) &&
    owns(near, next.item, center(next.label)) &&
    sceneOf(near)
      .lines.filter((line) => line.own)
      .every((line) => hitsLine(near, line.line, center(line.box)))
  );
}

/** An accepted, not prospective, opening mode. Only the exact saved instance
 * of this Place may replay it. Old/copied/serialized places are ordinary. */
export type AcceptedOpening = Readonly<{
  camera: Camera;
  mode: Extract<WayOpening, { kind: "symbols-first" }>;
  memory: Memory;
}>;
export type OpeningIdentity = Readonly<{
  selection: Selection;
  screen: Screen;
  recorded: readonly Line[];
  fit: number;
  measure: number;
  content: string;
}>;
type SavedOpening = Readonly<{
  accepted: AcceptedOpening;
  identity: OpeningIdentity;
  texts: Place["texts"];
}>;
const sameCamera = (a: Camera, b: Camera) =>
  a.x === b.x && a.y === b.y && a.k === b.k;
const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
function sameOrdered<T>(
  a: ReadonlyMap<string, T>,
  b: ReadonlyMap<string, T>,
  equal: (a: T, b: T) => boolean,
) {
  if (a.size !== b.size) return false;
  const other = [...b];
  return [...a].every(
    ([id, value], i) => id === other[i][0] && equal(value, other[i][1]),
  );
}
function sameGeometry(a: Selection, b: Selection) {
  return (
    !!a.way &&
    !!b.way &&
    a.id === b.id &&
    a.k0 === b.k0 &&
    a.opens === b.opens &&
    a.roomy === b.roomy &&
    a.way.destination === b.way.destination &&
    sameBox(a.way.box, b.way.box) &&
    samePoint(a.way.middle, b.way.middle) &&
    sameOrdered(a.way.sides, b.way.sides, (a, b) => a === b) &&
    sameOrdered(a.members, b.members, (a, b) => a === b) &&
    sameOrdered(a.net, b.net, samePoint)
  );
}
function sameScreen(a: Screen, b: Screen) {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.foot === b.foot &&
    a.narrow === b.narrow
  );
}
/** The navigation already stores and passes the exact Place object. The
 * provenance belongs only to that saved accepted opening, in this Picture.
 * A WeakMap neither changes Place's persisted shape nor retains old history. */
export class SavedWayOpenings {
  private known = new WeakMap<Place, SavedOpening>();
  remember(place: Place, accepted: AcceptedOpening, identity: OpeningIdentity) {
    if (
      place.texts?.of !== identity.content ||
      place.x !== accepted.camera.x ||
      place.y !== accepted.camera.y ||
      place.zoom !== accepted.camera.k / identity.fit
    )
      return;
    this.known.set(place, { accepted, identity, texts: place.texts });
  }
  replay(
    place: Place,
    identity: OpeningIdentity,
    camera: Camera,
  ): AcceptedOpening | undefined {
    const saved = this.known.get(place);
    if (
      !saved ||
      saved.texts !== place.texts ||
      place.texts?.of !== identity.content
    )
      return;
    const old = saved.identity,
      accepted = saved.accepted;
    if (
      old.measure !== identity.measure ||
      old.recorded !== identity.recorded ||
      old.fit !== identity.fit ||
      old.content !== identity.content ||
      !sameScreen(old.screen, identity.screen) ||
      !sameGeometry(old.selection, identity.selection) ||
      !sameCamera(camera, accepted.camera) ||
      place.x !== camera.x ||
      place.y !== camera.y ||
      place.zoom !== camera.k / identity.fit
    )
      return;
    return accepted;
  }
}
