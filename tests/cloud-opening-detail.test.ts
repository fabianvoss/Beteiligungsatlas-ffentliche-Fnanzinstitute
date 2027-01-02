import { test } from "node:test";
import assert from "node:assert/strict";
import type { Member } from "../src/circle.ts";
import type { Measure } from "../src/open-sky.ts";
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

  // Tie or missing comparisons cannot provide an exceptional symbol slot.
  for (const rest of [3, null]) {
    const noLeader = group.map((member, i) => ({
      ...member,
      share: i === 0 ? 3 : rest,
    }));
    const plan = arrange(noLeader, opening, names, "focus");
    assert.ok(
      [...plan.opens.values()].every(
        ({ sign, name }) => sign > 1 || name === 1,
      ),
    );
  }
});
