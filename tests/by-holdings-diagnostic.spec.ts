import {test,expect} from "@playwright/test";
import {choose,show,settled,net} from "./controls.ts";
import {drawn} from "./map.ts";
import {holdingsNativeUrl} from "./by-holdings-url.ts";
import type {} from "./by-holdings-observer.ts";
test("BY last holdings assertions actual",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});await page.goto(await holdingsNativeUrl());await choose(page,"Brandkasse Hannover");await show(page,"Vermögen");await settled(page);
 const capture=async()=>await page.evaluate(()=>window.holdingsObserved());
 const holder=net(page).getByRole("button",{name:"Lüneburgische Landschaft → Brandkasse Hannover · "});
 console.log("HOLDER_RAW",JSON.stringify({old:await drawn(page,"Lüneburgische Landschaft","Brandkasse Hannover"),frame:await capture()}));
 await holder.click();const panel=page.getByRole("dialog");await expect(panel).toContainText("Trägerschaft");await expect(panel).not.toContainText("Berechnete Beteiligung");console.log("HOLDER_PANEL",await panel.textContent());
 await panel.getByRole("button",{name:"Schließen"}).click();await choose(page,"Öffentliche Leben Oldenburg");await settled(page);
 const life=net(page).getByRole("button",{name:"Brandkasse Hannover → Öffentliche Leben Oldenburg · "});
 console.log("OLDENBURG_RAW",JSON.stringify({text:await life.textContent(),aria:await life.getAttribute("aria-label"),frame:await capture()}));
 await expect(life).toHaveText("72,00 %");
});