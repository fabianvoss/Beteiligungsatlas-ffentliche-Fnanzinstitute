import { build } from "esbuild";
import { createHash } from "node:crypto";
import { atlas } from "../src/model.ts";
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

test("Kulmbach: canonical opening checks plus mandatory live ordinary near-name proof", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
  page.on("console", (msg) => {
    if (msg.text().startsWith("ATLAS_KULMBACH_CANONICAL_PROOF "))
      console.log(msg.text());
  });
  const graphDigest = createHash("sha256")
    .update(
      JSON.stringify(atlas.graph, (_, v) =>
        typeof v === "bigint" ? v + "n" : v,
      ),
    )
    .digest("hex");
  const wrongDigest = await page.evaluate(async () => {
    const map = await window.openMap({
      width: 1264,
      height: 418,
      graphDigest: "not-the-tested-stock",
    });
    return map.nets(["zv-sparkasse-kulmbach-kronach"], "assets");
  });
  expect(wrongDigest).toEqual([
    "Zweckverband Sparkasse Kulmbach-Kronach-Ludwigsstadt mit Märkten Thurnau, Wirsberg und Marktschorgast, assets: ohne eigenen Namen",
  ]);
  const flaws = await page.evaluate(async (graphDigest) => {
    const map = await window.openMap({ width: 1264, height: 418, graphDigest });
    return map.nets(["zv-sparkasse-kulmbach-kronach"], "assets");
  }, graphDigest);
  console.log(
    "ATLAS_KULMBACH_CANONICAL " +
      JSON.stringify({
        project: test.info().project.name,
        graphDigest,
        wrongDigest,
        flaws,
      }),
  );
  expect(flaws).toEqual([]);
});
