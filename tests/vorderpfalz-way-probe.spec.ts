import { build } from "esbuild";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type { Part, View } from "./all-nets.tsx";
import { phone } from "./controls.ts";
import { closeUpZoomLimit, stressCount } from "./graphs.ts";
import { sampleWayIds, waySurvey } from "./stock.ts";

test.describe.configure({ mode: "parallel" });

const bundle = build({
  entryPoints: ["tests/all-nets.tsx", "src/style.css"],
  bundle: true,
  write: false,
  outdir: "unused",
  loader: { ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent("<!doctype html><div id=root></div>");
  for (const { path, text } of (await bundle).outputFiles)
    await (path.endsWith(".css")
      ? page.addStyleTag({ content: text })
      : page.addScriptTag({ content: text }));
});

/** The room the map has in the browser on the owner's phone and laptop. */
const graphDigest = createHash("sha256")
  .update(
    JSON.stringify(atlas.graph, (_, v) =>
      typeof v === "bigint" ? v + "n" : v,
    ),
  )
  .digest("hex");
const screen = (page: Page) => ({
  ...(phone(page) ? { width: 393, height: 566 } : { width: 1264, height: 418 }),
  graphDigest,
});

for(const [target,stationCount,lineCount] of [["deutsche-rueck",15,19],["s-markt-mehrwert",18,22]] as const) test("Actual canonical Vorderpfalz "+target,async({page})=>{
  const result=await page.evaluate(async({target,screen})=>(await window.openMap(screen)).vorderpfalzProbe(target),{target,screen:screen(page)});
  console.log("VORDERPFALZ_ACTUAL "+JSON.stringify(result));
  expect(result.memberCount).toBe(stationCount);
  expect(result.ordered).toHaveLength(lineCount);
  expect(result.opening.members).toHaveLength(stationCount);
  expect(result.opening.lineAudit).toHaveLength(lineCount);
});