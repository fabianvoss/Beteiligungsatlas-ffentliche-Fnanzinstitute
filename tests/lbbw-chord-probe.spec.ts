import {test,expect} from "@playwright/test";
import {observedUrl} from "./observed-url.ts";
import {openWay,settled} from "./controls.ts";
import {atlas} from "../src/model.ts";
import {sightNets} from "../src/holdings.tsx";
import {stepLines} from "../src/surroundings.ts";

for(const [view,sight] of [["assets","Vermögen"],["influence","Einfluss"]] as const){
 test("LBBW actual chord diagnostic "+view,async({page})=>{
  await page.setViewportSize({width:393,height:663});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(await observedUrl());
  await page.evaluate(()=>document.fonts.ready);
  await openWay(page,sight,"LBBW","MBG Baden-Württemberg");
  await settled(page);
  const exact=sightNets("lbbw",[])![view].net.lines.find(l=>l.source==="lbbw"&&l.target==="mbg-baden-wuerttemberg")!;
  expect(exact.steps).toBeDefined();
  const expected=stepLines(exact.steps!).map(l=>l.id);
  const before=await page.evaluate(()=>window.atlasPicture!.lbbwAudit());
  console.log("LBBW_ACTUAL_BEFORE "+JSON.stringify({view,before}));
  expect(before.route).toEqual(expected);
  expect(before.members).toHaveLength(9);
  expect(before.lineAudit).toHaveLength(14);
  if(!before.chords.length){
    console.log("LBBW_NO_CURRENT_CHORD "+view);
    return;
  }
  expect(before.chords).toEqual([{line:"step lbbw kgg-allgemein-baden-wuerttemberg",station:"kgg-gartenbau-baden-wuerttemberg"}]);
  const result=await page.evaluate(()=>window.atlasPicture!.lbbwShift());
  console.log("LBBW_PROSPECTIVE_SHIFT "+JSON.stringify({view,result}));
  expect(result.status).toBe("shifted");
  if(result.status!=="shifted")return;
  await settled(page);
  const after=await page.evaluate(()=>window.atlasPicture!.lbbwAudit());
  console.log("LBBW_PROSPECTIVE_AFTER "+JSON.stringify({view,after}));
  expect(after.camera).toEqual(before.camera);
  expect(after.route).toEqual(before.route);
  expect(after.chords).toEqual([]);
  expect(after.crossingPairs).toEqual(before.crossingPairs);
  expect(after.rim).toEqual([]);
  expect(after.overlapsOwn).toEqual([]);
  expect(after.short).toEqual([]);
  expect(after.textOverlap.filter(t=>!before.textOverlap.includes(t))).toEqual([]);
  expect(after.textChords.filter(t=>!before.textChords.includes(t))).toEqual([]);
  expect(after.members).toHaveLength(9);
  expect(after.lineAudit).toHaveLength(14);
  for(const n of before.members){
    const p=after.members.find(x=>x.id===n.id)!;
    expect(p.symbol&&!p.pale).toBe(true);
    expect(p.centerHit).toBe("institution:"+p.id);
    expect(p.y).toBeCloseTo(n.y,7);
    expect(p.x).toBeCloseTo(n.x+(n.id==="kgg-gartenbau-baden-wuerttemberg"?result.dx!:0),7);
    if(n.name)expect(p.name).toBe(true);
  }
  for(const l of before.lineAudit){
    const p=after.lineAudit.find(x=>x.id===l.id)!;
    expect(p.centerHit).toBe("line:"+l.id);
    if(l.figure)expect(p.figure).toBe(true);
    if(!p.figure)expect(p.bareInterval).toBeGreaterThanOrEqual(14);
  }
  // Recover every old name and figure by a real Picture gesture from a
  // visible exact opening target, not a direct camera position.
  const names=new Set<string>(),figures=new Set<string>();
  const collect=async()=>{const r=await page.evaluate(()=>window.atlasPicture!.lbbwNear());r.names.forEach(n=>names.add(n));r.figures.forEach(n=>figures.add(n));};
  await collect();
  const points=[...after.members.map(n=>({x:n.x,y:n.y})),...after.lineAudit.map(l=>({x:(l.box.left+l.box.right)/2,y:(l.box.top+l.box.bottom)/2}))];
  for(let i=0;i<points.length&&(names.size<9||figures.size<14);i++){
    await page.evaluate(()=>window.atlasPicture!.opening());
    await settled(page);
    const reset=await page.evaluate(()=>window.atlasPicture!.lbbwShift());
    expect(reset.status).toBe("shifted");
    await settled(page);
    const p=points[i];
    await page.evaluate(({p,screen})=>window.atlasPicture!.move(1e6,p,{x:screen.width/2,y:(screen.height-screen.foot)/2}),{p,screen:after.screen});
    await settled(page);
    await collect();
  }
  console.log("LBBW_PROSPECTIVE_NEAR "+JSON.stringify({view,names:[...names].sort(),figures:[...figures].sort(),expected}));
  expect([...names].sort()).toEqual(after.members.map(n=>n.id).sort());
  expect([...figures].sort()).toEqual(expected.slice().sort());
 });
}
