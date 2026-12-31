import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { settled, zoom } from "./controls.ts";
import type {} from "./resize-performance-observer.ts";

test("Native exact-fit cache A/B: same geometry, no repeated growth", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const old = await readFile(process.env.ATLAS_OLD_OPEN_SKY!, "utf8");
  type Record = Omit<ReturnType<typeof window.perfSnapshot>, "geometry"> & {
    kind: string;
    wallMs: number;
    geometry: string;
  };
  async function run(baseline: boolean) {
    const dir = await mkdtemp(join(tmpdir(), "atlas-resize-perf-"));
    const { outputFiles } = await build({
      entryPoints: ["tests/resize-performance-entry.ts", "src/style.css"],
      outdir: dir,
      bundle: true,
      write: false,
      format: "iife",
      target: "es2022",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: baseline
        ? [
            {
              name: "exact-old-open-sky",
              setup(b) {
                b.onLoad({ filter: /open-sky\.ts$/ }, (args) =>
                  args.path === resolve("src/open-sky.ts")
                    ? {
                        contents: old,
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
    const text = (suffix: string) =>
      outputFiles.find((f) => f.path.endsWith(suffix))!.text;
    const file = join(dir, "index.html");
    await writeFile(
      file,
      `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Atlas performance</title><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 720 });
    const records: Record[] = [];
    const stamp = async (kind: string, start: number) => {
      await page.waitForFunction(() => window.perfReady?.());
      await settled(page);
      const wallMs = Date.now() - start;
      const { geometry, ...actual } = await page.evaluate(() =>
        window.perfSnapshot(),
      );
      records.push({
        kind,
        wallMs,
        ...actual,
        geometry: createHash("sha256").update(geometry).digest("hex"),
      });
    };
    let start = Date.now();
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await stamp("cold-open", start);
    start = Date.now();
    await zoom(page, "in");
    await stamp("zoom", start);
    for (const height of [700, 680, 720, 700, 680, 720]) {
      start = Date.now();
      await page.setViewportSize({ width: 1280, height });
      await stamp("height-" + height, start);
    }
    return records;
  }
  const baseline = await run(true),
    candidate = await run(false);
  await info.attach("resize-cache-ab", {
    body: JSON.stringify({ baseline, candidate }),
    contentType: "application/json",
  });
  console.log("RESIZE_CACHE_AB", JSON.stringify({ baseline, candidate }));
  const comparable = (records: Record[]) =>
    records.map(({ wallMs, events, ...r }) => r);
  expect(comparable(candidate)).toEqual(comparable(baseline));
  for (const records of [baseline, candidate]) {
    expect(records.map((r) => r.screen.height)).toEqual([
      553, 553, 533, 513, 553, 533, 513, 553,
    ]);
    expect(
      records
        .slice(2)
        .every(
          (r) =>
            r.events.some((e) => e.kind === "resize") &&
            r.events.some((e) => e.kind === "for"),
        ),
    ).toBe(true);
    expect(records[0].zoom).toBeCloseTo(1, 8);
    expect(records[1].zoom).toBeGreaterThan(1);
    expect(records.every((r) => !r.active)).toBe(true);
  }
  const opened = (records: Record[]) =>
    records
      .slice(2)
      .map((r) => r.events.filter((e) => e.kind === "open/growing").length);
  expect(opened(baseline)).toEqual([1, 1, 1, 1, 1, 1]);
  expect(opened(candidate)).toEqual([1, 1, 0, 0, 0, 0]);
});
