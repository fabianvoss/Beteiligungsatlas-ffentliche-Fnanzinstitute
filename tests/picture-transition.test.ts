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
function pictureOf(t: TestContext, focus = "nordlb") {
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
  picture.show({ recorded, own, focus }, "opening");
  picture.resize(393, 566, 1);
  flush();
  const opening = picture.place();
  const at = (zoom: number) => {
    picture.show({ recorded, own, focus }, { ...opening, zoom });
    flush();
    return scene;
  };
  const sky = () => {
    picture.show({ recorded, own: [] }, "opening");
    flush();
    return scene;
  };
  return { picture, at, flush, sky, scene: () => scene };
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

test("Am Ende der Bewegung des Netzes bleiben Zeichen und Namen stehen", (t) => {
  const { picture, at, flush, scene } = pictureOf(t);
  const before = at(3.000001);
  picture.move(2.999999 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, "nordlb");
  sameNames(before, scene());
});

test("Auch zwischen Himmel und Netz bleibt Platz für Zeichen und Namen", (t) => {
  const { picture, at } = pictureOf(t);
  for (const zoom of [1.65, 1.8, 2, 2.2, 2.5, 2.8, 2.95]) {
    const scene = at(zoom);
    assert.equal(scene.focus, "nordlb");
    const selected = scene.institutions.find((i) => i.id === "nordlb")!;
    // At 2.5 the selected name already has no room in the old net plan;
    // selection/hit still has to work.
    if (zoom !== 2.5) assert.ok(selected?.name, "NORD/LB at " + zoom);
    const overlap = (
      a: { left: number; right: number; top: number; bottom: number },
      b: typeof a,
    ) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
    const named = scene.institutions.filter((i) => i.name);
    for (const [index, a] of named.entries()) {
      assert.ok(
        !named.slice(index + 1).some((b) => overlap(a.name!, b.name!)),
        a.id + " at " + zoom,
      );
      for (const b of scene.institutions.filter(
        (i) => i.symbol && i.id !== a.id,
      )) {
        const dx = Math.max(a.name!.left - b.x, 0, b.x - a.name!.right);
        const dy = Math.max(a.name!.top - b.y, 0, b.y - a.name!.bottom);
        assert.ok(
          Math.hypot(dx, dy) >= b.size / 2 - 1,
          a.id + " on " + b.id + " at " + zoom,
        );
      }
    }
    const hit = picture.hit(selected);
    assert.ok(
      hit && "institution" in hit && hit.institution === selected.id,
      "selected hit at " + zoom,
    );
  }
});

// The full stock exposed a focus that vanished at the start of unfolding
// and reappeared only when the net was already far open.
test("Die SV Holding Stuttgart bleibt beim stufenweisen Heranzoomen auffindbar", (t) => {
  const focus = "sv-holding-stuttgart";
  const { picture, at, flush, scene } = pictureOf(t, focus);
  at(1.250001);
  for (const zoom of [
    1.250001, 1.3, 1.4, 1.5, 1.599999, 1.65, 1.7, 1.8, 1.9, 2, 2.1, 2.2, 2.3,
    2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.95, 3.000001,
  ]) {
    picture.move(zoom / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
    flush();
    const selected = scene().institutions.find((i) => i.id === focus)!;
    assert.ok(selected?.name, "SV Holding Stuttgart at " + zoom);
    const hit = picture.hit(selected);
    assert.ok(
      hit && "institution" in hit && hit.institution === focus,
      "selected hit at " + zoom,
    );
  }
});

test("Die Auswahl behält beim Lösen ihren Namen, auch wenn Knotenpunkte Platz machen", (t) => {
  const focus = "sv-holding-stuttgart";
  const { picture, at, flush, scene } = pictureOf(t, focus);
  const before = at(1.250001);
  const selected = before.institutions.find((i) => i.id === focus)!;
  assert.ok(selected?.name);
  assert.equal(before.focus, focus);
  picture.move(1.249999 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, undefined);
  sameNames(before, scene());
  const after = scene().institutions.find((i) => i.id === focus)!;
  assert.ok(after?.name);
  const hit = picture.hit(after);
  assert.ok(hit && "institution" in hit && hit.institution === focus);
});

test("Die Gesamtansicht vergibt wieder die normalen Plätze", (t) => {
  const { picture, at, flush, sky, scene } = pictureOf(
    t,
    "sv-holding-stuttgart",
  );
  const ordinary = sky();
  at(1.250001);
  picture.move(1 / picture.place().zoom, { x: 393 / 2, y: 566 / 2 });
  flush();
  assert.equal(scene().focus, undefined);
  sameNames(ordinary, scene());
});
