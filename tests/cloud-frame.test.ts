import assert from "node:assert/strict";
import { test } from "node:test";
import { CloudFrameMemo, sameCloudFrame } from "../src/cloud-frame.ts";
import type { Frame, Item, Label, Selection } from "../src/frame.ts";
import type { Line } from "../src/lines.ts";
import { hit, sceneOf } from "../src/touch.ts";

const first: Line = {
  id: "a>b",
  source: "a",
  target: "b",
  kind: "Trägerschaft",
  style: "recorded",
  name: "a → b",
  share: null,
};
const selection: Selection = {
  id: "a",
  members: new Map([["b", 1]]),
  net: new Map([
    ["a", { x: 100, y: 100 }],
    ["b", { x: 250, y: 100 }],
  ]),
  own: [first],
  lines: [first],
  k0: 1,
  opens: 1,
  roomy: 2,
  extent: { left: 100, right: 250, top: 100, bottom: 100 },
  figures: new Map(),
  sides: [],
  clouds: {
    at: new Map([["b", { x: 250, y: 100 }]]),
    middle: { x: 0, y: 0 },
    clouds: [],
    opens: new Map([["b", { sign: 1, name: 1 }]]),
  },
};
const institutions: Frame["institutions"] = new Map([
  ["a", { id: "a", short: "A", kind: "Bank" }],
  ["b", { id: "b", short: "B", kind: "Bank" }],
]);
const sky: Frame["sky"] = {
  places: new Map(),
  origins: new Map(),
  spread: { left: 0, right: 0, top: 0, bottom: 0 },
  middle: { x: 0, y: 0 },
  clouds: [],
  fit: 1,
  closest: 12,
  near: 2,
  sides: new Map(),
  sparse: false,
  few: false,
  zooms: { left: 1.25, sky: 1.6, net: 3, opens: 5 },
  degree: () => 1,
  at: () => new Map(),
};
const shown = { recorded: [first], own: [first], focus: "a" };
const name: Label = {
  left: 220,
  right: 280,
  top: 120,
  bottom: 147,
  lines: ["B"],
  rows: [{ text: "100 %", line: first }],
  align: "center",
};
const marker = {
  left: 150,
  right: 180,
  top: 93,
  bottom: 107,
  text: "Trägerschaft",
  line: first,
  marker: true as const,
};
function frame(): Frame {
  const a: Item = {
    id: "a",
    x: 100,
    y: 100,
    alpha: 1,
    rank: 9,
    clear: 1,
    size: 34,
  };
  const b: Item = {
    id: "b",
    x: 250,
    y: 100,
    alpha: 1,
    rank: 2,
    clear: 0.5,
    size: 24,
  };
  return {
    selection,
    shown,
    institutions,
    sky,
    screen: { width: 393, height: 545, narrow: true, foot: 0 },
    camera: { x: 0, y: 0, k: 5 },
    away: false,
    active: true,
    focusing: 1,
    light: 1,
    morph: 1,
    positions: new Map([
      ["a", { x: a.x, y: a.y }],
      ["b", { x: b.x, y: b.y }],
    ]),
    items: [a, b],
    symbols: new Set([a, b]),
    labels: new Map([
      [
        b,
        {
          ...name,
          lines: [...name.lines],
          rows: name.rows.map((r) => ({ ...r })),
        },
      ],
    ]),
    names: [{ ...name }],
    figures: [],
    headings: [
      { left: 10, right: 50, top: 10, bottom: 20, text: "2 Banken", alpha: 1 },
    ],
    open: [
      {
        line: first,
        own: true,
        from: { x: a.x, y: a.y },
        to: { x: b.x, y: b.y },
      },
    ],
    lanes: new Map([[first, 0]]),
    clear: new Map([
      ["a", 1],
      ["b", 0.5],
    ]),
  };
}
test("a stationary fresh frame reuses the exact painted marker and scene/hit identity", () => {
  const memo = new CloudFrameMemo();
  let calls = 0;
  const make = (base: Frame): Frame => {
    calls++;
    return { ...base, figures: [marker], names: [...base.names, marker] };
  };
  const initial = frame(),
    duplicate = frame();
  assert.notEqual(initial, duplicate);
  assert.notEqual(initial.items[0], duplicate.items[0]);
  assert.ok(sameCloudFrame(initial, duplicate));
  const finished = memo.complete(initial, make);
  const scene = sceneOf(finished);
  assert.equal(memo.complete(duplicate, make), finished);
  assert.equal(calls, 1);
  assert.equal(sceneOf(memo.complete(duplicate, make)), scene);
  assert.deepEqual(hit(finished, { x: 165, y: 100 }), marker);
  assert.deepEqual(hit(finished, { x: 250, y: 100 }), { institution: "b" });
  // A new gesture or font measurement explicitly discards the memo.
  memo.clear();
  assert.notEqual(memo.complete(duplicate, make), finished);
  assert.equal(calls, 2);
});
test("every observable geometry, state, order and identity change invalidates the stationary cache", () => {
  const changes: [string, (f: Frame) => Frame][] = [
    ["screen width", (f) => ({ ...f, screen: { ...f.screen, width: 394 } })],
    ["screen height", (f) => ({ ...f, screen: { ...f.screen, height: 544 } })],
    ["screen foot", (f) => ({ ...f, screen: { ...f.screen, foot: 1 } })],
    [
      "screen narrow",
      (f) => ({ ...f, screen: { ...f.screen, narrow: false } }),
    ],
    ["camera x", (f) => ({ ...f, camera: { ...f.camera, x: 0.001 } })],
    ["camera zoom", (f) => ({ ...f, camera: { ...f.camera, k: 5.00001 } })],
    ["away", (f) => ({ ...f, away: true })],
    ["active", (f) => ({ ...f, active: false })],
    ["focus transition", (f) => ({ ...f, focusing: 0.99 })],
    ["light", (f) => ({ ...f, light: 0.99 })],
    ["morph", (f) => ({ ...f, morph: 0.99 })],
    ["selection object", (f) => ({ ...f, selection: { ...selection } })],
    ["shown object", (f) => ({ ...f, shown: { ...shown } })],
    [
      "institution stock",
      (f) => ({ ...f, institutions: new Map(f.institutions) }),
    ],
    ["sky", (f) => ({ ...f, sky: { ...sky } })],
    [
      "position",
      (f) => ({
        ...f,
        positions: new Map(f.positions).set("b", { x: 250.01, y: 100 }),
      }),
    ],
    [
      "position order",
      (f) => ({ ...f, positions: new Map([...f.positions].reverse()) }),
    ],
    ["item order", (f) => ({ ...f, items: [...f.items].reverse() })],
    [
      "item alpha",
      (f) => ({ ...f, items: [f.items[0], { ...f.items[1], alpha: 0.9 }] }),
    ],
    [
      "item clear",
      (f) => ({ ...f, items: [f.items[0], { ...f.items[1], clear: 0.6 }] }),
    ],
    [
      "item rank",
      (f) => ({ ...f, items: [f.items[0], { ...f.items[1], rank: 3 }] }),
    ],
    [
      "item size",
      (f) => ({ ...f, items: [f.items[0], { ...f.items[1], size: 0 }] }),
    ],
    [
      "item x",
      (f) => ({ ...f, items: [f.items[0], { ...f.items[1], x: 249 }] }),
    ],
    ["symbol", (f) => ({ ...f, symbols: new Set([f.items[0]]) })],
    [
      "label geometry",
      (f) => ({
        ...f,
        labels: new Map([[f.items[1], { ...name, left: 219 }]]),
      }),
    ],
    [
      "label text",
      (f) => ({
        ...f,
        labels: new Map([[f.items[1], { ...name, lines: ["new"] }]]),
      }),
    ],
    [
      "label align",
      (f) => ({
        ...f,
        labels: new Map([[f.items[1], { ...name, align: "left" }]]),
      }),
    ],
    [
      "row text",
      (f) => ({
        ...f,
        labels: new Map([
          [f.items[1], { ...name, rows: [{ text: "99 %", line: first }] }],
        ]),
      }),
    ],
    [
      "row identity",
      (f) => ({
        ...f,
        labels: new Map([
          [
            f.items[1],
            { ...name, rows: [{ text: "100 %", line: { ...first } }] },
          ],
        ]),
      }),
    ],
    ["name box", (f) => ({ ...f, names: [{ ...name, top: 121 }] })],
    ["figure", (f) => ({ ...f, figures: [marker] })],
    [
      "heading",
      (f) => ({ ...f, headings: [{ ...f.headings![0], alpha: 0.9 }] }),
    ],
    [
      "heading color",
      (f) => ({ ...f, headings: [{ ...f.headings![0], color: "#9ccdff" }] }),
    ],
    [
      "heading text",
      (f) => ({ ...f, headings: [{ ...f.headings![0], text: "3 Banken" }] }),
    ],
    [
      "line object despite same ID",
      (f) => ({ ...f, open: [{ ...f.open[0], line: { ...first } }] }),
    ],
    [
      "line style",
      (f) => ({
        ...f,
        open: [{ ...f.open[0], line: { ...first, style: "unproven" } }],
      }),
    ],
    ["line own", (f) => ({ ...f, open: [{ ...f.open[0], own: false }] })],
    [
      "line endpoints",
      (f) => ({ ...f, open: [{ ...f.open[0], to: { x: 251, y: 100 } }] }),
    ],
    ["line lane", (f) => ({ ...f, lanes: new Map([[first, 1]]) })],
    ["clear", (f) => ({ ...f, clear: new Map(f.clear).set("b", 0.6) })],
  ];
  for (const [description, change] of changes) {
    const memo = new CloudFrameMemo(),
      base = frame(),
      changed = change(frame());
    assert.equal(sameCloudFrame(base, changed), false, description);
    memo.complete(base, (f) => f);
    assert.equal(
      memo.complete(changed, (f) => f),
      changed,
      description,
    );
  }
  // Existing figure identity, text and exact box all matter, not just length.
  const before = { ...frame(), figures: [marker] };
  for (const changed of [
    { ...marker, text: "anders" },
    { ...marker, line: { ...first } },
    { ...marker, right: 181 },
    { ...marker, marker: undefined },
  ])
    assert.equal(
      sameCloudFrame(before, { ...frame(), figures: [changed] }),
      false,
    );
});
