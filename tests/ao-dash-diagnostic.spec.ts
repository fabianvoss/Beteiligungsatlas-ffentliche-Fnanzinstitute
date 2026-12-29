import { test, expect } from "@playwright/test";
import { choose, show } from "./controls.ts";
import { places, drawn } from "./map.ts";
import { pathToFileURL } from "node:url";
test("Diagnose AO Kranken actual stroke and composite pixels", async ({page})=>{
  await page.addInitScript(()=>{
    type Op = ["M"|"L", number, number];
    const P=CanvasRenderingContext2D.prototype as any, Q=Path2D.prototype as any;
    const native={begin:P.beginPath,move:P.moveTo,line:P.lineTo,stroke:P.stroke,clear:P.clearRect,round:P.roundRect,fill:P.fill,pmove:Q.moveTo,pline:Q.lineTo};
    const paths=new WeakMap<Path2D,Op[]>(), states=new WeakMap<CanvasRenderingContext2D,any>();
    function state(c:CanvasRenderingContext2D){let s=states.get(c);if(!s){s={ops:[],strokes:[],erases:[]};states.set(c,s)}return s;}
    function pathOps(p:Path2D){let a=paths.get(p);if(!a){a=[];paths.set(p,a)}return a;}
    Q.moveTo=function(x:number,y:number){pathOps(this).push(["M",x,y]);return native.pmove.apply(this,arguments)};
    Q.lineTo=function(x:number,y:number){pathOps(this).push(["L",x,y]);return native.pline.apply(this,arguments)};
    P.beginPath=function(){state(this).ops=[];state(this).rect=undefined;return native.begin.apply(this,arguments)};
    P.moveTo=function(x:number,y:number){state(this).ops.push(["M",x,y]);return native.move.apply(this,arguments)};
    P.lineTo=function(x:number,y:number){state(this).ops.push(["L",x,y]);return native.line.apply(this,arguments)};
    P.clearRect=function(){const s=state(this);s.strokes=[];s.erases=[];return native.clear.apply(this,arguments)};
    P.roundRect=function(x:number,y:number,w:number,h:number){state(this).rect={x,y,w,h};return native.round.apply(this,arguments)};
    P.fill=function(){const s=state(this);if(this.globalCompositeOperation==="destination-out"&&s.rect)s.erases.push({...s.rect,alpha:this.globalAlpha});return native.fill.apply(this,arguments)};
    P.stroke=function(path?:Path2D){const s=state(this),m=this.getTransform();
      s.strokes.push({ops:(path?pathOps(path):s.ops).slice(),kind:path?"path":"own",dash:this.getLineDash(),offset:this.lineDashOffset,color:this.strokeStyle,alpha:this.globalAlpha,width:this.lineWidth,cap:this.lineCap,join:this.lineJoin,transform:[m.a,m.b,m.c,m.d,m.e,m.f]});
      return native.stroke.apply(this,arguments)};
    (window as any).aoDiag=(a:any,b:any)=>{
      const canvas=document.querySelector<HTMLCanvasElement>(".viewport canvas")!,ctx=canvas.getContext("2d")!,box=canvas.getBoundingClientRect(),ratio=canvas.width/box.width;
      const records=state(ctx).strokes;
      const near=(p:Op,q:any)=>Math.hypot(p[1]+box.x-q.x,p[2]+box.y-q.y);
      const candidates=records.flatMap((s:any,index:number)=>s.kind==="own"&&s.ops.length===2?[{s,index,d:Math.min(near(s.ops[0],a)+near(s.ops[1],b),near(s.ops[0],b)+near(s.ops[1],a))}]:[]).sort((u:any,v:any)=>u.d-v.d).slice(0,3);
      const target=candidates[0];if(!target)return {a,b,candidates,records:records.length};
      const {s,index}=target;
      const [u,v]=s.ops.map((p:Op)=>({x:p[1]+box.x,y:p[2]+box.y}));
      function sample(c:HTMLCanvasElement,U:any,V:any){
        const {data}=c.getContext("2d")!.getImageData(0,0,c.width,c.height),length=Math.hypot(V.x-U.x,V.y-U.y);
        const [sx,sy]=[(U.y-V.y)/length,(V.x-U.x)/length], samples=[];
        for(let at=30;at<length-30;at+=.5){const p=[-1.5,-1,-.5,0,.5,1,1.5].map(side=>{const x=U.x+(V.x-U.x)*at/length+side*sx-box.x,y=U.y+(V.y-U.y)*at/length+side*sy-box.y;
          const i=4*(Math.floor(y*ratio)*c.width+Math.floor(x*ratio));return Array.from(data.slice(i,i+4))}).sort((p,q)=>q[3]-p[3])[0];samples.push(p)}
        const bright=samples.slice().sort((p,q)=>q[3]-p[3]);const [r,g,b,most]=bright[Math.floor(bright.length/20)]??[0,0,0,0];
        let piece=0,longest=0;const starts:number[]=[],runs:number[][]=[];samples.forEach(([, , , alpha],i)=>{if(alpha>most/3){if(!piece){starts.push(i/2);runs.push([i/2,i/2])}piece+=.5;runs.at(-1)![1]=i/2+.5;longest=Math.max(longest,piece)}else piece=0});
        const periods=starts.slice(1).map((at,i)=>at-starts[i]).sort((a,b)=>a-b),period=periods[periods.length>>1];
        return {length,color:[r,g,b],most,longest,period,dash:most<20?"none":longest>14?"solid":period>7.5?"dashed":"dotted",runs,alpha:samples.map(p=>p[3])};
      }
      function replay(include:(idx:number,r:any)=>boolean,mutation:number[]|null|undefined,erase:boolean){
        const c=document.createElement("canvas");c.width=canvas.width;c.height=canvas.height;const k=c.getContext("2d")!;
        records.forEach((r:any,i:number)=>{if(!include(i,r)||i===index&&mutation===null)return;
          k.setTransform(...r.transform);k.strokeStyle=r.color;k.lineWidth=r.width;k.globalAlpha=r.alpha;k.lineCap=r.cap;k.lineJoin=r.join;k.lineDashOffset=r.offset;k.setLineDash(i===index&&mutation!==undefined?mutation:r.dash);k.beginPath();
          for(const [op,x,y] of r.ops)if(op==="M")k.moveTo(x,y);else k.lineTo(x,y);k.stroke();
        });
        if(erase){k.setTransform(ratio,0,0,ratio,0,0);k.globalCompositeOperation="destination-out";k.fillStyle="black";
          for(const r of state(ctx).erases){k.globalAlpha=r.alpha;k.beginPath();k.roundRect(r.x,r.y,r.w,r.h,4);k.fill()}}
        return {dom:sample(c,a,b),painted:sample(c,u,v)};
      }
      const planets=[...document.querySelectorAll<HTMLElement>(".viewport .planet")].map(e=>{const b=e.getBoundingClientRect();return {name:e.getAttribute("aria-label"),x:b.x+b.width/2-box.x,y:b.y+b.height/2-box.y}});
      const nearest=(p:Op)=>planets.map(q=>({name:q.name,d:Math.hypot(p[1]-q.x,p[2]-q.y)})).sort((a,b)=>a.d-b.d)[0];
      const length=Math.hypot(v.x-u.x,v.y-u.y);
      const pt=(at:number)=>[u.x+(v.x-u.x)*at/length-box.x,u.y+(v.y-u.y)*at/length-box.y];
      function gap(p:number[],A:Op,B:Op){const dx=B[1]-A[1],dy=B[2]-A[2],den=dx*dx+dy*dy;const t=den?Math.max(0,Math.min(1,((p[0]-A[1])*dx+(p[1]-A[2])*dy)/den)):0;return Math.hypot(p[0]-A[1]-t*dx,p[1]-A[2]-t*dy)}
      const foreign=records.flatMap((r:any,i:number)=>i===index?[]:r.ops.flatMap((B:Op,j:number)=>{if(B[0]!=="L"||j===0)return [];const A=r.ops[j-1];const near=[];for(let at=30;at<length-30;at+=.5)if(gap(pt(at),A,B)<=2.5)near.push(at);return near.length?[{index:i,kind:r.kind,color:r.color,alpha:r.alpha,width:r.width,dash:r.dash,from:A,to:B,fromName:nearest(A),toName:nearest(B),along:[near[0],near.at(-1)],samples:near.length}]:[]}));
      const erases=state(ctx).erases.flatMap((r:any)=>{const hit=[];for(let at=0;at<length;at+=.5){const [x,y]=pt(at);if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)hit.push(at)}return hit.length?[{...r,along:[hit[0],hit.at(-1)]}]:[]});
      return {a,b,box:[box.x,box.y,box.width,box.height],ratio,candidates,foreign,erases,actualDOM:sample(canvas,a,b),actualPainted:sample(canvas,u,v),isolated:replay(i=>i===index,undefined,false),isolatedSolid:replay(i=>i===index,[],false),isolatedMissing:replay(i=>i===index,null,false),background:replay((_i,r)=>r.kind==="path",undefined,true),other:replay(i=>i!==index,undefined,true),ownOnly:replay((_i,r)=>r.kind==="own",undefined,true),composite:replay(()=>true,undefined,true),compositeSolid:replay(()=>true,[],true),compositeMissing:replay(()=>true,null,true)};
    };
  });
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(pathToFileURL("dist/index.html").href);
  await choose(page,"Brandkasse Hannover");await show(page,"Vermögen");
  const all=await places(page),a="Brandkasse Hannover",b="ALTE OLDENBURGER Kranken";
  const first=all.get(a)!,last=all.get(b)!;
  const result=await page.evaluate(([u,v])=>(window as any).aoDiag(u,v),[first,last]);
  console.log("AO_DIAG "+JSON.stringify(result));
  console.log("ORIGINAL drawn "+JSON.stringify(await drawn(page,a,b)));
  expect((result as any).candidates[0].d).toBeLessThan(2);
  expect((result as any).isolated.painted.dash).toBe("dashed");
  expect((result as any).isolatedSolid.painted.dash).toBe("solid");
  expect((result as any).isolatedMissing.painted.dash).toBe("none");
  const style = (sample:any) => drawnStroke(sample.alpha.map((a:number)=>[118,184,255,a])).dash;
  const corrected={actual:style(result.actualDOM),replayed:style(result.composite.dom),solid:style(result.compositeSolid.dom),missing:style(result.compositeMissing.dom),isolated:style(result.isolated.dom)};
  console.log("CORRECTED_STYLE "+JSON.stringify(corrected));
  expect(corrected.actual).toBe("dashed");
  expect(corrected.replayed).toBe("dashed");
  expect(corrected.isolated).toBe("dashed");
  expect(corrected.solid).toBe("solid");
  expect(corrected.missing).not.toBe("dashed");
  expect(corrected.missing).not.toBe("solid");
});
