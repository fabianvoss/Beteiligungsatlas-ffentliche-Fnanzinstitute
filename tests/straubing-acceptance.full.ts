import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import type {} from "./all-nets.tsx";

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});

test("Straubing: canonical opening checks plus mandatory live ordinary near-name proof", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const flaws = await page.evaluate(async () => {
    const map = await window.openMap({ width: 393, height: 566 });
    return map.nets(["zv-sparkasse-niederbayern-mitte"], "assets");
  });
  console.log(
    "ATLAS_STRAUBING_CANONICAL " +
      JSON.stringify({ project: test.info().project.name, flaws }),
  );
  expect(flaws).toEqual([]);
});
