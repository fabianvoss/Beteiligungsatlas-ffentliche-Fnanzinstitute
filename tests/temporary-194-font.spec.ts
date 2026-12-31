import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { settled, zoom } from "./controls.ts";
import type {} from "./temporary-194-font-observer.ts";

type Mode = "never" | "reject" | undefined;
async function bundle(baseline: boolean) {
  const old = await readFile(process.env.ATLAS_OLD_APP!, "utf8");
  const dir = await mkdtemp(join(tmpdir(), "atlas-font-perf-"));
  const { outputFiles } = await build({
    entryPoints: ["tests/temporary-194-font-entry.ts", "src/style.css"],
    outdir: dir,
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    target: "es2022",
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: baseline
      ? [
          {
            name: "exact-old-app",
            setup(b) {
              b.onLoad({ filter: /app\.tsx$/ }, (args) =>
                args.path === resolve("src/app.tsx")
                  ? { contents: old, loader: "tsx", resolveDir: resolve("src") }
                  : undefined,
              );
            },
          },
        ]
      : [],
  });
  const text = (suffix: string) =>
    outputFiles.find((f) => f.path.endsWith(suffix))!.text;
  const file = join(dir, "index.html");
  await writeFile(
    file,
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Beteiligungsatlas</title><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
  );
  return pathToFileURL(file).href;
}
async function run(page: Page, url: string, mode?: Mode) {
  if (mode)
    await page.addInitScript((mode) => {
      window.fontMode = mode;
    }, mode);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  const capture = async (start: number) => {
    await page.waitForFunction(() => window.perfReady?.());
    await settled(page);
    const wallMs = Date.now() - start;
    const { geometry, ...actual } = await page.evaluate(() =>
      window.perfSnapshot(),
    );
    return {
      wallMs,
      ...actual,
      geometry: createHash("sha256").update(geometry).digest("hex"),
    };
  };
  let start = Date.now();
  await page.goto(url);
  if (!mode)
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
  const open = await capture(start);
  start = Date.now();
  await zoom(page, "in");
  return { open, zoom: await capture(start) };
}

test("Native cold open A/B: one final-font layout and exact same map", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const baselineUrl = await bundle(true),
    candidateUrl = await bundle(false);
  const baselinePage = await browser.newPage(),
    candidatePage = await browser.newPage();
  const baseline = await run(baselinePage, baselineUrl);
  const candidate = await run(candidatePage, candidateUrl);
  await baselinePage.close();
  await candidatePage.close();
  await info.attach("font-startup-ab", {
    body: JSON.stringify({ baseline, candidate }),
    contentType: "application/json",
  });
  console.log("FONT_AB", JSON.stringify({ baseline, candidate }));
  expect(candidate.open.geometry).toBe(baseline.open.geometry);
  expect(candidate.zoom.geometry).toBe(baseline.zoom.geometry);
  expect(candidate.zoom.zoom).toBeGreaterThan(1.05);
  expect(
    candidate.open.events.filter((e) => e.kind === "open/growing"),
  ).toHaveLength(1);
  expect(
    candidate.open.events.filter((e) => e.kind === "for" && !e.reused),
  ).toHaveLength(1);
  expect(candidate.open.events.find((e) => e.kind === "for")?.fonts).toEqual({
    name: true,
    figure: true,
  });
  expect(
    candidate.zoom.events.filter((e) => e.kind === "open/growing"),
  ).toHaveLength(0);
  expect(
    candidate.open.startup.shell! - candidate.open.startup.started,
  ).toBeLessThan(500);
});

test("Native font rejection or hanging load never blocks usable app", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const url = await bundle(false),
    records = [];
  for (const mode of ["reject", "never"] as const) {
    const page = await browser.newPage();
    const record = await run(page, url, mode);
    await page.close();
    records.push({ mode, record });
    expect(
      record.open.startup.shell! - record.open.startup.started,
    ).toBeLessThan(1000);
    expect(record.open.zoom).toBeCloseTo(1, 8);
    expect(record.zoom.zoom).toBeGreaterThan(1.05);
  }
  await info.attach("font-startup-fallback", {
    body: JSON.stringify(records),
    contentType: "application/json",
  });
  console.log("FONT_FALLBACK", JSON.stringify(records));
});
