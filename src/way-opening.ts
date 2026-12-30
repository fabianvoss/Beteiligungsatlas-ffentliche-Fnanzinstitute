// The single bounded alternative is only an opening choice. It must keep the
// actual way's geometry, values, names that have room, and exact hit targets.
import type { Frame, Item, Label } from "./frame.ts";
import { center, gap, square, overlaps, type Point } from "./point.ts";
import { hit, sceneOf } from "./touch.ts";
import { visibleStrokeLength } from "./texts.ts";
import { symbolSizes } from "./sizes.ts";

type Evidence = {
  frame: Frame;
  textBlockedOwn?: ReadonlySet<string>;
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
function owns(frame: Frame, item: Item, p: Point = item) {
  const found = hit(frame, p);
  return found && "institution" in found && found.institution === item.id;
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
  const deferred: string[] = [];
  for (const [id, { label }] of oldNames) {
    const next = newNames.get(id);
    if (!next) {
      if (!after.deferrableOwn?.has(id) || !before.textBlockedOwn.has(id))
        return;
      deferred.push(id);
    } else if (!sameName(label, next.label)) return;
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
    const target = hit(b, center(found.box));
    if (!target || !("line" in target) || target.line !== line) return;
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
    owns(near, next.item, center(next.label))
  );
}
