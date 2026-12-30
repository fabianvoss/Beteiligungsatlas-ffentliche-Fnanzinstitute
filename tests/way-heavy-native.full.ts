import { build, type Plugin } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { createHash } from "node:crypto";
import { atlas } from "../src/model.ts";
import { choose, show, link, settled, zoom, wayResult } from "./controls.ts";
import type {} from "./picture-observer.ts";
import type {} from "./way-heavy-canonical.tsx";

const oldBlob = "2e28841f58612624cc7bb3d4afea3ea804f9f783";
const newBlob = "bbfbcb3da92ac91eadf5d89dee9be06ee36336e0";
const hash = (s: string) =>
  createHash("sha1")
    .update("blob " + Buffer.byteLength(s) + "\0")
    .update(s)
    .digest("hex");
const oldSource = await readFile("tests/way-layout-before-heavy.ts", "utf8");
const newSource = await readFile("src/way-layout.ts", "utf8");
if (hash(oldSource) !== oldBlob || hash(newSource) !== newBlob)
  throw Error("Unexpected exact A/B source blobs");
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
if (
  graphDigest !==
  "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe"
)
  throw Error("Unexpected graph");
type Variant = "old" | "new";
const variants: Variant[] = ["old", "new", "new", "old"];
const sourcePath = resolve("src/way-layout.ts");
function override(variant: Variant): Plugin {
  return {
    name: "exact-within-A-B",
    setup(b) {
      b.onLoad({ filter: /way-layout\.ts$/ }, async (args) => {
        if (args.path === sourcePath)
          return {
            contents: variant === "old" ? oldSource : newSource,
            loader: "ts",
            resolveDir: resolve("src"),
          };
      });
    },
  };
}
async function appUrl(variant: Variant) {
  const dir = await mkdtemp(join(tmpdir(), "way-cache-" + variant + "-"));
  const { outputFiles } = await build({
    entryPoints: ["tests/observed-app.tsx", "src/style.css"],
    outdir: dir,
    write: false,
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    legalComments: "inline",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [override(variant)],
  });
  const content = (suffix: string) =>
    outputFiles.find((f) => f.path.endsWith(suffix))!.text;
  const file = join(dir, "index.html");
  await writeFile(
    file,
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Way A/B</title><link rel="icon" href="data:,"><style>${content(".css")}</style></head><body><div id="root"></div><script>${content(".js")}</script></body></html>`,
  );
  return pathToFileURL(file).href;
}
const appUrls = Promise.all([appUrl("old"), appUrl("new")]);
const canonicalBundles = Promise.all(
  (["old", "new"] as const).map((variant) =>
    build({
      entryPoints: ["tests/way-heavy-canonical.tsx", "src/style.css"],
      outdir: "unused",
      write: false,
      bundle: true,
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [override(variant)],
    }),
  ),
);
const route = (source: string, target: string) => {
  const stake = atlas
    .assetsNet(source)
    .stakes.find((s) => s.source === source && s.target === target)!;
  if (!stake) throw Error("Unexpected route " + source + "→" + target);
  return {
    source,
    target,
    from: atlas.profile(source).short,
    to: atlas.profile(target).short,
    n: new Set(stake.steps.flatMap((s) => [s.from, s.to])).size,
    e: stake.steps.length,
  };
};
const hot = route("landkreis-germersheim", "oev-online-dienste");
const small1 = route("landkreis-germersheim", "mbg-berlin-brandenburg");
const small2 = route("sparkasse-saarbruecken", "buergschaftsbank-saarland");
if (
  hot.n !== 21 ||
  hot.e !== 31 ||
  small1.n !== 8 ||
  small1.e !== 8 ||
  small2.n !== 8 ||
  small2.e !== 9
)
  throw Error("Unexpected route counts");
type Route = ReturnType<typeof route>;
async function observe(page: Page) {
  return page.evaluate(() => {
    const p = window.atlasPicture!,
      scene = p.scene()!,
      f = p.frame()!;
    const hits = scene.lines
      .filter((l) => l.own)
      .map((l) => {
        const at = {
          x: (l.box.left + l.box.right) / 2,
          y: (l.box.top + l.box.bottom) / 2,
        };
        const hit = (q: { x: number; y: number }) => {
          const h = p.hit(q);
          return !!h && "line" in h && h.line.id === l.line.id;
        };
        return {
          id: l.line.id,
          raw: hit(at),
          rounded: hit({ x: Math.round(at.x), y: Math.round(at.y) }),
        };
      });
    const clean = (v: unknown) =>
      JSON.parse(
        JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x + "n" : x)),
      );
    return clean({
      screen: f.screen,
      camera: f.camera,
      zoom: p.zoom(),
      active: f.active,
      way: !!f.selection?.way,
      focus: scene.focus,
      scene,
      hits,
      own: f.open.filter((x) => x.own).map((x) => x.line.id),
    });
  });
}
async function actual(page: Page, variant: Variant, r: Route) {
  const urls = await appUrls;
  await page.setViewportSize({ width: 1264, height: 585 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(urls[variant === "old" ? 0 : 1]);
  await page.evaluate(() => document.fonts.ready);
  await choose(page, r.from);
  await show(page, "Vermögen");
  const quote = link(page, r.from, r.to);
  await expect(quote).toHaveCount(1);
  // Public keyboard activation of the accessibility target, not a bypassing
  // dispatchEvent or a forced pointer click on overlapping labels.
  await quote.focus();
  await settled(page);
  const openingStart = performance.now();
  await quote.press("Enter");
  await expect(wayResult(page)).toBeVisible();
  await settled(page);
  const openMs = performance.now() - openingStart;
  const opening = await observe(page);
  expect(opening.way).toBe(true);
  expect(opening.focus).toBe(r.source);
  const nearStart = performance.now();
  await zoom(page, "in");
  await settled(page);
  const nearMs = performance.now() - nearStart;
  const near = await observe(page);
  expect(near.way).toBe(true);
  expect(near.zoom).toBeGreaterThan(opening.zoom);
  return { variant, openMs, nearMs, opening, near };
}
const summary = (r: Awaited<ReturnType<typeof actual>>) => ({
  variant: r.variant,
  openMs: r.openMs,
  nearMs: r.nearMs,
  opening: {
    zoom: r.opening.zoom,
    screen: r.opening.screen,
    own: r.opening.own.length,
    hits: r.opening.hits.filter((h: { raw: boolean }) => h.raw).length,
  },
  near: {
    zoom: r.near.zoom,
    screen: r.near.screen,
    own: r.near.own.length,
    hits: r.near.hits.filter((h: { raw: boolean }) => h.raw).length,
  },
});
async function abba(page: Page, r: Route, round: number) {
  const rows = [];
  for (const variant of variants) rows.push(await actual(page, variant, r));
  for (const row of rows.slice(1)) {
    expect(
      row.opening,
      "same actual native opening frame " + r.source + "→" + r.target,
    ).toEqual(rows[0].opening);
    expect(
      row.near,
      "same actual native near frame " + r.source + "→" + r.target,
    ).toEqual(rows[0].near);
  }
  console.log(
    "ATLAS_WAY_APP_ABBA " +
      JSON.stringify({ round, route: r, rows: rows.map(summary) }),
  );
}
test.describe.configure({ mode: "serial" });
test("Heavy actual app opening and near ABBA 1 (same native runner)", async ({
  page,
}) => {
  await abba(page, hot, 1);
});
test("Heavy actual app opening and near ABBA 2 (same native runner)", async ({
  page,
}) => {
  await abba(page, hot, 2);
});
test("Smaller actual route without cache ABBA 1", async ({ page }) => {
  await abba(page, small1, 1);
});
test("Smaller passed actual route without cache ABBA 2", async ({ page }) => {
  await abba(page, small2, 1);
});
test("Exact canonical native way opening and near assertions on the same three routes", async ({
  page,
}) => {
  const bundles = await canonicalBundles;
  const values = [];
  for (let i = 0; i < 2; i++) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setContent("<!doctype html><div id=root></div>");
    for (const { path, text } of bundles[i].outputFiles)
      await (path.endsWith(".css")
        ? page.addStyleTag({ content: text })
        : page.addScriptTag({ content: text }));
    const routeResults = [];
    for (const r of [hot, small1, small2]) {
      const result = await page.evaluate(
        async ({ source, target, graphDigest }) => {
          const map = await window.openMap({
            width: 1264,
            height: 418,
            graphDigest,
          });
          return map.ways(
            [source],
            "assets",
            { foot: 79, sentence: 19 },
            { source, target },
          );
        },
        { source: r.source, target: r.target, graphDigest },
      );
      expect(result.count).toBe(1);
      routeResults.push(result);
    }
    values.push(routeResults);
  }
  for (let i = 0; i < values[0].length; i++) {
    const a = values[0][i],
      b = values[1][i];
    expect(b.found).toEqual(a.found);
    expect(b.timed.map((t) => [t.opening, t.closer])).toEqual(
      a.timed.map((t) => [t.opening, t.closer]),
    );
    console.log(
      "ATLAS_WAY_CANONICAL_AB " +
        JSON.stringify({
          route: [hot, small1, small2][i],
          old: {
            found: a.found,
            timing: a.timed.map((t) => ({ open: t.open, near: t.near })),
          },
          new: {
            found: b.found,
            timing: b.timed.map((t) => ({ open: t.open, near: t.near })),
          },
        }),
    );
  }
});
