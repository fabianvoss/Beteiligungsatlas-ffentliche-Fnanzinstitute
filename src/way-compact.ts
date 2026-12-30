// Dense way overview: reserve lanes for real stations before allocating labels.
// The full measured labels remain available as one approaches the way.
import type { Measure, Screen } from "./open-sky.ts";
import { gap, overlaps, square, type Point } from "./point.ts";
import { within, nameBox, type WayLayout, type Side } from "./way-layout.ts";
import { type Line } from "./lines.ts";
import { placeTexts, type Want } from "./texts.ts";
import { symbolSizes } from "./sizes.ts";
import { sceneOf, hit, type Tappable } from "./touch.ts";
import type { Item } from "./frame.ts";
type Node = { id: string; radius: number; width: number; height: number };
type Edge = { from: string; to: string; figure?: number };
type P = Point & { side: Side };
type Places = Map<string, P>;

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
    const crossings = contacts(positions, edges);
    return s + crossings.touch * 20 + crossings.strict * 120;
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

/** The compact opening gives the entire graph and its two endpoints room first.
 * At closer scales the full texts again compete for the space of the view.
 */
export function compactWay(
  old: WayLayout,
  nodes: Node[],
  lines: readonly Line[],
  focus: string,
  screen: Screen,
  measure: Measure,
): WayLayout {
  if (
    !screen.narrow ||
    screen.width > screen.height ||
    old.zoom > 0.2 ||
    nodes.length > 14 ||
    lines.length < nodes.length * 1.5
  )
    return old;
  const edges = lines.map((l) => ({ from: l.source, to: l.target }));
  const sources = nodes.filter((n) => !edges.some((e) => e.to === n.id));
  const targets = nodes.filter((n) => !edges.some((e) => e.from === n.id));
  // A calculated way connects two endpoints; either can be selected.
  if (sources.length !== 1 || targets.length !== 1) return old;
  const target =
    sources[0].id === focus
      ? targets[0].id
      : targets[0].id === focus
        ? sources[0].id
        : undefined;
  if (!target) return old;
  const H = screen.height - screen.foot - 20,
    W = screen.width;
  const cap = contacts(old.places, edges);
  const oldAt = (id: string) => {
    const a = old.places.get(id)!;
    return {
      x: (a.x - old.middle.x) * old.zoom + W / 2,
      y: (a.y - old.middle.y) * old.zoom + (screen.height - screen.foot) / 2,
    };
  };
  if (
    !nodes.some((n) => {
      const b = square(oldAt(n.id), n.radius);
      return (
        b.left < 3 ||
        b.right > W - 3 ||
        b.top < 3 ||
        b.bottom > H - 3 ||
        edges.some(
          (e) =>
            e.from !== n.id &&
            e.to !== n.id &&
            within(oldAt(e.from), oldAt(e.to), b, 1),
        )
      );
    })
  )
    return old;
  const ownSize = symbolSizes(screen.narrow);
  const test = (places: Places, scale: number, m: Point, opening: boolean) => {
    const at = (id: string) => {
      const p = places.get(id)!;
      return {
        x: (p.x - m.x) * scale + W / 2,
        y: (p.y - m.y) * scale + (screen.height - screen.foot) / 2,
      };
    };
    const wants: Want[] = [...places.keys()]
      .sort(
        (a, b) =>
          (b === focus ? 2 : b === target ? 1 : 0) -
          (a === focus ? 2 : a === target ? 1 : 0),
      )
      .map((id) => ({
        id,
        ...at(id),
        degree: 0,
        alpha: 1,
        role: id === focus ? "chosen" : "neighbor",
        size: id === focus ? ownSize.large : ownSize.small,
        name: true,
        rows: [],
        first: places.get(id)!.side,
        sides: [0, 1, 2, 3, 4, 5, 6, 7],
      }));
    const open = lines.map((line) => ({
      line,
      own: true,
      from: at(line.source),
      to: at(line.target),
    }));
    const placed = placeTexts(
      wants,
      {
        screen,
        zoom: 1,
        sparse: false,
        open,
        net: { way: true, figures: false, compactWay: opening },
      },
      { sides: new Map(), slots: new Map() },
      measure,
    );
    const items: Item[] = wants.map((w, i) => ({
      id: w.id,
      x: w.x,
      y: w.y,
      size: w.size,
      alpha: 1,
      rank: wants.length - i,
      clear: 1,
    }));
    const sides = new Map([...places].map(([id, p]) => [id, p.side]));
    const frame = {
      screen,
      sky: { fit: 1, degree: () => 0 },
      institutions: new Map(),
      shown: { recorded: [], own: [] },
      lanes: new Map(),
      camera: { x: 0, y: 0, k: scale },
      away: false,
      positions: new Map(items.map((i) => [i.id, i])),
      active: true,
      morph: 1,
      selection: {
        id: focus,
        way: {
          sides,
          told: new Set(),
          lines,
          box: { left: 0, right: 0, top: 0, bottom: 0 },
          middle: { x: 0, y: 0 },
        },
        members: new Map(items.map((i) => [i.id, 0])),
        net: places,
        k0: 1,
        roomy: 1,
        own: [],
        lines,
        figures: new Map(),
        extent: { left: 0, right: 0, top: 0, bottom: 0 },
        opens: 1,
        sides: [],
      },
      items,
      symbols: new Set(items.filter((i) => placed.symbols.has(i.id))),
      labels: new Map(
        items.flatMap((i) =>
          placed.labels.has(i.id) ? [[i, placed.labels.get(i.id)!]] : [],
        ),
      ),
      figures: placed.figures,
      open,
    } satisfies Tappable;
    return { placed, frame, scene: sceneOf(frame), at };
  };
  let best: { layout: WayLayout; score: number } | undefined;
  // A seven-pixel viewport change (half the 14px figure row) can alter
  // a channel sweep's choice. Keep a reserve on the vertical fit once, only
  // when the unreserved layout failed its strict guards. Center the same
  // geometry in the actual screen; names and hit targets are verified there.
  for (const reserve of [0, 7]) {
    if (best) break;
    for (const late of [false, true])
      for (const mirror of [false, true])
        for (const stagger of [0, 1, 2]) {
          const p = diagram(
            nodes,
            edges,
            { ...screen, height: screen.height - reserve },
            99,
            late,
            mirror,
            stagger,
          );
          if (!p) continue;
          const c = contacts(p, edges);
          if (
            c.touch !== c.strict ||
            c.touch > cap.touch ||
            c.raw > cap.raw ||
            c.strict > cap.strict
          )
            continue;
          const absolute = (id: string) => {
            const a = p.get(id)!;
            return {
              x: a.x * z + W / 2,
              y: a.y * z + (screen.height - screen.foot) / 2,
            };
          };
          const bad = nodes.filter((n) => {
            const a = absolute(n.id),
              b = square(a, n.radius);
            return (
              b.left < 3 ||
              b.right > W - 3 ||
              b.top < 3 ||
              b.bottom > H - 3 ||
              nodes.some(
                (o) => o !== n && overlaps(b, square(absolute(o.id), o.radius)),
              ) ||
              edges.some(
                (e) =>
                  e.from !== n.id &&
                  e.to !== n.id &&
                  within(absolute(e.from), absolute(e.to), b, 1),
              )
            );
          });
          if (bad.length) continue;
          const short = edges.filter((e) => {
            const a = absolute(e.from),
              b = absolute(e.to);
            return (
              b.y - a.y < 20 ||
              gap(a, b) -
                nodes.find((n) => n.id === e.from)!.radius -
                nodes.find((n) => n.id === e.to)!.radius <
                26
            );
          });
          if (short.length) continue;
          const { placed, scene, frame, at } = test(p, z, { x: 0, y: 0 }, true);
          if (
            placed.symbols.size !== nodes.length ||
            !placed.labels.has(focus) ||
            !placed.labels.has(target) ||
            scene.lines.filter((l) => l.own).length !== lines.length ||
            nodes.some((n) => {
              const h = hit(frame, at(n.id));
              return !h || !("institution" in h) || h.institution !== n.id;
            }) ||
            scene.lines.some((l) => {
              const h = hit(frame, {
                x: (l.box.left + l.box.right) / 2,
                y: (l.box.top + l.box.bottom) / 2,
              });
              if (!h || !("line" in h) || h.line !== l.line) return true;
              if (l.figure) return false;
              // Each bare line has an independently hittable interval (not a
              // single coincident sample at an intersection).
              const len = gap(l.from, l.to);
              let run = 0;
              for (let d = 0; d <= len; d += 1) {
                const t = d / len;
                const p = {
                  x: l.from.x + (l.to.x - l.from.x) * t,
                  y: l.from.y + (l.to.y - l.from.y) * t,
                };
                const own = hit(frame, p);
                if (own && "line" in own && own.line === l.line) {
                  if (++run >= 15) return false;
                } else run = 0;
              }
              return true;
            })
          )
            continue;
          // At the existing maximum way zoom, every station and every step can be
          // inspected in its own local view. No amount of opening detail replaces this.
          const allNames = new Set<string>(),
            allFigures = new Set<string>();
          for (const mid of [
            ...p.values(),
            ...edges.map((e) => {
              const a = p.get(e.from)!,
                b = p.get(e.to)!;
              return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            }),
          ]) {
            const near = test(p, 2.4, mid, false);
            for (const id of near.placed.labels.keys()) {
              const h = hit(near.frame, near.at(id));
              if (h && "institution" in h && h.institution === id)
                allNames.add(id);
            }
            for (const f of near.placed.figures) {
              const h = hit(near.frame, {
                x: (f.left + f.right) / 2,
                y: (f.top + f.bottom) / 2,
              });
              if (h && "line" in h && h.line === f.line)
                allFigures.add(f.line.id);
            }
          }
          if (
            nodes.some((n) => !allNames.has(n.id)) ||
            lines.some((l) => l.value && !allFigures.has(l.id))
          )
            continue;
          const boxes = nodes.flatMap((n) => [
            square(p.get(n.id)!, n.radius + 6),
            nameBox(
              p.get(n.id)!,
              p.get(n.id)!.side,
              n.radius,
              n.width,
              n.height,
            ),
          ]);
          const box = {
            left: Math.min(...boxes.map((b) => b.left)),
            right: Math.max(...boxes.map((b) => b.right)),
            top: Math.min(...boxes.map((b) => b.top)),
            bottom: Math.max(...boxes.map((b) => b.bottom)),
          };
          const score = placed.labels.size + placed.figures.length;
          if (!best || score > best.score)
            best = {
              layout: {
                places: p,
                box,
                zoom: z,
                middle: { x: 0, y: 0 },
                compact: true,
                priority: target,
              },
              score,
            };
        }
  }
  return best?.layout ?? old;
}
