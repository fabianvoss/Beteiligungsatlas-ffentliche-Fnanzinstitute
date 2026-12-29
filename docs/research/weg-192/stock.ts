import { plexWidth } from "../../../tests/plex-widths.ts";
import { atlas, hyphenated } from "../../../src/model.ts";
import { stepLines } from "../../../src/surroundings.ts";
import { Lettering } from "../../../src/lettering.ts";
import { halfSymbol } from "../../../src/sizes.ts";
import { figureWidth } from "../../../src/lines.ts";
import { layoutWay, within } from "../../../src/way-layout.ts";
import { repairWay } from "../../../src/way-repair.ts";
import { square } from "../../../src/point.ts";
const measure = new Lettering(
  (id) => hyphenated(atlas.profile(id).short),
  plexWidth,
);
const unique = new Map();
let total = 0;
for (const { id } of atlas.graph.institutions)
  for (const view of [atlas.assetsNet(id, []), atlas.influenceNet(id, [])])
    for (const s of view.stakes) {
      total++;
      const ids = [...new Set(s.steps.flatMap((e) => [e.from, e.to]))],
        e = s.steps;
      if (ids.length > 14 || e.length < ids.length * 1.5) continue;
      const groups = new Map();
      for (const n of ids) {
        const from = e
            .filter((x) => x.to === n)
            .map((x) => x.from)
            .sort(),
          to = e
            .filter((x) => x.from === n)
            .map((x) => x.to)
            .sort();
        if (from.length !== 2 || to.length !== 1) continue;
        const k = JSON.stringify([from, to]);
        groups.set(k, (groups.get(k) ?? 0) + 1);
      }
      if ([...groups.values()].some((n) => n >= 4))
        unique.set(JSON.stringify([id, e.map((x) => [x.from, x.to, x.id])]), {
          id,
          s,
        });
    }
console.log("CASES", total, unique.size);
let guarded = 0,
  repaired = 0;
const timing = [];
for (const { id, s } of unique.values()) {
  const lines = stepLines(s.steps);
  const ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))],
    nodes = ids.map((id2) => ({
      id: id2,
      radius: halfSymbol(id2 === id, true),
      ...measure.block(id2),
    }));
  const edges = lines.map((l) => ({
    from: l.source,
    to: l.target,
    figure: l.value ? figureWidth(l, measure) : undefined,
  }));
  const foot = 103 + (s.elsewhere.length ? 34 : 0),
    screen = { width: 393, height: 538, narrow: true, foot },
    area = { width: 393, height: 538 - foot - 20, down: true };
  const begin = performance.now(),
    before = layoutWay(nodes, edges, area),
    t = performance.now() - begin;
  const will =
    before.zoom === 0.2 &&
    new Set(edges.map((e) => [e.from, e.to].sort().join(" "))).size ===
      edges.length &&
    edges.every(
      (e) => before.places.get(e.from)!.y < before.places.get(e.to)!.y,
    ) &&
    edges.some((e) =>
      nodes.some(
        (n) =>
          n.id !== e.from &&
          n.id !== e.to &&
          within(
            before.places.get(e.from)!,
            before.places.get(e.to)!,
            square(before.places.get(n.id)!, n.radius),
          ),
      ),
    );
  const r = performance.now(),
    after = repairWay(before, nodes, lines, id, screen, measure),
    delta = performance.now() - r;
  if (will) guarded++;
  if (before !== after) repaired++;
  timing.push({
    id,
    source: s.source,
    target: s.target,
    t,
    delta,
    will,
    changed: before !== after,
  });
  if (will || before !== after) console.log(JSON.stringify(timing.at(-1)));
}
const p = (a: number[]) => {
  const s = a.sort((a, b) => a - b);
  return [s[0], s[Math.floor(s.length / 2)], s.at(-1)];
};
console.log(
  "FINAL",
  JSON.stringify({
    total,
    candidates: unique.size,
    guarded,
    repaired,
    base: p(timing.map((x) => x.t)),
    repair: p(timing.map((x) => x.delta)),
    guardedRepair: p(timing.filter((x) => x.will).map((x) => x.delta)),
    endToEnd: p(timing.map((x) => x.t + x.delta)),
  }),
);
