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

const prior = resolve(process.argv[3]);
assert.equal(
  execFileSync("git", ["-C", prior, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  "f5a4931a294aa031503a87fe1dbbca4676b03550",
);
globalThis.location = { search: "" };
const { Picture: Old } = await import(
  pathToFileURL(resolve(prior, "src/picture.ts")).href
);
const recorded = recordedLines(stock),
  focus = "svbw",
  own = recorded.filter((l) => l.source === focus || l.target === focus);
const ids = new Set(own.map((l) => l.id));
for (const [width, height] of [
  [393, 545],
  [1264, 585],
]) {
  const stages = (Class) => {
    let scene;
    const picture = new Class(surface(), surface(), stock, {
      moving: noop,
      rest: (s) => (scene = s),
      focused: noop,
    });
    const shown = { recorded, own, focus, foot: 28 };
    picture.show(shown, "opening");
    picture.resize(width, height, 1);
    flush();
    const point = scene.institutions.find((i) => i.id === "gemeinde-weisweil");
    assert.ok(point);
    const snapshot = (stage) => {
      const actual = scene.lines.filter((l) => l.own && ids.has(l.line.id));
      const hits = actual
        .filter((l) => {
          const b = l.box;
          return (
            picture.hit({
              x: (b.left + b.right) / 2,
              y: (b.top + b.bottom) / 2,
            })?.line?.id === l.line.id
          );
        })
        .map((l) => l.line.id);
      return {
        stage,
        heads: scene.headings ?? [],
        hits,
        names: scene.institutions.filter((i) => i.name).map((i) => i.id),
        zoom: picture.place().zoom,
      };
    };
    const results = [snapshot("opening")];
    let last = 1;
    for (const factor of [1.1, 1.25, 1.5, 2, 3, 5, 8, 12, 20]) {
      picture.move(factor / last, point);
      flush();
      results.push(snapshot(factor));
      last = factor;
    }
    for (const factor of [12, 8, 5, 3, 2, 1.5, 1.25, 1.1, 1]) {
      picture.move(factor / last, point);
      flush();
      results.push(snapshot("out" + factor));
      last = factor;
    }
    picture.destroy();
    return results;
  };
  const old = stages(Old),
    current = stages(Picture);
  for (const [i, n] of current.entries()) {
    const o = old[i];
    console.log(
      JSON.stringify({
        width,
        stage: n.stage,
        headings: n.heads.map((h) => ({ text: h.text, alpha: h.alpha })),
        old: o.hits.length,
        new: n.hits.length,
        lost: o.hits.filter((id) => !n.hits.includes(id)),
        gained: n.hits.filter((id) => !o.hits.includes(id)),
        oldZoom: o.zoom,
        newZoom: n.zoom,
        lostNames: o.names.filter((id) => !n.names.includes(id)),
      }),
    );
  }
}
guard();
