import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { Picture, type Scene } from "../src/picture.ts";
import { atlas } from "../src/model.ts";
import { recordedLines } from "../src/surroundings.ts";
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
function pictureOf(t: TestContext) {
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
    ({ source, target }) => source === "nordlb" || target === "nordlb",
  );
  picture.show({ recorded, own, focus: "nordlb" }, "opening");
  picture.resize(393, 566, 1);
  flush();
  const opening = picture.place();
  const at = (zoom: number) => {
    picture.show({ recorded, own, focus: "nordlb" }, { ...opening, zoom });
    flush();
    return scene;
  };
  return { picture, at, flush, scene: () => scene };
}

const symbols = (s: Scene) =>
  s.institutions
    .filter((i) => i.symbol)
    .map((i) => i.id)
    .sort();
const names = (s: Scene) =>
  s.institutions
    .filter((i) => i.name)
    .map((i) => i.id)
    .sort();

function sameNames(before: Scene, after: Scene) {
  assert.ok(names(before).length > 0);
  assert.deepEqual(symbols(after), symbols(before));
  assert.deepEqual(names(after), names(before));
  for (const was of before.institutions.filter((i) => i.name)) {
    const is = after.institutions.find((i) => i.id === was.id)!;
    assert.ok(
      Math.abs(is.name!.left - is.x - (was.name!.left - was.x)) < 0.01,
      was.id,
    );
    assert.ok(
      Math.abs(is.name!.top - is.y - (was.name!.top - was.y)) < 0.01,
      was.id,
    );
  }
}

test("Beim Lösen der Auswahl im Himmel springen Zeichen und Namen nicht", (t) => {
  const { picture, at, flush, scene } = pictureOf(t);
  const before = at(1.250001);
  assert.equal(before.focus, "nordlb");
  picture.move(1.249999 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, undefined);
  sameNames(before, scene());
});

test("Im Himmel springen Zeichen nicht beim Überschreiten von 1,3", (t) => {
  const { picture, at, flush, scene } = pictureOf(t);
  const before = at(1.300001);
  picture.move(1.299999 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, "nordlb");
  sameNames(before, scene());
});

test("Am Beginn der Bewegung des Netzes springen Zeichen und Namen nicht", (t) => {
  const { picture, at, flush, scene } = pictureOf(t);
  const before = at(1.600001);
  picture.move(1.599999 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, "nordlb");
  sameNames(before, scene());
});
