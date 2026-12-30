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

const recorded = recordedLines(stock);
for (const focus of ["svwl", "svn"]) {
  const own = recorded.filter((l) => l.source === focus || l.target === focus);
  const ids = [
    ...new Set([focus, ...own.flatMap((l) => [l.source, l.target])]),
  ];
  const shown = { recorded, own, focus, foot: 0 };
  let scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  const proof = (stage) => {
    const f = picture.last;
    const points = ids.map((id) => ({ id, at: picture.look(id) }));
    const missing = points
      .filter(({ id, at }) => !at || picture.hit(at)?.institution !== id)
      .map((x) => x.id);
    const outside = points
      .filter(
        ({ at }) =>
          !at ||
          at.x < 0 ||
          at.x > f.screen.width ||
          at.y < 0 ||
          at.y > f.screen.height - f.screen.foot,
      )
      .map((x) => x.id);
    const value = {
      focus,
      stage,
      screen: f.screen,
      camera: picture.place(),
      selected: picture.look(focus),
      headings: f.headings?.map((h) => h.text) ?? [],
      clouds: f.selection?.clouds?.clouds.map((c) => c.heading.text) ?? [],
      points,
      missing,
      outside,
    };
    console.log(JSON.stringify(value));
    return value;
  };
  picture.show(shown, "opening");
  picture.resize(393, 550, 1);
  flush();
  const original = proof("old");
  picture.show({ ...shown, foot: 28 }, "here");
  flush();
  const noted = proof("note");
  picture.show(shown, "here");
  flush();
  proof("note-return");
  if (focus === "svwl") {
    assert.ok(!original.clouds.length);
    assert.ok(
      noted.headings.includes("15 Städte") &&
        noted.headings.includes("28 Zweckverbände"),
    );
    assert.deepEqual(noted.missing, []);
    assert.deepEqual(noted.outside, []);
    picture.hold(true);
    picture.show({ ...shown, foot: 28 }, "here");
    flush();
    const held = proof("held");
    assert.ok(Math.abs(held.selected.y - original.selected.y) < 1e-6);
    picture.hold(false);
    flush();
    const released = proof("released");
    assert.ok(released.headings.includes("28 Zweckverbände"));
    assert.deepEqual(released.outside, []);
    picture.show(shown, "here");
    flush();
    picture.hold(true);
    picture.show({ ...shown, foot: 28 }, "here");
    flush();
    const p = picture.look(focus);
    picture.move(1, p, { x: p.x + 9, y: p.y - 5 });
    flush();
    const moved = proof("moved-held");
    picture.hold(false);
    flush();
    const after = proof("moved-released");
    assert.ok(
      Math.hypot(
        moved.selected.x - after.selected.x,
        moved.selected.y - after.selected.y,
      ) < 1e-6,
    );
  } else {
    assert.ok(!original.clouds.length && !noted.clouds.length);
    assert.deepEqual(
      noted.points.map((x) => [x.id, x.at.x, x.at.y]),
      original.points.map((x) => [x.id, x.at.x, x.at.y]),
    );
  }
  picture.destroy();
}
guard();
