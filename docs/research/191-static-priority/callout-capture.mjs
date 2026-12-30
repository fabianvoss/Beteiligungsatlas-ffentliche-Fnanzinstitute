// Nominal Plex only; this read-only diagnostic uses an immutable full-stock
// checkout as a graph provider, never overlays files. Bundle via esbuild as
// explained in README. Gate off is the same frame with the late static fallback
// disabled; no data or model mutation.
import { Picture } from "../../../src/picture.ts";
import { plexWidth } from "../../../tests/plex-widths.ts";
import { atlas } from "../../../../atlas-static-full-read/src/model.ts";
import { sightNets } from "../../../../atlas-static-full-read/src/holdings.tsx";
import {
  recordedLines,
  calculatedLines,
} from "../../../../atlas-static-full-read/src/surroundings.ts";
import { sceneOf, hit } from "../../../src/touch.ts";
import { spots } from "../../../src/closeup.ts";
import { halfSymbol } from "../../../src/sizes.ts";
import { overlaps, square, crosses, center } from "../../../src/point.ts";
import { ends, visible, isOwn } from "../../../src/frame.ts";
import { createHash } from "node:crypto";
const noop = () => {},
  canvas = () =>
    new Proxy(
      {},
      {
        get: (own, key) =>
          key === "measureText"
            ? (text) => ({ width: plexWidth(text, own.font) })
            : key.startsWith("create")
              ? () => ({ addColorStop: noop })
              : (own[key] ?? noop),
      },
    ),
  socket = () => ({ getContext: canvas });
let queue = [],
  now = performance.now();
Object.assign(globalThis, {
  setTimeout: (f) => (queue.push(f), 1),
  clearTimeout: noop,
  document: {
    createElement: socket,
    fonts: Object.assign(new EventTarget(), {
      check: () => true,
      load: () => Promise.resolve([]),
    }),
  },
  window: globalThis,
  matchMedia: () => ({ matches: true }),
  requestAnimationFrame: (f) => (queue.push(() => f((now += 100))), 1),
  cancelAnimationFrame: noop,
  Path2D: class {
    moveTo = noop;
    lineTo = noop;
    arc = noop;
    closePath = noop;
    rect = noop;
  },
});
performance.now = () => now;
const stock = atlas.graph,
  recorded = recordedLines(stock);
console.log(
  "graph",
  stock.institutions.length,
  stock.relationships.length,
  createHash("sha256")
    .update(
      JSON.stringify(stock, (_k, v) => (typeof v === "bigint" ? v + "n" : v)),
    )
    .digest("hex"),
);

const targets = [
  ["zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim", 393, 566],
  ["zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim", 375, 520],
  ["zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim", 414, 570],
  ["sgvht", 393, 566],
  ["deutsche-rueck", 393, 566],
  ["zv-sparkasse-kulmbach-kronach", 393, 566],
];
for (const [id, width, height] of targets) {
  const pic = new Picture(socket(), socket(), stock, {
    moving: noop,
    rest: noop,
    focused: noop,
  });
  const compose = pic.compose.bind(pic);
  let frame;
  pic.compose = (v) => {
    const a = compose({ ...v, compactSky: false });
    if (v.compactSky && v.active && !v.glide && a.frame.morph === 1)
      frame = a.frame;
    return a;
  };
  const flush = () => {
    for (let k = 0; queue.length; k++) {
      if (k > 100) throw Error("not resting");
      queue.shift()();
    }
  };
  const sight = sightNets(id, []).assets,
    own = calculatedLines(sight.net).filter(
      (l) => l.source === id || l.target === id,
    );
  pic.show({ recorded, own, focus: id, calculated: true, foot: 28 }, "opening");
  pic.resize(width, height, 1);
  flush();
  if (!frame) {
    console.log("MISSING", id, width, height);
    continue;
  }
  const focus = frame.items.find((i) => i.id === id);
  const scene = sceneOf(frame);
  const open = frame.open.map((o) => ({
    id: o.line.id,
    from: o.from,
    to: o.to,
    own: o.own,
    source: o.line.source,
    target: o.line.target,
  }));
  const strokes = [
    ...frame.shown.recorded.filter((l) => !isOwn(l, frame.selection)),
    ...frame.selection.lines,
  ].flatMap((l) => {
    const [from, to] = ends(l, frame);
    return visible(from, to, frame.screen)
      ? [{ id: l.id, source: l.source, target: l.target, from, to }]
      : [];
  });
  const data = {
    id,
    screen: frame.screen,
    focus: { x: focus.x, y: focus.y, size: focus.size },
    shown: !![...frame.labels].find(([i]) => i.id === id),
    points: frame.items
      .filter((i) => i.alpha >= 0.2)
      .map((i) => ({
        id: i.id,
        x: i.x,
        y: i.y,
        size: frame.symbols.has(i) ? i.size : 0,
      })),
    labels: [...frame.labels].map(([i, l]) => ({
      id: i.id,
      left: l.left,
      right: l.right,
      top: l.top,
      bottom: l.bottom,
      rows: l.rows.length,
    })),
    figures: frame.figures.map((f) => ({
      left: f.left,
      right: f.right,
      top: f.top,
      bottom: f.bottom,
    })),
    strokes,
    open,
    targets: scene.lines.map((l) => ({ id: l.line.id, ...l.box })),
    blocks: [72, 92, 106, 120, 138, 150, 180, 210].map((width) => ({
      wrap: width,
      ...pic.text.block(id, [], width),
    })),
  };
  console.log("FRAME", JSON.stringify(data));
  pic.destroy();
  queue = [];
}
