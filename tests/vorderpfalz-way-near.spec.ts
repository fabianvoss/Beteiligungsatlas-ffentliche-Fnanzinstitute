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

test("Actual canonical Vorderpfalz two-center correction",async({page})=>{
  page.on("console",m=>{if(m.text().startsWith("VORDERPFALZ_PROSPECTIVE"))console.log(m.text());});
  const result=await page.evaluate(async(screen)=>(await window.openMap(screen)).vorderpfalzProbe("deutsche-rueck"),screen(page));
  expect("problems" in result).toBe(true);
  if(!("problems" in result))throw Error("No prospective");
  expect(result.strongerProblems).toEqual(["lost-name:sv-sachsen-allgemeine"]);
  expect(result.problems).toEqual([]);
  expect(result.nearNames).toHaveLength(15);
  expect(result.nearFigures).toHaveLength(19);
});
test("Canonical S-Markt exact same-zoom pan and restoration",async({page})=>{
  const result=await page.evaluate(async(screen)=>(await window.openMap(screen)).vorderpfalzProbe("s-markt-mehrwert"),screen(page));
  if(!("nearProof" in result))throw Error("No case-specific proof");
  const p=result.nearProof;
  console.log("VORDERPFALZ_NEAR_RESTORE "+JSON.stringify(p));
  expect(result.memberCount).toBe(18);
  expect(result.ordered).toHaveLength(22);
  expect(result.opening.members.every(n=>n.symbol&&!n.pale&&n.hit==="institution:"+n.id)).toBe(true);
  expect(result.opening.lineAudit.every(l=>l.hit==="line:"+l.id)).toBe(true);
  expect(result.opening.flaws).toEqual([]);
  expect(result.opening.members.find(n=>n.id===result.id)?.name).toBeTruthy();
  expect(result.opening.members.find(n=>n.id===result.target)?.name).toBeTruthy();
  expect(result.near.missingName).toBeNull();
  expect(p.planned).toBe(3);
  expect(p.measuredAboveTop).toBeLessThan(0);
  expect(p.exactSameZoom).toBe(true);
  expect(p.centeredName).toEqual(p.full);
  expect(p.trueHit).toBe("institution:sv-sachsen-allgemeine");
  expect(p.centeredFlaws).toEqual([]);
  expect(p.incident).toHaveLength(2);
  for(const l of p.incident){
    expect(l.centered?.figure).toBe(true);
    expect(l.centered?.hit).toBe("line:"+l.id);
    expect(l.centered?.box.text).toBe(l.original?.box.text);
  }
  expect(p.restored).toBe(true);
});