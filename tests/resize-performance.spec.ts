import { build } from "esbuild";
import { expect,test } from "@playwright/test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { settled,zoom } from "./controls.ts";
import type {} from "./resize-performance-observer.ts";

test("Native cold open, zoom and repeated Desktop height changes",async({page},info)=>{
 test.setTimeout(90000);
 const dir=await mkdtemp(join(tmpdir(),"atlas-resize-perf-"));
 const {outputFiles}=await build({entryPoints:["tests/resize-performance-entry.ts","src/style.css"],outdir:dir,bundle:true,write:false,format:"iife",target:"es2022",loader:{".woff2":"dataurl"},define:{"process.env.NODE_ENV":'"production"'}});
 const text=(suffix:string)=>outputFiles.find(f=>f.path.endsWith(suffix))!.text;
 const file=join(dir,"index.html");
 await writeFile(file,`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Atlas performance</title><style>${text(".css")}</style></head><body><div id="root"></div><script>${text(".js")}</script></body></html>`);
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.setViewportSize({width:1280,height:720});
 const records: ({kind:string;wallMs:number}&ReturnType<typeof window.perfSnapshot>)[]=[];
 const stamp=async(kind:string,start:number)=>{
   await page.waitForFunction(()=>window.perfReady?.());
   await settled(page);
   records.push({kind,wallMs:Date.now()-start,...await page.evaluate(()=>window.perfSnapshot())});
 };
 let start=Date.now();
 await page.goto(pathToFileURL(file).href);
 await page.evaluate(async()=>{await document.fonts.ready});
 await stamp("cold-open",start);
 start=Date.now();
 await zoom(page,"in");await stamp("zoom",start);
 for(const height of [700,680,720,700,680,720]){
  start=Date.now();
  await page.setViewportSize({width:1280,height});
  await stamp("height-"+height,start);
 }
 const opening=records[0],zoomed=records[1],final=records.at(-1)!;
 await info.attach("resize-performance",{body:JSON.stringify(records),contentType:"application/json"});
 console.log("RESIZE_PERFORMANCE",JSON.stringify(records));
 expect(opening.active).toBe(false);
 expect(opening.zoom).toBeCloseTo(1,8);
 expect(zoomed.zoom).toBeGreaterThan(opening.zoom);
 expect(records.slice(2).every(r=>!r.active)).toBe(true);
 expect(final.screen).toEqual(zoomed.screen);
 expect(final.fit).toBe(zoomed.fit);
 expect(final.zoom).toBeCloseTo(zoomed.zoom,8);
 expect(final.places.map(p=>p.world)).toEqual(zoomed.places.map(p=>p.world));
});
