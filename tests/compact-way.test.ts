import { test } from "node:test";
import assert from "node:assert/strict";
import {
  layoutCompactWay,
  nameBox,
  type WayLayout,
} from "../src/way-layout.ts";
import type { Point } from "../src/point.ts";

// Native Germersheim -> OEV capture 52795476875; exact measured compact inputs.
// The two full endpoint labels and all 31 route steps are from the capture.
const nodes = [
  {
    id: "landkreis-germersheim",
    radius: 24,
    width: 78.86854553222656,
    height: 28,
  },
  { id: "zv-sparkasse-suedpfalz", radius: 7, width: 0, height: 0 },
  { id: "sparkasse-suedpfalz", radius: 7, width: 0, height: 0 },
  { id: "vbg", radius: 7, width: 0, height: 0 },
  { id: "vkb", radius: 7, width: 0, height: 0 },
  { id: "oev-online-dienste", radius: 14, width: 27.1033935546875, height: 14 },
  { id: "svrp", radius: 7, width: 0, height: 0 },
  { id: "sv-holding-stuttgart", radius: 7, width: 0, height: 0 },
  { id: "sv-gebaeude", radius: 7, width: 0, height: 0 },
  { id: "provinzial-rheinland-holding", radius: 7, width: 0, height: 0 },
  { id: "provinzial-holding", radius: 7, width: 0, height: 0 },
  { id: "sv-leben", radius: 7, width: 0, height: 0 },
  { id: "oerag", radius: 7, width: 0, height: 0 },
  { id: "vkb-rechtsschutz-service", radius: 7, width: 0, height: 0 },
  { id: "provinzial-versicherung", radius: 7, width: 0, height: 0 },
  { id: "provinzial-nord-brandkasse", radius: 7, width: 0, height: 0 },
  { id: "bsoe", radius: 7, width: 0, height: 0 },
  { id: "sv-holding-dresden", radius: 7, width: 0, height: 0 },
  { id: "provinzial-next", radius: 7, width: 0, height: 0 },
  { id: "bayern-versicherung-leben", radius: 7, width: 0, height: 0 },
  { id: "sv-sachsen-allgemeine", radius: 7, width: 0, height: 0 },
];
const edges = [
  { from: "landkreis-germersheim", to: "zv-sparkasse-suedpfalz" },
  { from: "zv-sparkasse-suedpfalz", to: "sparkasse-suedpfalz" },
  { from: "sparkasse-suedpfalz", to: "vbg" },
  { from: "vbg", to: "vkb", figure: 48.184661865234375 },
  { from: "vkb", to: "oev-online-dienste", figure: 31.464828491210938 },
  { from: "sparkasse-suedpfalz", to: "svrp" },
  { from: "svrp", to: "vkb" },
  { from: "svrp", to: "sv-holding-stuttgart", figure: 41.584716796875 },
  { from: "sv-holding-stuttgart", to: "sv-gebaeude" },
  { from: "sv-gebaeude", to: "oev-online-dienste" },
  { from: "svrp", to: "provinzial-rheinland-holding" },
  { from: "provinzial-rheinland-holding", to: "provinzial-holding" },
  { from: "provinzial-holding", to: "oev-online-dienste" },
  { from: "sv-holding-stuttgart", to: "sv-leben" },
  { from: "sv-leben", to: "oerag" },
  { from: "oerag", to: "oev-online-dienste" },
  { from: "vkb", to: "vkb-rechtsschutz-service", figure: 54.78460693359375 },
  { from: "vkb-rechtsschutz-service", to: "oerag" },
  { from: "provinzial-holding", to: "provinzial-versicherung" },
  { from: "provinzial-versicherung", to: "oev-online-dienste" },
  { from: "provinzial-holding", to: "provinzial-nord-brandkasse" },
  { from: "provinzial-nord-brandkasse", to: "oev-online-dienste" },
  { from: "sv-holding-stuttgart", to: "bsoe", figure: 48.184661865234375 },
  { from: "bsoe", to: "sv-holding-dresden", figure: 48.184661865234375 },
  { from: "sv-holding-dresden", to: "oev-online-dienste" },
  { from: "provinzial-holding", to: "provinzial-next" },
  { from: "provinzial-next", to: "oerag" },
  { from: "vkb", to: "bayern-versicherung-leben", figure: 48.184661865234375 },
  { from: "bayern-versicherung-leben", to: "bsoe", figure: 48.184661865234375 },
  {
    from: "sv-holding-dresden",
    to: "sv-sachsen-allgemeine",
    figure: 54.78460693359375,
  },
  { from: "sv-sachsen-allgemeine", to: "oerag" },
];
const profile = {
  focus: "landkreis-germersheim",
  destination: "oev-online-dienste",
  pointRoom: 9,
};
const ends = new Set([profile.focus, profile.destination]);
const radius = (id: string) =>
  ends.has(id) ? nodes.find((n) => n.id === id)!.radius : profile.pointRoom;
const distance = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
function assertOpening(
  layout: WayLayout,
  area: { width: number; height: number },
) {
  const { places, zoom, middle } = layout;
  assert.deepEqual([...places.keys()].sort(), nodes.map((n) => n.id).sort());
  assert.equal(zoom, 1);
  for (const [id, p] of places) {
    const r = radius(id);
    assert.ok(Math.abs(p.x - middle.x) + r <= area.width / 2, id);
    assert.ok(Math.abs(p.y - middle.y) + r <= area.height / 2, id);
    for (const [other, q] of places)
      if (id !== other)
        assert.ok(
          Math.hypot(p.x - q.x, p.y - q.y) >= r + radius(other),
          id + " overlaps " + other,
        );
    for (const e of edges)
      if (e.from !== id && e.to !== id)
        assert.ok(
          distance(p, places.get(e.from)!, places.get(e.to)!) >= r,
          e.from + " -> " + e.to + " crosses " + id,
        );
    if (ends.has(id)) {
      const n = nodes.find((n) => n.id === id)!;
      const box = nameBox(p, p.side, r, n.width, n.height);
      assert.ok(
        box.left >= middle.x - area.width / 2 &&
          box.right <= middle.x + area.width / 2 &&
          box.top >= middle.y - area.height / 2 &&
          box.bottom <= middle.y + area.height / 2,
        id + " name cropped",
      );
      for (const [other, q] of places)
        if (other !== id) {
          const dx = Math.max(box.left - q.x, 0, q.x - box.right),
            dy = Math.max(box.top - q.y, 0, q.y - box.bottom);
          assert.ok(
            Math.hypot(dx, dy) >= radius(other),
            id + " name masks " + other,
          );
        }
    }
  }
  for (const e of edges) {
    const a = places.get(e.from)!,
      b = places.get(e.to)!;
    assert.ok(
      Math.hypot(a.x - b.x, a.y - b.y) > radius(e.from) + radius(e.to),
      e.from + " -> " + e.to + " invisible",
    );
  }
}

test("Germersheim: every station clears every foreign straight line in the actual 393 x 423 map", () => {
  const area = { width: 393, height: 423, down: true };
  const layout = layoutCompactWay(nodes, edges, area, profile);
  assert.deepEqual(layout?.places.get("vkb"), { x: -13, y: 141.2, side: 0 });
  assert.deepEqual(layout?.places.get("sv-gebaeude"), {
    x: -130,
    y: 176.5,
    side: 0,
  });
  assert.ok(layout);
  assertOpening(layout, area);
  assert.deepEqual(layoutCompactWay(nodes, edges, area, profile), layout);
});
test("Same measured route fits a different available height and a wide screen", () => {
  for (const area of [
    { width: 393, height: 415, down: true },
    { width: 1264, height: 319, down: false },
  ]) {
    const layout = layoutCompactWay(nodes, edges, area, profile);
    assert.ok(layout);
    assertOpening(layout, area);
  }
});
test("A compact opening that cannot fit all mandatory stations is rejected", () => {
  assert.equal(
    layoutCompactWay(
      nodes,
      edges,
      { width: 100, height: 100, down: true },
      profile,
    ),
    undefined,
  );
});
test("A compact route never substitutes some other destination", () => {
  assert.equal(
    layoutCompactWay(
      nodes,
      edges,
      { width: 393, height: 423, down: true },
      { ...profile, destination: "not-a-station" },
    ),
    undefined,
  );
});

test("Compact way centering leaves room for the endpoint name at the screen edge", () => {
  const area = { width: 90, height: 260, down: true };
  const stations = [
    { id: "a", width: 45, height: 28, radius: 24 },
    { id: "b", width: 70, height: 14, radius: 14 },
    { id: "c", width: 70, height: 14, radius: 14 },
    { id: "d", width: 51, height: 28, radius: 14 },
  ];
  const steps = [
    { from: "a", to: "b" },
    { from: "a", to: "c" },
    { from: "b", to: "d" },
    { from: "c", to: "d" },
  ];
  const layout = layoutCompactWay(stations, steps, area, {
    focus: "a",
    destination: "d",
    pointRoom: 9,
  });
  assert.ok(layout);
  const offset: number = area.width / 2 - layout.middle.x;
  for (const { id, radius, width, height } of [stations[0], stations[3]]) {
    const place = layout.places.get(id)!;
    const label = nameBox(place, place.side, radius, width, height);
    assert.ok(label.left + offset >= 2, id);
    assert.ok(label.right + offset <= area.width - 2, id);
  }
});
