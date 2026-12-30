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

const own = recordedLines(stock).filter(
    (l) => l.source === "svbw" || l.target === "svbw",
  ),
  recorded = recordedLines(stock),
  focus = "svbw",
  id = "stadt-st-blasien",
  line = own.find((l) => l.source === id || l.target === id);
const screen = { width: 393, height: 545, foot: 0 },
  shown = { recorded, own, focus, foot: 0 };
let scene;
const picture = new Picture(surface(), surface(), stock, {
  moving: noop,
  rest: (s) => (scene = s),
  focused: noop,
});
picture.show(shown, "opening");
picture.resize(screen.width, screen.height, 1);
flush();
const p = picture.look(id),
  q = picture.look(focus),
  dx = p.x - q.x,
  dy = p.y - q.y,
  d = Math.hypot(dx, dy),
  delta = Math.min(screen.width, screen.height) * 0.2;
const factor = picture.last.selection.clouds.opens.get(id).name * 1.05;
for (const [name, to] of [
  [
    "farther-ray",
    {
      x: screen.width / 2 + (dx / d) * delta,
      y: screen.height / 2 + (dy / d) * delta,
    },
  ],
  [
    "side-a",
    {
      x: screen.width / 2 - (dy / d) * delta,
      y: screen.height / 2 + (dx / d) * delta,
    },
  ],
  [
    "side-b",
    {
      x: screen.width / 2 + (dy / d) * delta,
      y: screen.height / 2 - (dx / d) * delta,
    },
  ],
]) {
  picture.show(shown, "opening");
  flush();
  picture.move(factor, picture.look(id), to);
  flush();
  const n = picture.look(id),
    target = scene.lines.find((t) => t.line === line),
    actual = picture.last.open.find((o) => o.line === line);
  let robust = false,
    along = false;
  if (target && actual) {
    const c = center(target.box),
      p = { x: Math.round(c.x), y: Math.round(c.y) };
    const exact = (q) => picture.hit(q)?.line === line;
    robust = true;
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        robust &&= exact({ x: p.x + x, y: p.y + y });
    along = target.figure;
    if (!along) {
      along = true;
      const x = actual.to.x - actual.from.x,
        y = actual.to.y - actual.from.y,
        d = Math.hypot(x, y);
      for (let i = -7; i <= 7; i++)
        along &&= exact({
          x: Math.round(p.x + (x / d) * i),
          y: Math.round(p.y + (y / d) * i),
        });
    }
  }
  console.log(
    JSON.stringify({
      id,
      phase: name,
      factor,
      to,
      zoom: picture.place().zoom,
      name: !!n?.name,
      centerHit: picture.hit(n)?.institution === id,
      target,
      robust,
      along,
    }),
  );
}
picture.destroy();
guard();
