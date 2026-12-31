import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { choose, settled } from "../../../tests/controls.ts";
import "./stock.ts";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
const html = await readFile("dist/index.html", "utf8");
const out = await build({
  entryPoints: ["src/app.tsx"],
  bundle: true,
  minify: true,
  write: false,
  target: "es2022",
  format: "iife",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "probe",
      setup(b) {
        b.onLoad({ filter: /\/(picture|selection)\.ts$/ }, async ({ path }) => {
          let contents = await readFile(path, "utf8");
          for (const [key, call] of Object.entries({
            build: "this.nets.around",
            surround: "surroundingNet",
            sky: "this.skies.for",
            paint: "this.painter.paint",
            compose: "this.compose",
            scene: "sceneOf",
          })) {
            let pos = 0;
            while ((pos = contents.indexOf(call + "(", pos)) >= 0) {
              let end = pos + call.length,
                depth = 0;
              do {
                if (contents[end] === "(") depth++;
                if (contents[end] === ")") depth--;
                end++;
              } while (depth);
              const replacement =
                'window.probe("' +
                key +
                '",()=>' +
                contents.slice(pos, end) +
                ")";
              contents =
                contents.slice(0, pos) + replacement + contents.slice(end);
              pos += replacement.length;
            }
          }
          return { contents, loader: "ts" };
        });
      },
    },
  ],
});
const script = out.outputFiles[0].text;
const file = join(await mkdtemp(join(tmpdir(), "svbw-")), "probe.html");
await writeFile(
  file,
  html.replace(
    /<script>[^]*<\/script>/,
    () => "<script>" + script + "</script>",
  ),
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 393, height: 663 },
    hasTouch: true,
    locale: "de-DE",
    offline: true,
  });
  await page.addInitScript(() => {
    window.probe = (key, fn) => {
      const t = performance.now(),
        result = fn(),
        ms = performance.now() - t;
      if (window.timings) (window.timings[key] ??= []).push(ms);
      if (key === "scene") window.lastScene = result;
      return result;
    };
  });
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.fonts.ready);
  await settled(page);
  await page.evaluate(() => {
    window.timings = {};
    window.start = performance.now();
  });
  await choose(page, "SVBW");
  const r = await page.evaluate(() => ({
    elapsed: performance.now() - window.start,
    timings: window.timings,
    focus: window.lastScene.focus,
    scene: JSON.stringify(window.lastScene, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  }));
  if (r.focus !== "svbw" || !r.timings.surround || !r.timings.scene)
    throw Error(JSON.stringify(r.timings));
  const { scene, ...rest } = r;
  console.log(
    JSON.stringify({
      ...rest,
      sceneHash: createHash("sha256").update(scene).digest("hex"),
    }),
  );
} finally {
  await browser.close();
}
