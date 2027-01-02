import { test } from "node:test";
import assert from "node:assert/strict";
import type { Member } from "../src/circle.ts";
import type { Screen, Measure } from "../src/open-sky.ts";
import { arrange, type CloudMember } from "../src/star-arrangement.ts";
import vbgOpeningBw from "./fixtures/vbg-opening-bw.json" with { type: "json" };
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
    if (cloud.heading.hidden) continue;
    if (cloud.heading.leader) {
      assert.ok(
        cloud.members.some((id) => a.at.get(id) === cloud.heading.leader),
      );
      continue;
    }
    const byCloud = (ids: readonly string[]) =>
      Math.min(
        ...ids.map((id) => {
          const p = a.at.get(id)!;
          return Math.hypot(p.x - cloud.heading.at.x, p.y - cloud.heading.at.y);
        }),
      );
    assert.ok(
      byCloud(cloud.members) <=
        byCloud(
          a.clouds
            .filter((other) => other !== cloud)
            .flatMap((other) => other.members),
        ),
    );
  }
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
        viewLines(atlas.influenceNet(id)),
        viewLines(atlas.assetsNet(id)),
      ]) {
        const list = withRows(membersOf(graph, id, own), id, own),
          a = check(list, s, measured);
        assert.deepEqual(a, arrange([...list].reverse(), s, measured), id);
      }
  });

test("Im mobilen SGVHT-Einfluss zählt die Wolke nur sternförmige Zweckverbände", () => {
  const focus = "sgvht";
  const own = viewLines(atlas.influenceNet(focus));
  const list = withRows(membersOf(atlas.graph, focus, own), focus, own);
  const plan = check(list, screen, letters(atlas.graph).measure);
  const id = "zv-sparkasse-mittelthueringen";
  assert.equal(plan.opens.get(id)?.sign, 1);
  assert.ok(plan.clouds.some(({ sort }) => sort === "Zweckverbände"));
  assert.ok(plan.clouds.every(({ members }) => !members.includes(id)));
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
  const plan = arrange(list, tiny, fixed, "focus");
  const top = tiny.height / 2 - plan.middle.y;
  const above = plan.clouds.find((cloud) => cloud.above);
  assert.ok(above);
  assert.ok(above.heading.at.y + top - 7 >= 2);
  const below = plan.clouds.find((cloud) => !cloud.above)!;
  const rows = new Set(below.members.map((id) => plan.at.get(id)!.y));
  assert.ok(
    rows.size > below.members.length / 2,
    "keine sichtbaren Rasterzeilen in der Platzreserve",
  );
});

test("Sternwolken bilden runde Umrisse ohne waagerechtes oder senkrechtes Karomuster", () => {
  for (const size of screens) {
    const plan = arrange(members, size, measure);
    const cloud = plan.clouds.find(({ sort }) => sort === "Weitere Kommunen")!;
    const stars = cloud.members.map((id) => plan.at.get(id)!);
    const left = Math.min(...stars.map(({ x }) => x));
    const right = Math.max(...stars.map(({ x }) => x));
    const top = Math.min(...stars.map(({ y }) => y));
    const bottom = Math.max(...stars.map(({ y }) => y));
    const corners = stars.filter(
      ({ x, y }) =>
        Math.abs((x - left) / (right - left) - 0.5) > 0.34 &&
        Math.abs((y - top) / (bottom - top) - 0.5) > 0.34,
    );
    assert.ok(corners.length < stars.length * 0.07, "abgerundeter Wolkenrand");
    const aligned = stars.filter((point) => {
      const nearest = stars
        .filter((other) => other !== point)
        .reduce((a, b) =>
          Math.hypot(a.x - point.x, a.y - point.y) <
          Math.hypot(b.x - point.x, b.y - point.y)
            ? a
            : b,
        );
      return (
        Math.min(Math.abs(point.x - nearest.x), Math.abs(point.y - nearest.y)) <
        1
      );
    });
    assert.ok(
      aligned.length < stars.length * 0.35,
      "keine regelmäßigen Zeilen oder Spalten",
    );
  }
});

test("In der dichtesten Handyansicht bleiben auch die großen Gruppen aufgefächert", () => {
  const group = (n: number, sort: Member["sort"], owner: boolean) =>
    Array.from({ length: n }, (_, i) => one(sort + i, owner, sort, null));
  const list = [
    ...members.filter(({ owner }) => owner),
    ...group(32, "Kreise", true),
    ...group(126, "Städte", true),
    ...group(50, "Sparkassen", true),
    ...group(8, "Gesellschaften", false),
    ...group(2, "Versicherer", false),
    ...group(2, "Banken", false),
    ...group(2, "Verbände", false),
  ];
  const plan = check(list, { ...screen, height: 545, foot: 0 }, measure);
  const sectors = ["Kreise", "Städte", "Weitere Kommunen", "Sparkassen"];
  let edge = -Infinity;
  for (const sort of sectors) {
    const cloud = plan.clouds.find((c) => c.above && c.sort === sort)!;
    const stars = cloud.members.map((id) => plan.at.get(id)!);
    const angles = stars.map(({ x, y }) => Math.atan2(x, -y));
    assert.ok(Math.min(...angles) > edge, sort);
    edge = Math.max(...angles);
    assert.ok(
      stars.every(
        ({ y }) => stars.filter((p) => Math.abs(p.y - y) < 0.25).length < 8,
      ),
      sort + " bildet keine Sternreihen",
    );
  }
});

test("In VBG Vermögen bleiben die Gruppenzahlen auch auf engem Mobilraum zugeordnet", () => {
  const id = "vbg";
  const own = viewLines(atlas.assetsNet(id)).filter(
    (line) => line.source === id || line.target === id,
  );
  const list = withRows(membersOf(atlas.graph, id, own), id, own);
  const plan = arrange(
    list,
    { ...screen, height: 665 },
    letters(atlas.graph).measure,
    id,
  );
  assert.ok(plan.clouds.length > 1);
  for (const { heading, members } of plan.clouds) {
    assert.ok(!heading.hidden, heading.text);
    if (heading.leader)
      assert.ok(
        members.some((member) => plan.at.get(member) === heading.leader),
      );
  }
});

function expectDenseVbgOpening(
  list: readonly CloudMember[],
  measured: Measure,
) {
  const plan = arrange(list, screens[1], measured, "vbg");
  assert.deepEqual([...plan.at.keys()].sort(), list.map(({ id }) => id).sort());
  assert.deepEqual(
    [...plan.opens.keys()].sort(),
    list.map(({ id }) => id).sort(),
  );
  const full = [...plan.opens].filter(([, opens]) => opens.name === 1);
  // The original image offered just three names; use the free space for
  // several more, without turning every star into a symbol.
  assert.ok(full.length >= 8 && full.length < list.length);
  const cloud = plan.clouds.find(({ sort }) => sort === "Sparkassen")!;
  const points = cloud.members.map((member) => plan.at.get(member)!);
  const width =
    Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x));
  // Measured former width: 1194px on this 1264px board.
  assert.ok(width < 1100, "Sterne bleiben im engeren Sternwolkenbereich");
  return plan;
}

test("VBG (BW-Bestand): die dichter angeordnete Sternwolke erhält die ursprünglichen Namen", () => {
  // Frozen layout-only input from published ac1ed0e (82 members); no
  // historical participation figure is inserted into the current graph.
  const list: CloudMember[] = vbgOpeningBw.map((row) => {
    const [id, name, sort, owner, share, texts] = row as [
      string,
      string,
      Member["sort"],
      boolean,
      number | null,
      string[],
    ];
    return {
      id,
      name,
      sort,
      owner,
      share,
      rows: texts.map((text) => ({ text })),
    };
  });
  const measured = letters({
    institutions: [
      { id: "vbg", short: "VBG" },
      ...list.map(({ id, name }) => ({ id, short: name })),
    ],
  }).measure;
  const plan = expectDenseVbgOpening(list, measured);
  for (const original of [
    "sparkasse-eschenbach-neustadt-vohenstrauss",
    "stadtsparkasse-muenchen",
    "vkb",
  ])
    assert.equal(plan.opens.get(original)?.name, 1, original);
});

test("VBG (aktueller Bestand): die dichter angeordnete Sternwolke lässt Platz für zusätzliche vollständige Namen", () => {
  const id = "vbg";
  const graph = atlas.graph;
  const lines = recordedLines(graph);
  const list = withRows(membersOf(graph, id, lines), id, lines);
  // Current names may change with the documented ranking inputs. In #26
  // Munich's formerly assumed 7.79% became unknown at the reference date.
  // The all-own-nets test separately retains the near-collision checks;
  // the native designated VBG audit retains real painted/hit identities.
  expectDenseVbgOpening(list, letters(graph).measure);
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
