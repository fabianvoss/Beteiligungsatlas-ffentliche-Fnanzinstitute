import { test } from "node:test";
import assert from "node:assert/strict";
import type { Member } from "../src/circle.ts";
import type { Screen, Measure } from "../src/open-sky.ts";
import { arrange } from "../src/star-arrangement.ts";
import { arrange as beforeRim } from "./star-arrangement-before-rim.ts";
import { check, viewLines, withRows } from "./star-arrangement-check.ts";

const screen: Screen = { width: 393, height: 663, foot: 28, narrow: true };
const measure: Measure = {
  block(id, rows = []) {
    return {
      lines: [id],
      rows,
      width: Math.min(115, id.length * 7 + 4),
      height: 14 + rows.length * 13,
    };
  },
  row: ({ text }) => text.length * 7,
};
const one = (
  id: string,
  owner: boolean,
  sort: Member["sort"],
  share: number | null,
): Member => ({ id, owner, sort, share, name: id });
const members = [
  one("zv-a", true, "Zweckverbände", null),
  one("zv-b", true, "Zweckverbände", null),
  ...Array.from({ length: 287 }, (_, i) =>
    one(`gemeinde-${i}`, true, "Weitere Kommunen", null),
  ),
  ...Array.from({ length: 70 }, (_, i) =>
    one(`sparkasse-${i}`, false, "Sparkassen", i === 0 ? 10 : null),
  ),
];

test("Dichte Gruppen sind vollständig, nach Seite und Art getrennt und unabhängig von Eingabereihenfolge", () => {
  const a = check(members, screen, measure);
  const reordered = arrange([...members].reverse(), screen, measure);
  assert.deepEqual(a, reordered);
  assert.deepEqual([...a.at], [...reordered.at]);
  assert.deepEqual([...a.opens], [...reordered.opens]);
  assert.equal(a.opens.get("zv-a")?.name, 1);
  assert.equal(a.opens.get("zv-b")?.name, 1);
  assert.equal(a.opens.get("sparkasse-0")?.name, 1);
  for (const cloud of a.clouds) {
    const group = members.filter((m) => cloud.members.includes(m.id));
    assert.ok(
      group.every((m) => m.sort === cloud.sort && m.owner === cloud.above),
    );
    assert.equal(cloud.heading.text, `${group.length} ${cloud.sort}`);
  }
});
test("Leerer und kleiner Bestand bleibt vollständig", () => {
  check([], screen, measure);
  const a = check(members.slice(0, 2), screen, measure);
  assert.ok([...a.opens.values()].every((o) => o.name === 1));
  assert.equal(a.clouds.length, 0);
});

import { atlas } from "../src/model.ts";
import { membersOf, recordedLines } from "../src/surroundings.ts";
import { letters } from "./letters.ts";

const screens = [screen, { width: 1264, height: 585, foot: 28, narrow: false }];
for (const s of screens)
  test(`Alle eigenen Netze im aktiven Bestand haben eindeutige Stellen und freie Öffnungsbeschriftung (${s.width})`, () => {
    const graph = atlas.graph,
      measured = letters(graph).measure,
      lines = recordedLines(graph);
    for (const { id } of graph.institutions)
      for (const own of [
        lines,
        viewLines(atlas.influenceNet(id, [])),
        viewLines(atlas.assetsNet(id, [])),
      ]) {
        const list = withRows(membersOf(graph, id, own), id, own),
          a = check(list, s, measured);
        assert.deepEqual(a, arrange([...list].reverse(), s, measured), id);
      }
  });

test("Eine mittige Randkorrektur opfert keine vorhandene Aufschrift am echten Board-Rand", () => {
  const tiny: Screen = { width: 393, height: 208, foot: 0, narrow: true };
  const fixed: Measure = {
    block(id, rows = []) {
      return { lines: [id], rows, width: 105, height: 14 };
    },
    row: ({ text }) => text.length * 6,
  };
  const list = [
    ...Array.from({ length: 10 }, (_, i) =>
      one("a" + i, true, "Weitere Kommunen", null),
    ),
    ...Array.from({ length: 400 }, (_, i) =>
      one("b" + i, false, "Gesellschaften", null),
    ),
  ];
  const before = beforeRim(list, tiny, fixed, "focus"),
    after = arrange(list, tiny, fixed, "focus");
  assert.deepEqual(after.at, before.at);
  assert.deepEqual(after.opens, before.opens);
  assert.deepEqual(after.clouds, before.clouds);
  const oldTop = tiny.height / 2 - before.middle.y,
    top = tiny.height / 2 - after.middle.y;
  for (const cloud of after.clouds) {
    const y = cloud.heading.at.y + top - 7;
    const oldY = cloud.heading.at.y + oldTop - 7;
    if (oldY >= 2)
      assert.ok(
        y >= 2,
        `Vorhandene Aufschrift ${cloud.heading.text}: ${oldY}→${y}`,
      );
  }
  assert.equal(
    after.middle.y,
    before.middle.y,
    "Kein gemeinsamer Rand-/Aufschriftspielraum: altes Bild behalten",
  );
});

test("In der Sternwolke bleibt der Bund getrennt von den 16 Ländern", () => {
  const owners = [
    one("Bund", true, "Bund", 80),
    ...Array.from({ length: 16 }, (_, i) =>
      one("Land-" + i, true, "Länder", 1.25),
    ),
    ...members.filter((m) => !m.owner),
  ];
  const narrow: Screen = { ...screen, height: 300 };
  const layout = check(owners, narrow, measure);
  assert.equal(layout.opens.get("Bund")?.name, 1);
  assert.equal(layout.at.size, owners.length);
  const countries = layout.clouds.find((cloud) => cloud.sort === "Länder");
  assert.ok(countries);
  assert.ok(countries.members.every((id) => id.startsWith("Land-")));
  assert.deepEqual(layout, arrange(owners.reverse(), narrow, measure));
});
