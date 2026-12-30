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

const own = recordedLines(stock).filter(
    (l) => l.source === "svbw" || l.target === "svbw",
  ),
  recorded = recordedLines(stock),
  focus = "svbw";
const screens = [
  { width: 393, height: 545, foot: 0 },
  { width: 1264, height: 418, foot: 0 },
];
const selected = process.argv[3]
  ? screens.filter((s) => String(s.width) === process.argv[3])
  : screens;
const requested = process.argv[4]
  ? own.filter((l) => l.id === process.argv[4])
  : own.slice(
      Number(process.argv[5] ?? 0),
      process.argv[6] === undefined
        ? undefined
        : Number(process.argv[5] ?? 0) + Number(process.argv[6]),
    );
for (const screen of selected) {
  const start = performance.now(),
    shown = { recorded, own, focus, foot: screen.foot };
  let scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  picture.show(shown, "opening");
  picture.resize(screen.width, screen.height, 1);
  flush();
  const opening = scene,
    openingZoom = picture.place().zoom;
  const ids = new Set([focus, ...own.flatMap((l) => [l.source, l.target])]);
  const initial = new Map([...ids].map((id) => [id, picture.look(id)]));
  const missed = [...initial]
    .filter(
      ([id, p]) =>
        !p ||
        picture.hit(p)?.institution !== id ||
        p.x < 0 ||
        p.x > screen.width ||
        p.y < 0 ||
        p.y > screen.height - screen.foot,
    )
    .map(([id]) => id);
  const actualOwn = picture.last.open
    .filter((o) => o.own)
    .map((o) => o.line.id);
  console.log(
    JSON.stringify({
      kind: "opening",
      screen,
      missed,
      actualOwn,
      advertisedOwn: opening.lines.filter((l) => l.own).map((l) => l.line.id),
    }),
  );
  const auditMarker = () => {
    const after = picture.last;
    if (!after.figures.some((f) => f.marker)) return null;
    const before = {
      ...after,
      figures: after.figures.filter((f) => !f.marker),
    };
    const old = sceneOf(before).lines,
      fresh = new Map(sceneOf(after).lines.map((t) => [t.line.id, t]));
    function exact(f, t, p) {
      return hit(f, p)?.line?.id === t.line.id;
    }
    function robust(f, t) {
      const c = center(t.box),
        p = { x: Math.round(c.x), y: Math.round(c.y) };
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          if (!exact(f, t, { x: p.x + dx, y: p.y + dy })) return false;
      if (t.figure) return true;
      const dx = t.to.x - t.from.x,
        dy = t.to.y - t.from.y,
        d = Math.hypot(dx, dy);
      for (let i = -7; i <= 7; i++)
        if (
          !exact(f, t, {
            x: Math.round(p.x + (dx / d) * i),
            y: Math.round(p.y + (dy / d) * i),
          })
        )
          return false;
      return true;
    }
    const proof = [];
    for (const t of old) {
      const p = center(t.box);
      if (!exact(before, t, p)) continue;
      const n = fresh.get(t.line.id),
        q = n && center(n.box),
        same = n && exact(after, n, q);
      proof.push({
        id: t.line.id,
        oldOwn: t.own || t.line.source === focus || t.line.target === focus,
        oldFigure: t.figure,
        newFigure: n?.figure,
        old: p,
        new: q,
        moved: q && Math.hypot(q.x - p.x, q.y - p.y) > 1e-6,
        oldRobust: robust(before, t),
        newRobust: n && robust(after, n),
        same: !!same,
      });
    }
    const allowedWeak = proof.filter(
      (t) =>
        t.same &&
        t.moved &&
        !t.oldRobust &&
        !t.newRobust &&
        !t.oldOwn &&
        !t.oldFigure &&
        !t.newFigure,
    );
    const allowed = new Set(allowedWeak.map((t) => t.id));
    const visible = {
      left: 0,
      top: 0,
      right: screen.width,
      bottom: screen.height - screen.foot,
    };
    const drawn = [...before.open],
      known = new Set(drawn.map((o) => o.line));
    for (const line of before.shown.recorded) {
      if (known.has(line) || isOwn(line, before.selection)) continue;
      const [from, to] = ends(line, before);
      if (passage(from, to, visible))
        drawn.push({ line, from, to, own: false });
    }
    const erased = (f) => [
      ...f.labels.values(),
      ...f.figures,
      ...(f.headings ?? []),
    ];
    const oldErased = erased(before),
      newErased = erased(after);
    const newlyWholeHidden = drawn
      .filter(
        (o) =>
          visibleStrokeLength(o, visible, oldErased) > 1e-6 &&
          visibleStrokeLength(o, visible, newErased) <= 1e-6,
      )
      .map((o) => o.line.id);
    return {
      oldExact: proof.length,
      oldRobust: proof.filter((t) => t.oldRobust).length,
      moved: proof.filter((t) => t.moved).length,
      movedRobust: proof.filter((t) => t.moved && t.newRobust).length,
      missing: proof.filter((t) => !t.same),
      degraded: proof.filter(
        (t) =>
          (t.moved || t.oldRobust || t.oldOwn) &&
          !t.newRobust &&
          !allowed.has(t.id),
      ),
      allowedWeak,
      newlyWholeHidden,
      proof,
    };
  };
  const check = (line, id, phase) => {
    const q = picture.look(id),
      target = scene.lines.find((l) => l.line.id === line.id),
      actual = picture.last.open.find((o) => o.line.id === line.id);
    let robust = false,
      along = false,
      hitId = null;
    if (target && actual) {
      const c = {
        x: Math.round((target.box.left + target.box.right) / 2),
        y: Math.round((target.box.top + target.box.bottom) / 2),
      };
      const hits = (p) =>
        p.x >= 0 &&
        p.x <= screen.width &&
        p.y >= 0 &&
        p.y <= screen.height - screen.foot &&
        picture.hit(p)?.line?.id === line.id;
      hitId = picture.hit(c)?.line?.id ?? null;
      robust = true;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          robust &&= hits({ x: c.x + dx, y: c.y + dy });
      const dx = actual.to.x - actual.from.x,
        dy = actual.to.y - actual.from.y,
        d = Math.hypot(dx, dy);
      along = target.figure;
      if (!target.figure) {
        along = true;
        for (let i = -7; i <= 7; i++)
          along &&= hits({
            x: Math.round(c.x + (dx / d) * i),
            y: Math.round(c.y + (dy / d) * i),
          });
      }
    }
    const markerAudit = target?.marker ? auditMarker() : undefined;
    if (
      markerAudit &&
      (markerAudit.missing.length ||
        markerAudit.degraded.length ||
        markerAudit.newlyWholeHidden.length)
    )
      robust = false;
    return {
      phase,
      symbol: !!scene.institutions.find((i) => i.id === id)?.symbol,
      name: !!q?.name,
      centerHit: q && picture.hit(q)?.institution === id,
      target: target
        ? { box: target.box, figure: target.figure, marker: target.marker }
        : null,
      hitId,
      robust,
      along,
      zoom: picture.place().zoom,
      markerAudit,
    };
  };
  let restored = 0,
    fallbackResets = 0,
    passed = 0,
    markers = 0;
  const results = [];
  for (const line of requested) {
    const id = line.source === focus ? line.target : line.source,
      p = initial.get(id);
    const old = picture.look(id);
    if (
      !old ||
      Math.hypot(old.x - p.x, old.y - p.y) > 1e-5 ||
      Math.abs(picture.place().zoom / openingZoom - 1) > 1e-9
    ) {
      picture.show(shown, "opening");
      flush();
      fallbackResets++;
    }
    const c = { x: screen.width / 2, y: (screen.height - screen.foot) / 2 };
    const oldFocus = initial.get(focus),
      dx = p.x - oldFocus.x,
      dy = p.y - oldFocus.y,
      d = Math.hypot(dx, dy),
      delta = Math.min(screen.width, screen.height - screen.foot) * 0.2;
    const far = { x: c.x + (dx / d) * delta, y: c.y + (dy / d) * delta },
      a = { x: c.x - (dy / d) * delta, y: c.y + (dx / d) * delta },
      b = { x: c.x + (dy / d) * delta, y: c.y - (dx / d) * delta };
    const go = (factor, to = c) => {
      const at = picture.look(id);
      picture.move(factor, at, to);
      picture.hold(false);
      flush();
    };
    const reset = () => {
      const current = picture.look(id);
      // A real held inverse grip updates the actual frame and canvas, but
      // does not generate an opening overlay for each of the 513 returns.
      // Release again at the actual near grip, as with a finger.
      picture.hold(true);
      picture.move(openingZoom / picture.place().zoom, current, p);
      flush();
      const back = picture.look(id),
        f = picture.look(focus),
        oldFocus = initial.get(focus);
      if (
        Math.hypot(back.x - p.x, back.y - p.y) < 1e-5 &&
        Math.hypot(f.x - oldFocus.x, f.y - oldFocus.y) < 1e-5 &&
        Math.abs(picture.place().zoom / openingZoom - 1) < 1e-9
      )
        restored++;
      else {
        picture.show(shown, "opening");
        flush();
        fallbackResets++;
      }
    };
    const threshold = picture.last.selection.clouds.opens.get(id).name;
    const phases = [
      { phase: "max-center", factor: 1e6, to: c },
      {
        phase: "threshold-center",
        factor: Math.max(1.05, threshold * 1.05),
        to: c,
      },
      {
        phase: "threshold-close",
        factor: Math.max(1.1, threshold * 1.6),
        to: c,
      },
      { phase: "farther-ray-max", factor: 1e6, to: far },
      { phase: "side-a-max", factor: 1e6, to: a },
      { phase: "side-b-max", factor: 1e6, to: b },
      {
        phase: "threshold-ray",
        factor: Math.max(1.05, threshold * 1.05),
        to: far,
      },
      {
        phase: "threshold-side-a",
        factor: Math.max(1.05, threshold * 1.05),
        to: a,
      },
      {
        phase: "threshold-side-b",
        factor: Math.max(1.05, threshold * 1.05),
        to: b,
      },
    ];
    const attempts = [];
    let result;
    for (const phase of phases) {
      go(phase.factor, phase.to);
      const measured = check(line, id, phase.phase);
      attempts.push(measured);
      if (
        measured.symbol &&
        measured.name &&
        measured.centerHit &&
        measured.robust &&
        measured.along
      ) {
        result = measured;
        break;
      }
      reset();
    }
    if (!result) {
      results.push({ id, line: line.id, passed: false, attempts });
      console.log(
        JSON.stringify({
          kind: "near",
          screen,
          id,
          line: line.id,
          passed: false,
          attempts,
        }),
      );
      continue;
    }
    passed++;
    if (result.target?.marker) markers++;
    results.push({ id, line: line.id, passed: true, attempts });
    console.log(
      JSON.stringify({
        kind: "near",
        screen,
        id,
        line: line.id,
        passed: true,
        attempts,
      }),
    );
    reset();
  }
  console.log(
    JSON.stringify({
      kind: "summary",
      screen,
      total: requested.length,
      passed,
      markers,
      restored,
      fallbackResets,
      elapsed: performance.now() - start,
      missing: results.filter((x) => !x.passed).map((x) => x.id),
    }),
  );
  picture.hold(false);
  flush();
  picture.destroy();
}
guard();
