import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas } from "../src/model.ts";
import { Skies, type OpenSky } from "../src/open-sky.ts";
import { seatDirection } from "../src/seat-anchor.ts";
import { letters } from "./letters.ts";

const screens = [553, 533, 513, 493].map((height) => ({
  width: 1280,
  height,
  foot: 0,
  narrow: false,
}));
const snapshots = (sky: OpenSky) => ({
  fit: sky.fit,
  places: sky.places,
  spread: sky.spread,
  middle: sky.middle,
  near: sky.near,
  closest: sky.closest,
  sides: sky.sides,
  growth: [1, 1.25, 2.4, 4, sky.closest].map((z) => sky.at(z)),
});

test("Drei genaue Bildschirmgrößen bleiben bekannt, ohne ihr Bild zu ändern", () => {
  const { measure } = letters(atlas.graph);
  const skies = new Skies(atlas.graph, measure, seatDirection);
  const first = skies.for(screens[0]),
    pictured = structuredClone(snapshots(first));
  const second = skies.for(screens[1]),
    third = skies.for(screens[2]);
  assert.equal(new Set([first.fit, second.fit, third.fit]).size, 3);
  assert.equal(skies.for(screens[0]), first);
  for (const sky of [second, third]) sky.at(3.2);
  assert.deepEqual(snapshots(first), pictured);
  assert.deepEqual(
    snapshots(skies.for(screens[1])),
    snapshots(new Skies(atlas.graph, measure, seatDirection).for(screens[1])),
  );
  assert.equal(skies.for(screens[2]), third);
  // Refresh two entries, then the fourth must evict the least recent fit.
  skies.for(screens[3]);
  assert.notEqual(skies.for(screens[0]), first);
});

test("Neue Schrift, Ausrichtung oder Symbolgröße räumt den Höhencache", () => {
  const { font, measure } = letters(atlas.graph);
  const skies = new Skies(atlas.graph, measure, seatDirection);
  const first = skies.for(screens[0]);
  const second = skies.for(screens[1]);
  font.letter = 8;
  assert.equal(skies.for(screens[0]), first);
  skies.forget();
  assert.notEqual(skies.for(screens[0]), first);
  assert.notEqual(skies.for(screens[1]), second);
  const wide = skies.for(screens[0]);
  skies.for({ ...screens[0], narrow: true });
  assert.notEqual(skies.for(screens[0]), wide);
  const returned = skies.for(screens[0]);
  skies.for({ width: 393, height: 566, foot: 0, narrow: true });
  assert.notEqual(skies.for(screens[0]), returned);
});
