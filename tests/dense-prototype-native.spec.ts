import { build } from "esbuild";
import { expect,test } from "@playwright/test";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve,basename} from "node:path";
import {atlas} from "../src/model.ts";
import {hintHeight} from "../src/frame.ts";
import {stepLines} from "../src/surroundings.ts";

const digest=createHash("sha256").update(JSON.stringify(atlas.graph,(_,v)=>typeof v==="bigint"?v+"n":v)).digest("hex");
if(digest!=="0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe"||atlas.graph.institutions.length!==2197||atlas.graph.relationships.length!==3350) throw Error("wrong immutable graph");
const variants: Record<string,string>=JSON.parse(readFileSync("tests/dense-prototype-variants.json","utf8"));
const expected: Record<string,string>={"way-layout.ts":"2e28841f58612624cc7bb3d4afea3ea804f9f783","selection.ts":"b94c4a16f6b63e8432ab43e61a3d46df09e95ef1","picture.ts":"015b894a494027e723fbe32cc6da596ae31a67a8","texts.ts":"6fff84d121c33ac4e9faf25f152eb5b0d7272be1"};
for(const [file,sha] of Object.entries(expected)){
 const src=readFileSync("src/"+file);if(createHash("sha1").update("blob "+src.length+"\0").update(src).digest("hex")!==sha)throw Error("wrong exact base "+file);
}
const bundle=build({entryPoints:["tests/dense-prototype-map.tsx","src/style.css"],bundle:true,write:false,outdir:"unused",loader:{".woff2":"dataurl"},define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"isolated-dense-profile",setup(b){b.onLoad({filter:/\.ts$/},args=>{const name=basename(args.path);if(args.path===resolve("src",name)&&variants[name])return{contents:variants[name],loader:"ts",resolveDir:resolve("src")};});}}]});
test("Germersheim actual iPhone whole way one fixed compact profile",async({page},info)=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.setContent("<!doctype html><div id=root></div>");
 for(const {path,text} of (await bundle).outputFiles) await(path.endsWith(".css")?page.addStyleTag({content:text}):page.addScriptTag({content:text}));
 const focus="landkreis-germersheim",destination="oev-online-dienste";
 const stake=atlas.assetsNet(focus).stakes.find(s=>s.target===destination)!;
 const steps=stake.steps.map(({id,from,to})=>({id,from,to}));
 const members=[...new Set(steps.flatMap(s=>[s.from,s.to]))];
 expect(members).toHaveLength(21);expect(steps).toHaveLength(31);
 const rendered=stepLines(stake.steps);
 expect(rendered).toHaveLength(31);
 expect(new Set(steps.map(s=>s.id)).size).toBe(31);
 expect(new Set(rendered.map(s=>s.id)).size).toBe(31);
 expect(rendered.map(s=>[s.source,s.target])).toEqual(steps.map(s=>[s.from,s.to]));
 const manifestMapping=steps.map((s,i)=>({raw:s.id,rendered:rendered[i].id,from:s.from,to:s.to}));
 console.log("DENSE_BIJECTIVE_STEP_MAPPING "+JSON.stringify(manifestMapping));
 // Exact prior representative iPhone geometry (83c63032…).
 const screen={width:393,height:538,graphDigest:digest},foot=103;
 const started=Date.now();
 const baseline=await page.evaluate(async({screen,focus,destination,foot})=>{const w=window as any;return (await w.openDensePrototype(screen)).denseWayStarProbe(focus,destination,foot,true)},{screen,focus,destination,foot});
 console.log("DENSE_BASELINE "+JSON.stringify({screen:baseline.screen,hintHeight,z:baseline.opening.z,stations:baseline.opening.members,lines:baseline.opening.lineAudit,errors:baseline.opening.errors,crossings:baseline.opening.crossings,ms:Date.now()-started}));
 expect(baseline.ordered).toEqual(rendered.map(s=>s.id));
 const exactFigures=baseline.opening.lineAudit.filter((l:any)=>l.figure&&l.value&&l.hits.every((h:string)=>h==="line:"+l.id));
 const protectedPairs=manifestMapping.filter(s=>exactFigures.some((l:any)=>l.id===s.rendered)).map(s=>s.from+"/"+s.to);
 const profile={focus,destination,members,hint:hintHeight,protectedPairs};
 const at=Date.now();
 const proof=await page.evaluate(async({screen,profile,foot})=>{const w=window as any;w.__denseProfile=profile;return (await w.openDensePrototype(screen)).denseWayStarProbe(profile.focus,profile.destination,foot,false)},{screen,profile,foot});
 const outcome={proof,profile,oldCrossings:baseline.opening.crossings,ms:Date.now()-at};
 console.log("DENSE_PROFILE "+JSON.stringify(outcome));
 await info.attach("dense-profile", {body:JSON.stringify({baseline,...outcome}),contentType:"application/json"});
 expect.soft(proof.ordered).toEqual(rendered.map(s=>s.id));
 expect.soft(proof.measurement.area).toEqual({width:393,height:538-foot-hintHeight,down:true});
 expect.soft(proof.opening.errors).toEqual([]);
 expect.soft(proof.opening.crossings).toBeLessThanOrEqual(baseline.opening.crossings);
 expect.soft(proof.nearNames?.sort()).toEqual([...members].sort());
 expect.soft(proof.nearFigures?.sort()).toEqual([...proof.numericIds].sort());
 expect.soft(proof.stable).toBe(true);
});
