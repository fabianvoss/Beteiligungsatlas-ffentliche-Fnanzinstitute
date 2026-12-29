// Some dense directed ways have a line through another station. Stretching
// their old geometry cannot remove that incidence and leaves parts outside
// the opening camera. Try a compact rearrangement only in that case.
import { hintHeight } from "./frame.ts";
import { figureWidth, type Line } from "./lines.ts";
import type { Measure, Screen } from "./open-sky.ts";
import {
  gap,
  holds,
  off,
  overlaps,
  square,
  type Point,
  type Rect,
} from "./point.ts";
import { symbolSizes } from "./sizes.ts";
import { placeTexts, type Want } from "./texts.ts";
import {
  figurePlace,
  nameBox,
  within,
  type Side,
  type WayLayout,
} from "./way-layout.ts";

type Node = { id: string; radius: number; width: number; height: number };
type Position = Point & { side: Side };
type Places = Map<string, Position>;
type Edge = { from: string; to: string; figure?: number };

const opening = 0.44;
const lineRoom = 26;
const stepRoom = 20;
const margin = 16;

/** A dense fan with two predecessors and one successor shared by its peers. */
function sharedFan(nodes: readonly Node[], edges: readonly Edge[]) {
  const groups = new Map<string, number>();
  for (const { id } of nodes) {
    const from = edges
      .filter((e) => e.to === id)
      .map((e) => e.from)
      .sort();
    const to = edges
      .filter((e) => e.from === id)
      .map((e) => e.to)
      .sort();
    if (from.length !== 2 || to.length !== 1) continue;
    const key = JSON.stringify([from, to]);
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups.values()].some((n) => n >= 4);
}

const turn = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const orientation = (a: Point, b: Point, c: Point) => {
  const det = turn(a, b, c);
  // A uniform change of scale must not turn a line through a station into a
  // handful of accidental floating point crossings.
  const tolerance = 1e-10 * gap(a, b) * gap(a, c);
  return Math.abs(det) <= tolerance ? 0 : Math.sign(det);
};

function contacts(places: ReadonlyMap<string, Point>, edges: readonly Edge[]) {
  let strict = 0,
    touching = 0,
    raw = 0;
  for (const [i, e] of edges.entries()) {
    const a = places.get(e.from)!,
      b = places.get(e.to)!;
    for (const f of edges.slice(i + 1)) {
      if (
        e.from === f.from ||
        e.from === f.to ||
        e.to === f.from ||
        e.to === f.to
      )
        continue;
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
      const s = orientation(a, b, c) * orientation(a, b, d),
        t = orientation(c, d, a) * orientation(c, d, b);
      if (s <= 0 && t <= 0) {
        touching++;
        if (s < 0 && t < 0) strict++;
      }
    }
  }
  return { strict, touching, raw };
}

/** Fit by the stations, not by names that may only have room nearer. */
function middle(places: Places, nodes: readonly Node[], z: number) {
  const a = nodes.map((n) => ({ ...places.get(n.id)!, r: n.radius / z }));
  return {
    x:
      (Math.min(...a.map((p) => p.x - p.r)) +
        Math.max(...a.map((p) => p.x + p.r))) /
      2,
    y:
      (Math.min(...a.map((p) => p.y - p.r)) +
        Math.max(...a.map((p) => p.y + p.r))) /
      2,
  };
}

/** The way shares the real text placer, so a change must retain its old visible
 * names and figures. The caller has the actual measured labels and line text. */
export function repairWay(
  old: WayLayout,
  nodes: readonly Node[],
  lines: readonly Line[],
  focus: string,
  screen: Screen,
  measure: Measure,
): WayLayout {
  const { width, height, foot, narrow } = screen;
  if (!narrow || width > height || old.zoom !== 0.2 || nodes.length > 14)
    return old;
  const edges = lines.map((line) => ({
    from: line.source,
    to: line.target,
    figure: line.value ? figureWidth(line, measure) : undefined,
  }));
  if (edges.length < nodes.length * 1.5 || !sharedFan(nodes, edges)) return old;
  // No changes to cyclic ways or to lines that share a lane.
  if (
    new Set(edges.map((e) => [e.from, e.to].sort().join(" "))).size !==
      edges.length ||
    edges.some((e) => old.places.get(e.from)!.y >= old.places.get(e.to)!.y)
  )
    return old;
  if (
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
    )
  )
    return old;
  const cap = contacts(old.places, edges);
  const areaHeight = height - foot - hintHeight;
  const { small, large } = symbolSizes(narrow);
  const board = (places: Places, z: number, m: Point) => {
    const at = (id: string) => {
      const p = places.get(id)!;
      return {
        x: (p.x - m.x) * z + width / 2,
        y: (p.y - m.y) * z + (height - foot) / 2,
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
        sides: [0, 1, 2, 3, 4, 5, 6, 7],
      }));
    const open = lines.map((line) => ({
      line,
      own: true,
      from: at(line.source),
      to: at(line.target),
    }));
    return {
      placed: placeTexts(
        wants,
        {
          screen,
          // Only own stations are present: no spare sky-name budget is used.
          zoom: 1,
          sparse: false,
          open,
          net: { way: true, figures: false },
        },
        { sides: new Map(), slots: new Map() },
        measure,
      ),
      open,
      at,
    };
  };
  const base = board(old.places, old.zoom, old.middle).placed;
  const baseNames = [...base.labels.keys()],
    baseFigures = base.figures.map((f) => f.line.id);
  const radii = new Map(nodes.map((n) => [n.id, n.radius]));

  function geometric(places: Places) {
    const near = nodes.flatMap((n) => [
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
    const m = middle(places, nodes, opening);
    const at = new Map(
      [...places].map(([id, p]) => [
        id,
        {
          x: (p.x - m.x) * opening + width / 2,
          y: (p.y - m.y) * opening + (height - foot) / 2,
        },
      ]),
    );
    const signs = nodes.map((n) => ({
      id: n.id,
      box: square(at.get(n.id)!, n.radius),
    }));
    let err = 0,
      penalty = 0;
    for (const [list, where] of [
      [near, places],
      [signs, at],
    ] as const) {
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++)
          if (list[i].id !== list[j].id && overlaps(list[i].box, list[j].box)) {
            err++;
            penalty += 100;
          }
      for (const e of edges) {
        const a = where.get(e.from)!,
          b = where.get(e.to)!;
        for (const v of list) {
          if (v.id === e.from || v.id === e.to) continue;
          const through = within(a, b, v.box, 1);
          if (through) {
            err++;
            penalty += 100 + 1000 * through;
          }
        }
      }
    }
    for (const v of signs) {
      const a = at.get(v.id)!;
      const excess = Math.max(
        0,
        margin - a.x,
        a.x - (width - margin),
        margin - a.y,
        a.y - (height - foot - margin),
      );
      if (excess) {
        err++;
        penalty += 30 + 10 * excess;
      }
      if (
        v.box.left < 3 ||
        v.box.right > width - 3 ||
        v.box.top < 3 ||
        v.box.bottom > areaHeight - 3
      ) {
        err++;
        penalty += 100;
      }
    }
    for (const e of edges) {
      const a = at.get(e.from)!,
        b = at.get(e.to)!;
      const seen = gap(a, b) - radii.get(e.from)! - radii.get(e.to)!;
      if (seen < lineRoom || b.y - a.y < stepRoom) {
        err++;
        penalty +=
          100 +
          Math.max(0, lineRoom - seen) * 8 +
          Math.max(0, stepRoom + a.y - b.y) * 8;
      }
    }
    // Require simultaneous room for all near names and figures, not only
    // independent free slots.
    const occupied = near.map((n) => n.box);
    const length = (e: Edge) => gap(places.get(e.from)!, places.get(e.to)!);
    for (const e of [...edges].sort((a, b) => length(a) - length(b))) {
      if (!e.figure) continue;
      const p = figurePlace(
        places.get(e.from)!,
        places.get(e.to)!,
        e.figure,
        (box) =>
          occupied.every((o) => !overlaps(o, box)) &&
          edges.every(
            (f) =>
              f === e || !within(places.get(f.from)!, places.get(f.to)!, box),
          ),
      );
      if (p) occupied.push(p.box);
      else {
        err++;
        penalty += 100;
      }
    }
    return { err, penalty, m, ...contacts(at, edges) };
  }
  // An unquoted step must have a point where it is the picked step, outside
  // every station's touch radius and every visible label/figure.
  function tappable(result: ReturnType<typeof board>) {
    const { placed, open, at } = result;
    if (placed.symbols.size !== nodes.length) return false;
    if (nodes.some((n) => placed.figures.some((f) => holds(f, at(n.id)))))
      return false;
    return open.every((step) => {
      const figure = placed.figures.find((f) => f.line.id === step.line.id);
      if (figure) return true;
      return Array.from({ length: 91 }, (_, i) => (i + 5) / 100).some((t) => {
        const p = {
          x: step.from.x + (step.to.x - step.from.x) * t,
          y: step.from.y + (step.to.y - step.from.y) * t,
        };
        return (
          p.x > 2 &&
          p.x < width - 2 &&
          p.y > 2 &&
          p.y < height - foot - 2 &&
          nodes.every((n) => gap(p, at(n.id)) >= 20) &&
          [...placed.labels.values(), ...placed.figures].every(
            (b) => !holds(b, p),
          ) &&
          open.every(
            (other) => other === step || off(p, other.from, other.to) > 0.1,
          )
        );
      });
    });
  }
  const span = (axis: "x" | "y") => {
    const v = [...old.places.values()].map((p) => p[axis]);
    return Math.max(...v) - Math.min(...v);
  };
  const sx = ((width - 2 * margin) * 0.94) / (opening * span("x")),
    sy = ((areaHeight - 2 * margin) * 0.94) / (opening * span("y"));
  // A bounded deterministic search on normalized lanes. Only the failed
  // dense fan takes this path. After geometry is clear, favor endpoints of
  // still-missing figures over arbitrary stations. Never accept a worse
  // contact count or sacrifice an already-visible name or figure.
  let seed = 157;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ids = nodes.map((n) => n.id);
  for (let restart = 0; restart < 3; restart++) {
    const p: Places = new Map(
      [...old.places].map(([id, p]) => [
        id,
        { ...p, x: p.x * sx, y: p.y * sy },
      ]),
    );
    function assess() {
      const g = geometric(p);
      let labelPenalty = 700,
        missingNames: string[] = [],
        missingFigures: string[] = [];
      if (g.penalty < 600) {
        const b = board(p, opening, g.m).placed;
        missingNames = baseNames.filter((id) => !b.labels.has(id));
        const told = new Set(b.figures.map((f) => f.line.id));
        missingFigures = baseFigures.filter((id) => !told.has(id));
        labelPenalty =
          missingNames.length * 90 +
          missingFigures.length * 80 +
          (nodes.length - b.symbols.size) * 100;
      }
      return {
        ...g,
        missingNames,
        missingFigures,
        labelPenalty,
        value:
          g.penalty +
          labelPenalty +
          g.touching * 25 +
          Math.max(0, g.touching - cap.touching) * 150,
      };
    }
    let current = assess(),
      score = current.value;
    for (let i = 0; i < 600; i++) {
      const missing = [
        ...new Set([
          ...current.missingNames,
          ...lines
            .filter((l) => current.missingFigures.includes(l.id))
            .flatMap((l) => [l.source, l.target]),
        ]),
      ];
      const choices =
        current.err === 0 && missing.length && random() < 0.7 ? missing : ids;
      const id = choices[Math.floor(random() * choices.length)],
        v = p.get(id)!,
        before = { ...v };
      const scale = i < 250 ? 24 : 12;
      if (random() < 0.18) v.side = Math.floor(random() * 4) as Side;
      else {
        v.x += (random() - 0.5) * scale * 2;
        v.y += (random() - 0.5) * scale * 2;
      }
      const next = assess(),
        temperature = 4 + 80 * (1 - i / 600);
      if (
        next.value < score ||
        random() < Math.exp((score - next.value) / temperature)
      ) {
        current = next;
        score = next.value;
        if (
          !next.err &&
          !next.labelPenalty &&
          next.touching <= cap.touching &&
          next.strict <= cap.raw &&
          tappable(board(p, opening, next.m))
        ) {
          const places = new Map([...p].sort((a, b) => a[1].y - b[1].y));
          const boxes = nodes.flatMap((n) => [
            square(places.get(n.id)!, n.radius + 6),
            nameBox(
              places.get(n.id)!,
              places.get(n.id)!.side,
              n.radius,
              n.width,
              n.height,
            ),
          ]);
          const box: Rect = {
            left: Math.min(...boxes.map((b) => b.left)),
            right: Math.max(...boxes.map((b) => b.right)),
            top: Math.min(...boxes.map((b) => b.top)),
            bottom: Math.max(...boxes.map((b) => b.bottom)),
          };
          return { places, box, zoom: opening, middle: next.m };
        }
      } else Object.assign(v, before);
    }
  }
  return old;
}
