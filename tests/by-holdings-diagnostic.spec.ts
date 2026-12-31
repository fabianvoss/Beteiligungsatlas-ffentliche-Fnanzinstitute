import {test,expect} from "@playwright/test";
import {choose,show,settled,zoom,net} from "./controls.ts";
import {holdingsNativeUrl} from "./by-holdings-url.ts";
import type {} from "./by-holdings-observer.ts";
test("BY Provinzial computed view actual",async({page})=>{
 page.on("console",m=>{if(m.text().startsWith("PROV_SLOT"))console.log(m.text());});
 await page.emulateMedia({reducedMotion:"reduce"});await page.goto(await holdingsNativeUrl());await choose(page,"Brandkasse Hannover");await show(page,"Vermögen");await settled(page);
 const capture=async()=>await page.evaluate(()=>window.holdingsObserved());
 const opening=await capture();console.log("PROV_OPEN",JSON.stringify(opening));
 const id="total landschaftliche-brandkasse-hannover provinzial-leben-hannover";
 const line=opening.lines.find(l=>l.id===id)!;
 expect(line.name).toContain("Gesamtanteil 90,00 %, nur unmittelbar");
 expect(line.strokes).toHaveLength(1);
 const figure=net(page).getByRole("button",{name:"Brandkasse Hannover → Provinzial Leben Hannover · "});
 await expect(figure).toHaveAccessibleName(/90,00 %/);
 let near=opening;
 for(let i=0;i<5;i++){
 const current=near.lines.find(l=>l.id===id)!;
 const at={x:Math.round((current.from.x+current.to.x)/2)+near.zone.x,y:Math.round((current.from.y+current.to.y)/2)+near.zone.y};
 await zoom(page,"in",at);await settled(page);near=await capture();
 console.log("PROV_NEAR",JSON.stringify({i,frame:near}));
 if(near.evidence.lines.some(l=>l.id===id&&l.quote==="90,00 %"&&l.hit)&&near.evidence.members.some(m=>m.id==="provinzial-leben-hannover"&&m.symbol&&m.name&&m.hit))break;}
 expect(near.evidence.lines.some(l=>l.id===id&&l.quote==="90,00 %"&&l.hit)).toBe(true);
 expect(near.evidence.members.some(m=>m.id==="provinzial-leben-hannover"&&m.symbol&&m.name&&m.hit)).toBe(true);
});