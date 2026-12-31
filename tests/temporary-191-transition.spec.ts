// Isolated diagnostic to observe automatic release, not substitute a frame.
import { build } from "esbuild";
import { test, expect } from "@playwright/test";
import { atlas } from "../src/model.ts";
import type {} from "./temporary-191-transition.ts";

test("Helaba: tatsächliches Lösen und sichtbare Sterne im Übergang", async ({page},info)=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setContent("<!doctype html><div></div>");
  const built=await build({entryPoints:["tests/temporary-191-transition.ts","src/style.css"],bundle:true,write:false,outdir:"unused",loader:{".woff2":"dataurl"},define:{"process.env.NODE_ENV":'"production"'}});
  for(const {path,text} of built.outputFiles)
    await (path.endsWith(".css")?page.addStyleTag({content:text}):page.addScriptTag({content:text}));
  expect(atlas.graph.institutions.length).toBe(2197);
  const size=info.project.name==="Desktop"?[1264,418]:[393,566];
  const result=await page.evaluate(([w,h])=>window.temporary191Transition(w,h),size);
  await info.attach("Native held/released frame and paint", {body:JSON.stringify(result,null,2),contentType:"application/json"});
  expect(result.anchor,"actual nonmember hit away from Helaba").not.toBeNull();
  expect(result.events).toContain(null);
  const before=result.steps.find(s=>s.step==="out 1.1")!;
  const after=result.steps.find(s=>s.step.startsWith("in ")&&!s.active)!;
  expect(before.active).toBe(true);
  expect(after,"real automatic release").toBeDefined();
  expect(before.zoom).toBeCloseTo(1.1,5);
  expect(after.morph).toBe(0);
  // Both frames lie in the same sky. Relative projected center coordinates
  // must be continuous; translation from the real camera gesture is allowed.
  const matching=before.samples.flatMap(a=>{const b=after.samples.find(b=>b.id===a.id);return b?[[a,b] as const]:[];});
  expect(matching.filter(([a])=>a.related).length).toBeGreaterThan(0);
  const normal=matching.filter(([a])=>!a.related);
  expect(normal.length).toBeGreaterThan(10);
  const [a0,b0]=normal[0], ratio=after.zoom/before.zoom;
  const max=Math.max(...matching.map(([a,b])=>Math.hypot((b.x-b0.x)-(a.x-a0.x)*ratio,(b.y-b0.y)-(a.y-a0.y)*ratio)));
  const painted=normal.filter(([a,b])=>a.paint.some(p=>p.diameter>0)&&b.paint.some(p=>p.diameter>0));
  const named=matching.filter(([a])=>a.name);
  const nameChanges=named.filter(([,b])=>!b.name).map(([a])=>a.id);
  const sizeChanges=normal.map(([a,b])=>({id:a.id,before:a.modelSize,after:b.modelSize,paintBefore:a.paint,paintAfter:b.paint})).filter(x=>x.before!==x.after||JSON.stringify(x.paintBefore)!==JSON.stringify(x.paintAfter));
  // Same-zoom before/after comparison records changes even when earlier
  // outgoing frame was mostly stars. No name is required under real shortage.
  const heldHigh=result.steps.find(s=>s.step==="out 1.6")!;
  const releasedHigh=result.steps.find(s=>s.step==="in 1.6")!;
  const highChanges=heldHigh.samples.flatMap(a=>{
    const b=releasedHigh.samples.find(b=>b.id===a.id);
    return b?[{id:a.id,related:a.related,before:{size:a.modelSize,name:a.name,paint:a.paint},after:{size:b.modelSize,name:b.name,paint:b.paint}}]:[];
  });
  const note={max,ratio,matching:matching.length,ordinary:normal.length,painted:painted.length,related:matching.filter(([a])=>a.related).length,nameChanges,sizeChanges,highChanges};
  await info.attach("Measured continuity and raw changes",{body:JSON.stringify(note,null,2),contentType:"application/json"});
  console.log("TRANSITION",JSON.stringify({...note,sizeChanges:note.sizeChanges.length,highChanges:note.highChanges.length}));
  expect(max).toBeLessThan(.01);
  expect(painted.length).toBeGreaterThan(10);
});
