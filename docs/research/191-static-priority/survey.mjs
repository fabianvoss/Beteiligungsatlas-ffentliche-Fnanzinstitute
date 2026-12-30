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
const ids = [
  "zv-sparkasse-im-landkreis-neustadt-aisch-bad-windsheim",
  "zv-sparkasse-eschenbach-neustadt-vohenstrauss",
  "zv-sparkasse-kulmbach-kronach",
  "markt-thurnau",
  "sgvht",
  "nordlb",
  "helaba",
  "sv-holding-stuttgart",
  "deutsche-rueck",
];
let fixed = 0,
  total = 0,
  hidden = 0;
for (const [width, height] of [
  [393, 566],
  [1280, 542],
]) {
  const pic = new Picture(socket(), socket(), stock, {
    moving: noop,
    rest: noop,
    focused: noop,
  });
  let current;
  const compose = pic.compose.bind(pic);
  pic.compose = (v) => {
    const a = compose(v);
    if (v.compactSky && v.active && !v.glide && a.frame.morph === 1) {
      const id = v.active.id,
        b = compose({ ...v, compactSky: false });
      const chosen = [...a.frame.labels].find(([x]) => x.id === id),
        before = [...b.frame.labels].find(([x]) => x.id === id);
      const other = (id, frame) =>
        [...frame.labels].find(([x]) => x.id === id)?.[1];
      const drop = [...b.frame.labels.keys()]
        .filter((x) => !other(x.id, a.frame))
        .map((x) => x.id);
      current = {
        before: !!before,
        after: !!chosen,
        drop,
        holding: !!other("sv-holding-stuttgart", a.frame),
        kulmbach: !!other("zv-sparkasse-kulmbach-kronach", a.frame),
      };
      if (!before) {
        hidden++;
        if (chosen) fixed++;
        if (!chosen) {
          const frame = b.frame,
            item = frame.items.find((i) => i.id === id);
          const counts = {
            duplicate: 0,
            outside: 0,
            points: 0,
            symbols: 0,
            figures: 0,
            rows: 0,
            foreign: 0,
            clear: 0,
          };
          const seen = new Set(),
            free = [];
          for (const width of [92, 72, 56, 40, 106, 120, 138, 150]) {
            const block = pic.text.block(id, [], width);
            for (const [left, top] of spots(
              item,
              halfSymbol(true, frame.screen.narrow),
              block.width,
              block.height,
            )) {
              const box = {
                left,
                top,
                right: left + block.width,
                bottom: top + block.height,
              };
              const k = JSON.stringify(box);
              if (seen.has(k)) {
                counts.duplicate++;
                continue;
              }
              seen.add(k);
              if (
                left < 4 ||
                top < 4 ||
                box.right > frame.screen.width - 4 ||
                box.bottom > frame.screen.height - frame.screen.foot - 20
              ) {
                counts.outside++;
                continue;
              }
              if (
                frame.items.some(
                  (i) => i !== item && overlaps(box, square(i, 9)),
                )
              ) {
                counts.points++;
                continue;
              }
              if (
                [...frame.symbols].some(
                  (i) => i !== item && overlaps(box, square(i, i.size / 2)),
                )
              ) {
                counts.symbols++;
                continue;
              }
              if (frame.figures.some((f) => overlaps(box, f))) {
                counts.figures++;
                continue;
              }
              const conflicts = [...frame.labels].filter(([i, l]) =>
                overlaps(box, l),
              );
              if (conflicts.some(([i, l]) => l.rows.length)) {
                counts.rows++;
                continue;
              }
              const room = {
                left: left - 14,
                top: top - 14,
                right: box.right + 14,
                bottom: box.bottom + 14,
              };
              if (
                frame.open.some(
                  (o) =>
                    o.line.source !== id &&
                    o.line.target !== id &&
                    crosses(o.from, o.to, room),
                )
              ) {
                counts.foreign++;
                continue;
              }
              counts.clear++;
              free.push({ box, conflicts: conflicts.map(([i]) => i.id) });
            }
          }
          console.log(
            "BLOCKS",
            id,
            JSON.stringify({
              counts,
              free,
              item: { x: item.x, y: item.y, size: item.size },
              visibleLabels: frame.labels.size,
              figures: frame.figures.length,
              allSymbols: frame.symbols.size,
            }),
          );
        }
      }
      total++;
      if (drop.length || (!before && chosen)) {
        const old = sceneOf(b.frame),
          next = sceneOf(a.frame),
          key = (h) => h?.institution ?? h?.line?.id;
        console.log(
          "CHANGED",
          id,
          old.lines.length,
          next.lines.length,
          old.institutions.every(
            (p) => key(hit(a.frame, p)) === key(hit(b.frame, p)),
          ),
          old.lines.every((l) => hit(a.frame, center(l.box))?.line === l.line),
        );
      }
    }
    return a;
  };
  const flush = () => {
    for (let k = 0; queue.length; k++) {
      if (k > 100) throw Error("not resting");
      queue.shift()();
    }
  };
  pic.show({ recorded, own: [] }, "home");
  pic.resize(width, height, 1);
  flush();
  for (const id of ids.filter(
    (i) => !process.env.FOCUS || process.env.FOCUS === i,
  )) {
    const views = sightNets(id, []);
    for (const view of ["direct", "influence", "assets"].filter(
      (v) => !process.env.VIEW || process.env.VIEW === v,
    )) {
      const sight = view === "direct" ? undefined : views?.[view];
      if (view !== "direct" && !sight) continue;
      const own = (sight ? calculatedLines(sight.net) : recorded).filter(
        (l) => l.source === id || l.target === id,
      );
      pic.show(
        {
          recorded,
          own,
          focus: id,
          calculated: !!sight,
          foot: sight && width <= 760 ? 28 : 0,
        },
        "home",
      );
      flush();
      console.log(width, id, view, own.length, JSON.stringify(current));
    }
  }
  pic.destroy();
  queue = [];
}
console.log("done", total, hidden, fixed);
