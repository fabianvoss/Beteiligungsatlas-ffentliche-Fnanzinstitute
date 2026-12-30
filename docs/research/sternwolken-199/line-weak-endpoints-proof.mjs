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
import { center, passage } from "../../../src/point.ts";
import { ends, isOwn } from "../../../src/frame.ts";
import { visibleStrokeLength } from "../../../src/texts.ts";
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

const recorded = recordedLines(stock);
const files = process.argv.slice(3);
const requests = new Map();
for (const file of files) {
  const rows = readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse);
  for (const row of rows.filter((x) => x.kind === "near"))
    for (const attempt of row.attempts)
      for (const weak of attempt.markerAudit?.allowedWeak ?? []) {
        const s = row.screen,
          key = s.width + " " + s.height + " " + s.foot + " " + weak.id;
        requests.set(key, { screen: s, id: weak.id });
      }
}
let scene;
const picture = new Picture(surface(), surface(), stock, {
  moving: noop,
  rest: (s) => (scene = s),
  focused: noop,
});
const degree = (id) =>
  recorded.filter((l) => l.source === id || l.target === id).length;
const checked = [];
for (const { screen, id } of requests.values()) {
  const line = recorded.find((l) => l.id === id);
  assert.ok(line, id);
  const endpoints = [line.source, line.target].sort(
    (a, b) => degree(a) - degree(b) || a.localeCompare(b),
  );
  const attempts = [];
  let success = false;
  for (const focus of endpoints) {
    const own = recorded.filter(
      (l) => l.source === focus || l.target === focus,
    );
    picture.show({ recorded, own, focus, foot: screen.foot }, "opening");
    picture.resize(screen.width, screen.height, 1);
    flush();
    const other = line.source === focus ? line.target : line.source;
    for (const phase of ["opening", "near"]) {
      if (phase === "near") {
        const at = picture.look(other);
        picture.move(3, at, {
          x: screen.width / 2,
          y: (screen.height - screen.foot) / 2,
        });
        flush();
      }
      const target = scene.lines.find((t) => t.line === line),
        actual = picture.last.open.find((o) => o.line === line);
      let robust = false,
        along = false;
      if (target && actual) {
        const c = center(target.box),
          p = { x: Math.round(c.x), y: Math.round(c.y) };
        const exact = (q) =>
          q.x >= 0 &&
          q.x <= screen.width &&
          q.y >= 0 &&
          q.y <= screen.height - screen.foot &&
          picture.hit(q)?.line === line;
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
          for (let n = -7; n <= 7; n++)
            along &&= exact({
              x: Math.round(p.x + (x / d) * n),
              y: Math.round(p.y + (y / d) * n),
            });
        }
      }
      attempts.push({
        focus,
        other,
        phase,
        zoom: picture.place().zoom,
        target,
        robust,
        along,
      });
      if (robust && along) {
        success = true;
        break;
      }
    }
    if (success) break;
  }
  checked.push({ id, screen, success, attempts });
  console.log(
    JSON.stringify({ kind: "endpoint", id, screen, success, attempts }),
  );
}
console.log(
  JSON.stringify({
    kind: "summary",
    count: requests.size,
    passed: checked.filter((x) => x.success).length,
    missing: checked
      .filter((x) => !x.success)
      .map((x) => [x.id, x.screen.width]),
  }),
);
picture.destroy();
guard();
assert.equal(checked.filter((x) => x.success).length, requests.size);
