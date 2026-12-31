import type { Graph } from "../src/atlas.ts";
import { Lettering } from "../src/lettering.ts";
import { hyphenated } from "../src/model.ts";
import { Skies } from "../src/open-sky.ts";
import { phoneWidth } from "../src/point.ts";
import { spots } from "../src/closeup.ts";
import { separate } from "../src/sky.ts";

/** Measure the open sky in the browser, after both Plex fonts have loaded. */
export function measureClosest(graph: Graph, width: number, height: number) {
  const byId = new Map(graph.institutions.map((n) => [n.id, n]));
  const lettering = new Lettering((id) => hyphenated(byId.get(id)!.short));
  const model = new Skies(graph, lettering);
  const sky = model.for({
    width,
    height,
    foot: 0,
    narrow: width <= phoneWidth,
  });
  const {closest,near}=sky;
  return { modelClosest: closest, modelNear: near };
}

export function diagnoseTightPairs(graph:Graph,width:number,height:number) {
  const byId=new Map(graph.institutions.map(n=>[n.id,n]));
  const lettering=new Lettering(id=>hyphenated(byId.get(id)!.short));
  const model=new Skies(graph,lettering);
  const sky=model.for({width,height,foot:0,narrow:width<=phoneWidth});
  const n=(model as any).near;
  const before=separate(sky.origins);
  const ids=[...n.places.keys()] as string[];
  const items=ids.map(id=>{
    const p=n.places.get(id), body=n.bodies.get(id), side=n.sides.get(id);
    const [left,top]=spots({x:0,y:0},body.radius,body.width,body.height)[side];
    return {id,p,body,side,name:{left,top,right:left+body.width,bottom:top+body.height},symbol:{left:-body.radius,top:-body.radius,right:body.radius,bottom:body.radius}};
  });
  const clear=(a:any,r:any,b:any,s:any)=>{
    const x=b.p.x-a.p.x,y=b.p.y-a.p.y;
    const left=r.left-s.right-1,right=r.right-s.left+1,top=r.top-s.bottom-1,bottom=r.bottom-s.top+1;
    let start=0,end=Infinity;
    if(Math.abs(x)>=1e-9){start=Math.max(start,Math.min(left/x,right/x));end=Math.min(end,Math.max(left/x,right/x));}
    else if(left>=0||right<=0)return 0;
    if(Math.abs(y)>=1e-9){start=Math.max(start,Math.min(top/y,bottom/y));end=Math.min(end,Math.max(top/y,bottom/y));}
    else if(top>=0||bottom<=0)return 0;
    return end>start?end:0;
  };
  const top:any[]=[];
  for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
    const a=items[i],b=items[j];
    const d=Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y);
    // Any name rectangle has finite reach; only nearby after final fit can bind.
    if(d*sky.near*sky.fit>500)continue;
    const symbol=(a.body.radius+b.body.radius+1)/d;
    const bothNames=clear(a,a.name,b,b.name),aName=clear(a,a.name,b,b.symbol),bName=clear(a,a.symbol,b,b.name);
    const needs=Math.max(symbol,bothNames,aName,bName);
    const r={a:a.id,b:b.id,aName:byId.get(a.id)?.short,bName:byId.get(b.id)?.short,aBody:a.body,bBody:b.body,aSide:a.side,bSide:b.side,positions:[a.p,b.p],origins:[before.get(a.id),before.get(b.id)],d,symbol,bothNames,aNameConstraint:aName,bNameConstraint:bName,needs,zoom:needs/sky.fit*1.25,idealSymbolLower:(a.body.radius+b.body.radius+1)/(Math.hypot(before.get(a.id)!.x-before.get(b.id)!.x,before.get(a.id)!.y-before.get(b.id)!.y)+1.2)/sky.fit*1.25};
    if(top.length<12 || needs>top.at(-1).needs){top.push(r);top.sort((a,b)=>b.needs-a.needs);top.splice(12);}
  }
  return {count:graph.institutions.length,fit:sky.fit,near:sky.near,closest:sky.closest,k:n.k,pairs:top};
}
