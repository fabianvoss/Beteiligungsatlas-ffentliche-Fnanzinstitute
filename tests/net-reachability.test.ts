import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compoundShortage,
  reachability,
  type NetObservation,
} from "./net-reachability.ts";

const expected = {
  members: [
    { id: "a", name: "Alpha" },
    { id: "b", name: "Beta" },
  ],
  lines: [{ id: "a-b", quote: "33,03 %" }, { id: "a-b-trust" }],
};
const opening: NetObservation = {
  pose: "opening",
  members: [
    { id: "a", painted: true, symbol: true, hit: true, name: ["Alpha"] },
    { id: "b", painted: true, symbol: false, hit: true },
  ],
  lines: [
    {
      id: "a-b",
      painted: true,
      hit: false,
      hitBlockers: ["station:a", "station:b"],
    },
    { id: "a-b-trust", painted: true, hit: true },
  ],
};
const nearer: NetObservation = {
  pose: "zoom/pan",
  members: [
    { id: "b", painted: true, symbol: true, hit: true, name: ["Beta"] },
  ],
  lines: [{ id: "a-b", painted: true, hit: true, quote: "33,03 %" }],
};

test("Separate erreichbare Kartenbilder bezeugen jeden Namen, jedes Zeichen und jede Quote", () => {
  assert.deepEqual(reachability(expected, [opening, nearer]), {
    opening: [],
    pendingMembers: [],
    pendingLines: [],
  });
  assert.deepEqual(reachability(expected, [opening]).pendingMembers, ["b"]);
  assert.deepEqual(reachability(expected, [opening]).pendingLines, ["a-b"]);
});

test("Fehlende Eröffnungsdarstellung oder falsche Identität bleibt auch bei späterer Ansicht rot", () => {
  const missing = {
    ...opening,
    members: opening.members.filter((m) => m.id !== "b"),
  };
  assert.ok(
    reachability(expected, [missing, nearer]).opening.includes("station:b"),
  );
  const line = {
    ...opening,
    lines: opening.lines.map((l) =>
      l.id === "a-b-trust" ? { ...l, id: "other" } : l,
    ),
  };
  assert.ok(
    reachability(expected, [line, nearer]).opening.includes("line:a-b-trust"),
  );
  const absentPaint = {
    ...opening,
    lines: opening.lines.map((l) =>
      l.id === "a-b" ? { ...l, painted: false } : l,
    ),
  };
  assert.ok(
    reachability(expected, [absentPaint, nearer]).opening.includes("line:a-b"),
  );
});

test("Eine fehlende Linien-Trefferstelle an der Öffnung braucht einen konkreten durchgehenden Hindernisbefund", () => {
  for (const hitBlockers of [
    undefined,
    [],
    ["no target"],
    ["station:a", "no target"],
    ["line:a-b"],
    ["unstable target"],
  ]) {
    const wrong = {
      ...opening,
      lines: opening.lines.map((l) =>
        l.id === "a-b" ? { ...l, hitBlockers } : l,
      ),
    };
    assert.ok(
      reachability(expected, [wrong, nearer]).opening.includes(
        "opening hit lacks measured shortage:a-b",
      ),
    );
  }
});

test("Abgekürzter Name, Stern, falscher Treffer und falsche oder bloß behauptete Quote gelten nicht als Detail", () => {
  for (const patch of [
    { name: ["Be"] },
    { symbol: false },
    { hit: false },
    { painted: false },
  ]) {
    const wrong = {
      ...nearer,
      members: nearer.members.map((m) => ({ ...m, ...patch })),
    };
    assert.deepEqual(reachability(expected, [opening, wrong]).pendingMembers, [
      "b",
    ]);
  }
  for (const patch of [
    { quote: "33 %" },
    { quote: undefined },
    { hit: false },
    { painted: false },
    { id: "a-b-trust" },
  ]) {
    const wrong = {
      ...nearer,
      lines: nearer.lines.map((l) => ({ ...l, ...patch })),
    };
    assert.deepEqual(reachability(expected, [opening, wrong]).pendingLines, [
      "a-b",
    ]);
  }
});

// The current own-net allocator places a name and all of its relationship rows
// as one block. A hypothetical slot for the bare name is not that block.
test("Platzmangel braucht Hindernisse an allen tatsächlichen Blockpositionen", () => {
  assert.equal(
    compoundShortage([{ by: ["neighbor"] }, { by: ["edge"] }]),
    true,
  );
  assert.equal(compoundShortage([{ by: ["neighbor"] }, { by: [] }]), false);
  assert.equal(compoundShortage([]), false);
});
