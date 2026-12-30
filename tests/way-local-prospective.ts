// One read-only prospective diagnostic: use measured actual opening boxes
// to prove a two-station cross-axis perturbation, never production logic.
import type { Frame } from "../src/frame.ts";
import { hintHeight } from "../src/frame.ts";
import type { Picture } from "../src/picture.ts";
import { stepAside } from "../src/around.ts";
import { square, type Point, type Rect } from "../src/point.ts";
import { pointRoom, symbolSizes, wayStrokeWidth } from "../src/sizes.ts";
import { nameBox, within, type WayLayout } from "../src/way-layout.ts";

type Linear = [number, number, number];
type Pair = [number, number];
type Constraint = { a: Linear; why: string };
type Node = { id: string; radius: number; width: number; height: number };
type Edge = { from: string; to: string; figure?: number };
type Area = { width: number; height: number; down: boolean };
type Cache = {
  ways: Map<string, WayLayout>;
  last?: { net: Map<string, Point> };
};
const add = (a: Linear, b: Linear): Linear => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
const mul = (a: Linear, k: number): Linear => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a: Linear, b: Linear) => add(a, mul(b, -1));
const evaluate = (a: Linear, v: Pair) => a[0] + a[1] * v[0] + a[2] * v[1];
const near = (a: number, b: number) => Math.abs(a - b) < 1e-8;
const samePoint = (a: Point, b: Point) => near(a.x, b.x) && near(a.y, b.y);
const sameBox = (a: Rect, b: Rect) =>
  near(a.left, b.left) &&
  near(a.right, b.right) &&
  near(a.top, b.top) &&
  near(a.bottom, b.bottom);
const require = (condition: unknown, reason: string) => {
  if (!condition) throw Error(reason);
};

// The exact existing measured() arithmetic, independently reconstructed
// from the actual cache key. Both old and prospective fits must match.
function measure(
  places: WayLayout["places"],
  nodes: Node[],
  area: Area,
): WayLayout {
  const middle = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  };
  for (const p of places.values()) {
    middle.left = Math.min(middle.left, p.x);
    middle.right = Math.max(middle.right, p.x);
    middle.top = Math.min(middle.top, p.y);
    middle.bottom = Math.max(middle.bottom, p.y);
  }
  let [left, right, top, bottom] = [0, 0, 0, 0];
  for (const { id, radius, width, height } of nodes) {
    const p = places.get(id)!;
    const name = nameBox(p, p.side, radius, width, height);
    left = Math.max(left, middle.left - Math.min(name.left, p.x - radius - 6));
    right = Math.max(
      right,
      Math.max(name.right, p.x + radius + 6) - middle.right,
    );
    top = Math.max(top, middle.top - Math.min(name.top, p.y - radius - 6));
    bottom = Math.max(
      bottom,
      Math.max(name.bottom, p.y + radius + 6) - middle.bottom,
    );
  }
  const box = {
    left: middle.left - left,
    right: middle.right + right,
    top: middle.top - top,
    bottom: middle.bottom + bottom,
  };
  const zoom = Math.min(
    1,
    (area.width - 10 - left - right) / Math.max(1, middle.right - middle.left),
    (area.height - 10 - top - bottom) / Math.max(1, middle.bottom - middle.top),
  );
  return {
    places,
    box,
    zoom: Math.max(0.2, zoom),
    middle: {
      x: (middle.left + middle.right) / 2 + (right - left) / 2 / zoom,
      y: (middle.top + middle.bottom) / 2 + (bottom - top) / 2 / zoom,
    },
  };
}

export function prepareLocalWay(
  picture: Picture,
  frame: Frame,
  destination: string,
) {
  const selection = frame.selection!;
  const way = selection.way!;
  const own = new Set(way.sides.keys());
  require(own.has(destination), "true destination absent");
  const members = frame.items.filter((item) => own.has(item.id));
  const M = new Map(members.map((item) => [item.id, item]));
  const lines = frame.open.filter((o) => o.own);
  require(members.length === own.size &&
    lines.length === selection.lines.length, "whole actual route required");
  require(!frame.screen.narrow &&
    frame.screen.width >
      frame.screen.height, "cross-axis diagnostic is wide only");
  for (const { line, from, to } of lines)
    require(from.x < to.x &&
      samePoint(from, M.get(line.source)!) &&
      samePoint(
        to,
        M.get(line.target)!,
      ), "actual unoffset forward line required");
  const radius = (id: string) => {
    const item = M.get(id)!;
    return frame.symbols.has(item) ? item.size / 2 : pointRoom;
  };
  const violations = members.flatMap((item) =>
    lines.flatMap(({ line, from, to }) =>
      line.source !== item.id &&
      line.target !== item.id &&
      within(from, to, square(item, radius(item.id)), wayStrokeWidth / 2)
        ? [{ id: item.id, line: line.id }]
        : [],
    ),
  );
  const moved = [...new Set(violations.map(({ id }) => id))].sort();
  require(moved.length === 2 &&
    violations.length ===
      2, "exact two actual foreign-square witnesses required");
  require(moved.every(
    (id) =>
      id !== selection.id &&
      id !== destination &&
      frame.symbols.has(M.get(id)!),
  ), "only full intermediate glyphs may move");
  const y = (id: string): Linear => [
    M.get(id)!.y,
    Number(id === moved[0]),
    Number(id === moved[1]),
  ];
  const at = (o: (typeof lines)[number], x: number) => {
    const t = (x - o.from.x) / (o.to.x - o.from.x);
    return add(mul(y(o.line.source), 1 - t), mul(y(o.line.target), t));
  };
  const C: Constraint[] = [];
  const le = (a: Linear, why: string) => C.push({ a, why });
  const ge = (a: Linear, why: string) => le(mul(a, -1), why);
  for (const m of members) {
    const room = radius(m.id) + wayStrokeWidth / 2;
    le(sub([16, 0, 0], y(m.id)), "station top:" + m.id);
    le(
      sub(y(m.id), [frame.screen.height - frame.screen.foot - 16, 0, 0]),
      "station bottom:" + m.id,
    );
    for (const o of lines) {
      if (o.line.source === m.id || o.line.target === m.id) continue;
      const lo = Math.max(o.from.x, m.x - room);
      const hi = Math.min(o.to.x, m.x + room);
      if (!(lo < hi)) continue;
      const above = at(o, (lo + hi) / 2)[0] >= m.y;
      for (const x of [lo, hi]) {
        const d = sub(at(o, x), y(m.id));
        d[0] += above ? -room : room;
        (above ? ge : le)(d, "station/foreign:" + m.id + "/" + o.line.id);
      }
    }
  }
  require([...frame.labels.keys()].every((item) =>
    own.has(item.id),
  ), "all old names must be actual own names");
  require(frame.figures.every((f) =>
    lines.some((o) => o.line === f.line),
  ), "all old figures must be actual own figures");
  const boxes = [
    ...[...frame.labels].map(([item, box]) => ({
      id: item.id,
      kind: "name",
      box,
      shift: [
        0,
        Number(item.id === moved[0]),
        Number(item.id === moved[1]),
      ] as Linear,
    })),
    ...frame.figures.map((f) => {
      const o = lines.find((o) => o.line === f.line)!;
      const shift = at(o, (f.left + f.right) / 2);
      shift[0] = 0;
      return { id: f.line.id, kind: "figure", box: f, shift };
    }),
  ];
  const by = (b: (typeof boxes)[number], key: "top" | "bottom") =>
    add([b.box[key], 0, 0], b.shift);
  for (const b of boxes) {
    le(sub([2, 0, 0], by(b, "top")), "text rim top:" + b.id);
    le(
      sub(by(b, "bottom"), [
        frame.screen.height - frame.screen.foot - hintHeight,
        0,
        0,
      ]),
      "text rim bottom:" + b.id,
    );
    for (const o of lines) {
      if (
        (b.kind === "name" &&
          (o.line.source === b.id || o.line.target === b.id)) ||
        (b.kind === "figure" && o.line.id === b.id)
      )
        continue;
      const lo = Math.max(o.from.x, b.box.left);
      const hi = Math.min(o.to.x, b.box.right);
      if (!(lo < hi)) continue;
      const above = at(o, (lo + hi) / 2)[0] < (b.box.top + b.box.bottom) / 2;
      for (const x of [lo, hi])
        above
          ? le(
              sub(at(o, x), by(b, "top")),
              "text/foreign:" + b.id + "/" + o.line.id,
            )
          : ge(
              sub(at(o, x), by(b, "bottom")),
              "text/foreign:" + b.id + "/" + o.line.id,
            );
    }
    for (const m of members) {
      if (b.kind === "name" && b.id === m.id) continue;
      const room = radius(m.id);
      if (m.x + room <= b.box.left || m.x - room >= b.box.right) continue;
      if (m.y < (b.box.top + b.box.bottom) / 2)
        le(
          sub(add(y(m.id), [room, 0, 0]), by(b, "top")),
          "text/glyph:" + b.id + "/" + m.id,
        );
      else
        ge(
          sub(add(y(m.id), [-room, 0, 0]), by(b, "bottom")),
          "text/glyph:" + b.id + "/" + m.id,
        );
    }
  }
  for (let i = 0; i < boxes.length; i++)
    for (const b of boxes.slice(i + 1)) {
      const a = boxes[i];
      if (a.box.right <= b.box.left || a.box.left >= b.box.right) continue;
      const top = a.box.top + a.box.bottom < b.box.top + b.box.bottom ? a : b;
      const bottom = top === a ? b : a;
      le(
        sub(by(top, "bottom"), by(bottom, "top")),
        "texts:" + top.id + "/" + bottom.id,
      );
    }
  for (let i = 0; i < members.length; i++)
    for (const b of members.slice(i + 1)) {
      const a = members[i],
        room = radius(a.id) + radius(b.id);
      if (Math.abs(a.x - b.x) >= room) continue;
      const top = a.y < b.y ? a : b,
        bottom = top === a ? b : a;
      le(
        sub(add(y(top.id), [room, 0, 0]), y(bottom.id)),
        "stations:" + top.id + "/" + bottom.id,
      );
    }
  for (let i = 0; i < lines.length; i++)
    for (const b of lines.slice(i + 1)) {
      const a = lines[i];
      if (
        new Set([a.line.source, a.line.target, b.line.source, b.line.target])
          .size < 4
      )
        continue;
      const lo = Math.max(a.from.x, b.from.x),
        hi = Math.min(a.to.x, b.to.x);
      if (!(lo < hi)) continue;
      for (const x of [lo, hi]) {
        const d = sub(at(a, x), at(b, x));
        if (d[0] > 1e-10) ge(d, "crossing:" + a.line.id + "/" + b.line.id);
        else if (d[0] < -1e-10)
          le(d, "crossing:" + a.line.id + "/" + b.line.id);
      }
    }
  const span = frame.screen.height;
  let polygon: Pair[] = [
    [-span, -span],
    [span, -span],
    [span, span],
    [-span, span],
  ];
  for (const c of C) {
    const next: Pair[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length];
      const u = evaluate(c.a, a),
        v = evaluate(c.a, b);
      if (u <= 1e-10) next.push(a);
      if ((u < 0 && v > 0) || (u > 0 && v < 0)) {
        const t = u / (u - v);
        next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    polygon = next;
    require(polygon.length > 0, "no feasible pair:" + c.why);
  }
  const delta = polygon.reduce<Pair>(
    (a, b) => [a[0] + b[0] / polygon.length, a[1] + b[1] / polygon.length],
    [0, 0],
  );
  require(C.every(
    (c) => evaluate(c.a, delta) <= 1e-8,
  ), "centroid failed actual constraints");
  const cache = (picture as unknown as { nets: Cache }).nets;
  const matches = [...cache.ways].filter(
    ([, layout]) =>
      layout.places.size === own.size &&
      [...own].every((id) => {
        const p = layout.places.get(id);
        const origin = layout.places.get(selection.id);
        return (
          p &&
          origin &&
          samePoint(
            { x: p.x - origin.x, y: p.y - origin.y },
            selection.net.get(id)!,
          )
        );
      }),
  );
  require(matches.length === 1, "unique original way cache entry required");
  const [key, known] = matches[0];
  const [nodes, edges, area] = JSON.parse(key) as [Node[], Edge[], Area];
  require(edges.length === lines.length &&
    !area.down, "exact cached route key required");
  const old = measure(known.places, nodes, area);
  require(sameBox(old.box, known.box) &&
    samePoint(old.middle, known.middle) &&
    near(old.zoom, known.zoom), "original cache fit reconstruction failed");
  const z = frame.camera.k / selection.k0;
  require(near(z, known.zoom), "actual opening zoom does not match cache");
  const places = new Map(
    [...known.places].map(([id, p]) => [
      id,
      {
        ...p,
        y: p.y + (moved.includes(id) ? delta[moved.indexOf(id)] / z : 0),
      },
    ]),
  );
  const candidate = measure(places, nodes, area);
  require(sameBox(candidate.box, old.box) &&
    samePoint(candidate.middle, old.middle) &&
    near(candidate.zoom, old.zoom), "derived box/middle/zoom changed");
  // Only test-cache seed. The next actual Picture.show uses original
  // Nets.wayFrom, including stepAside, extent, order and camera handling.
  cache.ways.set(key, candidate);
  return {
    moved,
    violations,
    constraints: C.length,
    polygon,
    delta,
    old,
    candidate,
    nodes,
    sameCache: () => cache.ways.get(key) === candidate,
    verify(next: Frame) {
      const chosen = next.selection!;
      const current = next.items.filter((item) => own.has(item.id));
      for (let i = 0; i < current.length; i++)
        for (const b of current.slice(i + 1)) {
          const a = current[i];
          const room =
            (next.symbols.has(a) ? a.size / 2 : pointRoom) +
            (next.symbols.has(b) ? b.size / 2 : pointRoom);
          require(Math.abs(a.x - b.x) >= room ||
            Math.abs(a.y - b.y) >= room, "actual full/point squares overlap:" +
            a.id +
            "/" +
            b.id);
        }
      const origin = candidate.places.get(chosen.id)!;
      const relative = (p: Point) => ({ x: p.x - origin.x, y: p.y - origin.y });
      const order = new Map(
        [...candidate.places].map(([id, p]) => [id, relative(p)]),
      );
      const boxes = nodes.flatMap(({ id, radius, width, height }) => {
        const p = order.get(id)!;
        const name = nameBox(
          { x: 0, y: 0 },
          candidate.places.get(id)!.side,
          radius,
          width,
          height,
        );
        return [square({ x: 0, y: 0 }, radius), name].map((b) => ({
          left: p.x + b.left / candidate.zoom,
          right: p.x + b.right / candidate.zoom,
          top: p.y + b.top / candidate.zoom,
          bottom: p.y + b.bottom / candidate.zoom,
        }));
      });
      const base = cache.last!.net;
      const expected = stepAside(
        new Map([...order, ...[...base].filter(([id]) => !order.has(id))]),
        new Set(order.keys()),
        boxes,
        chosen.lines.map((l) => [order.get(l.source)!, order.get(l.target)!]),
        (symbolSizes(next.screen.narrow).small / 2 + 6) / candidate.zoom,
      );
      require(expected.size === chosen.net.size &&
        [...expected].every(([id, p]) =>
          samePoint(p, chosen.net.get(id)!),
        ), "actual Nets.wayFrom did not derive pale positions");
      const extent = { ...next.sky.spread };
      const anchor = next.sky.places.get(chosen.id)!;
      for (const p of expected.values()) {
        extent.left = Math.min(extent.left, anchor.x + p.x / chosen.k0);
        extent.right = Math.max(extent.right, anchor.x + p.x / chosen.k0);
        extent.top = Math.min(extent.top, anchor.y + p.y / chosen.k0);
        extent.bottom = Math.max(extent.bottom, anchor.y + p.y / chosen.k0);
      }
      require(sameBox(extent, chosen.extent), "actual derived extent differs");
      require(sameBox(chosen.way!.box, {
        left: candidate.box.left - origin.x,
        right: candidate.box.right - origin.x,
        top: candidate.box.top - origin.y,
        bottom: candidate.box.bottom - origin.y,
      }) &&
        samePoint(
          chosen.way!.middle,
          relative(candidate.middle),
        ), "actual Way box/middle differs");
      return {
        paleChanged: [...expected].filter(
          ([id, p]) => !own.has(id) && !samePoint(p, selection.net.get(id)!),
        ).length,
        extent,
        wayBox: chosen.way!.box,
      };
    },
  };
}
