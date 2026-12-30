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
  focus = "svbw";
const selected = [
  "gemeinde-ittlingen",
  "gemeinde-weisweil",
  "stadt-mannheim",
  "zv-sparkasse-pforzheim-calw",
  "zv-sparkasse-ulm",
  "lbbw",
];
for (const screen of [
  { width: 393, height: 545, foot: 0 },
  { width: 1264, height: 418, foot: 0 },
  { width: 393, height: 545, foot: 28 },
  { width: 1264, height: 585, foot: 28 },
]) {
  const shown = { recorded, own, focus, foot: screen.foot };
  let scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  picture.show(shown, "opening");
  picture.resize(screen.width, screen.height, 1);
  flush();
  const opening = scene;
  const ids = new Set([focus, ...own.flatMap((l) => [l.source, l.target])]);
  const missing = [...ids].filter((id) => {
    const p = picture.look(id);
    return (
      !p ||
      picture.hit(p)?.institution !== id ||
      p.x < 0 ||
      p.x > screen.width ||
      p.y < 0 ||
      p.y > screen.height - screen.foot
    );
  });
  console.log(
    JSON.stringify({
      kind: "opening",
      screen,
      missing,
      actualOpen: picture.last.open.filter((o) => o.own).length,
      advertisedOwn: opening.lines.filter((l) => l.own).map((l) => l.line.id),
    }),
  );
  for (const id of selected) {
    picture.show(shown, "opening");
    flush();
    const p = picture.look(id),
      line = own.find((l) => l.source === id || l.target === id);
    assert.ok(p && line, id);
    picture.move(1e6, p, {
      x: screen.width / 2,
      y: (screen.height - screen.foot) / 2,
    });
    flush();
    const q = picture.look(id),
      target = scene.lines.find((l) => l.line.id === line.id),
      actual = picture.last.open.find((o) => o.line.id === line.id);
    let robust = false,
      along = false,
      hitId = null;
    if (target) {
      const x = (target.box.left + target.box.right) / 2,
        y = (target.box.top + target.box.bottom) / 2;
      const center = { x: Math.round(x), y: Math.round(y) };
      const hits = (p) => picture.hit(p)?.line?.id === line.id;
      hitId = picture.hit(center)?.line?.id ?? null;
      robust = true;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          robust &&= hits({ x: center.x + dx, y: center.y + dy });
      const dx = actual.to.x - actual.from.x,
        dy = actual.to.y - actual.from.y,
        d = Math.hypot(dx, dy);
      along = target.figure;
      if (!target.figure) {
        along = true;
        for (let i = -7; i <= 7; i++)
          along &&= hits({
            x: Math.round(center.x + (dx / d) * i),
            y: Math.round(center.y + (dy / d) * i),
          });
      }
    }
    console.log(
      JSON.stringify({
        kind: "near",
        screen,
        id,
        line: line.id,
        zoom: picture.place().zoom,
        name: !!q?.name,
        centerHit: q && picture.hit(q)?.institution === id,
        target,
        actual,
        hitId,
        robust,
        along,
      }),
    );
  }
  picture.destroy();
}
guard();
