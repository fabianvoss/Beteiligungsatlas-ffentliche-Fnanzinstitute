import { test } from "node:test";
import assert from "node:assert/strict";
import { surroundingNet } from "../src/around.ts";
import { room, split, type Member } from "../src/circle.ts";
import { atlas } from "../src/model.ts";
import type { Point } from "../src/point.ts";
import { sky } from "../src/sky.ts";
import {
  calculatedLines,
  membersOf,
  recordedLines,
} from "../src/surroundings.ts";
import { grown, graph } from "./graphs.ts";

const lines = recordedLines(atlas.graph);
const around = (id: string) => membersOf(atlas.graph, id, lines);
const extent = () => ({ half: 48, top: 16, bottom: 60 });
const screens = [
  [393, 490],
  [1264, 440],
];

test("Träger und Kapitalgeber stehen über der Auswahl, Beteiligungen darunter", () => {
  for (const [width, height] of screens) {
    const members = around("nordlb");
    const places = split(members, room(width, height, members.length));
    const mean = (owner: boolean) => {
      const list = members.filter((m) => m.owner === owner);
      return list.reduce((y, m) => y + places.get(m.id)!.y, 0) / list.length;
    };
    assert.ok(mean(true) < 0 && mean(false) > 0);
  }
});

test("Im Kreis stehen gleiche Arten beisammen, darin der höchste Anteil zuerst", () => {
  const member = (id: string, sort: Member["sort"], share: number | null) => ({
    id,
    name: id,
    sort,
    share,
    owner: true,
  });
  const places = split(
    [
      member("offen", "Kreise", null),
      member("bank", "Banken", 90),
      member("b", "Kreise", 20),
      member("viel", "Kreise", 60),
      member("a", "Kreise", 20),
      member("holding", "Verbände", 5),
      member("sparkasse", "Sparkassen", 10),
      member("stadt", "Städte", 99),
    ],
    { a: 300, b: 200, spacing: 10 },
  );
  // Owners alone fill the whole circle, clockwise from the top.
  const turned = ([, { x, y }]: [string, Point]) =>
    (Math.atan2(y, x) + 2.5 * Math.PI) % (2 * Math.PI);
  const turn = [...places]
    .sort((a, b) => turned(a) - turned(b))
    .map(([id]) => id);
  assert.deepEqual(turn, [
    "viel",
    "a",
    "b",
    "offen",
    "stadt",
    "holding",
    "sparkasse",
    "bank",
  ]);
  assert.equal(
    new Set([...places.values()].map((p) => `${p.x} ${p.y}`)).size,
    8,
  );
});

test("Eine neue Institution an anderer Stelle verschiebt keinen Kreis", () => {
  const more = grown(
    atlas.graph,
    Math.max(540, atlas.graph.institutions.length + 1),
  );
  assert.ok(more.institutions.length > atlas.graph.institutions.length);
  assert.equal(
    new Set(more.institutions.map(({ id }) => id)).size,
    more.institutions.length,
  );
  const space = room(393, 490, 24);
  const moreLines = recordedLines(more);
  for (const { id } of atlas.graph.institutions) {
    const before = around(id);
    const after = membersOf(more, id, moreLines);
    if (after.length !== before.length) continue;
    assert.deepEqual(split(after, space), split(before, space), id);
  }
});

test("Auch berechnete Anteile zählen für die Reihenfolge", () => {
  const [line] = calculatedLines({
    lines: [
      {
        source: "ni",
        target: "nordlb",
        value: "58,11 %",
        share: 58.11,
        before: "mindestens",
        title: "Titel",
        kind: "Kapitalbeteiligung",
        style: "computed",
      },
    ],
  });
  assert.equal(line.share, 58.11);
  assert.equal(line.before, "mindestens");
  assert.equal(line.name, "Titel");
});

test("Jede Institution steht genau einmal, alle übrigen außerhalb des Kreises", () => {
  const { positions, neighbors } = sky(atlas.graph, 1.8, () => undefined);
  const ids = atlas.graph.institutions.map((n) => n.id);
  for (const id of ["nordlb", "svn", "landkreis-osnabrueck", "rp"])
    for (const [width, height] of screens) {
      const members = around(id);
      const space = room(width, height, members.length);
      const circle = split(members, space);
      const net = surroundingNet(
        ids,
        neighbors,
        id,
        circle,
        space,
        positions,
        extent,
      );
      assert.equal(net.size, ids.length);
      assert.deepEqual(net.get(id), { x: 0, y: 0 });
      for (const [member, place] of circle)
        assert.deepEqual(net.get(member), place);
      for (const [other, { x, y }] of net)
        if (other !== id && !circle.has(other))
          assert.ok(
            Math.hypot(x / (space.a + 74), y / (space.b + 62)) > 0.999,
            `${id}: ${other} steht im Kreis`,
          );
      // Symbols and names of all have room.
      const places = [...net].filter(([o]) => o !== id && !circle.has(o));
      places.forEach(([a, p], i) => {
        for (const [b, q] of places.slice(i + 1))
          assert.ok(
            Math.abs(p.x - q.x) > 95 || Math.abs(p.y - q.y) > 75,
            `${id}: ${a} und ${b}`,
          );
      });
    }
});

test("Auch ohne Nachbarn steht die Auswahl allein in der Mitte", () => {
  const lone = graph(["a", "b", "c"], [["b", "c"]]);
  const { positions, neighbors } = sky(lone, 1.8, () => undefined);
  const space = room(393, 490, 0);
  const net = surroundingNet(
    ["a", "b", "c"],
    neighbors,
    "a",
    split([], space),
    space,
    positions,
    extent,
  );
  assert.equal(net.size, 3);
  for (const { x, y } of net.values())
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
});

const current = Math.max(532, atlas.graph.institutions.length);
for (const [count, limit] of [
  // The unchanged 2,216-institution layout took 3.08–3.21 s on #242
  // and 3.28 s in #243 CI. Allow that measured wall-clock variation.
  [current, 3500],
  [Math.max(1300, Math.ceil(current * 1.25)), 8000],
])
  test(`Himmel und Umgebung stehen auch bei großen Beständen schnell: ${count} Institutionen`, (t) => {
    const more = grown(atlas.graph, count);
    assert.equal(more.institutions.length, count);
    assert.equal(new Set(more.institutions.map(({ id }) => id)).size, count);
    const start = performance.now();
    const { positions, neighbors } = sky(more, 1.8, () => undefined);
    const heaven = performance.now() - start;
    // The copies are not in the atlas, whose names the lines carry.
    const around = recordedLines(atlas.graph);
    const id = "dsgv-oek";
    const members = membersOf(more, id, around);
    const space = room(393, 566, members.length);
    surroundingNet(
      more.institutions.map((n) => n.id),
      neighbors,
      id,
      split(members, space),
      space,
      positions,
      extent,
    );
    const all = performance.now() - start;
    t.diagnostic(
      `${count} Institutionen: Himmel ${Math.round(heaven)} ms, Umgebung ${Math.round(all - heaven)} ms`,
    );
    assert.ok(all < limit);
  });
