import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { atlas } from "../src/model.ts";
import {
  choose,
  show,
  link,
  settled,
  wayResult,
  back,
  net,
} from "./controls.ts";
import type {} from "./dense-production-app.tsx";
const base = "1a56eaed5ecd8679e56e8c0a0492ac47002e50e9";
const digest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
if (
  digest !==
    "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe" ||
  atlas.graph.institutions.length !== 2197 ||
  atlas.graph.relationships.length !== 3350
)
  throw Error("wrong immutable graph");
const changed = [
  "src/way-layout.ts",
  "src/selection.ts",
  "src/camera.ts",
  "src/texts.ts",
  "src/picture.ts",
];
const old = new Map(
  changed.map((path) => [
    resolve(path),
    execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" }),
  ]),
);
async function appUrl(baseline: boolean) {
  const dir = await mkdtemp(join(tmpdir(), "dense-way-public-"));
  const { outputFiles } = await build({
    entryPoints: ["tests/dense-production-app.tsx", "src/style.css"],
    outdir: dir,
    write: false,
    bundle: true,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: baseline
      ? [
          {
            name: "exact-base",
            setup(b) {
              b.onLoad({ filter: /\.ts$/ }, (args) =>
                old.has(args.path)
                  ? {
                      contents: old.get(args.path)!,
                      loader: "ts",
                      resolveDir: resolve("src"),
                    }
                  : undefined,
              );
            },
          },
        ]
      : [],
  });
  const text = (s: string) =>
    outputFiles!.find((f) => f.path.endsWith(s))!.text;
  const file = join(dir, "index.html");
  await writeFile(
    file,
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Measured dense way</title><link rel="icon" href="data:,"><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
  );
  return pathToFileURL(file).href;
}
const oldApp = appUrl(true),
  candidateApp = appUrl(false);
async function open(page: Page, url: string, from: string, to: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.evaluate(async () => {
    await document.fonts.load("500 12px Plex");
    await document.fonts.load("400 11px Plex");
  });
  await choose(page, from);
  await show(page, "Vermögen");
  const quote = link(page, from, to);
  await expect(quote).toHaveCount(1);
  await quote.focus();
  await quote.press("Enter");
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
  return page.evaluate(() => window.densePublicSnapshot());
}
function comparable(s: Awaited<ReturnType<typeof open>>) {
  return {
    screen: s.screen,
    camera: s.camera,
    z: s.z,
    focus: s.focus,
    geometry: s.geometry,
    stations: s.stations.map(({ tile, ...n }) => ({ ...n, painted: !!tile })),
    edges: s.edges,
    dense: s.dense,
    absent: s.absent,
  };
}
test("ordinary public way remains exactly unchanged from 1a56", async ({
  page,
}) => {
  const a = await open(
    page,
    await oldApp,
    "Sparkasse Saarbrücken",
    "BBS Saarland",
  );
  const b = await open(
    page,
    await candidateApp,
    "Sparkasse Saarbrücken",
    "BBS Saarland",
  );
  console.log(
    "DENSE_NORMAL_CONTROL " +
      JSON.stringify({
        screen: a.screen,
        count: a.stations.length,
        edges: a.edges.length,
        old: a,
        new: b,
      }),
  );
  expect(a.dense).toBeUndefined();
  expect(b.dense).toBeUndefined();
  expect(comparable(b)).toEqual(comparable(a));
});
test("Germersheim actual public iPhone way, whole opening plus genuine near and Back", async ({
  page,
}, info) => {
  const source = "landkreis-germersheim",
    target = "oev-online-dienste";
  const stake = atlas
    .assetsNet(source)
    .stakes.find((s) => s.target === target)!;
  const ids = [...new Set(stake.steps.flatMap((s) => [s.from, s.to]))],
    from = atlas.profile(source).short,
    to = atlas.profile(target).short;
  const expected = stake.steps.map((s) => "step " + s.from + " " + s.to);
  expect(ids).toHaveLength(21);
  expect(expected).toHaveLength(31);
  const at = Date.now(),
    opening = await open(page, await candidateApp, from, to);
  const missing = opening.edges.filter((e) => !e.figure).map((e) => e.id);
  const oldLost =
    opening.dense?.protected.filter((e) => missing.includes(e)) ?? [];
  console.log(
    "DENSE_PUBLIC_OPENING " +
      JSON.stringify({
        opening,
        rawOpeningLostOld: oldLost,
        ms: Date.now() - at,
      }),
  );
  await info.attach("opening", {
    body: JSON.stringify({ opening, rawOpeningLostOld: oldLost }),
    contentType: "application/json",
  });
  expect(opening.focus).toBe(source);
  expect(opening.dense?.destination).toBe(target);
  expect(opening.stations.map((s) => s.id).sort()).toEqual([...ids].sort());
  expect(opening.edges.map((e) => e.id).sort()).toEqual([...expected].sort());
  expect(
    opening.stations.filter(
      (s) =>
        !s.tile ||
        !s.hits.every((h) => h === "institution:" + s.id) ||
        s.p.x < 16 ||
        s.p.y < 16 ||
        s.p.x > opening.screen.width - 16 ||
        s.p.y > opening.screen.height - opening.screen.foot - 16,
    ),
  ).toEqual([]);
  expect(
    opening.stations
      .filter((s) => s.id === source || s.id === target)
      .every(
        (s) =>
          s.symbol &&
          s.full &&
          s.nameHits?.every((h) => h === "institution:" + s.id),
      ),
  ).toBe(true);
  expect(
    opening.edges.filter(
      (e) =>
        !e.painted ||
        e.visible <= 1e-6 ||
        !e.hits?.every((h) => h === "line:" + e.id) ||
        (e.figure && e.value !== e.expected),
    ),
  ).toEqual([]);
  expect(opening.absent.filter((a) => a.bare !== 0)).toEqual([]);
  expect([...opening.dense!.deferred!].sort()).toEqual([...missing].sort());
  // A genuine public touchscreen tap into an intermediate station, then Back.
  const station = opening.stations.find(
    (s) => s.id !== source && s.id !== target,
  )!;
  const canvas = (await net(page).locator("canvas").first().boundingBox())!;
  await page.touchscreen.tap(canvas.x + station.p.x, canvas.y + station.p.y);
  await expect(wayResult(page)).toHaveCount(0);
  await settled(page);
  expect(
    await page.evaluate(() => window.atlasPicture!.frame()!.selection?.id),
  ).toBe(station.id);
  await back(page).click();
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
  const restored = await page.evaluate(() => window.densePublicSnapshot());
  expect(comparable(restored)).toEqual(comparable(opening));
  await back(page).click();
  await expect(wayResult(page)).toHaveCount(0);
  await settled(page);
  const quote = link(page, from, to);
  await quote.focus();
  await quote.press("Enter");
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
  const reopened = await page.evaluate(() => window.densePublicSnapshot());
  expect(comparable(reopened)).toEqual(comparable(opening));
  // Move the real Picture by the same camera movement used for public gestures.
  // The second scale visits only missing details; never change route positions.
  const near = await page.evaluate(() => window.densePublicNear());
  console.log(
    "DENSE_PUBLIC_NEAR " + JSON.stringify({ near, ms: Date.now() - at }),
  );
  await info.attach("near", {
    body: JSON.stringify(near),
    contentType: "application/json",
  });
  expect([...near.names].sort()).toEqual([...ids].sort());
  expect([...near.values].sort()).toEqual([...expected].sort());
  expect(near.geometry).toEqual(opening.geometry);
});
