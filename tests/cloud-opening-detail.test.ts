import { test } from "node:test";
import assert from "node:assert/strict";
import type { Member } from "../src/circle.ts";
import type { Measure } from "../src/open-sky.ts";
import { overlaps, square } from "../src/point.ts";
import { halfSymbol } from "../src/sizes.ts";
import { arrange } from "../src/star-arrangement.ts";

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

test("Ein belegter Anteil von 3 % hat im engen Raum Platz als Symbol auch ohne seinen langen Namen", () => {
  const opening = { width: 393, height: 340, foot: 28, narrow: true };
  const names: Measure = {
    ...measure,
    block(id, rows = []) {
      const block = measure.block(id, rows);
      return id.startsWith("lang-")
        ? { ...block, width: 110, height: 220 }
        : block;
    },
  };
  const group = Array.from({ length: 60 }, (_, i) =>
    one(`lang-${i}`, true, "Sparkassen", i === 0 ? 3 : 0.4),
  );
  const narrow = arrange(group, opening, names, "focus");
  assert.equal(narrow.opens.get("lang-0")?.sign, 1);
  assert.ok(narrow.opens.get("lang-0")!.name > 1);
  assert.ok(narrow.clouds.some(({ members }) => members.length > 10));

  // Ties, near ties and missing comparisons cannot provide an exceptional slot.
  const onlyNamedSymbols = (plan: ReturnType<typeof arrange>) =>
    [...plan.opens.values()].every(({ sign, name }) => sign > 1 || name === 1);
  for (const rest of [3, 2.9, null]) {
    const noLeader = group.map((member, i) => ({
      ...member,
      share: i === 0 ? 3 : rest,
    }));
    assert.ok(onlyNamedSymbols(arrange(noLeader, opening, names, "focus")));
  }

  const otherBases = group.map((member, index) => ({
    ...member,
    quotes: [
      {
        basis: index === 0 ? "Kapitalbeteiligung" : "Mitgliedschaft",
        share: member.share!,
      },
    ],
  }));
  assert.ok(onlyNamedSymbols(arrange(otherBases, opening, names, "focus")));
  assert.deepEqual(
    narrow,
    arrange([...group].reverse(), opening, names, "focus"),
  );
});

test("Ein gewöhnlicher Wolkenstern nutzt den freien Platz für sein vollständiges Zeichen", () => {
  const screen = { width: 1264, height: 585, foot: 28, narrow: false };
  const names: Measure = {
    ...measure,
    block(id, rows = []) {
      const block = measure.block(id, rows);
      return id.startsWith("lang-")
        ? { ...block, width: 110, height: 180 }
        : block;
    },
  };
  const groups = [
    { count: 12, owner: true, sort: "Sparkassen" },
    { count: 12, owner: false, sort: "Weitere Kommunen" },
    { count: 8, owner: true, sort: "Kreise" },
  ] as const;
  const members = groups.flatMap(({ count, owner, sort }, group) =>
    Array.from({ length: count }, (_, i) =>
      one(`lang-${group}-${i}`, owner, sort, 3),
    ),
  );
  const plan = arrange(members, screen, names, "focus");
  const id = "lang-0-11";
  const point = plan.at.get(id)!;
  const radius = halfSymbol(false, screen.narrow);
  const body = square(point, radius + 1);
  assert.ok(
    [...plan.at].every(
      ([other, at]) => id === other || !overlaps(body, square(at, 4)),
    ),
    "Im Sternfeld ist das ganze Zeichen frei",
  );
  assert.equal(plan.opens.get(id)?.sign, 1);
  assert.ok(plan.opens.get(id)!.name > 1);
  const cloud = plan.clouds.find(({ sort }) => sort === "Sparkassen")!;
  assert.ok(!cloud.members.includes(id));
  assert.equal(cloud.heading.text, `${cloud.members.length} Sparkassen`);
});
