import { build } from "esbuild";
import { test } from "@playwright/test";
import type {} from "./all-nets.tsx";
import type {} from "./straubing-probe.ts";
const bundle = build({
  entryPoints: ["tests/straubing-probe.ts", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
test("Actual ordinary Straubing assets selected name attribution", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const r = await page.evaluate(async () => {
    const map = await window.openMap({ width: 393, height: 566 });
    const flaws = map.nets(["zv-sparkasse-niederbayern-mitte"], "assets");
    return { flaws, frame: window.straubingFrame!() };
  });
  console.log(
    "ATLAS_STRAUBING " +
      JSON.stringify({
        variant: process.env.ATLAS_STRAUBING_VARIANT,
        project: test.info().project.name,
        ...r,
      }),
  );
});
