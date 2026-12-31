import {test,expect} from "@playwright/test";
import {choose,show,calculation,backToNet,sightButton,settled,zoom,net} from "./controls.ts";
import {drawn} from "./map.ts";
import {holdingsNativeUrl} from "./by-holdings-url.ts";
import type {} from "./by-holdings-observer.ts";

test.beforeEach(async({page})=>{page.on("console",m=>{if(m.text().startsWith("KGG_SLOT"))console.log(m.text())}); await page.emulateMedia({reducedMotion:"reduce"});await page.goto(await holdingsNativeUrl());});
test("BY holdings actual quote visibility after toggle",async({page})=>{
 await choose(page,"BayernLB"); await show(page,"Vermögen");
 const figure=net(page).getByRole("button",{name:"Freistaat Bayern → BayernLB · "});
 await calculation(page,figure);await backToNet(page);await sightButton(page).click();await settled(page);
 const capture=async()=>({frame:await page.evaluate(()=>window.holdingsObserved()),quotes:await net(page).locator(".quote:not(.beyond)").evaluateAll(es=>es.map(e=>({label:e.ariaLabel,text:e.textContent,classes:e.className})))});
 const opening=await capture();console.log("QUOTE_OPENING",JSON.stringify(opening));
 const seen=new Set(opening.frame.evidence.lines.filter(l=>l.quote&&l.hit).map(l=>l.id));
 const missing=opening.frame.lines.filter(l=>l.quote&&!seen.has(l.id));console.log("QUOTE_MISSING",JSON.stringify(missing));
 for(const m of missing){
 const at={x:Math.round((m.from.x+m.to.x)/2)+opening.frame.zone.x,y:Math.round((m.from.y+m.to.y)/2)+opening.frame.zone.y};
 for(let i=0;i<5;i++){await zoom(page,"in",at);await settled(page);const near=await capture();console.log("QUOTE_NEAR",JSON.stringify({id:m.id,i,frame:near.frame,quotes:near.quotes}));if(near.frame.evidence.lines.some(l=>l.id===m.id&&l.quote&&l.hit))break;}
 }
 expect(missing.length).toBeLessThanOrEqual(1);
});
test("BY holdings actual insurance stroke",async({page})=>{
 await choose(page,"Brandkasse Hannover");await show(page,"Vermögen");
 const figure=net(page).getByRole("button",{name:"Brandkasse Hannover → ALTE OLDENBURGER Kranken · "});
 await expect(figure).toHaveAccessibleName(/60,00 %/);
 const sample=await drawn(page,"Brandkasse Hannover","ALTE OLDENBURGER Kranken");
 const actual=await page.evaluate(()=>window.holdingsObserved());
 console.log("DASH_ACTUAL",JSON.stringify({sample,actual}));
 expect(actual.lines.some(l=>l.name.includes("ALTE OLDENBURGER")&&l.strokes.length>0)).toBe(true);
});
