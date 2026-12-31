// A missing name or symbol at opening is justified by measured obstacles,
// never by the count of members or a name on an exception list.
import { spots } from "../src/closeup.ts";
import type { Frame } from "../src/frame.ts";
import { Lettering, nameWidth } from "../src/lettering.ts";
import { figureText, figureWidth, rowsOf, type Line } from "../src/lines.ts";
import { hyphenated } from "../src/model.ts";
import type { Picture, Scene } from "../src/picture.ts";
import { crosses, gap, overlaps, square, type Rect } from "../src/point.ts";
import { halfSymbol } from "../src/sizes.ts";
import { figurePlace } from "../src/way-layout.ts";
import { visibleLength } from "./physical-way.ts";
import { completeMapName } from "./selected-name.ts";
import type { NetObservation } from "./net-reachability.ts";

export function openingSpace(
  picture: Picture,
  scene: Scene,
  observation: NetObservation,
  own: readonly Line[],
  members: readonly string[],
) {
  const frame = (picture as unknown as { last: Frame }).last;
  const { width, height, narrow } = frame.screen;
  const errors: string[] = [];
  const evidence: {
    id: string;
    kind: string;
    blocked: { side: number; width: number; by: string[] }[];
  }[] = [];
  const floor = height - scene.foot - (scene.unnamed ? 18 : 2);
  const outside = (b: Rect) =>
    b.left < 2 || b.top < 2 || b.right > width - 2 || b.bottom > floor;
  const places = new Map(scene.institutions.map((p) => [p.id, p]));
  const lettering = new Lettering((id) =>
    hyphenated(frame.institutions.get(id)!.short),
  );
  const labels = [...frame.labels].map(([item, box]) => ({
    id: "name:" + item.id,
    box,
  }));
  const figures = frame.figures.map((box) => ({
    id: "quote:" + box.line.id,
    box,
  }));
  const protectedPoints = members.flatMap((id) => {
    const p = places.get(id);
    return p ? [{ id, box: square(p, 9) }] : [];
  });
  const symbols = scene.institutions.filter((p) => p.symbol);
  const shortage = new Set<string>();
  const visible = { left: 2, top: 2, right: width - 2, bottom: floor };
  for (const id of members) {
    const p = places.get(id),
      seen = observation.members.find((m) => m.id === id);
    if (!p || !seen) continue; // Representation is checked separately.
    const full = frame.institutions.get(id)!.short;
    if (p.name && (!seen.name || !completeMapName(seen.name, full)))
      errors.push("clipped or incomplete opening name:" + id);
    if (p.symbol && !seen.symbol) errors.push("clipped opening symbol:" + id);
    if (!p.symbol) {
      const radius = halfSymbol(id === scene.focus, narrow);
      const box = square(p, radius);
      const blockers = [
        ...symbols
          .filter(
            (q) =>
              q.id !== id &&
              gap(p, q) < Math.max(radius * 2 + 2, radius + q.size / 2),
          )
          .map((q) => "symbol:" + q.id),
        ...labels.filter((l) => overlaps(box, l.box)).map((l) => l.id),
      ];
      evidence.push({
        id,
        kind: "symbol",
        blocked: [{ side: -1, width: radius * 2, by: blockers }],
      });
      if (!blockers.length)
        errors.push("opening symbol has unobstructed space:" + id);
    }
    if (p.name) continue;
    const rows = (frame.selection?.figures.get(id) ?? []).flatMap(rowsOf);
    const radius = p.symbol ? halfSymbol(id === scene.focus, narrow) : 5;
    const obstacles = [
      // A lower-priority name or symbol alone does not establish that the
      // selected name cannot fit. Its neighbors still keep their own stars.
      ...symbols
        .filter((q) => id !== scene.focus || q.id === id)
        .map((q) => ({ id: "symbol:" + q.id, box: square(q, q.size / 2) })),
      ...protectedPoints
        .filter((q) => q.id !== id)
        .map((q) => ({ id: "protected:" + q.id, box: q.box })),
      ...(id === scene.focus ? [] : [...labels, ...figures]),
    ];
    // Independently examine the same ordinary straight/diagonal slots, not
    // only the allocator's current first choice. A free geometric slot is a
    // concrete unresolved case, not an automatic permission to hide a name.
    const allowed =
      id === scene.focus
        ? frame.selection!.sides
        : Array.from({ length: 16 }, (_, i) => i);
    const candidates = (withRows: boolean) =>
      (id !== scene.focus && !narrow ? [150, nameWidth] : [nameWidth]).flatMap(
        (wrap) => {
          const block = lettering.block(id, withRows ? rows : [], wrap);
          return allowed.map((side) => {
            const [left, top] = spots(p, radius, block.width, block.height)[
              side
            ];
            const box = {
              left,
              top,
              right: left + block.width,
              bottom: top + block.height,
            };
            return {
              side,
              width: block.width,
              by: [
                ...(outside(box) ? ["edge"] : []),
                ...obstacles
                  .filter((o) => overlaps(box, o.box))
                  .map((o) => o.id),
              ],
            };
          });
        },
      );
    const alone = candidates(false);
    const together = candidates(true);
    evidence.push({ id, kind: "name-only", blocked: alone });
    if (rows.length)
      evidence.push({ id, kind: "name-and-quotes", blocked: together });
    if (together.length && together.every((c) => c.by.length)) shortage.add(id);
    if (!alone.length || alone.some((c) => !c.by.length))
      errors.push("opening name has unresolved possible space:" + id);
  }
  for (const line of own) {
    if (!line.value) continue;
    const observed = observation.lines.find((l) => l.id === line.id);
    if (observed?.quote !== undefined) {
      if (observed.quote !== figureText(line))
        errors.push("inexact opening quote:" + line.id);
      continue;
    }
    const holder = [...(frame.selection?.figures ?? [])].find(([, lines]) =>
      lines.includes(line),
    )?.[0];
    if (!holder || !shortage.has(holder))
      errors.push("opening quote lacks measured shortage:" + line.id);
    const open = frame.open.find((o) => o.own && o.line === line);
    if (open) {
      const obstacles = [
        ...labels,
        ...figures,
        ...symbols.map((p) => ({
          id: "symbol:" + p.id,
          box: square(p, p.size / 2),
        })),
        ...protectedPoints.map((p) => ({
          id: "protected:" + p.id,
          box: p.box,
        })),
      ];
      const tried: { side: number; width: number; by: string[] }[] = [];
      const width = figureWidth(line, lettering);
      const possible = figurePlace(open.from, open.to, width, (box) => {
        const by = [
          ...(outside(box) ? ["edge"] : []),
          ...obstacles.filter((o) => overlaps(box, o.box)).map((o) => o.id),
        ];
        for (const other of frame.open)
          if (other !== open && other.own && crosses(other.from, other.to, box))
            by.push("line:" + other.line.id);
        if (
          visibleLength({ ...open, width: 1.2 }, visible, [
            ...obstacles.map((o) => o.box),
            box,
          ]) <= 1e-6
        )
          by.push("would hide own line");
        tried.push({ side: tried.length, width, by });
        return !by.length;
      });
      evidence.push({ id: line.id, kind: "quote-on-line", blocked: tried });
      if (possible)
        errors.push(
          "opening quote has unresolved possible space on its own line:" +
            line.id,
        );
    }
  }
  return { errors, evidence };
}
