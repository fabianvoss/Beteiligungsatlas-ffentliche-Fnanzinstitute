import { test, expect } from "@playwright/test";
import { observedUrl } from "./observed-url.ts";
import { choose, settled } from "./controls.ts";
import { atlas } from "../src/model.ts";
import { recordedLines, touches } from "../src/surroundings.ts";

test("Actual BayernLB GLB Verwaltung label and all 15 own visible numeric rows", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 663 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const prototype = CanvasRenderingContext2D.prototype;
    const clear = prototype.clearRect, fill = prototype.fillText;
    const frames = new WeakMap<HTMLCanvasElement, {text:string,x:number,y:number,alpha:number,scaleX:number,scaleY:number}[]>();
    const upper = (c: HTMLCanvasElement) => c === document.querySelector(".viewport canvas:last-of-type");
    prototype.clearRect = function (...args) {
      Reflect.apply(clear, this, args);
      if (upper(this.canvas)) frames.set(this.canvas, []);
    };
    prototype.fillText = function (...args) {
      Reflect.apply(fill, this, args);
      if (!frames.has(this.canvas) || this.globalAlpha <= 0) return;
      const [text,x,y] = args;
      const transform = this.getTransform();
      const p = transform.transformPoint({x,y});
      frames.get(this.canvas)!.push({text,x:p.x,y:p.y,alpha:this.globalAlpha,scaleX:transform.a,scaleY:transform.d});
    };
    (window as any).atlasTextPaint = () => {
      const canvas = document.querySelector<HTMLCanvasElement>(".viewport canvas:last-of-type");
      if (!canvas || !frames.has(canvas)) throw Error("Real upper canvas not witnessed");
      const b = canvas.getBoundingClientRect();
      return {box:{x:b.x,y:b.y,width:b.width,height:b.height,pixelsWide:canvas.width,pixelsHigh:canvas.height}, draws: frames.get(canvas)};
    };
  });
  await page.goto(await observedUrl());
  await page.evaluate(() => document.fonts.ready);
  await choose(page, "BayernLB");
  await settled(page);
  const network = page.getByRole("region", {name:"Beteiligungsnetz"});
  const initial = await network.boundingBox();
  expect(initial).not.toBeNull();
  // Match the exact previously tested 393 x 566 card area through the real UI.
  await page.setViewportSize({width:393,height:663 + 566 - Math.round(initial!.height)});
  await settled(page);
  await network.scrollIntoViewIfNeeded();
  await settled(page);
  await expect(network.getByRole("button",{name:"BayernLB",exact:true})).toHaveAttribute("aria-pressed","true");
  const own = recordedLines(atlas.graph).filter(l=>touches(l,"bayernlb"));
  const intended = own.filter(l=>l.value !== undefined);
  const targeted = intended.find(l=>l.id==="bayernlb-glb-verwaltung");
  expect(targeted?.value).toBe("6,20 %");
  const result = await page.evaluate(({own,intended,targeted}) => {
    const net = document.querySelector<HTMLElement>(".viewport")!;
    const p = (window as any).atlasTextPaint();
    const observer = (window as any).atlasPicture;
    if (!observer || !p.draws.length) throw Error("Missing actual page Picture/text witness");
    const box = net.getBoundingClientRect();
    const canvas = p.box;
    const normalized = (s:string) => s.replace(/\u00ad/g,"").trim().replace(/\s+/g," ");
    const draws=p.draws.filter((d:any)=>d.alpha>0.5).map((d:any)=>({...d,x:canvas.x+d.x*canvas.width/canvas.pixelsWide,y:canvas.y+d.y*canvas.height/canvas.pixelsHigh}));
    const {scaleX,scaleY}=p.draws[0];
    const rectOf = (e:Element) => {const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const inside=(d:any,r:any)=>d.x>=r.left-1.5&&d.x<=r.right+1.5&&d.y>=r.top-1.5&&d.y<=r.bottom+1.5;
    const paintOf=(r:any)=>draws.filter((d:any)=>inside(d,r)).sort((a:any,b:any)=>a.y-b.y||a.x-b.x).map((d:any)=>d.text);
    const allQuotes=[...net.querySelectorAll<HTMLButtonElement>(".quote:not(.beyond)")];
    const quote=(name:string)=>allQuotes.find(e=>e.getAttribute("aria-label")===name);
    const visible=allQuotes.filter(e=>!e.classList.contains("unlabeled"));
    const buttons = own.map(l=>{
      const e=quote(l.name);
      if(!e) return {id:l.id,missing:true};
      const r=rectOf(e), x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
      const domHit=e.contains(document.elementFromPoint(x,y));
      const hit=observer.hit({x:(x-canvas.x)*canvas.pixelsWide/canvas.width/scaleX,y:(y-canvas.y)*canvas.pixelsHigh/canvas.height/scaleY});
      return {id:l.id,name:l.name,text:normalized(e.textContent??""),drawn:!e.classList.contains("unlabeled"),domHit,pictureHit:hit?.line?.id,paint:paintOf(r),rect:r};
    });
    const label=net.querySelector<HTMLElement>('button.planet[aria-label="GLB Verwaltung"] > span');
    const labelBox=label&&rectOf(label);
    const labels=[...net.querySelectorAll<HTMLElement>(".planet:not(.fade) > span:not(.map-tooltip)")].map(e=>({text:e.textContent??"",rect:rectOf(e)}));
    const figureRects=visible.map(e=>({text:e.getAttribute("aria-label"),rect:rectOf(e)}));
    const meet=(a:any,b:any)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0;
    const overlaps=[...labels.flatMap(a=>figureRects.filter(b=>meet(a.rect,b.rect)).map(b=>a.text+" auf "+b.text)),...figureRects.flatMap((a,i)=>figureRects.slice(i+1).filter(b=>meet(a.rect,b.rect)).map(b=>a.text+" auf "+b.text))];
    return {map:{width:box.width,height:box.height},label: label&&{text:normalized(label.textContent??""),paint:labelBox&&paintOf(labelBox),rect:labelBox},intended:intended.map(l=>l.id),buttons,drawn:visible.map(e=>e.getAttribute("aria-label")),overlaps};
  }, {own,intended,targeted});
  console.log("ATLAS_GLBACTUAL",JSON.stringify(result));
  await page.screenshot({path:test.info().outputPath("bayernlb-glb.png")});
  expect(result.map.width).toBeCloseTo(393,0);
  expect(result.map.height).toBeCloseTo(566,0);
  expect(result.label?.text).toBe("GLB Verwaltung");
  expect(result.label?.paint?.join(" ").replace(/\u00ad/g,"").replace(/\s+/g," ").trim()).toBe("GLB Verwaltung");
  expect(intended).toHaveLength(15);
  expect(result.drawn.sort()).toEqual(intended.map(l=>l.name).sort());
  expect(result.buttons).toHaveLength(own.length);
  for (const l of own) {
    const button=result.buttons.find(b=>b.id===l.id)!;
    expect(button.missing,l.id).toBeFalsy();
    expect(button.domHit,l.id).toBe(true);
    expect(button.pictureHit,l.id).toBe(l.id);
    if(l.value!==undefined){
      expect(button.drawn,l.id).toBe(true);
      expect(button.text,l.id).toBe(l.value);
      expect(button.paint?.includes(l.value),l.id).toBe(true);
    }
  }
  expect(result.overlaps).toEqual([]);
});
