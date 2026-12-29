import { test } from "node:test";
import assert from "node:assert/strict";
import { Skies, type OpenSky } from "../src/open-sky.ts";
import { graph } from "./graphs.ts";
import { letters } from "./letters.ts";

const ids = Array.from({ length: 42 }, (_, i) => "Knoten " + i);
const net = graph(
  ids,
  ids.slice(1).map((id) => [ids[0], id]),
);
const laptop = (height: number) => ({
  width: 1264,
  height,
  foot: 0,
  narrow: false,
});
const a = laptop(418),
  b = laptop(419),
  c = { width: 393, height: 566, foot: 0, narrow: true },
  d = laptop(420);

function counted() {
  const { font, measure } = letters(net);
  let asked = 0;
  const skies = new Skies(net, {
    ...measure,
    block(...args) {
      asked++;
      return measure.block(...args);
    },
  });
  return { skies, font, count: () => asked };
}
function told(sky: OpenSky) {
  const { at, degree, ...rest } = sky;
  return {
    ...rest,
    degree: ids.map(degree),
    at: [1, 1.05, 1.6, 2.5, 3, sky.near, sky.closest].map(at),
  };
}

test("Die letzten drei genauen Himmelsgrößen bleiben auch beim Drehen ohne Neuberechnung erhalten", () => {
  const { skies, count } = counted();
  const first = skies.for(a);
  const second = skies.for(b);
  const rotated = skies.for(c);
  assert.notEqual(first.fit, second.fit);
  const copies = [first, second, rotated].map((sky) =>
    structuredClone(told(sky)),
  );
  const before = count();
  // Interleave reads from the old mutable growth scratch and return to it.
  for (const [screen, expected] of [
    [a, copies[0]],
    [b, copies[1]],
    [c, copies[2]],
    [a, copies[0]],
  ] as const)
    assert.deepEqual(told(skies.for(screen)), expected);
  assert.equal(
    count(),
    before,
    "Wiederkehrende Größen werden nicht neu vermessen",
  );
  for (const [i, sky] of [first, second, rotated].entries())
    assert.deepEqual(told(sky), copies[i]);
  for (const [screen, expected] of [
    [a, copies[0]],
    [b, copies[1]],
    [c, copies[2]],
  ] as const)
    assert.deepEqual(told(counted().skies.for(screen)), expected);
});

test("Eine vierte genaue Größe verdrängt nur die am längsten nicht gefragte", () => {
  const { skies, count } = counted();
  skies.for(a);
  const second = skies.for(b);
  skies.for(c);
  skies.for(a);
  // b is the oldest, despite a being the first size opened.
  const fourth = skies.for(d);
  assert.notEqual(fourth.fit, second.fit);
  const before = count();
  skies.for(c);
  skies.for(a);
  assert.equal(count(), before);
  const reopened = skies.for(b);
  assert.ok(count() > before);
  assert.deepEqual(told(reopened), told(second));
});

test("Nach neuer Schrift und anderer Zeichengröße helfen keine alten Pläne", () => {
  const { skies, font, count } = counted();
  const before = told(skies.for(a));
  skies.for(b);
  skies.for(c);
  font.letter = 9;
  skies.forget();
  const after = told(skies.for(a));
  assert.notDeepEqual(after, before);
  const fresh = counted();
  fresh.font.letter = 9;
  assert.deepEqual(after, told(fresh.skies.for(a)));
  const measured = count();
  const narrow = { ...a, narrow: true };
  const different = told(skies.for(narrow));
  assert.ok(count() > measured);
  assert.deepEqual(different, told(fresh.skies.for(narrow)));
  const next = count();
  assert.deepEqual(told(skies.for(a)), after);
  assert.equal(count(), next);
});
