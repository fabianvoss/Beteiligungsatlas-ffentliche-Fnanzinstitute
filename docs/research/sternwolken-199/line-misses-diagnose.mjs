import { center } from "../../../src/point.ts";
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

import { reserveCloudFigures } from "../../../src/texts.ts";
import { figureText } from "../../../src/lines.ts";
const recorded = recordedLines(stock),
  focus = "svbw",
  own = recorded.filter((l) => l.source === focus || l.target === focus);
const width = 393,
  height = 545,
  shown = { recorded, own, focus, foot: 0 };
const ids = [
  "stadt-st-blasien",
  "stadt-schopfheim",
  "stadt-staufen-im-breisgau",
];
let scene;
const picture = new Picture(surface(), surface(), stock, {
  moving: noop,
  rest: (s) => (scene = s),
  focused: noop,
});
picture.show(shown, "opening");
picture.resize(width, height, 1);
flush();
function robust(f, t) {
  const m = center(t.box),
    p = { x: Math.round(m.x), y: Math.round(m.y) };
  const exact = (q) => hit(f, q)?.line === t.line;
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      if (!exact({ x: p.x + x, y: p.y + y })) return false;
  if (t.figure) return true;
  const dx = t.to.x - t.from.x,
    dy = t.to.y - t.from.y,
    d = Math.hypot(dx, dy);
  for (let n = -7; n <= 7; n++)
    if (
      !exact({
        x: Math.round(p.x + (dx / d) * n),
        y: Math.round(p.y + (dy / d) * n),
      })
    )
      return false;
  return true;
}
for (const id of ids) {
  picture.show(shown, "opening");
  flush();
  const p = picture.look(id),
    focused = picture.look(focus),
    dx = p.x - focused.x,
    dy = p.y - focused.y,
    d = Math.hypot(dx, dy),
    delta = Math.min(width, height) * 0.2;
  picture.move(1e6, p, { x: width / 2, y: height / 2 });
  flush();
  const final = picture.last,
    frame = { ...final, figures: final.figures.filter((f) => !f.marker) },
    selection = frame.selection,
    item = frame.items.find((i) => i.id === id),
    label = frame.labels.get(item);
  const old = sceneOf(frame).lines;
  const protectedTargets = old.flatMap((t) => {
    const p = center(t.box),
      h = hit(frame, p);
    return h?.line === t.line ? [{ t, p, robust: robust(frame, t) }] : [];
  });
  const given = new Set(old.map((t) => t.line));
  const requests = frame.open.flatMap((o) => {
    if (!o.own || given.has(o.line)) return [];
    const other = o.line.source === focus ? o.line.target : o.line.source,
      opens = selection.clouds.opens.get(other),
      i = frame.items.find((i) => i.id === other);
    if (
      !opens ||
      !i ||
      !frame.symbols.has(i) ||
      frame.camera.k / selection.k0 + 1e-6 < opens.sign ||
      i.x < 0 ||
      i.x > width ||
      i.y < 0 ||
      i.y > height
    )
      return [];
    const label = frame.labels.get(i);
    if (!label) return [];
    return [
      {
        line: o.line,
        label,
        text: o.line.value ? figureText(o.line) : o.line.kind,
      },
    ];
  });
  const attempts = [];
  const result = reserveCloudFigures(
    frame,
    picture.text,
    requests,
    protectedTargets.map((t) => t.p),
    (figures) => {
      const next = { ...frame, figures: [...frame.figures, ...figures] },
        after = new Map(sceneOf(next).lines.map((t) => [t.line, t]));
      const problems = protectedTargets.flatMap((o) => {
        const n = after.get(o.t.line),
          p = n && center(n.box),
          h = p && hit(next, p);
        if (!n || !p || h?.line !== o.t.line)
          return [{ id: o.t.line.id, reason: "missing", old: o.p }];
        const moved = Math.hypot(p.x - o.p.x, p.y - o.p.y) > 1e-6;
        if ((o.robust || moved) && !robust(next, n))
          return [
            {
              id: o.t.line.id,
              reason: "degraded",
              old: o.p,
              new: p,
              moved,
              oldRobust: o.robust,
            },
          ];
        return [];
      });
      const markersGood = figures.every((f) => {
        const t = after.get(f.line);
        return !!t && robust(next, t);
      });
      attempts.push({
        candidate: figures.at(-1),
        problems,
        markersGood,
        regenerated: after.size,
      });
      return problems.length === 0 && markersGood;
    },
  );
  console.log(
    JSON.stringify({
      kind: "diagnose",
      id,
      item,
      label,
      actual: frame.open.find(
        (o) => o.line.source === id || o.line.target === id,
      ),
      oldExact: protectedTargets.length,
      oldRobust: protectedTargets.filter((t) => t.robust).length,
      requests: requests.map((r) => ({
        line: r.line.id,
        label: r.label,
        text: r.text,
      })),
      actualMarkers: final.figures.filter((f) => f.marker),
      attempts,
      result,
    }),
  );
  for (const [name, to] of [
    [
      "farther-ray",
      { x: width / 2 + (dx / d) * delta, y: height / 2 + (dy / d) * delta },
    ],
    [
      "side-a",
      { x: width / 2 - (dy / d) * delta, y: height / 2 + (dx / d) * delta },
    ],
    [
      "side-b",
      { x: width / 2 + (dy / d) * delta, y: height / 2 - (dx / d) * delta },
    ],
  ]) {
    picture.show(shown, "opening");
    flush();
    picture.move(1e6, picture.look(id), to);
    flush();
    const line = own.find((l) => l.source === id || l.target === id),
      target = scene.lines.find((l) => l.line.id === line.id),
      q = picture.look(id);
    console.log(
      JSON.stringify({
        kind: "alternate",
        id,
        name,
        to,
        nameVisible: !!q?.name,
        centerHit: picture.hit(q)?.institution === id,
        target,
        robust: !!target && robust(picture.last, target),
      }),
    );
  }
}
picture.destroy();
guard();
