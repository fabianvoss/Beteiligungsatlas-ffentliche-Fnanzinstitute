import { test } from "node:test";
import assert from "node:assert/strict";
import { Picture, type Scene } from "../src/picture.ts";
import { recordedLines } from "../src/surroundings.ts";
import { graph } from "./graphs.ts";

const noop = () => {};
const canvas = () =>
  new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) =>
      key === "measureText"
        ? (text: string) => ({ width: text.length * 6.5 })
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
  assert.equal(picture.isCloudStar(star.id), true);
  assert.equal(picture.isCloudStar(focus), false);
  // Real camera grip from the visible star, not an arbitrary open at zoom.
  picture.move(100, star);
  flush();
  const near = scene.institutions.find(({ id }) => id === star.id);
  assert.ok(near?.symbol && near.name, star.id);
  assert.equal(picture.isCloudStar(star.id), false);
  assert.ok(!scene.headings?.length);

  assert.deepEqual(picture.hit(near), { institution: star.id });
});
