import { atlas, hyphenated } from "../../../src/model.ts";
import { stepLines } from "../../../src/surroundings.ts";
import { Lettering } from "../../../src/lettering.ts";
import { halfSymbol, symbolSizes } from "../../../src/sizes.ts";
import { figureWidth, type Line } from "../../../src/lines.ts";
import {
  layoutWay,
  nameBox,
  within,
  figurePlace,
  type WayLayout,
  type Side,
} from "../../../src/way-layout.ts";
import { placeTexts, type Want } from "../../../src/texts.ts";
import {
  gap,
  overlaps,
  square,
  holds,
  off,
  type Point,
} from "../../../src/point.ts";
import { plexWidth } from "../../../tests/plex-widths.ts";
import { readFileSync } from "node:fs";

type Node = { id: string; radius: number; width: number; height: number };
type Edge = { from: string; to: string; figure?: number };
type P = Point & { side: Side };
type Places = Map<string, P>;
type Screen = { width: number; height: number; foot: number; narrow: boolean };
const z = 0.44;
const turn = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const orient = (a: Point, b: Point, c: Point) =>
  Math.abs(turn(a, b, c)) <= 1e-10 * gap(a, b) * gap(a, c)
    ? 0
    : Math.sign(turn(a, b, c));
function contacts(places: ReadonlyMap<string, Point>, edges: Edge[]) {
  let strict = 0,
    touch = 0,
    raw = 0;
  for (const [i, e] of edges.entries()) {
    const a = places.get(e.from)!,
      b = places.get(e.to)!;
    for (const f of edges.slice(i + 1)) {
      if (new Set([e.from, e.to, f.from, f.to]).size !== 4) continue;
      const c = places.get(f.from)!,
        d = places.get(f.to)!;
      if (
        turn(a, b, c) * turn(a, b, d) < 0 &&
        turn(c, d, a) * turn(c, d, b) < 0
      )
        raw++;
      if (
        Math.max(a.x, b.x) < Math.min(c.x, d.x) ||
        Math.max(c.x, d.x) < Math.min(a.x, b.x) ||
        Math.max(a.y, b.y) < Math.min(c.y, d.y) ||
        Math.max(c.y, d.y) < Math.min(a.y, b.y)
      )
        continue;
      const s = orient(a, b, c) * orient(a, b, d),
        t = orient(c, d, a) * orient(c, d, b);
      if (s <= 0 && t <= 0) {
        touch++;
        if (s < 0 && t < 0) strict++;
      }
    }
  }
  return { strict, touch, raw };
}
function diagram(
  nodes: Node[],
  edges: Edge[],
  screen: Screen,
  spread: number,
  late: boolean,
  mirror: boolean,
  stagger: number,
) {
  const ids = nodes.map((n) => n.id),
    rad = new Map(nodes.map((n) => [n.id, n.radius]));
  // The layers and ordering depend only on connectivity. A long edge is a
  // virtual lane at every intermediate rank. Virtual lanes are NOT drawn.
  const incoming = new Map(
    ids.map((id) => [id, edges.filter((e) => e.to === id).map((e) => e.from)]),
  );
  const outgoing = new Map(
    ids.map((id) => [id, edges.filter((e) => e.from === id).map((e) => e.to)]),
  );
  const levels = new Map<string, number>(),
    rest = new Set(ids);
  while (rest.size) {
    const before = rest.size;
    for (const id of rest)
      if (incoming.get(id)!.every((a) => levels.has(a))) {
        levels.set(
          id,
          Math.max(0, ...incoming.get(id)!.map((a) => levels.get(a)! + 1)),
        );
        rest.delete(id);
      }
    if (rest.size === before) return;
  }
  if (late)
    for (const id of [...ids].sort((a, b) => levels.get(b)! - levels.get(a)!)) {
      const out = outgoing.get(id)!;
      if (out.length && incoming.get(id)!.length)
        levels.set(
          id,
          Math.max(
            levels.get(id)!,
            Math.min(...out.map((a) => levels.get(a)!)) - 1,
          ),
        );
    }
  const ballots = new Map<string, number>();
  const original = [...new Set(levels.values())].sort((a, b) => a - b);
  let cursor = 0;
  for (const l of original) {
    const members = ids.filter((id) => levels.get(id) === l);
    // Stable sorting uses connectivity, not measured name widths or the data's identifiers.
    members.sort(
      (a, b) =>
        incoming.get(b)!.length -
          outgoing.get(b)!.length -
          (incoming.get(a)!.length - outgoing.get(a)!.length) ||
        ids.indexOf(a) - ids.indexOf(b),
    );
    for (const [i, id] of members.entries())
      ballots.set(id, cursor + Math.floor(i / spread));
    cursor += Math.ceil(members.length / spread);
  }
  const layers = Array.from({ length: cursor }, () => [] as string[]),
    arcs: [string, string][] = [];
  for (const id of ids) layers[ballots.get(id)!].push(id);
  for (const [ei, e] of edges.entries()) {
    let p = e.from;
    for (let l = ballots.get(e.from)! + 1; l < ballots.get(e.to)!; l++) {
      const v = "$" + ei + ":" + l;
      layers[l].push(v);
      arcs.push([p, v]);
      p = v;
    }
    arcs.push([p, e.to]);
  }
  const lane = new Map<string, number>();
  const settle = (row: string[]) =>
    row.forEach((v, i) => lane.set(v, i - (row.length - 1) / 2));
  layers.forEach(settle);
  for (let round = 0; round < 6; round++)
    for (const row of round % 2 ? [...layers].reverse() : layers) {
      const pull = new Map(
        row.map((v) => {
          const ns = arcs.flatMap(([a, b]) =>
            a === v ? [lane.get(b)!] : b === v ? [lane.get(a)!] : [],
          );
          return [
            v,
            ns.length
              ? ns.reduce((s, n) => s + n, 0) / ns.length
              : lane.get(v)!,
          ];
        }),
      );
      row.sort((a, b) => pull.get(a)! - pull.get(b)!);
      settle(row);
    }
  const W = screen.width,
    H = screen.height - screen.foot - 20,
    rmax = Math.max(...nodes.map((n) => n.radius));
  const lo = rmax + 3,
    hi = W - rmax - 3;
  const positions = new Map<string, P>();
  const realCounts = layers.map(
    (row) => row.filter((id) => rad.has(id)).length,
  );
  const extra = Math.max(0, H - 2 * lo - 20 * (layers.length - 1)),
    weight = realCounts.map((n) => Math.max(0, n - 1));
  const allWeight = weight.reduce((a, b) => a + b, 0) || 1;
  const fraction = 0.65,
    bands = weight.map((w) => (extra * fraction * w) / allWeight);
  const separation =
    20 +
    (extra - bands.reduce((a, b) => a + b, 0)) / Math.max(1, layers.length - 1);
  let startY = lo;
  const ys = bands.map((b) => {
    const y = startY;
    startY += b + separation;
    return y;
  });
  for (const [l, row] of layers.entries()) {
    // Give a station its diameter and each bypassing line its own channel.
    // Pack all with the same scale; use the actual straight edge intervals later.
    const weights = row.map((id) => (rad.has(id) ? rad.get(id)! * 2 + 10 : 10));
    const length = weights.reduce((a, b) => a + b, 0);
    let pos = 0;
    for (const [i, id] of row.entries()) {
      const x = lo + ((hi - lo) * (pos + weights[i] / 2)) / Math.max(1, length);
      pos += weights[i];
      if (rad.has(id)) {
        const peers = row.filter((id) => rad.has(id));
        let index = peers.indexOf(id);
        if (stagger === 1) index = peers.length - 1 - index;
        if (stagger === 2) {
          const order = [...peers].sort(
            (a, b) =>
              Math.abs(peers.indexOf(b) - (peers.length - 1) / 2) -
              Math.abs(peers.indexOf(a) - (peers.length - 1) / 2),
          );
          index = order.indexOf(id);
        }
        const y =
          ys[l] +
          bands[l] * (peers.length === 1 ? 0.5 : index / (peers.length - 1));
        positions.set(id, {
          x: mirror ? W - x : x,
          y,
          side: x < W / 2 ? 1 : 0,
        });
      }
    }
  }
  // The actual line is straight. Recompute its forbidden x interval at a
  // station's y (including the station radius, over the whole rectangle).
  // Every layer can shift across its channel, but never changes rank.
  function forbidden(id: string) {
    const p = positions.get(id)!,
      r = rad.get(id)! + 2,
      intervals: [number, number][] = [];
    for (const e of edges) {
      if (e.from === id || e.to === id) continue;
      const a = positions.get(e.from)!,
        b = positions.get(e.to)!;
      const min = Math.max(Math.min(a.y, b.y), p.y - r),
        max = Math.min(Math.max(a.y, b.y), p.y + r);
      if (min > max) continue;
      let x1 = a.x,
        x2 = b.x;
      if (a.y !== b.y) {
        x1 = a.x + ((b.x - a.x) * (min - a.y)) / (b.y - a.y);
        x2 = a.x + ((b.x - a.x) * (max - a.y)) / (b.y - a.y);
      }
      intervals.push([Math.min(x1, x2) - r, Math.max(x1, x2) + r]);
    }
    for (const n of nodes) {
      if (n.id === id) continue;
      const q = positions.get(n.id)!;
      if (Math.abs(p.y - q.y) < r + n.radius + 2)
        intervals.push([q.x - r - n.radius - 2, q.x + r + n.radius + 2]);
    }
    return intervals.sort((a, b) => a[0] - b[0]);
  }
  function cost() {
    let s = 0;
    const at = (id: string) => positions.get(id)!;
    for (const n of nodes) {
      const p = at(n.id),
        b = square(p, n.radius + 1);
      if (p.x < n.radius + 3 || p.x > W - n.radius - 3) s += 1000;
      for (const m of nodes)
        if (n !== m && overlaps(b, square(at(m.id), m.radius + 1))) s += 300;
      for (const e of edges)
        if (e.from !== n.id && e.to !== n.id) {
          const through = within(at(e.from), at(e.to), b, 1);
          s += through * 2000 + (through > 0 ? 300 : 0);
        }
    }
    for (const e of edges) {
      const a = at(e.from),
        b = at(e.to),
        seen = gap(a, b) - rad.get(e.from)! - rad.get(e.to)!;
      s += Math.max(0, 26 - seen) * 8 + Math.max(0, 20 + a.y - b.y) * 10;
    }
    // Shared arcs need an opening angle so that their figures do not compete for
    // the same small strip. The source remains in the middle unless the actual
    // channel constraints require otherwise.
    for (const [i, e] of edges.entries())
      for (const f of edges.slice(i + 1)) {
        const common =
          e.from === f.from ? e.from : e.to === f.to ? e.to : undefined;
        if (!common) continue;
        const a = at(common),
          b = at(e.from === common ? e.to : e.from),
          c = at(f.from === common ? f.to : f.from);
        const sine = Math.abs(turn(a, b, c)) / (gap(a, b) * gap(a, c) || 1);
        s += Math.max(0, 0.16 - sine) * 300;
      }
    for (const id of ids)
      if (!incoming.get(id)!.length) s += 0.06 * Math.abs(at(id).x - W / 2);
    return s + contacts(positions, edges).touch * 20;
  }
  const ordered = [...ids].sort((a, b) => ballots.get(a)! - ballots.get(b)!);
  // A small number of deterministic sweeps; try legal interval boundaries,
  // never a pseudo-random change, and retain improvements only.
  let best = cost();
  for (let round = 0; round < 4; round++) {
    let moved = false;
    for (const id of round % 2 ? [...ordered].reverse() : ordered) {
      const p = positions.get(id)!,
        old = p.x,
        r = rad.get(id)!;
      const intervals = forbidden(id);
      const candidates = [
        old,
        r + 3,
        W - r - 3,
        W / 2,
        ...intervals.flatMap(([a, b]) => [a - 1, b + 1]),
      ]
        .filter((x) => x >= r + 3 && x <= W - r - 3)
        .sort((a, b) => Math.abs(a - old) - Math.abs(b - old));
      let x = old;
      // Limited to four nearest channel boundaries, plus the old coordinate.
      for (const c of candidates.slice(0, 5)) {
        p.x = c;
        const next = cost();
        if (next < best - 1e-6) {
          best = next;
          x = c;
          moved = true;
        }
      }
      p.x = x;
    }
    if (!moved) break;
  }
  // Convert opening-frame coordinates to the way's map coordinates.
  return new Map(
    [...positions]
      .sort((a, b) => a[1].y - b[1].y)
      .map(([id, p]) => [
        id,
        {
          ...p,
          x: (p.x - W / 2) / z,
          y: (p.y - (screen.height - screen.foot) / 2) / z,
        },
      ]),
  );
}
function assess(
  focus: string,
  nodes: Node[],
  lines: Line[],
  edges: Edge[],
  measure: Lettering,
  screen: Screen,
  old: WayLayout,
  places: Places,
) {
  const { width: W, height, foot } = screen,
    H = height - foot - 20;
  const { small, large } = symbolSizes(true);
  function board(places: Places, zoom: number, m: Point, near = false) {
    const scr = near
      ? { width: W / z + 400, height: H / z + 400, foot: 0, narrow: true }
      : screen;
    const at = (id: string) => {
      const p = places.get(id)!;
      return {
        x: (p.x - m.x) * zoom + scr.width / 2,
        y: (p.y - m.y) * zoom + (scr.height - scr.foot) / 2,
      };
    };
    const wants: Want[] = [...places.keys()]
      .sort((a, b) =>
        a === focus
          ? -1
          : b === focus
            ? 1
            : places.get(a)!.y - places.get(b)!.y,
      )
      .map((id) => ({
        id,
        ...at(id),
        degree: 0,
        alpha: 1,
        role: id === focus ? "chosen" : "neighbor",
        size: id === focus ? large : small,
        name: true,
        rows: [],
        first: places.get(id)!.side,
        sides: near ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6, 7],
      }));
    const open = lines.map((line) => ({
      line,
      own: true,
      from: at(line.source),
      to: at(line.target),
    }));
    return {
      at,
      open,
      placed: placeTexts(
        wants,
        {
          screen: scr,
          zoom: 1,
          sparse: false,
          open,
          net: { way: true, figures: false },
        },
        { sides: new Map(), slots: new Map() },
        measure,
      ),
    };
  }
  const base = board(old.places, old.zoom, old.middle).placed;
  const near = board(places, 1, { x: 0, y: 0 }, true).placed;
  for (const p of places) {
    const side = near.memory.sides.get(p[0]);
    if (side !== undefined && side < 4) p[1].side = side as Side;
  }
  const ob = board(places, z, { x: 0, y: 0 });
  const at = ob.at;
  const signs = nodes.map((n) => ({
    id: n.id,
    box: square(at(n.id), n.radius),
  }));
  const faults = { edge: 0, overlap: 0, foreign: 0, short: 0, back: 0 };
  for (const [i, s] of signs.entries()) {
    const p = at(s.id);
    if (
      p.x < 16 ||
      p.x > W - 16 ||
      p.y < 16 ||
      p.y > height - foot - 16 ||
      s.box.left < 3 ||
      s.box.right > W - 3 ||
      s.box.top < 3 ||
      s.box.bottom > H - 3
    )
      faults.edge++;
    for (const o of signs.slice(i + 1))
      if (overlaps(s.box, o.box)) faults.overlap++;
    for (const e of edges)
      if (
        e.from !== s.id &&
        e.to !== s.id &&
        within(at(e.from), at(e.to), s.box, 1)
      )
        faults.foreign++;
  }
  for (const e of edges) {
    const a = at(e.from),
      b = at(e.to);
    if (b.y - a.y < 20) faults.back++;
    if (
      gap(a, b) -
        nodes.find((n) => n.id === e.from)!.radius -
        nodes.find((n) => n.id === e.to)!.radius <
      26
    )
      faults.short++;
  }
  const namesLost = [...base.labels.keys()].filter(
    (id) => !ob.placed.labels.has(id),
  );
  const figsLost = base.figures
    .map((f) => f.line.id)
    .filter((id) => !ob.placed.figures.some((f) => f.line.id === id));
  const cross = contacts(places, edges),
    cap = contacts(old.places, edges);
  const nearMissing = nodes
      .filter((n) => !near.labels.has(n.id))
      .map((n) => n.id),
    nearNames = nearMissing.length,
    nearFigures = lines.filter(
      (l) => l.value && !near.figures.some((f) => f.line.id === l.id),
    ).length;
  const nearSpaces = nodes.flatMap((n) => [
    { id: n.id, box: square(places.get(n.id)!, n.radius) },
    {
      id: n.id,
      box: nameBox(
        places.get(n.id)!,
        places.get(n.id)!.side,
        n.radius,
        n.width,
        n.height,
      ),
    },
  ]);
  let nearGeometry = 0;
  for (const [i, s] of nearSpaces.entries()) {
    for (const t of nearSpaces.slice(i + 1))
      if (s.id !== t.id && overlaps(s.box, t.box)) nearGeometry++;
    for (const e of edges)
      if (
        e.from !== s.id &&
        e.to !== s.id &&
        within(places.get(e.from)!, places.get(e.to)!, s.box, 1)
      )
        nearGeometry++;
  }
  const hard = Object.values(faults).reduce((a, b) => a + b, 0);
  const score =
    hard * 100 +
    nearNames * 40 +
    nearFigures * 40 +
    nearGeometry * 40 +
    namesLost.length * 30 +
    figsLost.length * 30 +
    Math.max(0, cross.touch - cap.touch) * 50 +
    Math.max(0, cross.strict - cap.raw) * 50;
  const reserves = figsLost.map((id) => {
    const step = ob.open.find((o) => o.line.id === id)!;
    const w = figureWidth(step.line, measure);
    // Select the slot with the fewest actual allocated obstructions. A direct
    // endpoint shift or a blocking station's room is the only next candidate.
    const slots = [0.5, 0.4, 0.6, 0.3, 0.7]
      .map((t) => {
        const p = {
          x: step.from.x + (step.to.x - step.from.x) * t,
          y: step.from.y + (step.to.y - step.from.y) * t,
        };
        const b = {
          left: p.x - w / 2,
          right: p.x + w / 2,
          top: p.y - 7,
          bottom: p.y + 7,
        };
        const blockers = new Set<string>();
        for (const n of nodes)
          if (overlaps(b, square(at(n.id), n.radius + 1))) blockers.add(n.id);
        for (const [id, l] of ob.placed.labels)
          if (overlaps(b, l)) blockers.add(id);
        for (const f of ob.placed.figures)
          if (overlaps(b, f)) {
            blockers.add(f.line.source);
            blockers.add(f.line.target);
          }
        for (const o of ob.open)
          if (o !== step && within(o.from, o.to, b)) {
            blockers.add(o.line.source);
            blockers.add(o.line.target);
          }
        return { t, blockers: [...blockers], p };
      })
      .sort((a, b) => a.blockers.length - b.blockers.length);
    return { id, endpoints: [step.line.source, step.line.target], ...slots[0] };
  });
  return {
    faults,
    namesLost,
    figsLost,
    cross,
    cap,
    nearNames,
    nearMissing,
    nearFigures,
    nearGeometry,
    symbols: ob.placed.symbols.size,
    names: ob.placed.labels.size,
    figures: ob.placed.figures.length,
    score,
    reserves,
  };
}
function run(focus: string, stake: any, factor = 1) {
  const lines = stepLines(stake.steps),
    ids = [...new Set(lines.flatMap((l) => [l.source, l.target]))],
    measure = new Lettering(
      (id) => hyphenated(atlas.profile(id).short),
      (s, f) => plexWidth(s, f) * factor,
    );
  const screen = {
    width: 393,
    height: 538,
    foot: 103 + (stake.elsewhere.length ? 34 : 0),
    narrow: true,
  };
  const area = {
    width: 393,
    height: screen.height - screen.foot - 20,
    down: true,
  };
  const nodes = ids.map((id) => ({
    id,
    radius: halfSymbol(id === focus, true),
    ...measure.block(id),
  }));
  const edges = lines.map((l) => ({
    from: l.source,
    to: l.target,
    figure: l.value ? figureWidth(l, measure) : undefined,
  }));
  const old = layoutWay(nodes, edges, area);
  if (
    process.argv.includes("--guards") &&
    (old.zoom !== 0.2 ||
      !edges.some((e) =>
        nodes.some(
          (n) =>
            n.id !== e.from &&
            n.id !== e.to &&
            within(
              old.places.get(e.from)!,
              old.places.get(e.to)!,
              square(old.places.get(n.id)!, n.radius),
            ),
        ),
      ))
  )
    return;
  const start = performance.now(),
    results = [];
  for (const spread of [99])
    for (const late of [false, true])
      for (const mirror of [false, true])
        for (const stagger of [0, 1, 2]) {
          const places = diagram(
            nodes,
            edges,
            screen,
            spread,
            late,
            mirror,
            stagger,
          );
          if (!places) continue;
          const result = assess(
            focus,
            nodes,
            lines,
            edges,
            measure,
            screen,
            old,
            places,
          );
          results.push({
            spread,
            late,
            mirror,
            stagger,
            ...result,
            places: JSON.stringify([...places]),
          });
        }
  results.sort((a, b) => a.score - b.score);
  const initial = results[0];
  let best = initial,
    trials = 0;
  let current: Places = new Map(JSON.parse(best.places));
  // Only move the named obstruction or the affected relation endpoint. Each
  // shift is derived from the figure body's position or the station radius.
  // No random restart, no all-station grid and no candidate with added faults.
  for (let round = 0; round < 3 && best.score; round++) {
    let improved = false;
    const target = best.reserves.slice(0, 2);
    const asks = [
      ...new Set([
        ...best.nearMissing,
        ...best.namesLost,
        ...target.flatMap((r) => [...r.endpoints, ...r.blockers]),
      ]),
    ].slice(0, 5);
    for (const id of asks) {
      const oldP = current.get(id)!;
      const body = nodes.find((n) => n.id === id)!;
      const nearest = target.find(
        (r) => r.endpoints.includes(id) || r.blockers.includes(id),
      );
      // Move at most one symbol radius perpendicular to the actual allocated
      // figure slot, or one name row vertically. Screen and line checks decide.
      const dx = (body.radius + 3) / z,
        dy = 14 / z;
      const away = nearest
        ? oldP.x * z + screen.width / 2 >= nearest.p.x
          ? 1
          : -1
        : Math.sign(oldP.x) || 1;
      const moves = [
        [away * dx, 0],
        [-away * dx, 0],
        [0, dy],
        [0, -dy],
      ];
      for (const [x, y] of moves) {
        const p = new Map([...current].map(([key, v]) => [key, { ...v }]));
        Object.assign(p.get(id)!, { x: oldP.x + x, y: oldP.y + y });
        const result = assess(
          focus,
          nodes,
          lines,
          edges,
          measure,
          screen,
          old,
          p,
        );
        trials++;
        const hard = Object.values(result.faults).reduce((a, b) => a + b, 0),
          oldHard = Object.values(best.faults).reduce((a, b) => a + b, 0);
        if (
          result.symbols === nodes.length &&
          hard <= oldHard &&
          result.cross.touch <= best.cap.touch &&
          result.cross.strict <= best.cap.raw &&
          result.score < best.score
        ) {
          best = {
            ...best,
            ...result,
            places: JSON.stringify([...p].sort((a, b) => a[1].y - b[1].y)),
          };
          current = p;
          improved = true;
        }
        if (!best.score) break;
      }
      if (!best.score) break;
    }
    if (!improved) break;
  }
  console.log(
    JSON.stringify({
      focus,
      source: stake.source,
      target: stake.target,
      factor,
      baseZoom: old.zoom,
      ms: performance.now() - start,
      trials,
      initial: { ...initial, places: undefined, reserves: undefined },
      best: { ...best, reserves: undefined },
    }),
  );
}
if (process.argv.includes("--guards")) {
  const list = readFileSync(
    new URL("./guard-cases.jsonl", import.meta.url),
    "utf8",
  )
    .split("\n")
    .filter((l) => l.startsWith("{"))
    .map((l) => JSON.parse(l))
    .filter((x) => x.will);
  const seen = new Set();
  for (const x of list) {
    for (const view of [
      atlas.assetsNet(x.id, []),
      atlas.influenceNet(x.id, []),
    ])
      for (const s of view.stakes.filter(
        (s) => s.source === x.source && s.target === x.target,
      )) {
        const key = JSON.stringify([
          x.id,
          s.steps.map((e) => [e.from, e.to, e.id]),
        ]);
        if (seen.has(key)) continue;
        seen.add(key);
        run(x.id, s);
      }
  }
} else {
  const target = atlas
    .assetsNet("svb", [])
    .stakes.find((s) => s.target === "bgg-bayern");
  for (const f of process.argv.includes("--widths")
    ? [0.988, 0.994, 0.997, 1, 1.003, 1.006, 1.012]
    : [1])
    run("svb", target, f);
}
