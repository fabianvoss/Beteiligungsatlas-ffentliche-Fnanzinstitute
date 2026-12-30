// Run only with an existing immutable read-only stock checkout, ec99cf9...
// No copies or changes to its data/model/source are required.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { arrange } from "../../../src/star-arrangement.ts";
import {
  check,
  viewLines,
  withRows,
} from "../../../tests/star-arrangement-check.ts";
const root = resolve(process.argv[2] ?? "");
const git = (...args) =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const sha = "ec99cf9f9a9f80bc35bf6a6f8681275d14517560";
assert.equal(git("rev-parse", "HEAD"), sha);
const manifest = readFileSync(
  resolve(root, "tests/fullstock-diagnostic-manifest.txt"),
  "utf8",
)
  .trim()
  .split(/\n/);
const dataGuard = () => {
  assert.equal(manifest.length, 47);
  for (const line of manifest) {
    const [hash, file] = line.split(" ");
    assert.equal(git("hash-object", file), hash, file);
  }
  assert.equal(git("diff", "HEAD", "--", "data", "src/model.ts"), "");
};
dataGuard();
const load = async (path) => import(pathToFileURL(resolve(root, path)).href);
const { atlas } = await load("src/model.ts");
const { recordedLines, membersOf } = await load("src/surroundings.ts");
const { letters } = await load("tests/letters.ts");
const graph = atlas.graph;
assert.deepEqual(
  [graph.institutions.length, graph.relationships.length],
  [2197, 3350],
);
assert.equal(
  createHash("sha256")
    .update(
      JSON.stringify(graph, (_, v) => (typeof v === "bigint" ? `${v}n` : v)),
    )
    .digest("hex"),
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
);
const measured = letters(graph).measure,
  lines = recordedLines(graph);
const screens = [
  { width: 393, height: 663, foot: 28, narrow: true },
  { width: 1264, height: 585, foot: 28, narrow: false },
];
let count = 0,
  max = 0,
  largest = [];
for (const { id } of graph.institutions) {
  const views = [
    lines,
    viewLines(atlas.influenceNet(id, [])),
    viewLines(atlas.assetsNet(id, [])),
  ];
  for (const [v, own] of views.entries())
    for (const screen of screens) {
      const list = withRows(membersOf(graph, id, own), id, own),
        start = performance.now(),
        a = arrange(list, screen, measured),
        ms = performance.now() - start;
      try {
        check(list, screen, measured);
        const reordered = arrange([...list].reverse(), screen, measured);
        assert.deepEqual(a, reordered);
        assert.deepEqual([...a.at], [...reordered.at]);
        assert.deepEqual([...a.opens], [...reordered.opens]);
      } catch (e) {
        throw Error(`${id}/${v}/${screen.width}: ${e.message}`, { cause: e });
      }
      max = Math.max(max, ms);
      count++;
      if (id === "svbw" && v === 0 && screen.narrow) {
        const ids = ["zv-sparkasse-pforzheim-calw", "zv-sparkasse-ulm"];
        const points = ids.map((id) => a.at.get(id));
        assert.ok(ids.every((id) => a.opens.get(id).name === 1));
        assert.ok(
          list.some(
            (m) =>
              !ids.includes(m.id) &&
              m.owner &&
              a.at.get(m.id).x > Math.max(...points.map((p) => p.x)) + 80 &&
              Math.abs(a.at.get(m.id).y - points[0].y) < 35,
          ),
          "Neben beiden Zweckverbänden muss ein anderer Nachbar Platz finden",
        );
      }
      if (id === "svbw") {
        const times = [ms];
        for (let n = 0; n < 4; n++) {
          const start = performance.now();
          arrange(list, screen, measured);
          times.push(performance.now() - start);
        }
        const named = [...a.opens]
          .filter(([, v]) => v.name === 1)
          .map(([id]) => ({ id, at: a.at.get(id) }));
        largest.push({
          id,
          v,
          width: screen.width,
          members: list.length,
          lines: own.filter((l) => l.source === id || l.target === id).length,
          chosenInList: list.some((m) => m.id === id),
          times,
          clouds: a.clouds.map((c) => ({
            head: c.heading,
            stars: c.members.length,
          })),
          named,
        });
      }
    }
}
dataGuard();
console.log(JSON.stringify({ count, max, largest }, null, 2));
