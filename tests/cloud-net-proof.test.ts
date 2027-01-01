import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cloudOpeningErrors,
  cloudOpeningControlErrors,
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
    { id: "a", painted: true, symbol: true, exact: true, rounded: true },
    { id: "b", painted: true, symbol: true, exact: true, rounded: true },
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
test("dense cloud needs all actual painted identities, full symbol hits and stroke style", () => {
  assert.deepEqual(cloudOpeningErrors(wanted, opening), []);
  const overlappingStar = {
    ...opening,
    members: [
      opening.members[0],
      { ...opening.members[1], symbol: false, exact: false, rounded: false },
    ],
  };
  assert.deepEqual(cloudOpeningErrors(wanted, overlappingStar), []);
  for (const changed of [
    { ...opening, members: opening.members.slice(1) },
    { ...opening, members: [...opening.members, opening.members[0]] },
    {
      ...opening,
      members: [
        { ...opening.members[0], painted: false, symbol: false },
        opening.members[1],
      ],
    },
    { ...opening, lines: [...opening.lines, opening.lines[0]] },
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

test("actual composited pixels can prove a geometrically occluded stroke", () => {
  const witnessed = { ...opening.lines[0], residual: 0, paintedPixels: 13 };
  assert.deepEqual(
    cloudOpeningErrors(wanted, { ...opening, lines: [witnessed] }),
    [],
  );
  for (const line of [
    { ...witnessed, paintedPixels: 0 },
    { ...witnessed, painted: false },
    { ...witnessed, dash: [] },
  ])
    assert.deepEqual(
      cloudOpeningErrors(wanted, { ...opening, lines: [line] }),
      ["line:a-b"],
    );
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
  add(
    { pose: "still ambiguous", members: [{ ...b, hit: false }], lines: [line] },
    false,
  );
  assert.deepEqual(w.missing(), {
    pendingMembers: ["b"],
    pendingLines: ["a-b"],
  });
  add({ pose: "unlocated hit", members: [{ ...b, at: undefined }], lines: [] });
  assert.deepEqual(w.missing(), {
    pendingMembers: ["b"],
    pendingLines: ["a-b"],
  });
  add({ pose: "near Beta", members: [b], lines: [line] }, false);
  assert.deepEqual(w.missing(), { pendingMembers: [], pendingLines: ["a-b"] });
  add({ pose: "near line", members: [], lines: [line] });
  assert.deepEqual(w.missing(), { pendingMembers: [], pendingLines: [] });
});

test("a deferred dense opening line must be painted, unadvertised, and physically blocked by other actual identities", () => {
  const line = {
    id: "a-b",
    painted: true,
    hit: false,
    hitBlockers: ["station:a", "station:b"],
  };
  const check = (
    line: NetObservation["lines"][number],
    controls: string[] = [],
  ) =>
    cloudOpeningControlErrors(wanted, controls, {
      pose: "opening",
      members: [],
      lines: [line],
    });
  assert.deepEqual(check(line), []);
  assert.deepEqual(check({ ...line, hit: true }, ["a-b"]), []);
  assert.deepEqual(check(line, ["a-b"]), ["a-b"]);
  for (const changed of [
    { ...line, painted: false },
    { ...line, hitBlockers: undefined },
    { ...line, hitBlockers: [] },
    { ...line, hitBlockers: ["no target"] },
    { ...line, hitBlockers: ["unstable target"] },
    { ...line, hitBlockers: ["station:foreign"] },
    { ...line, hitBlockers: ["line:a-b"] },
  ])
    assert.deepEqual(check(changed), ["a-b"]);
});
