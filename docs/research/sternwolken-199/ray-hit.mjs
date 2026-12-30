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
const width = 1264,
  height = 585,
  foot = 28;
const ids = [
  "gemeinde-ittlingen",
  "gemeinde-weisweil",
  "gemeinde-glottertal",
  "gemeinde-seckach",
  "gemeinde-heiligkreuzsteinach",
  "gemeinde-sulzfeld",
  "stadt-mannheim",
  "stadt-furtwangen-im-schwarzwald",
  "stadt-st-georgen-im-schwarzwald",
  "stadt-bad-krozingen",
  "stadt-heitersheim",
];
let scene;
const picture = new Picture(surface(), surface(), stock, {
  moving: noop,
  rest: (next) => (scene = next),
  focused: noop,
});
const shown = { recorded, own, focus, foot };
picture.show(shown, "opening");
picture.resize(width, height, 1);
flush();
const ownIds = ids.map(
  (id) => own.find((l) => l.source === id || l.target === id).id,
);
const opening = scene.lines.filter((l) => ownIds.includes(l.line.id));
const centerHit = (l) => {
  const b = l.box;
  return (
    picture.hit({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 })?.line
      ?.id === l.line.id
  );
};
console.log(
  JSON.stringify({
    opening: opening.map((l) => ({
      id: l.line.id,
      from: l.from,
      to: l.to,
      center: centerHit(l),
    })),
    headings: scene.headings,
  }),
);
for (const id of ids) {
  picture.show(shown, "opening");
  flush();
  const star = scene.institutions.find((i) => i.id === id);
  assert.ok(star && picture.hit(star)?.institution === id);
  picture.move(100, star, { x: width / 2, y: (height - foot) / 2 });
  flush();
  const line = own.find((l) => l.source === id || l.target === id),
    target = scene.lines.find((l) => l.line.id === line.id);
  if (!target) {
    console.log(JSON.stringify({ id, missing: true }));
    continue;
  }
  const dx = target.to.x - target.from.x,
    dy = target.to.y - target.from.y,
    length = Math.hypot(dx, dy),
    ux = dx / length,
    uy = dy / length;
  let run = 0,
    best = 0,
    bestPoint;
  // Genuine continuous hit interval along the actual visible segment.
  for (let d = 0; d <= length; d += 1) {
    const p = { x: target.from.x + ux * d, y: target.from.y + uy * d };
    if (
      p.x < 0 ||
      p.x > width ||
      p.y < 0 ||
      p.y > height - foot ||
      picture.hit(p)?.line?.id !== line.id
    ) {
      run = 0;
      continue;
    }
    run++;
    if (run > best) {
      best = run;
      bestPoint = {
        x: p.x - ux * Math.floor(run / 2),
        y: p.y - uy * Math.floor(run / 2),
      };
    }
  }
  let lateral = 0;
  if (bestPoint) {
    for (let j = -14; j <= 14; j++)
      if (
        picture.hit({ x: bestPoint.x - uy * j, y: bestPoint.y + ux * j })?.line
          ?.id === line.id
      )
        lateral++;
  }
  const at = scene.institutions.find((i) => i.id === id);
  console.log(
    JSON.stringify({
      id,
      line: line.id,
      center: centerHit(target),
      best,
      lateral,
      selectedStarName: !!at?.name,
      selectedStarSign: !!at?.symbol,
      centerOfStar: at && picture.hit(at)?.institution === id,
    }),
  );
}
picture.destroy();
guard();
