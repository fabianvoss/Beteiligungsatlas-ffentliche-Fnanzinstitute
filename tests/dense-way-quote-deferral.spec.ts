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

for(const [id,positive] of [["sparkasse-vorderpfalz",true],["zv-sparkasse-vorderpfalz",false]] as const) {
 test("Destination-specific dense quote acceptance "+id,async({page})=>{
  const target="oev-online-dienste";
  const expectedSteps=atlas.assetsNet(id).stakes.find(s=>s.source===id&&s.target===target)!.steps.map(({from,to,id})=>({from,to,id}));
  const proof=await page.evaluate(async({id,target,screen,expectedSteps})=>(await window.openMap(screen)).denseWayPhysicalRegression(id,target,expectedSteps),{id,target,screen:screen(page),expectedSteps});
  console.log("QUOTE_DEFERRAL_NATIVE "+JSON.stringify(proof));
  expect(proof.stable).toBe(true);
  expect(proof.oldTargetLoss).toEqual([]);
  expect(proof.nearFigures).toEqual(proof.ordered);
  expect(proof.nearNames).toHaveLength(positive?19:20);
  if(positive){
   expect(proof.opening.errors).toEqual(["exact figure:step provinzial-rheinland-holding provinzial-holding","exact figure:step sv-holding-stuttgart sv-leben","exact figure:step bsoe sv-holding-dresden","exact figure:step provinzial-holding provinzial-next","exact figure:step bayern-versicherung-leben bsoe"]);
   expect(proof.quoteDeferralAccepted).toBe(true);
   expect(proof.deferredQuotes.map(({id,value})=>({id,value}))).toEqual([{"id":"step provinzial-rheinland-holding provinzial-holding","value":"44,50 %"},{"id":"step sv-holding-stuttgart sv-leben","value":"99,99 %"},{"id":"step bsoe sv-holding-dresden","value":"49,00 %"},{"id":"step provinzial-holding provinzial-next","value":"100,00 %"},{"id":"step bayern-versicherung-leben bsoe","value":"45,00 %"}]);
   expect(proof.unresolvedOpeningErrors).toEqual([]);
  }else{
   expect(proof.opening.errors).toEqual(["exact figure:step vbg vkb","exact figure:step sv-gebaeude oev-online-dienste","foreign station on step sv-gebaeude oev-online-dienste:provinzial-versicherung","exact figure:step sv-holding-stuttgart sv-leben","exact figure:step provinzial-versicherung oev-online-dienste","exact figure:step sv-holding-stuttgart bsoe","foreign station on step provinzial-holding provinzial-next:sv-gebaeude","exact figure:step bayern-versicherung-leben bsoe"]);
   expect(proof.quoteDeferralAccepted).toBe(false);
   expect(proof.deferredQuotes).toEqual([]);
   expect(proof.unresolvedOpeningErrors).toEqual(proof.opening.errors);
  }
 });
}
