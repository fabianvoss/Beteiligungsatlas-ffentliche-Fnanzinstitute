// Nominal renderer diagnostic using actual public Picture with an immutable
// graph and no-op canvas (no claim of native paint/raster coverage).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Picture } from "../../../src/picture.ts";
import { Picture as ReferencePicture } from "../../../tests/picture-before-tap-order.ts";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".tsx")) return next(url, context);
    return {
      format: "module",
      source: transformSync(readFileSync(fileURLToPath(url), "utf8"), {
        loader: "tsx",
        jsx: "automatic",
        format: "esm",
      }).code,
      shortCircuit: true,
    };
  },
});
import { plexWidth } from "../../../tests/plex-widths.ts";
const root = resolve(process.argv[2]);
const git = (...args) =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const guard = () => {
  assert.equal(
    git("rev-parse", "HEAD"),
    "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
  );
  const manifest = readFileSync(
    resolve(root, "tests/fullstock-diagnostic-manifest.txt"),
    "utf8",
  )
    .trim()
    .split(/\n/);
  assert.equal(manifest.length, 47);
  for (const entry of manifest) {
    const [hash, file] = entry.split(" ");
    assert.equal(git("hash-object", file), hash);
  }
  assert.equal(git("diff", "HEAD", "--", "data", "src/model.ts"), "");
};
guard();
const load = (path) => import(pathToFileURL(resolve(root, path)).href);
const { atlas } = await load("src/model.ts");
const { recordedLines, calculatedLines } = await load("src/surroundings.ts");
const { sightNets } = await load("src/holdings.tsx");
const stock = atlas.graph;
assert.deepEqual(
  [stock.institutions.length, stock.relationships.length],
  [2197, 3350],
);
assert.equal(
  createHash("sha256")
    .update(
      JSON.stringify(stock, (_, v) => (typeof v === "bigint" ? v + "n" : v)),
    )
    .digest("hex"),
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
);
const noop = () => {};
const canvas = () =>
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
  );
const surface = () => ({ getContext: canvas });
let queue = [],
  now = performance.now();
Object.assign(globalThis, {
  setTimeout: (f) => {
    queue.push(f);
    return 1;
  },
  clearTimeout: noop,
  document: {
    createElement: surface,
    fonts: Object.assign(new EventTarget(), {
      check: () => true,
      load: () => Promise.resolve([]),
    }),
  },
  window: globalThis,
  location: { search: "" },
  matchMedia: () => ({ matches: true }),
  requestAnimationFrame: (f) => {
    queue.push(() => f((now += 100)));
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
const flush = () => {
  for (let i = 0; queue.length; i++) {
    if (i > 100) throw Error("not resting");
    queue.shift()();
  }
};

const recorded = recordedLines(stock);
const fixed = (id, view = "direct") => ({
  recorded,
  own: (view === "direct"
    ? recorded
    : calculatedLines(sightNets(id, [])[view].net)
  ).filter((l) => l.source === id || l.target === id),
  focus: id,
  calculated: view !== "direct",
  foot: view === "direct" ? 0 : 28,
});
let frames = 0,
  lines = 0,
  background = 0,
  markers = 0;
function make(Type, w, h) {
  let latest;
  const picture = new Type(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (latest = s),
    focused: noop,
  });
  picture.resize(w, h, 1);
  flush();
  return { picture, latest: () => latest };
}
function verify(label, a, b) {
  const x = a.latest(),
    y = b.latest();
  assert.deepEqual(x, y, `${label}: scene differs`);
  for (let i = 0; i < x.lines.length; i++)
    assert.equal(
      x.lines[i].line,
      y.lines[i].line,
      `${label}: exact object identity`,
    );
  const f = a.picture.last,
    g = b.picture.last;
  for (const key of [
    "screen",
    "camera",
    "items",
    "labels",
    "figures",
    "headings",
    "open",
    "names",
  ])
    assert.deepEqual(f[key], g[key], `${label}: ${key}`);
  assert.deepEqual(a.picture.place(), b.picture.place(), `${label}: place`);
  frames++;
  lines += x.lines.length;
  background += x.lines.filter((l) => !l.own).length;
  markers += f.figures.filter((f) => f.marker).length;
  return {
    phase: label,
    cloud: !!f.selection?.clouds,
    sceneLines: x.lines.length,
    background: x.lines.filter((l) => !l.own).length,
    markers: f.figures.filter((f) => f.marker).length,
  };
}
function step(label, a, b, act, reverse = false) {
  let before, after;
  for (const [x, key] of reverse
    ? [
        [a, "after"],
        [b, "before"],
      ]
    : [
        [b, "before"],
        [a, "after"],
      ]) {
    const t = performance.now();
    act(x.picture);
    flush();
    const elapsed = performance.now() - t;
    if (key === "before") before = elapsed;
    else after = elapsed;
  }
  console.log(JSON.stringify({ ...verify(label, a, b), before, after }));
}
const cases = [
  { id: "svbw", view: "direct" },
  { id: "svbw", view: "assets" },
  { id: "svwl", view: "direct" },
  { id: "svwl", view: "assets" },
  { id: "svb", view: "direct" },
  { id: "vbg", view: "influence" },
  { id: "vbg", view: "assets" },
  { id: "svn", view: "direct" },
  { id: "sgvht", view: "direct" },
  { id: "helaba", view: "direct" },
];
for (const [w, h] of [
  [393, 545],
  [1264, 418],
  [585, 1146],
  [663, 320],
  [393, 566],
]) {
  const a = make(Picture, w, h),
    b = make(ReferencePicture, w, h),
    center = { x: w / 2, y: h / 2 };
  for (const { id, view } of cases) {
    const shown = fixed(id, view);
    step(`${w}x${h}/${id}/${view}/opening`, a, b, (p) =>
      p.show(shown, "opening"),
    );
    if (id === "svbw" && view === "direct") {
      for (let i = 0; i < 5; i++)
        step(
          `${w}x${h}/${id}/zoom${i}`,
          a,
          b,
          (p) => p.move(1.25, center),
          i % 2 === 1,
        );
      for (let i = 0; i < 5; i++)
        step(
          `${w}x${h}/${id}/inverse${i}`,
          a,
          b,
          (p) => p.move(0.8, center),
          i % 2 === 0,
        );
      for (const target of [
        "gemeinde-ittlingen",
        "kreissparkasse-esslingen-nuertingen",
        "stadt-st-blasien",
        "gemeinde-weisweil",
      ]) {
        step(`${w}x${h}/${id}/open-${target}`, a, b, (p) =>
          p.show(shown, "opening"),
        );
        step(`${w}x${h}/${id}/near-${target}`, a, b, (p) =>
          p.move(1e6, p.look(target), center),
        );
      }
    }
  }
  a.picture.destroy();
  b.picture.destroy();
}
console.log(
  JSON.stringify({ final: true, frames, lines, background, markers }),
);
guard();
