import { test } from "node:test";
import assert from "node:assert/strict";
import type { Place } from "../src/picture.ts";
import type { Selection } from "../src/selection.ts";
import {
  SavedWayOpenings,
  type AcceptedOpening,
  type OpeningIdentity,
} from "../src/way-opening.ts";

const box = { left: -30, right: 130, top: -30, bottom: 30 };
function selection(): Selection {
  return {
    id: "a",
    own: [],
    lines: [],
    members: new Map([["b", 99]]),
    figures: new Map(),
    way: {
      destination: "b",
      lines: [],
      told: new Set(),
      sides: new Map([
        ["a", 2],
        ["b", 2],
      ]),
      box,
      middle: { x: 50, y: 0 },
    },
    net: new Map([
      ["a", { x: 0, y: 0 }],
      ["b", { x: 100, y: 0 }],
    ]),
    extent: box,
    k0: 2,
    opens: 2,
    roomy: 1,
    sides: [2],
  };
}
function opening() {
  const identity: OpeningIdentity = {
    selection: selection(),
    screen: { width: 1264, height: 418, foot: 79, narrow: false },
    recorded: [],
    fit: 1,
    measure: 0,
    content: "a to b",
  };
  const accepted: AcceptedOpening = {
    camera: { x: 25, y: 0, k: 2 },
    mode: {
      kind: "symbols-first",
      destination: "b",
      priorNamed: new Set(["a", "b"]),
    },
    memory: { sides: new Map(), slots: new Map() },
  };
  const place: Place = {
    x: 25,
    y: 0,
    zoom: 2,
    upright: false,
    texts: {
      of: identity.content,
      sides: new Map([["a", 2]]),
      slots: new Map(),
    },
  };
  return { accepted, identity, place };
}
test("A saved accepted opening replays only the original Place and exact rebuilt geometry", () => {
  const { accepted, identity, place } = opening(),
    saved = new SavedWayOpenings();
  saved.remember(place, accepted, identity);
  assert.equal(
    saved.replay(
      place,
      { ...identity, selection: selection() },
      accepted.camera,
    ),
    accepted,
  );
  assert.equal(
    saved.replay({ ...place }, identity, accepted.camera),
    undefined,
  );
  assert.equal(
    new SavedWayOpenings().replay(place, identity, accepted.camera),
    undefined,
  );
  assert.equal(
    saved.replay(place, { ...identity, measure: 1 }, accepted.camera),
    undefined,
  );
  assert.equal(
    saved.replay(
      place,
      { ...identity, screen: { ...identity.screen, foot: 80 } },
      accepted.camera,
    ),
    undefined,
  );
  assert.equal(
    saved.replay(place, { ...identity, recorded: [] }, accepted.camera),
    undefined,
  );
  assert.equal(
    saved.replay(place, { ...identity, content: "a to c" }, accepted.camera),
    undefined,
  );
  assert.equal(
    saved.replay(place, identity, { ...accepted.camera, x: 26 }),
    undefined,
  );
  const old = place.texts;
  place.texts = { ...old! };
  assert.equal(saved.replay(place, identity, accepted.camera), undefined);
  place.texts = old;
  const changed = selection();
  assert.equal(
    saved.replay(
      place,
      {
        ...identity,
        selection: {
          ...changed,
          net: new Map([
            ["a", { x: 0, y: 0 }],
            ["b", { x: 101, y: 0 }],
          ]),
        },
      },
      accepted.camera,
    ),
    undefined,
  );
  assert.equal(
    saved.replay(
      place,
      {
        ...identity,
        selection: { ...changed, way: { ...changed.way!, destination: "c" } },
      },
      accepted.camera,
    ),
    undefined,
  );
  assert.equal(saved.replay(place, identity, accepted.camera), accepted);
});
test("A moved or old Place is not granted an opening replay", () => {
  const { accepted, identity, place } = opening(),
    saved = new SavedWayOpenings();
  const moved = { ...place, x: 26 };
  saved.remember(moved, accepted, identity);
  assert.equal(saved.replay(moved, identity, accepted.camera), undefined);
  const old = {
    x: place.x,
    y: place.y,
    zoom: place.zoom,
    upright: place.upright,
  };
  saved.remember(old, accepted, identity);
  assert.equal(saved.replay(old, identity, accepted.camera), undefined);
});
