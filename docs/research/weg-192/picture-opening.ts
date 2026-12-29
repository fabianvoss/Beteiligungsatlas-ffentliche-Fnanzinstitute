import { Picture, type Scene } from "../../../src/picture.ts";
import { atlas } from "../../../src/model.ts";
import {
  recordedLines,
  calculatedLines,
  stepLines,
} from "../../../src/surroundings.ts";
import { sightNets } from "../../../src/holdings.tsx";
import { plexWidth } from "../../../tests/plex-widths.ts";
import { within } from "../../../src/way-layout.ts";
const noop = () => {};
const canvas = () =>
  new Proxy({} as any, {
    get(own, key: string) {
      return key === "measureText"
        ? (text: string) => ({ width: plexWidth(text, own.font) })
        : key.startsWith("create")
          ? () => ({ addColorStop: noop })
          : (own[key] ?? noop);
    },
  });
const surface = () => ({ getContext: canvas });
let q: (() => void)[] = [];
let now = performance.now();
Object.assign(globalThis, {
  document: {
    createElement: surface,
    fonts: Object.assign(new EventTarget(), {
      check: () => true,
      load: () => Promise.resolve([]),
    }),
  },
  window: globalThis,
  matchMedia: () => ({ matches: true }),
  requestAnimationFrame: (f: FrameRequestCallback) => {
    q.push(() => f((now += 100)));
    return 1;
  },
  cancelAnimationFrame: noop,
  Path2D: class {
    moveTo = noop;
    lineTo = noop;
    arc = noop;
    closePath = noop;
    rect = noop;
  },
});
const orig = setTimeout;
const rest = (act: () => void) => {
  globalThis.setTimeout = ((f: () => void) => {
    q.push(f);
    return 1;
  }) as any;
  act();
  for (let i = 0; q.length; i++) {
    if (i > 300) throw Error("not resting");
    q.shift()!();
  }
  globalThis.setTimeout = orig;
};
const own = calculatedLines(sightNets("svb", [])!.assets.net);
const line = sightNets("svb", [])!.assets.net.lines.find(
  (l) => l.source === "svb" && l.target === "bgg-bayern",
)!;
const lines = stepLines(line.steps!),
  ids = new Set(lines.flatMap((l) => [l.source, l.target]));
const recorded = recordedLines(atlas.graph);
let scene!: Scene;
const p = new Picture(surface() as any, surface() as any, atlas.graph, {
  moving: noop,
  rest: (s) => (scene = s),
  focused: noop,
});
rest(() => {
  p.show({ recorded, own: [] }, "home");
  p.resize(393, 538, 1);
});
rest(() =>
  p.show(
    {
      recorded,
      focus: "svb",
      own,
      calculated: true,
      way: { lines, foot: 103 },
    },
    "home",
  ),
);
function snap() {
  let s = scene.institutions.filter((i) => ids.has(i.id));
  let ls = scene.lines.filter((l) => l.own);
  console.log(
    JSON.stringify({
      unnamed: scene.unnamed,
      items: s.map((x) => ({
        id: x.id,
        x: Math.round(x.x),
        y: Math.round(x.y),
        name: x.name && [
          Math.round(x.name.left - x.x),
          Math.round(x.name.top - x.y),
          Math.round(x.name.right - x.x),
          Math.round(x.name.bottom - x.y),
        ],
        symbol: x.symbol,
        hit: p.hit(x),
      })),
      lines: ls.map((l) => ({
        id: l.line.id,
        figure: !!l.figure,
        boxHit: l.figure
          ? (
              p.hit({
                x: (l.box.left + l.box.right) / 2,
                y: (l.box.top + l.box.bottom) / 2,
              }) as any
            )?.line?.id
          : null,
      })),
      missing: [...ids].filter((id) => !s.some((i) => i.id === id)),
      flaws: ls.flatMap((l) =>
        s
          .filter(
            (x) =>
              x.id !== l.line.source &&
              x.id !== l.line.target &&
              within(l.from, l.to, {
                left: x.x - 14,
                right: x.x + 14,
                top: x.y - 14,
                bottom: x.y + 14,
              }),
          )
          .map((x) => l.line.id + " through " + x.id),
      ),
    }),
  );
}
snap();
const hitIds = scene.lines
  .filter((l) => l.own)
  .map((l) => ({
    id: l.line.id,
    hit: Array.from({ length: 91 }, (_, i) => (i + 5) / 100).some((t) => {
      const x = l.from.x + (l.to.x - l.from.x) * t,
        y = l.from.y + (l.to.y - l.from.y) * t;
      return (p.hit({ x, y }) as any)?.line?.id === l.line.id;
    }),
  }));
console.log("LINE_HITS", JSON.stringify(hitIds));
for (let i = 0; i < 20 && scene.unnamed; i++)
  rest(() => p.move(1.1, { x: 393 / 2, y: (538 - 103) / 2 }));
snap();
p.destroy();
