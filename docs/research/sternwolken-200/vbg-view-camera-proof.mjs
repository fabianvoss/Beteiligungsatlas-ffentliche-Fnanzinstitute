// Nominal renderer diagnostic using actual public Picture with an immutable
// graph and no-op canvas (no claim of native paint/raster coverage).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Picture } from "../../../src/picture.ts";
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

const recorded = recordedLines(stock),
  focus = "vbg";
const shown = (view) => ({
  recorded,
  own: (view === "direct"
    ? recorded
    : calculatedLines(sightNets(focus, [])[view].net)
  ).filter((l) => l.source === focus || l.target === focus),
  focus,
  calculated: view !== "direct",
  foot: view === "direct" ? 0 : 28,
});
const ids = [
  ...new Set([
    focus,
    ...shown("assets").own.flatMap((l) => [l.source, l.target]),
  ]),
];
const dimensions = { width: 585, height: 1146 };
function make() {
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: noop,
    focused: noop,
  });
  picture.resize(dimensions.width, dimensions.height, 1);
  flush();
  return picture;
}
function snapshot(p, phase) {
  const f = p.last,
    focusPoint = p.look(focus),
    mid = f.selection?.clouds?.middle;
  const bad = ids.filter((id) => {
    const a = p.look(id),
      h = a && p.hit(a);
    return (
      !a ||
      a.x < 0 ||
      a.x > f.screen.width ||
      a.y < 0 ||
      a.y > f.screen.height - f.screen.foot ||
      !h ||
      h.institution !== id
    );
  });
  const data = {
    phase,
    screen: f.screen,
    camera: f.camera,
    morph: f.morph,
    opens: f.selection?.opens,
    cloud: !!mid,
    focus: focusPoint,
    middle: mid,
    bad,
    own: f.open.filter((l) => l.own).length,
    expectedCenter: mid && {
      x: f.screen.width / 2 - mid.x,
      y: (f.screen.height - f.screen.foot) / 2 - mid.y,
    },
  };
  console.log(JSON.stringify(data));
  return data;
}
function set(p, view, aim = "here") {
  p.show(shown(view), aim);
  flush();
}
let p = make();
set(p, "direct", "opening");
snapshot(p, "direct");
set(p, "influence");
snapshot(p, "influence");
set(p, "assets");
const fresh = snapshot(p, "assets fresh");
p.resize(1264, 418, 1);
flush();
snapshot(p, "wide resized");
p.resize(585, 1146, 1);
flush();
const restored = snapshot(p, "assets restored");
set(p, "direct");
snapshot(p, "direct return");
p.destroy();
p = make();
set(p, "direct", "opening");
const direct = p.look(focus);
p.move(1, direct, { x: direct.x, y: direct.y + 14 });
flush();
set(p, "influence");
const movedBefore = snapshot(p, "moved influence");
set(p, "assets");
const movedAfter = snapshot(p, "moved assets");
p.destroy();
p = make();
set(p, "direct", "opening");
p.hold(true);
set(p, "influence");
set(p, "assets");
const held = snapshot(p, "held assets");
p.hold(false);
flush();
const released = snapshot(p, "released assets");
p.destroy();
p = make();
set(p, "direct", "opening");
set(p, "assets");
const directAssets = snapshot(p, "direct assets bypass");
p.destroy();
const failures = [];
const exact = (x, y) => Math.abs(x - y) < 1e-6;
if (fresh.bad.length || !exact(fresh.focus.y, fresh.expectedCenter.y))
  failures.push(
    "fresh actual assets must match measured cloud opening and all centers",
  );
if (restored.bad.length) failures.push("restored centers");
if (!exact(movedAfter.focus.y, movedBefore.focus.y))
  failures.push("moved view anchor must stay");
if (!exact(held.focus.y, released.focus.y))
  failures.push("held release must not unexpectedly snap");
if (directAssets.bad.length)
  failures.push("direct→assets actual center opening");
console.log(JSON.stringify({ final: true, failures }));
guard();
assert.deepEqual(failures, []);
