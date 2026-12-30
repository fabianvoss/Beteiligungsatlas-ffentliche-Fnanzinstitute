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

/**
 * Deals out every so many-th institution to tests of about so many each. With
 * more institutions there are more tests, and none of them takes much longer.
 */
function split(
  every: number,
  each: number,
  length = atlas.graph.institutions.length,
): Part[] {
  const parts = Math.ceil(length / every / each);
  return Array.from({ length: parts }, (_, part) => ({ every, parts, part }));
}

const idsOf = ({ every, parts, part }: Part) =>
  atlas.graph.institutions
    .filter((_, i) => i % (every * parts) === every * part)
    .map((n) => n.id);
const surveyed = waySurvey(atlas);
const canSwitch = (id: string) => surveyed(id).canSwitch;
const waysOf = (id: string, view: "assets" | "influence") => surveyed(id)[view];
/** Exact original Vermögen, Teil 1, only scheduling partition changed. */
const titlePart = Number(process.env.ATLAS_WAY_PART);
if(!Number.isInteger(titlePart)||titlePart<2||titlePart>7) throw Error('Exact requested original part 2–7 required');
const part = split(1, 25)[titlePart-1];
const original = idsOf(part);
const originalCount=original.reduce((sum,id)=>sum+waysOf(id,"assets"),0);
if(!original.length||!originalCount)throw Error("Nonempty original exact part required");
const result = {foot:79,sentence:19};
const wanted = "0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe";
if(graphDigest!==wanted) throw Error("Exact immutable graph required");
test("Exact original whole path manifest", async ({ page }) => {
  expect(test.info().project.name).toBe("Desktop");
  const {ids,routes} = await page.evaluate(async ([size, part])=>{
    const map=await window.openMap(size);
    const ids=map.some(part);
    return {ids,routes:map.wayManifest(ids,"assets")};
  },[screen(page),part] as const);
  expect(ids).toEqual(original);
  expect(routes).toHaveLength(originalCount);
  expect(routes.map(r=>JSON.stringify(r)).length).toBe(new Set(routes.map(r=>JSON.stringify(r))).size);
  console.log("ATLAS_WAY_PILOT_IDS "+JSON.stringify(ids));
  for(const id of ids) console.log("ATLAS_WAY_PILOT_MANIFEST "+JSON.stringify({id,routes:routes.filter(r=>r.focus===id)}));
});
for(const [index,id] of original.entries()) test(`Original Vermögen Teil${titlePart} focus ${index+1}/${original.length} ${id}`, async ({page})=>{
  const start=Date.now();
  const {expected, count, found, routes, timings} = await page.evaluate(async ([size,part,index,result])=>{
    const map=await window.openMap(size);
    const ids=map.some(part).slice(index,index+1);
    const expected=map.wayManifest(ids,"assets");
    return { expected,...map.ways(ids,"assets",result) };
  },[screen(page),part,index,result] as const);
  console.log("ATLAS_WAY_PILOT_FOCUS "+JSON.stringify({titlePart,index,id,count,found,routes,timings,elapsedMs:Date.now()-start}));
  expect(count).toBe(waysOf(id,"assets"));
  expect(routes).toEqual(expected);
  expect(timings).toHaveLength(count);
  expect(found).toEqual([]);
});
