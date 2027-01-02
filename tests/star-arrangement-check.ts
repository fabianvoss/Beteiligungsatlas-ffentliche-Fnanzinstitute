import assert from "node:assert/strict";
import { type Member } from "../src/circle.ts";
import type { Screen, Measure } from "../src/open-sky.ts";
import { arrange, type CloudMember } from "../src/star-arrangement.ts";
import { overlaps, square } from "../src/point.ts";
import { halfSymbol } from "../src/sizes.ts";
import { rowsOf, type Line } from "../src/lines.ts";
import { percent } from "../src/model.ts";
import type { NetView } from "../src/views.ts";
export function check(list: readonly CloudMember[], s: Screen, m: Measure) {
  const a = arrange(list, s, m);
  assert.deepEqual([...a.at.keys()].sort(), list.map((x) => x.id).sort());
  assert.equal(
    new Set([...a.at.values()].map(({ x, y }) => `${x},${y}`)).size,
    list.length,
  );
  const radius = halfSymbol(false, s.narrow);
  const boxes = list.map((x) => {
    const p = a.at.get(x.id)!,
      open = a.opens.get(x.id)!;
    assert.equal(x.owner, p.y < 0, x.id);
    assert.ok(open.sign >= 1 && open.name >= open.sign, x.id);
    assert.ok(Number.isFinite(open.name), x.id);
    if (open.sign === 1 && open.name === 1) {
      const block = m.block(
        x.id,
        x.rows ?? (x.share === null ? [] : [{ text: "100,00 %" }]),
      );
      return {
        left: p.x - Math.max(radius, block.width / 2),
        right: p.x + Math.max(radius, block.width / 2),
        top: p.y - radius,
        bottom: p.y + radius + 3 + block.height,
      };
    }
    return square(p, open.sign === 1 ? radius : 3);
  });
  const headings = a.clouds
    .filter(({ heading }) => !heading.hidden)
    .map(({ heading: { text, at } }) => ({
      left: at.x - m.row({ text }) / 2,
      right: at.x + m.row({ text }) / 2,
      top: at.y - 7,
      bottom: at.y + 7,
    }));
  const all = [...boxes, ...headings];
  const overviewStars = list.map((x) => a.opens.get(x.id)!.sign > 1);
  for (let i = 0; i < all.length; i++) {
    const b = all[i];
    assert.ok(
      b.left >= a.middle.x - s.width / 2 - 1e-8 &&
        b.right <= a.middle.x + s.width / 2 + 1e-8 &&
        b.top >= a.middle.y - (s.height - s.foot) / 2 - 1e-8 &&
        b.bottom <= a.middle.y + (s.height - s.foot) / 2 + 1e-8,
      JSON.stringify(b),
    );
    for (let j = 0; j < i; j++) {
      // Only star-star overlap in the dense cloud opening is allowed.
      // Visible full symbols, headings and near boxes remain protected.
      if (overviewStars[i] && overviewStars[j]) continue;
      assert.ok(!overlaps(b, all[j]), `${i} / ${j}`);
    }
  }
  const hidden = list
    .filter((x) => a.opens.get(x.id)!.sign > 1)
    .map((x) => x.id)
    .sort();
  assert.deepEqual(a.clouds.flatMap((c) => c.members).sort(), hidden);
  for (const cloud of a.clouds)
    for (const id of cloud.members) {
      const x = list.find((m) => m.id === id)!;
      assert.equal(x.sort, cloud.sort);
      assert.equal(x.owner, cloud.above);
    }
  // At their common near threshold, no name/symbol boxes overlap.
  const near = Math.max(1, ...[...a.opens.values()].map((x) => x.name));
  const nearBoxes = list.map((x) => {
    const p = a.at.get(x.id)!,
      b = m.block(
        x.id,
        x.rows ?? (x.share === null ? [] : [{ text: "100,00 %" }]),
      );
    const y = p.y * near,
      x0 = p.x * near;
    const half = Math.max(radius, b.width / 2);
    return {
      left: x0 - half,
      right: x0 + half,
      top: y - radius,
      bottom: y + radius + 3 + b.height,
    };
  });
  for (let i = 0; i < nearBoxes.length; i++)
    for (let j = 0; j < i; j++)
      assert.ok(
        !overlaps(nearBoxes[i], nearBoxes[j]),
        `Nähe ${list[i].id}/${list[j].id}`,
      );
  return a;
}
// The same share that `brief` and the calculated lines pass to membersOf.
export function viewLines(view: NetView): Line[] {
  return [
    ...view.stakes.map((s) => {
      const least = s.total.state === "offen" && s.known.state === "berechnet";
      const share = least ? s.known : s.total;
      const value =
        share.state !== "berechnet"
          ? share.state
          : share.exact && share.value.numerator === share.value.denominator
            ? "100 %"
            : share.bp === 0 && share.value.numerator > 0n
              ? "unter 0,01 %"
              : percent(share.bp);
      return {
        id: `total ${s.source} ${s.target}`,
        source: s.source,
        target: s.target,
        kind: s.kind,
        style: "computed" as const,
        name: "",
        value,
        before: least ? "mindestens" : undefined,
        after: s.attributed ? "inkl. zugerechneter" : undefined,
        share: share.state === "berechnet" ? share.bp / 100 : null,
      };
    }),
    ...view.supported.map((s) => ({
      id: s.id,
      source: s.source,
      target: s.target,
      kind: "Trägerschaft" as const,
      style: "recorded" as const,
      name: "",
      value: s.open ? "offen" : undefined,
      share: null,
    })),
  ];
}

export function withRows(
  members: readonly Member[],
  id: string,
  lines: readonly Line[],
): CloudMember[] {
  const byId = new Map<string, Line[]>();
  for (const line of lines) {
    if (!line.value || (line.source !== id && line.target !== id)) continue;
    const other = line.source === id ? line.target : line.source;
    const list = byId.get(other) ?? [];
    list.push(line);
    byId.set(other, list);
  }
  return members.map((member) => ({
    ...member,
    rows: (byId.get(member.id) ?? [])
      .sort((a, b) => a.id.localeCompare(b.id))
      .flatMap(rowsOf),
  }));
}
