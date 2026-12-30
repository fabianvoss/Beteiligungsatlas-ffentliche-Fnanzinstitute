import { build } from "esbuild";
import { test, expect } from "@playwright/test";
import type {} from "./all-nets.tsx";
import type {} from "./straubing-candidate-probe.ts";
const bundle = build({
  entryPoints: ["tests/straubing-candidate-probe.ts", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
test("Actual native ordinary Straubing selected-name prospective frame with every visible row preserved", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  const result = await page.evaluate(async () => {
    const map = await window.openMap({ width: 393, height: 566 });
    const flaws = map.nets(["zv-sparkasse-niederbayern-mitte"], "assets");
    return { flaws, proof: window.straubingCandidate!() };
  });
  console.log(
    "ATLAS_STRAUBING_CANDIDATE " +
      JSON.stringify({ project: test.info().project.name, ...result }),
  );
  expect(result.flaws).toEqual([
    "Zweckverband Sparkasse Straubing-Bogen-Dingolfing-Landau, assets: ohne eigenen Namen",
  ]);
  const final = result.proof.finalProof as { ok?: boolean } | undefined;
  expect(
    final?.ok,
    "No tested candidate may lose a prior visible percentage/status row, drawn center/stroke, or exact hit",
  ).toBe(true);
});
