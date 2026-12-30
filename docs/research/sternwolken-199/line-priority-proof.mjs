// Nominal renderer diagnostic using actual public Picture with an immutable
// graph and no-op canvas (no claim of native paint/raster coverage).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Picture } from "../../../src/picture.ts";
import { sceneOf, hit } from "../../../src/touch.ts";
import { center } from "../../../src/point.ts";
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
const { recordedLines } = await load("src/surroundings.ts");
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

import { passage } from "../../../src/point.ts";
const recorded = recordedLines(stock),
  width = 393,
  height = 545,
  focus = "svbw",
  id = "stadt-st-blasien",
  own = recorded.filter((l) => l.source === focus || l.target === focus);
let scene;
const picture = new Picture(surface(), surface(), stock, {
  moving: noop,
  rest: (s) => (scene = s),
  focused: noop,
});
const show = (focus) => {
  const own = recorded.filter((l) => l.source === focus || l.target === focus);
  picture.show({ recorded, own, focus, foot: 0 }, "opening");
  picture.resize(width, height, 1);
  flush();
};
const affected = [
  "gemeinde-marxzell-sparkasse-karlsruhe",
  "gemeinde-limbach-sparkasse-neckartal-odenwald",
];
function robust(f, t) {
  if (!t) return false;
  const m = center(t.box),
    p = { x: Math.round(m.x), y: Math.round(m.y) },
    exact = (q) => hit(f, q)?.line === t.line;
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      if (!exact({ x: p.x + x, y: p.y + y })) return false;
  if (t.figure) return true;
  const dx = t.to.x - t.from.x,
    dy = t.to.y - t.from.y,
    d = Math.hypot(dx, dy);
  for (let i = -7; i <= 7; i++)
    if (
      !exact({
        x: Math.round(p.x + (dx / d) * i),
        y: Math.round(p.y + (dy / d) * i),
      })
    )
      return false;
  return true;
}
function remaining(f, o) {
  const segment = passage(o.from, o.to, {
    left: 0,
    top: 0,
    right: width,
    bottom: height,
  });
  if (!segment) return 0;
  const boxes = [...f.labels.values(), ...f.figures, ...(f.headings ?? [])];
  const parts = boxes
    .flatMap((b) => {
      const p = passage(o.from, o.to, b);
      if (!p) return [];
      const a = Math.max(p[0], segment[0]),
        end = Math.min(p[1], segment[1]);
      return a < end ? [[a, end]] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  let end = segment[0],
    kept = 0;
  for (const [a, b] of parts) {
    if (a > end) kept += a - end;
    end = Math.max(end, b);
  }
  kept += Math.max(0, segment[1] - end);
  return kept * Math.hypot(o.to.x - o.from.x, o.to.y - o.from.y);
}
show(focus);
picture.move(1e6, picture.look(id), { x: width / 2, y: height / 2 });
flush();
const f = picture.last,
  label = f.labels.get(f.items.find((i) => i.id === id)),
  line = own.find((l) => l.source === id || l.target === id);
const w = picture.text.row({ text: line.kind }) + 6,
  marker = {
    left: label.left - 3 - w,
    right: label.left - 3,
    top: (label.top + label.bottom) / 2 - 7,
    bottom: (label.top + label.bottom) / 2 + 7,
    text: line.kind,
    line,
    marker: true,
  };
const after = { ...f, figures: [...f.figures, marker] },
  old = sceneOf(f).lines,
  newTargets = sceneOf(after).lines;
const results = affected.map((id) => {
  const a = old.find((l) => l.line.id === id),
    b = newTargets.find((l) => l.line.id === id),
    o = f.open.find((l) => l.line.id === id);
  return {
    id,
    old: a,
    new: b,
    oldExact: hit(f, center(a.box))?.line?.id === id,
    newExact: hit(after, center(b.box))?.line?.id === id,
    oldRobust: robust(f, a),
    newRobust: robust(after, b),
    visibleBefore: remaining(f, o),
    visibleAfter: remaining(after, o),
  };
});
const hidden = f.open
  .filter((o) => o.own && remaining(f, o) > 1e-7 && remaining(after, o) <= 1e-7)
  .map((o) => o.line.id);
console.log(
  JSON.stringify({
    kind: "tentative-read-only",
    marker,
    targetRobust: robust(
      after,
      newTargets.find((t) => t.line === line),
    ),
    results,
    ownWholeStrokesNewlyHidden: hidden,
  }),
);
for (const lineId of affected) {
  const line = recorded.find((l) => l.id === lineId);
  show(line.source);
  let target = scene.lines.find((t) => t.line.id === lineId);
  if (!robust(picture.last, target)) {
    const p = picture.look(line.target);
    picture.move(3, p, { x: width / 2, y: height / 2 });
    flush();
    target = scene.lines.find((t) => t.line.id === lineId);
  }
  console.log(
    JSON.stringify({
      kind: "separate-endpoint",
      lineId,
      selected: line.source,
      target,
      robust: robust(picture.last, target),
    }),
  );
}
picture.destroy();
guard();
