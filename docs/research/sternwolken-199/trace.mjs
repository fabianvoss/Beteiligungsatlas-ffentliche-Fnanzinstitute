// Nominal renderer diagnostic using actual public Picture with an immutable
// graph and no-op canvas (no claim of native paint/raster coverage).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Picture } from "../../../src/picture.ts";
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
const focus = "svbw",
  recorded = recordedLines(stock),
  own = recorded.filter((l) => l.source === focus || l.target === focus);
const members = new Set(
  own.map((l) => (l.source === focus ? l.target : l.source)),
);
for (const [width, height] of [[1264, 585]]) {
  let scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (next) => (scene = next),
    focused: noop,
  });
  const shown = { recorded, own, focus, foot: 28 };
  picture.show(shown, "opening");
  picture.resize(width, height, 1);
  flush();
  const opening = scene.institutions.filter(
    (i) => members.has(i.id) || i.id === focus,
  );
  const ownVisible = opening.filter(
    (i) => i.x >= 0 && i.x <= width && i.y >= 0 && i.y <= height - 28,
  );
  const centerMiss = opening
    .filter((i) => picture.hit(i)?.institution !== i.id)
    .map((i) => i.id);
  const ownIds = new Set(own.map((l) => l.id));
  const targets = scene.lines.filter((l) => ownIds.has(l.line.id));
  const targetMiss = targets
    .filter((l) => {
      const b = l.box;
      return (
        picture.hit({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 })
          ?.line?.id !== l.line.id
      );
    })
    .map((l) => l.line.id);
  for (const l of targets.filter((l) => targetMiss.includes(l.line.id))) {
    const b = l.box,
      p = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
    console.log(
      "TRACE",
      JSON.stringify({
        drawn: l,
        at: p,
        hit: picture.hit(p),
        related: targets.filter(
          (x) =>
            x.line.id.includes("ittlingen") || x.line.id.includes("weisweil"),
        ),
        related: targets.filter(
          (x) =>
            x.line.id.includes("ittlingen") || x.line.id.includes("weisweil"),
        ),
        nearby: targets.filter(
          (x) =>
            Math.abs((x.box.left + x.box.right) / 2 - p.x) < 3 &&
            Math.abs((x.box.top + x.box.bottom) / 2 - p.y) < 3,
        ),
      }),
    );
  }
  const named = opening.filter((i) => i.name).map((i) => i.id);
  const hidden = opening.filter((i) => i.id !== focus && !i.symbol && !i.name);
  const near = [];
  for (const initial of hidden
    .filter((_, i) => i % Math.max(1, Math.floor(hidden.length / 8)) === 0)
    .slice(0, 0)) {
    picture.show(shown, "opening");
    flush();
    const p = scene.institutions.find((i) => i.id === initial.id);
    picture.move(100, p);
    flush();
    const q = scene.institutions.find((i) => i.id === p.id);
    near.push({
      id: p.id,
      symbol: !!q?.symbol,
      name: !!q?.name,
      centerHit: q && picture.hit(q)?.institution === p.id,
    });
  }
  console.log(
    JSON.stringify({
      width,
      height,
      expected: members.size + 1,
      visible: ownVisible.length,
      opening: opening.length,
      named,
      centerMiss,
      ownTargets: targets.length,
      targetMiss,
      near,
    }),
  );
  picture.destroy();
}
guard();
