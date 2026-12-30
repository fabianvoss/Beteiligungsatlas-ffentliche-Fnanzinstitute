import { test } from "node:test";
import assert from "node:assert/strict";
import { Picture, type Scene } from "../src/picture.ts";
import { recordedLines } from "../src/surroundings.ts";
import { graph } from "./graphs.ts";
import { plexWidth } from "./plex-widths.ts";

const noop = () => {};
const canvas = () =>
  new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) =>
      key === "measureText"
        ? (text: string) => ({ width: plexWidth(text, own.font as string) })
        : key.startsWith("create")
          ? () => ({ addColorStop: noop })
          : (own[key] ?? noop),
  }) as unknown as CanvasRenderingContext2D;
const surface = () => ({ getContext: canvas }) as unknown as HTMLCanvasElement;
test("Sternwolken öffnen mit echten einzelnen Treffern und erreichbaren Namen", (t) => {
  let queue: (() => void)[] = [];
  let now = performance.now();
  t.mock.method(globalThis, "setTimeout", ((f: () => void) => {
    queue.push(f);
    return 1;
  }) as typeof setTimeout);
  t.mock.method(globalThis, "clearTimeout", noop);
  Object.assign(globalThis, {
    document: {
      createElement: surface,
      fonts: Object.assign(new EventTarget(), {
        check: () => true,
        load: () => Promise.resolve([]),
      }),
    },
    window: globalThis,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (f: FrameRequestCallback) => {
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
      queue.shift()!();
    }
  };
  const focus = "Verband";
  const members = Array.from(
    { length: 300 },
    (_, n) => "Kommune mit einem langen Namen " + n,
  );
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const recorded = recordedLines(stock);
  let scene!: Scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (next) => (scene = next),
    focused: noop,
  });
  t.after(() => picture.destroy());
  picture.show({ recorded, own: recorded, focus, foot: 28 }, "opening");
  picture.resize(393, 545, 1);
  flush();
  assert.equal(scene.institutions.length, 301);
  const selected = scene.institutions.find(({ id }) => id === focus)!;
  assert.ok(selected.name);
  // All owners above the selected point: the measured opening no longer
  // wastes half the visible space on an empty lower side.
  assert.ok(selected.y > 0.65 * (545 - 28), String(selected.y));
  assert.ok(
    scene.institutions.every(
      (p) => p.x >= 0 && p.x <= 393 && p.y >= 0 && p.y <= 545 - 28,
    ),
  );

  assert.ok(scene.headings?.length);
  assert.ok(
    scene.headings.every((h) => h.text.includes("Banken") && h.alpha > 0),
  );
  for (const point of scene.institutions)
    assert.deepEqual(picture.hit(point), { institution: point.id }, point.id);
  const star = scene.institutions.find(
    (i) => i.id !== focus && !i.symbol && !i.name,
  )!;
  assert.ok(star);
  // Real camera grip from the visible star, not an arbitrary open at zoom.
  picture.move(100, star);
  flush();
  const near = scene.institutions.find(({ id }) => id === star.id);
  assert.ok(near?.symbol && near.name, star.id);
  assert.ok(!scene.headings?.length);

  assert.deepEqual(picture.hit(near), { institution: star.id });
});

test("Gleiche Auswahl wechselt bei Fußnotenhöhe auch ohne Resize und wartet auf die unverschobene Hand", (t) => {
  let queue: (() => void)[] = [];
  let now = performance.now();
  t.mock.method(globalThis, "setTimeout", ((f: () => void) => {
    queue.push(f);
    return 1;
  }) as typeof setTimeout);
  t.mock.method(globalThis, "clearTimeout", noop);
  Object.assign(globalThis, {
    document: {
      createElement: surface,
      fonts: Object.assign(new EventTarget(), {
        check: () => true,
        load: () => Promise.resolve([]),
      }),
    },
    window: globalThis,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (f: FrameRequestCallback) => {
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
      assert.ok(i < 100);
      queue.shift()!();
    }
  };
  const focus = "Verband",
    members = Array.from(
      { length: 81 },
      (_, i) => "Kommune mit einem langen Namen " + i,
    );
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const recorded = recordedLines(stock);
  let scene!: Scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  t.after(() => picture.destroy());
  const shown = { recorded, own: recorded, focus, foot: 0 };
  picture.show(shown, "opening");
  picture.resize(393, 550, 1);
  flush();
  assert.ok(!scene.headings?.length);
  const at0 = picture.look(focus)!;
  // No actual ResizeObserver call: the note alone crosses measured capacity.
  picture.show({ ...shown, foot: 28 }, "here");
  flush();
  assert.ok(
    scene.headings?.length,
    "Fußnotenhöhe muss tatsächliche Wolken auslösen",
  );
  assert.ok(picture.look(focus)!.y > at0.y);
  for (const id of [focus, ...members]) {
    const p = picture.look(id)!;
    assert.ok(p.x >= 0 && p.x <= 393 && p.y >= 0 && p.y <= 522, id);
    assert.deepEqual(picture.hit(p), { institution: id });
  }
  picture.show(shown, "here");
  flush();
  assert.ok(!scene.headings?.length);
  assert.ok(Math.abs(picture.look(focus)!.y - at0.y) < 1e-6);
  // Raw pointer-down without a camera move: no re-center until release.
  picture.hold(true);
  picture.show({ ...shown, foot: 28 }, "here");
  flush();
  assert.ok(Math.abs(picture.look(focus)!.y - at0.y) < 1e-6);
  picture.hold(false);
  flush();
  assert.ok(scene.headings?.length);
  assert.ok(picture.look(focus)!.y > at0.y);
  // A real drag during another pending reflow cancels any delayed re-center.
  picture.show(shown, "here");
  flush();
  picture.hold(true);
  picture.show({ ...shown, foot: 28 }, "here");
  flush();
  const holdAt = picture.look(focus)!;
  picture.move(1, holdAt, { x: holdAt.x + 9, y: holdAt.y - 5 });
  flush();
  const moved = picture.look(focus)!;
  picture.hold(false);
  flush();
  const after = picture.look(focus)!;
  assert.ok(Math.hypot(moved.x - after.x, moved.y - after.y) < 1e-6);
});

test("Ein unberührter berechneter Ansichtswechsel trägt die genaue Öffnung durch einen gewöhnlichen Zwischenschritt", (t) => {
  const queue: (() => void)[] = [];
  let now = performance.now();
  t.mock.method(globalThis, "setTimeout", ((f: () => void) => {
    queue.push(f);
    return 1;
  }) as typeof setTimeout);
  t.mock.method(globalThis, "clearTimeout", noop);
  Object.assign(globalThis, {
    document: {
      createElement: surface,
      fonts: Object.assign(new EventTarget(), {
        check: () => true,
        load: () => Promise.resolve([]),
      }),
    },
    window: globalThis,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (f: FrameRequestCallback) => {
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
      assert.ok(i < 100);
      queue.shift()!();
    }
  };
  const focus = "Verband";
  const members = Array.from(
    { length: 300 },
    (_, n) => "Kommune mit einem langen Namen " + n,
  );
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const recorded = recordedLines(stock);
  const direct = { recorded, own: recorded.slice(0, 3), focus, foot: 0 };
  const influence = {
    recorded,
    own: recorded.slice(0, 6),
    focus,
    foot: 28,
    calculated: true,
  };
  const assets = { recorded, own: recorded, focus, foot: 28, calculated: true };
  let scene!: Scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  t.after(() => picture.destroy());
  const set = (shown: typeof direct, aim: "opening" | "here" = "here") => {
    picture.show(shown, aim);
    flush();
  };
  const checkAt = (at: { x: number; y: number }) => {
    const p = picture.look(focus)!;
    assert.ok(Math.hypot(p.x - at.x, p.y - at.y) < 1e-6);
  };
  picture.resize(393, 545, 1);
  flush();
  set(direct, "opening");
  const center = picture.look(focus)!;
  set(influence);
  checkAt(center); // Ordinary notes retain the exact former center.
  assert.ok(!scene.headings?.length);
  set(assets);
  assert.ok(scene.headings?.length);
  assert.ok(picture.look(focus)!.y > 0.65 * (545 - 28));
  for (const id of [focus, ...members]) {
    const p = picture.look(id)!;
    assert.ok(p.x >= 0 && p.x <= 393 && p.y >= 0 && p.y <= 517, id);
    assert.deepEqual(picture.hit(p), { institution: id });
  }
  set(direct);
  checkAt(center);
  set(influence);
  checkAt(center);
  // User's small real pan after the intermediate ordinary view invalidates
  // the remembered opening, just as a near zoom or held pointer does.
  picture.move(1, center, { x: center.x, y: center.y + 14 });
  flush();
  const moved = picture.look(focus)!;
  set(assets);
  checkAt(moved);
  set(direct, "opening");
  set(influence);
  const held = picture.look(focus)!;
  picture.hold(true);
  set(assets);
  checkAt(held);
  picture.hold(false);
  flush();
  checkAt(held);
  set(direct, "opening");
  set(influence);
  picture.move(1.25, center);
  flush();
  const zoomed = picture.place();
  set(assets);
  const stillZoomed = picture.place();
  assert.deepEqual(
    { x: stillZoomed.x, y: stillZoomed.y, zoom: stillZoomed.zoom },
    { x: zoomed.x, y: zoomed.y, zoom: zoomed.zoom },
  );
  set(direct, "opening");
  set(influence);
  const explicit = picture.place();
  picture.show(assets, explicit);
  flush();
  const saved = picture.place();
  assert.deepEqual(
    { x: saved.x, y: saved.y, zoom: saved.zoom },
    { x: explicit.x, y: explicit.y, zoom: explicit.zoom },
  );
  set(direct, "opening");
  set(influence);
  const filtered = picture.place();
  set({ ...assets, recorded: [...recorded] });
  const stillFiltered = picture.place();
  assert.deepEqual(
    { x: stillFiltered.x, y: stillFiltered.y, zoom: stillFiltered.zoom },
    { x: filtered.x, y: filtered.y, zoom: filtered.zoom },
  );
  set(direct, "opening");
  set(assets); // direct bypass still opens the measured cloud.
  assert.ok(picture.look(focus)!.y > 0.65 * (545 - 28));
});

test("Die zweite tatsächliche Fußnote eines unberührten berechneten Netzes öffnet erst dann die gemessene Wolke", (t) => {
  const queue: (() => void)[] = [];
  let now = performance.now();
  t.mock.method(globalThis, "setTimeout", ((f: () => void) => {
    queue.push(f);
    return 1;
  }) as typeof setTimeout);
  t.mock.method(globalThis, "clearTimeout", noop);
  Object.assign(globalThis, {
    document: {
      createElement: surface,
      fonts: Object.assign(new EventTarget(), {
        check: () => true,
        load: () => Promise.resolve([]),
      }),
    },
    window: globalThis,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (f: FrameRequestCallback) => {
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
      assert.ok(i < 100);
      queue.shift()!();
    }
  };
  const focus = "Verband";
  const members = Array.from(
    { length: 81 },
    (_, i) => "Kommune mit einem langen Namen " + i,
  );
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const recorded = recordedLines(stock);
  let scene!: Scene;
  const picture = new Picture(surface(), surface(), stock, {
    moving: noop,
    rest: (s) => (scene = s),
    focused: noop,
  });
  t.after(() => picture.destroy());
  picture.resize(393, 578, 1);
  flush();
  const direct = { recorded, own: recorded.slice(0, 3), focus, foot: 0 };
  const influence = {
    recorded,
    own: recorded,
    focus,
    calculated: true,
    foot: 28,
  };
  const twoNotes = { ...influence, foot: 56 };
  const set = (shown: typeof direct, aim: "opening" | "here" = "here") => {
    picture.show(shown, aim);
    flush();
  };
  const atCenter = () => picture.look(focus)!.y;
  set(direct, "opening");
  const opening = atCenter();
  set(influence);
  assert.ok(!scene.headings?.length);
  assert.ok(Math.abs(atCenter() - opening) < 1e-6);
  set(twoNotes);
  assert.ok(scene.headings?.length);
  assert.ok(
    atCenter() > 0.65 * (578 - 56),
    `Measured opening was ${atCenter()}`,
  );
  for (const id of [focus, ...members]) {
    const p = picture.look(id)!;
    assert.ok(p.x >= 0 && p.x <= 393 && p.y >= 0 && p.y <= 522, id);
    assert.deepEqual(picture.hit(p), { institution: id });
  }
  set(direct, "opening");
  set(influence);
  const at = picture.look(focus)!;
  picture.move(1, at, { x: at.x, y: at.y + 14 });
  flush();
  const moved = atCenter();
  set(twoNotes);
  assert.ok(Math.abs(atCenter() - moved) < 1e-6);
  set(direct, "opening");
  set(influence);
  picture.hold(true);
  const held = atCenter();
  set(twoNotes);
  assert.ok(Math.abs(atCenter() - held) < 1e-6);
  picture.hold(false);
  flush();
  assert.ok(Math.abs(atCenter() - held) < 1e-6);
});
