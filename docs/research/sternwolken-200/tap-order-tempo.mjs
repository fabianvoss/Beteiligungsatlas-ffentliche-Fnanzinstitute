// Nominal renderer diagnostic using actual public Picture with an immutable
// graph and no-op canvas (no claim of native paint/raster coverage).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { Picture } = process.env.ATLAS_TAP_BASELINE
  ? await import("../../../tests/picture-before-tap-order.ts")
  : await import("../../../src/picture.ts");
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

const { Session } = await import("node:inspector");
const session = new Session();
session.connect();
const post = (method, params = {}) =>
  new Promise((resolve, reject) =>
    session.post(method, params, (err, data) =>
      err ? reject(err) : resolve(data),
    ),
  );
await post("Profiler.enable");
await post("Profiler.setSamplingInterval", { interval: 500 });
let picture, scene;
const recorded = recordedLines(stock),
  shown = (id) => ({
    recorded,
    own: recorded.filter((l) => l.source === id || l.target === id),
    focus: id,
    foot: 0,
  });
const center = { x: 196.5, y: 272.5 };
async function phase(name, act) {
  await post("Profiler.start");
  const t = performance.now();
  act();
  const elapsed = performance.now() - t;
  const { profile } = await post("Profiler.stop");
  const nodes = new Map(profile.nodes.map((n) => [n.id, n.callFrame])),
    hits = new Map();
  for (let i = 0; i < profile.samples.length; i++) {
    const n = nodes.get(profile.samples[i]);
    if (!n) continue;
    const k =
      n.functionName + " " + n.url.split("/").slice(-1)[0] + ":" + n.lineNumber;
    hits.set(k, (hits.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  }
  console.log(
    JSON.stringify({
      name,
      elapsed,
      top: [...hits].sort((a, b) => b[1] - a[1]).slice(0, 12),
      zoom: picture?.place().zoom,
      markers: picture?.last?.figures?.filter((f) => f.marker).length,
      ownTargets: scene?.lines?.filter((l) => l.own).length,
    }),
  );
}
function opening(id) {
  picture.show(shown(id), "opening");
  flush();
}
await phase("cold-sky-open", () => {
  picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  picture.resize(393, 545, 1);
  flush();
});
await phase("SVWL-first", () => opening("svwl"));
await phase("SVBW-first", () => opening("svbw"));
await phase("SVWL-repeat", () => opening("svwl"));
await phase("SVBW-repeat", () => opening("svbw"));
await phase("SVBW-five-drag", () => {
  picture.hold(true);
  for (let n = 0; n < 5; n++) {
    picture.move(1, center, { x: center.x + 15, y: center.y });
    flush();
  }
  picture.hold(false);
  flush();
});
await phase("SVBW-five-return-drag", () => {
  picture.hold(true);
  for (let n = 0; n < 5; n++) {
    picture.move(1, center, { x: center.x - 15, y: center.y });
    flush();
  }
  picture.hold(false);
  flush();
});
await phase("SVBW-five-zoom", () => {
  for (let n = 0; n < 5; n++) {
    picture.move(1.25, center);
    flush();
  }
});
await phase("SVBW-five-return", () => {
  for (let n = 0; n < 5; n++) {
    picture.move(0.8, center);
    flush();
  }
});
for (const id of [
  "gemeinde-ittlingen",
  "kreissparkasse-esslingen-nuertingen",
  "stadt-st-blasien",
  "gemeinde-weisweil",
]) {
  opening("svbw");
  await phase("SVBW-near-" + id, () => {
    picture.move(1e6, picture.look(id), center);
    flush();
  });
}
picture.destroy();
guard();
await post("Profiler.disable");
session.disconnect();
