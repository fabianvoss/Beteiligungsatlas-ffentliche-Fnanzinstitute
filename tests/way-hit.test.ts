import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { Picture, type Scene } from "../src/picture.ts";
import { atlas } from "../src/model.ts";
import { recordedLines, stepLines } from "../src/surroundings.ts";
import type { Line } from "../src/lines.ts";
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

// The same public Picture interface as the browser, with nominal font widths
// and a synchronous frame clock. No browser/animation timing claim.
function pictureOf(t: TestContext, focus = "nordlb", way?: Line[]) {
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
  let scene!: Scene;
  const picture = new Picture(surface(), surface(), atlas.graph, {
    moving: noop,
    rest: (next) => (scene = next),
    focused: noop,
  });
  t.after(() => picture.destroy());
  const recorded = recordedLines(atlas.graph);
  const own = recorded.filter(
    ({ source, target }) => source === focus || target === focus,
  );
  picture.show(
    { recorded, own, focus, way: way && { lines: way, foot: 80 } },
    "opening",
  );
  picture.resize(393, 566, 1);
  flush();
  const opening = picture.place();
  const at = (zoom: number) => {
    picture.show(
      { recorded, own, focus, way: way && { lines: way, foot: 80 } },
      { ...opening, zoom },
    );
    flush();
    return scene;
  };
  return { picture, at };
}

test("Auf dem Saar-Weg öffnet ein Tipp mitten auf dem SV Saar den Verband", (t) => {
  const focus = "sparkasse-saarbruecken";
  const stake = atlas
    .assetsNet(focus, [])
    .stakes.find((s) => s.target === "buergschaftsbank-saarland");
  assert.ok(stake);
  const { picture, at } = pictureOf(t, focus, stepLines(stake.steps));
  const scene = at(2.2);
  const station = scene.institutions.find((i) => i.id === "svsaar");
  const start = scene.institutions.find((i) => i.id === focus);
  assert.ok(station && start);
  assert.ok(
    Math.hypot(station.x - start.x, station.y - start.y) < 20,
    "two stations share the tap radius",
  );
  assert.deepEqual(picture.hit(station), { institution: "svsaar" });
});
