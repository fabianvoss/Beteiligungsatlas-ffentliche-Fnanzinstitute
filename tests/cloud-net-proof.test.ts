import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cloudOpeningErrors,
  cloudWitnesses,
  type CloudOpening,
} from "./cloud-net-proof.ts";
import type { NetExpectation, NetObservation } from "./net-reachability.ts";

const wanted: NetExpectation = {
  members: [
    { id: "a", name: "Alpha" },
    { id: "b", name: "Beta" },
  ],
  lines: [{ id: "a-b", quote: "25 %" }],
};
const opening: CloudOpening = {
  members: [
    { id: "a", painted: true, exact: true, rounded: true },
    { id: "b", painted: true, exact: true, rounded: true },
  ],
  lines: [
    {
      id: "a-b",
      painted: true,
      residual: 3,
      dash: [6, 4],
      expectedDash: [6, 4],
    },
  ],
};
test("cloud opening requires every actual painted identity, stable centre and stroke style", () => {
  assert.deepEqual(cloudOpeningErrors(wanted, opening), []);
  for (const changed of [
    { ...opening, members: opening.members.slice(1) },
    {
      ...opening,
      members: opening.members.map((m) => ({ ...m, rounded: false })),
    },
    { ...opening, lines: [{ ...opening.lines[0], painted: false }] },
    { ...opening, lines: [{ ...opening.lines[0], residual: 0 }] },
    { ...opening, lines: [{ ...opening.lines[0], dash: [] }] },
  ])
    assert.notEqual(cloudOpeningErrors(wanted, changed).length, 0);
});
test("cloud details must be individually painted, complete and stably hit at a real pose", () => {
  const w = cloudWitnesses(wanted);
  const a = {
    id: "a",
    name: ["Alpha"],
    painted: true,
    symbol: true,
    hit: true,
    at: { x: 1, y: 2 },
  };
  const b = { ...a, id: "b", name: ["Beta"] };
  const line = {
    id: "a-b",
    painted: true,
    hit: true,
    at: { x: 4, y: 5 },
    quote: "25 %",
  };
  const add = (o: NetObservation, stable = true) =>
    w.add(o, (_id, at) => (stable ? at : undefined));
  add({
    pose: "opening",
    members: [a, { ...b, symbol: false }],
    lines: [{ ...line, quote: "24 %" }],
  });
  assert.deepEqual(w.missing(), {
    pendingMembers: ["b"],
    pendingLines: ["a-b"],
  });
  add({ pose: "near Beta", members: [b], lines: [line] }, false);
  assert.deepEqual(w.missing(), { pendingMembers: [], pendingLines: ["a-b"] });
  add({ pose: "near line", members: [], lines: [line] });
  assert.deepEqual(w.missing(), { pendingMembers: [], pendingLines: [] });
});
