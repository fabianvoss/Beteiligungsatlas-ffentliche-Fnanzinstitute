// Read the immutable full graph as supplied. No model or data overlay.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Nets } from "../../../src/selection.ts";
import { Skies } from "../../../src/open-sky.ts";
import { Journey, standing } from "../../../src/camera.ts";
import { symbolSizes } from "../../../src/sizes.ts";
import { arrange } from "../../../src/star-arrangement.ts";
import { nameWidth } from "../../../src/lettering.ts";
import { membersOf } from "../../../src/surroundings.ts";
import { viewLines, withRows } from "../../../tests/star-arrangement-check.ts";
import { Lettering } from "../../../src/lettering.ts";
import { plexWidth } from "../../../tests/plex-widths.ts";
const root = resolve(process.argv[2]);
const baseline = resolve(process.argv[3]);
const git = (root, ...args) =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
assert.equal(
  git(root, "rev-parse", "HEAD"),
  "ec99cf9f9a9f80bc35bf6a6f8681275d14517560",
);
assert.equal(
  git(baseline, "rev-parse", "HEAD"),
  "c7114763fb549ee0e580a36047674131edfc96b8",
);
const manifest = readFileSync(
  resolve(root, "tests/fullstock-diagnostic-manifest.txt"),
  "utf8",
)
  .trim()
  .split(/\n/);
function guard() {
  assert.equal(manifest.length, 47);
  for (const entry of manifest) {
    const [hash, file] = entry.split(" ");
    assert.equal(git(root, "hash-object", file), hash, file);
  }
  assert.equal(git(root, "diff", "HEAD", "--", "data", "src/model.ts"), "");
}
guard();
const load = (root, path) => import(pathToFileURL(resolve(root, path)).href);
const { atlas, hyphenated } = await load(root, "src/model.ts");
const { recordedLines } = await load(root, "src/surroundings.ts");
const { Nets: OldNets } = await load(baseline, "src/selection.ts");
const stock = atlas.graph;
assert.deepEqual(
  [stock.institutions.length, stock.relationships.length],
  [2197, 3350],
);
assert.equal(
  createHash("sha256")
    .update(
      JSON.stringify(stock, (_, v) => (typeof v === "bigint" ? v + "n" : v)),
    )
    .digest("hex"),
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe",
);
const recorded = recordedLines(stock);
const byId = new Map(stock.institutions.map((i) => [i.id, i]));
const measure = new Lettering(
  (id) => hyphenated(byId.get(id).short),
  plexWidth,
);
const skies = new Skies(stock, measure);
const ids = ["svbw", "svb"];
const screens = [
  { width: 393, height: 545, foot: 28, narrow: true },
  { width: 1264, height: 585, foot: 28, narrow: false },
];
for (const screen of screens) {
  const sky = skies.for(screen);
  for (const id of ids) {
    assert.ok(
      stock.institutions.find((n) => n.id === id),
      id,
    );
    const views = [
      recorded.filter((l) => l.source === id || l.target === id),
      viewLines(atlas.influenceNet(id, [])),
      viewLines(atlas.assetsNet(id, [])),
    ];
    for (const [v, own] of views.entries()) {
      const chosen = { id, own, foot: screen.foot };
      const start = performance.now(),
        net = new Nets(stock, measure).around(chosen, recorded, sky, screen),
        ms = performance.now() - start;
      const before = new OldNets(stock, measure).around(
        chosen,
        recorded,
        sky,
        screen,
      );
      assert.deepEqual(net.lines, own);
      assert.equal(net.net.size, 2197);
      assert.deepEqual(net.members, before.members);
      if (!net.clouds) {
        assert.deepEqual([...net.net], [...before.net]);
        assert.equal(net.roomy, before.roomy);
      }
      const members = withRows(membersOf(stock, id, own), id, own);
      const points = [...before.members.keys()].map((id) => before.net.get(id));
      let minGap = Infinity;
      for (let i = 0; i < points.length; i++)
        for (let j = 0; j < i; j++)
          minGap = Math.min(
            minGap,
            Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y),
          );
      const diameter = symbolSizes(screen.narrow).small;
      const minimumArea = members.reduce(
        (sum, m) =>
          sum +
          diameter * diameter +
          Math.min(
            ...[72, nameWidth, 130, 150].map((wrap) => {
              const { width, height } = measure.block(m.id, m.rows, wrap);
              return width * height;
            }),
          ),
        diameter * diameter,
      );
      const capacity = screen.width * (screen.height - screen.foot);
      const pure = arrange(members, screen, measure);
      if (!net.clouds) continue;
      const rays = new Map();
      for (const line of own) {
        const p = net.net.get(line.source === id ? line.target : line.source);
        const key = Math.round(Math.atan2(p.y, p.x) * 1e9);
        const list = rays.get(key) ?? [];
        list.push(line.id);
        rays.set(key, list);
      }
      console.log(
        "RAYS",
        JSON.stringify({
          id,
          v,
          width: screen.width,
          groups: [...rays.values()].filter((x) => x.length > 1),
        }),
      );
      const t = { sky, net, screen, calm: true, meant: () => undefined };
      const journey = new Journey();
      journey.open(t);
      const opening = standing(t, journey.view);
      let reachable = 0,
        failed = [];
      if (net.clouds) {
        for (const [member, opens] of net.clouds.opens) {
          journey.open(t);
          const target = opening.stand(member);
          if (
            target.x < 0 ||
            target.x > screen.width ||
            target.y < 0 ||
            target.y > screen.height - screen.foot
          ) {
            failed.push([member, "opening bounds"]);
            continue;
          }
          journey.zoom(t, opens.name * 1.01, target);
          const finish = standing(t, journey.view),
            held = finish.stand(member);
          if (
            finish.z + 1e-6 < opens.name ||
            Math.hypot(target.x - held.x, target.y - held.y) > 1e-5
          )
            failed.push([member, "reach", finish.z, opens.name]);
          else reachable++;
        }
      }
      console.log(
        JSON.stringify({
          id,
          v,
          width: screen.width,
          members: net.members.size,
          own: own.length,
          clouds: net.clouds?.clouds.length ?? 0,
          minGap: Number.isFinite(minGap) ? minGap : null,
          requiredGap: diameter + 2,
          measureArea: minimumArea,
          capacity,
          pureClouds: pure.clouds.map((c) => c.heading.text),
          oldRoom: before.roomy,
          newRoom: net.roomy,
          reachable,
          failed,
          ms,
        }),
      );
    }
  }
}
guard();
