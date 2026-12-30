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

const prior = resolve(process.argv[3]);
assert.equal(
  execFileSync("git", ["-C", prior, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  "c7114763fb549ee0e580a36047674131edfc96b8",
);
const { Picture: Old } = await import(
  pathToFileURL(resolve(prior, "src/picture.ts")).href
);
const recorded = recordedLines(stock);
for (const [focus, width, height] of [
  ["svbw", 393, 545],
  ["svbw", 1264, 585],
  ["svb", 393, 545],
  ["svwl", 393, 545],
  ["svn", 393, 545],
]) {
  const own = recorded.filter((l) => l.source === focus || l.target === focus);
  const ids = new Set([
    focus,
    ...own.map((l) => (l.source === focus ? l.target : l.source)),
  ]);
  const shown = { recorded, own, focus, foot: 28 };
  const sample = (Class) => {
    let scene;
    const picture = new Class(surface(), surface(), stock, {
      moving: noop,
      rest: (s) => (scene = s),
      focused: noop,
    });
    picture.show(shown, "opening");
    picture.resize(width, height, 1);
    flush();
    const opening = scene.institutions.filter((i) => ids.has(i.id));
    const names = opening
      .filter((i) => i.name)
      .map((i) => i.id)
      .sort();
    const hit = opening
      .filter((i) => picture.hit(i)?.institution === i.id)
      .map((i) => i.id)
      .sort();
    picture.destroy();
    return { names, hit };
  };
  const old = sample(Old),
    current = sample(Picture);
  console.log(
    JSON.stringify({
      focus,
      width,
      oldNames: old.names,
      newNames: current.names,
      lostNames: old.names.filter((id) => !current.names.includes(id)),
      gainedNames: current.names.filter((id) => !old.names.includes(id)),
      oldHits: old.hit.length,
      newHits: current.hit.length,
      lostHits: old.hit.filter((id) => !current.hit.includes(id)),
    }),
  );
}
guard();
