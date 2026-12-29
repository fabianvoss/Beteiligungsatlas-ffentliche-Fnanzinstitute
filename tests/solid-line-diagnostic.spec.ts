import {test, expect} from "@playwright/test";
import {choose, show} from "./controls.ts";
import {places,drawn} from "./map.ts";
import {pathToFileURL} from "node:url";
test("Diagnose actual own line stroke and pixels", async ({page})=>{
  await page.addInitScript(()=>{
    const P=CanvasRenderingContext2D.prototype as any;
    const native={begin:P.beginPath,move:P.moveTo,line:P.lineTo,stroke:P.stroke,clear:P.clearRect};
    const states=new WeakMap<CanvasRenderingContext2D,any>();
    function state(c:CanvasRenderingContext2D){let s=states.get(c);if(!s){s={points:[],strokes:[]};states.set(c,s)}return s;}
    P.beginPath=function(){state(this).points=[];return native.begin.apply(this,arguments)};
    P.moveTo=function(x:number,y:number){state(this).points.push([x,y]);return native.move.apply(this,arguments)};
    P.lineTo=function(x:number,y:number){state(this).points.push([x,y]);return native.line.apply(this,arguments)};
    P.clearRect=function(){state(this).strokes=[];return native.clear.apply(this,arguments)};
    P.stroke=function(){if(!arguments.length){const s=state(this),m=this.getTransform();
      s.strokes.push({points:s.points.slice(),dash:this.getLineDash(),offset:this.lineDashOffset,color:this.strokeStyle,alpha:this.globalAlpha,width:this.lineWidth,cap:this.lineCap,transform:[m.a,m.b,m.c,m.d,m.e,m.f]})}
      return native.stroke.apply(this,arguments)};
    (window as any).lineDiag=(a:any,b:any)=>{
      const canvas=document.querySelector<HTMLCanvasElement>(".viewport canvas")!,ctx=canvas.getContext("2d")!,box=canvas.getBoundingClientRect(),ratio=canvas.width/box.width;
      const actual=state(ctx).strokes.filter((s:any)=>s.points.length===2);
      const near=(p:number[],q:any)=>Math.hypot(p[0]+box.x-q.x,p[1]+box.y-q.y);
      const candidates=actual.map((s:any)=>({s,d:Math.min(near(s.points[0],a)+near(s.points[1],b),near(s.points[0],b)+near(s.points[1],a))})).sort((u:any,v:any)=>u.d-v.d).slice(0,3);
      function sample(c:HTMLCanvasElement,u:any,v:any){
        const {data}=c.getContext("2d")!.getImageData(0,0,c.width,c.height),length=Math.hypot(v.x-u.x,v.y-u.y);
        const [sx,sy]=[(u.y-v.y)/length,(v.x-u.x)/length], samples=[];
        for(let at=30;at<length-30;at+=.5){const p=[-1.5,-1,-.5,0,.5,1,1.5].map(side=>{const x=u.x+(v.x-u.x)*at/length+side*sx-box.x,y=u.y+(v.y-u.y)*at/length+side*sy-box.y;
          const i=4*(Math.floor(y*ratio)*c.width+Math.floor(x*ratio));return Array.from(data.slice(i,i+4))}).sort((p,q)=>q[3]-p[3])[0];samples.push(p)}
        const bright=samples.slice().sort((p,q)=>q[3]-p[3]);const [r,g,b,most]=bright[Math.floor(bright.length/20)]??[0,0,0,0];
        let piece=0,longest=0;const starts:number[]=[];samples.forEach(([, , , alpha],i)=>{if(alpha>most/3){if(!piece)starts.push(i/2);piece+=.5;longest=Math.max(longest,piece)}else piece=0});
        const periods=starts.slice(1).map((at,i)=>at-starts[i]).sort((a,b)=>a-b),period=periods[periods.length>>1];
        return {length,color:[r,g,b],most,longest,period,dash:most<20?"none":longest>14?"solid":period>7.5?"dashed":"dotted",rgba:samples.map(p=>p.join(",")).filter((_,i)=>!(i%4)),starts};
      }
      const s=candidates[0]?.s;
      if(!s)return {a,b,box:[box.x,box.y,box.width,box.height],ratio,candidates};
      const [u,v]=s.points.map((p:number[])=>({x:p[0]+box.x,y:p[1]+box.y}));
      function isolated(dash:number[]|null){
        const c=document.createElement("canvas");c.width=canvas.width;c.height=canvas.height;const k=c.getContext("2d")!;
        if(dash!==null){k.setTransform(...s.transform);k.strokeStyle=s.color;k.lineWidth=s.width;k.globalAlpha=s.alpha;k.lineCap=s.cap;k.lineDashOffset=s.offset;k.setLineDash(dash);k.beginPath();k.moveTo(...s.points[0]);k.lineTo(...s.points[1]);k.stroke();}
        return {dom:sample(c,a,b),painted:sample(c,u,v)};
      }
      return {a,b,box:[box.x,box.y,box.width,box.height],ratio,candidates,actualDOM:sample(canvas,a,b),actualPainted:sample(canvas,u,v),isolated:isolated(s.dash),mutants:{dashed:isolated([6,4]),missing:isolated(null)}};
    };
  });
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(pathToFileURL("dist/index.html").href);
  await choose(page,"Brandkasse Hannover");await show(page,"Vermögen");
  const all=await places(page);
  for(const [a,b] of [["Brandkasse Hannover","ALTE OLDENBURGER Kranken"],["Lüneburgische Landschaft","Brandkasse Hannover"]]){
    const first=all.get(a)!,last=all.get(b)!;
    const result=await page.evaluate(([u,v])=>(window as any).lineDiag(u,v),[first,last]);
    console.log("LINE_DIAG "+a+" -> "+b+" "+JSON.stringify(result));
    console.log("ORIGINAL drawn "+JSON.stringify(await drawn(page,a,b)));
  }
});