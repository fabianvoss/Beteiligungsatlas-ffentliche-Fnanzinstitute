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


for(const [id,target,missing] of [["landkreis-germersheim","union-reiseversicherung","bsoe"],["zv-sparkasse-vorderpfalz","s-markt-mehrwert","sv-sachsen-allgemeine"]] as const){
  test("Actual canonical proof-based near recovery "+target,async({page})=>{
    const args={id,target,screen:screen(page)};
    const baseline=await page.evaluate(async({id,target,screen})=>(await window.openMap(screen)).ways([id],"assets",{foot:79,sentence:19},{source:id,target,prove:false}),args);
    const recovered=await page.evaluate(async({id,target,screen})=>(await window.openMap(screen)).ways([id],"assets",{foot:79,sentence:19},{source:id,target}),args);
    console.log("WAY_NEAR_CANONICAL "+JSON.stringify({id,target,missing,baseline,recovered}));
    expect(baseline.count).toBe(1);
    expect(baseline.found).toHaveLength(1);
    expect(baseline.found[0]).toContain("nah:");
    expect(recovered.count).toBe(1);
    expect(recovered.nearProofs).toHaveLength(1);
    expect(recovered.nearProofs[0]).toMatchObject({member:missing,restored:true,reason:"actual same-zoom full name and incident values"});
    expect(recovered.found).toEqual([]);
  });
}