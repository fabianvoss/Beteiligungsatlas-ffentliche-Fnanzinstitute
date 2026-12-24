import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hubLabels,
  layout,
  neighborhood,
  placeNames,
  spacing,
  spread,
  clutter,
  type Point,
} from "../src/layout.ts";
import type { Graph, Institution } from "../src/atlas.ts";

function graph(
  ids: string[],
  links: [string, string][],
  kind: Institution["kind"] = "Bank",
): Graph {
  return {
    institutions: ids.map((id) => ({ id, short: id, kind })),
    relationships: links.map(([source, target]) => ({
      id: source + ">" + target,
      source,
      target,
      bp: null,
      kind: "Trägerschaft",
      kinds: ["Trägerschaft"],
    })),
  };
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

// Six hubs with seven own partners each, the hubs linked in a chain.
const ids: string[] = [];
const links: [string, string][] = [];
for (let h = 0; h < 6; h++) {
  ids.push("hub" + h);
  if (h) links.push(["hub" + (h - 1), "hub" + h]);
  for (let n = 0; n < 7; n++) {
    ids.push(`leaf${h}-${n}`);
    links.push([`leaf${h}-${n}`, "hub" + h]);
  }
}
const clusters = graph(ids, links);

test("Verbundene Institutionen stehen im Mittel näher beieinander als unverbundene", () => {
  const { positions } = layout(clusters);
  const linked: number[] = [],
    unlinked: number[] = [];
  const pairs = new Set(links.flatMap(([a, b]) => [a + " " + b, b + " " + a]));
  ids.forEach((a, i) => {
    for (const b of ids.slice(i + 1))
      (pairs.has(a + " " + b) ? linked : unlinked).push(
        distance(positions.get(a)!, positions.get(b)!),
      );
  });
  assert.ok(
    mean(linked) < mean(unlinked) / 2.5,
    `${mean(linked)} ${mean(unlinked)}`,
  );
});

function closest(positions: Iterable<Point>) {
  const points = [...positions];
  let min = Infinity;
  points.forEach((a, i) => {
    for (const b of points.slice(i + 1)) min = Math.min(min, distance(a, b));
  });
  return min;
}

test("Derselbe Bestand ergibt unabhängig von der Reihenfolge dieselbe Anordnung", () => {
  const shuffled = {
    institutions: [...clusters.institutions].reverse(),
    relationships: [...clusters.relationships].reverse(),
  };
  assert.deepEqual(
    [...layout(shuffled).positions].sort(),
    [...layout(clusters).positions].sort(),
  );
});

test("Die Art der Institution ändert die Anordnung nicht", () => {
  assert.deepEqual(
    layout(graph(ids, links, "Land")).positions,
    layout(clusters).positions,
  );
});

// A deterministic graph with hubs, shared partners and unconnected ones.
function synthetic(count: number) {
  const all = Array.from({ length: count }, (_, i) => "n" + i);
  const hubs = Math.ceil(count / 20);
  const edges: [string, string][] = [];
  for (let i = hubs; i < count; i++) {
    if (i % 9 === 0) continue;
    edges.push([all[i], all[i % hubs]]);
    if (i % 4 === 0) edges.push([all[i], all[(i * 7) % hubs]]);
  }
  for (let h = 1; h < hubs; h++) edges.push([all[h], all[0]]);
  return graph(all, edges);
}

test("Institutionen überdecken sich nicht", () => {
  for (const sample of [
    clusters,
    synthetic(9),
    synthetic(140),
    synthetic(1000),
  ])
    assert.ok(closest(layout(sample).positions.values()) >= spacing - 1e-9);
});

test("Institutionen ohne Beziehung stehen unter dem Netz und verkleinern es nicht", () => {
  const lone = Array.from({ length: 13 }, (_, i) => "lone" + i);
  const connected = layout(clusters);
  const both = layout(graph([...ids, ...lone], links));
  assert.ok(both.extent <= connected.extent * 1.05);
  const floor = Math.max(...ids.map((id) => both.positions.get(id)!.y));
  for (const id of lone) {
    const { x, y } = both.positions.get(id)!;
    assert.ok(
      y >= floor + 0.5 && y <= both.extent && Math.abs(x) <= both.extent,
    );
  }
});

test("Ein kleines Netz bleibt in der Gesamtansicht nah genug für Symbole und Quoten", () => {
  // The view draws full symbols up to an extent of 1 / 0.72.
  const hub = ids.slice(0, 9);
  assert.ok(
    layout(
      graph(
        hub,
        hub.slice(1).map((id) => [id, hub[0]]),
      ),
    ).extent < 1.38,
  );
});

test("Ohne jede Beziehung stehen alle Institutionen im Bild", () => {
  const { positions, extent } = layout(graph(ids, []));
  assert.ok(closest(positions.values()) >= spacing - 1e-9);
  for (const { x, y } of positions.values())
    assert.ok(Math.abs(x) <= extent && Math.abs(y) <= extent);
});

test("Im Fokus verdeckt keine andere Institution die Auswahl oder ihre Nachbarn", () => {
  const base = layout(synthetic(140));
  for (const focus of ["n0", "n3", "n11", "n139"]) {
    const { positions } = neighborhood(base, focus);
    for (const id of [focus, ...base.neighbors.get(focus)!])
      for (const [other, p] of positions)
        if (other !== id)
          assert.ok(
            distance(p, positions.get(id)!) >= 0.45,
            `${focus}: ${id} ${other}`,
          );
  }
});

test("Im Fokus bleibt zwischen der Auswahl und ihren Nachbarn alles frei", () => {
  const base = layout(synthetic(140));
  for (const focus of ["n0", "n3"]) {
    const { positions, extent } = neighborhood(base, focus);
    const center = positions.get(focus)!;
    for (const [id, p] of positions)
      if (id !== focus && !base.neighbors.get(focus)!.has(id))
        assert.ok(distance(p, center) > extent + 0.3, `${focus}: ${id}`);
  }
});

test("Das fokussierte Netz sammelt Beteiligte oben und Beteiligungen unten auf einem freien Ring", () => {
  const base = layout(synthetic(140));
  const before = structuredClone(base.positions);
  // None of these is a neighbor of the focus.
  const above = ["n40", "n61", "n90"];
  const below = ["n71", "n102"];
  for (const id of [...above, ...below])
    assert.ok(!base.neighbors.get("n3")!.has(id));
  const { positions, extent } = neighborhood(base, "n3", {
    above,
    below,
  });
  const center = positions.get("n3")!;
  const heights = (ids: string[]) => ids.map((id) => positions.get(id)!.y);
  assert.ok(Math.max(...heights(above)) < Math.min(...heights(below)));
  assert.ok(Math.min(...heights(above)) < center.y);
  assert.ok(Math.max(...heights(below)) > center.y);
  const members = new Set([...above, ...below]);
  for (const [id, p] of positions) {
    if (id === "n3") continue;
    if (members.has(id))
      assert.ok(Math.abs(distance(p, center) - extent) < 1e-9, id);
    else assert.ok(distance(p, center) > extent + 0.3, id);
  }
  assert.deepEqual(base.positions, before);
});

test("Die Anordnung bleibt auch für große Bestände schnell", (t) => {
  for (const [count, limit] of [
    [140, 1000],
    [1000, 15000],
  ]) {
    const sample = synthetic(count);
    const start = performance.now();
    layout(sample);
    const ms = performance.now() - start;
    t.diagnostic(`${count} Institutionen: ${Math.round(ms)} ms`);
    assert.ok(ms < limit);
  }
});

test("Namen erhalten die stark vernetzten Institutionen, soweit Platz ist", () => {
  const node = (id: string, x: number, degree: number) => ({
    id,
    x,
    y: 100,
    degree,
  });
  const labels = hubLabels(
    [
      node("klein", 40, 1),
      node("groß", 200, 9),
      node("dicht daneben", 230, 4),
      node("Rand", 396, 3),
    ],
    400,
    () => 60,
  );
  assert.deepEqual(
    labels.map((label) => label.id),
    ["groß", "dicht daneben", "Rand"],
  );
  // No two names overlap, and none leaves the picture.
  labels.forEach((a, i) => {
    assert.ok(a.x - 30 >= 0 && a.x + 30 <= 400);
    for (const b of labels.slice(i + 1))
      assert.ok(Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 16);
  });
  const crowd = Array.from({ length: 20 }, (_, i) => node("n" + i, 200, 3));
  assert.ok(hubLabels(crowd, 400, () => 60).length < 6);
});

test("Namen weichen Prozentwerten, fremden Symbolen und einander aus und bleiben im Bild", () => {
  const symbol = (id: string, x: number, y: number) => ({
    id,
    symbol: { x, y, width: 40, height: 40 },
    width: 100,
    height: 16,
  });
  const figure = (x: number, y: number) => ({ x, y, width: 50, height: 20 });
  const nodes = [
    { ...symbol("frei", 200, 60), side: "right" as const },
    // A figure lies where the name would go.
    { ...symbol("Mitte", 200, 200), side: "right" as const },
    // Beside the edge there is no room for the name.
    { ...symbol("Rand", 380, 300), side: "right" as const },
    // Both names would meet between the symbols.
    { ...symbol("A", 60, 400), side: "right" as const },
    { ...symbol("B", 230, 400), side: "left" as const },
  ];
  const figures = [figure(270, 200), figure(200, 245)];
  const view = { width: 400, height: 500 };
  const places = placeNames(nodes, figures, view, { beside: 13, above: 10 });
  assert.deepEqual(places.get("frei"), { x: 283, y: 60 });
  const boxes = nodes.map(({ id }) => ({
    ...places.get(id)!,
    width: 100,
    height: 16,
  }));
  type Box = (typeof boxes)[number];
  const meet = (a: Box, b: Box) =>
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2;
  boxes.forEach((name, i) => {
    const others = [
      ...figures,
      ...nodes.map((n) => n.symbol),
      ...boxes.slice(i + 1),
    ];
    for (const other of others) assert.ok(!meet(name, other), nodes[i].id);
    assert.ok(name.x >= 50 && name.x <= view.width - 50, nodes[i].id);
  });
});

const shared = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) < 60 && Math.abs(a.y - b.y) < 24;

const figure = (id: string, to: Point) => ({
  id,
  share: 0.5,
  at: (share: number) => ({ x: to.x * share, y: to.y * share }),
  width: 60,
  height: 24,
});

test("Freie Zahlen bleiben an ihrem Platz", () => {
  const places = spread(
    [figure("a", { x: 300, y: 0 }), figure("b", { x: -300, y: 0 })],
    [],
  );
  assert.deepEqual(places.get("a"), { x: 150, y: 0 });
  assert.deepEqual(places.get("b"), { x: -150, y: 0 });
});

test("Sich deckende Zahlen weichen entlang ihrer Linie aus", () => {
  const places = spread(
    [figure("a", { x: 300, y: 20 }), figure("b", { x: 300, y: -20 })],
    [],
  );
  const [a, b] = [places.get("a")!, places.get("b")!];
  assert.ok(!shared(a, b));
  assert.deepEqual(a, { x: 150, y: 10 });
  assert.ok(Math.abs(b.y / b.x + 20 / 300) < 1e-9, "auf der eigenen Linie");
});

test("Zahlen halten die Symbole frei", () => {
  const symbol = { x: 150, y: 0, width: 40, height: 40 };
  const place = spread([figure("a", { x: 300, y: 0 })], [symbol]).get("a")!;
  assert.ok(Math.abs(place.x - symbol.x) >= 50);
});

test("Eine Zahl deckt eher eine andere Zahl als einen Namen", () => {
  // Der Name lässt auf der Linie nur die Stelle der ersten Zahl frei.
  const name = { x: 200, y: 0, width: 140, height: 24 };
  const places = spread(
    [figure("a", { x: 200, y: 0 }), figure("b", { x: 200, y: 0 })],
    [],
    [name],
  );
  assert.ok(places.get("b")!.x <= name.x - (name.width + 60) / 2);
});

test("Namen auf Zahlen oder über dem Rand wiegen schwerer als alles andere", () => {
  const box = (x: number) => ({ x, y: 50, width: 60, height: 20 });
  assert.equal(clutter([box(100)], [box(200)], [], 400), 0);
  assert.equal(clutter([box(100)], [box(120)], [], 400), 100);
  assert.equal(clutter([box(10)], [], [], 400), 100);
  assert.equal(clutter([], [box(100)], [box(100)], 400), 10);
});
