import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import fs from 'node:fs';
const {Lettering} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/lettering.ts")).href);
const {plexWidth} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "tests/plex-widths.ts")).href);
const {hyphenated} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/model.ts")).href);
const {placeTexts} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/texts.ts")).href);
const {sceneOf,hit} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/touch.ts")).href);
const {symbolSizes} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/sizes.ts")).href);
const fspec=JSON.parse(fs.readFileSync('solved.json'));
for(const f of fspec){
 if(f.status!=='geometry candidate')continue;
 const {nodes,lines,screen}=f,focus=f.f,target=f.f===f.a?f.b:f.a;
 const size=symbolSizes(true),W=screen.width,H=screen.height-screen.foot;
 const idMap=new Map(nodes.map((n,i)=>[n.id,i])), measure=new Lettering(id=>hyphenated(nodes[idMap.get(id)].name),plexWidth);
 const z=.44, p=new Map(nodes.map((n,i)=>[n.id,{x:(f.positions[i][0]-W/2)/z,y:(f.positions[i][1]-H/2)/z,side:f.positions[i][0]<W/2?1:0}]));
 const test=(scale,m,opening,places=p,compact=true)=>{
  const at=id=>{const a=places.get(id);return{x:(a.x-m.x)*scale+W/2,y:(a.y-m.y)*scale+H/2}};
  const wants=[...places.keys()].sort((a,b)=>(b===focus?2:b===target?1:0)-(a===focus?2:a===target?1:0)).map(id=>({id,...at(id),degree:0,alpha:1,role:id===focus?'chosen':'neighbor',size:id===focus?size.large:size.small,name:true,rows:[],first:places.get(id).side,sides:[0,1,2,3,4,5,6,7]}));
  const open=lines.map(line=>({line,own:true,from:at(line.source),to:at(line.target)}));
  const placed=placeTexts(wants,{screen,zoom:1,sparse:false,open,net:{way:true,figures:false,compactWay:compact&&opening}},{sides:new Map(),slots:new Map()},measure);
  const items=wants.map((w,i)=>({id:w.id,x:w.x,y:w.y,size:w.size,alpha:1,rank:wants.length-i,clear:1}));
  const sides=new Map([...places].map(([id,q])=>[id,q.side]));
  const frame={screen,sky:{fit:1,degree:()=>0},institutions:new Map(),shown:{recorded:[],own:[]},lanes:new Map(),camera:{x:0,y:0,k:scale},away:false,positions:new Map(items.map(i=>[i.id,i])),active:true,morph:1,selection:{id:focus,way:{sides,told:new Set(),lines,box:{left:0,right:0,top:0,bottom:0},middle:{x:0,y:0}},members:new Map(items.map(i=>[i.id,0])),net:places,k0:1,roomy:1,own:[],lines,figures:new Map(),extent:{left:0,right:0,top:0,bottom:0},opens:1,sides:[]},items,symbols:new Set(items.filter(i=>placed.symbols.has(i.id))),labels:new Map(items.flatMap(i=>placed.labels.has(i.id)?[[i,placed.labels.get(i.id)]]:[])),figures:placed.figures,open};
  return {placed,frame,scene:sceneOf(frame),at};
 };
 const old=test(f.old.zoom,f.old.middle,true,new Map(f.old.places),false);
 const {placed,scene,frame,at}=test(z,{x:0,y:0},true);
 const wrongNodes=nodes.filter(n=>hit(frame,at(n.id))?.institution!==n.id).map(n=>n.id), wrongLines=[],shortLines=[];
 for(const l of scene.lines){
   const h=hit(frame,{x:(l.box.left+l.box.right)/2,y:(l.box.top+l.box.bottom)/2});if(h?.line!==l.line)wrongLines.push(l.line.id);
   if(l.figure)continue;
   const len=Math.hypot(l.to.x-l.from.x,l.to.y-l.from.y);let run=0,best=0;
   for(let d=0;d<=len;d++){const t=d/len;const h=hit(frame,{x:l.from.x+(l.to.x-l.from.x)*t,y:l.from.y+(l.to.y-l.from.y)*t});
   if(h?.line===l.line){run++;best=Math.max(best,run)}else run=0}
   if(best<15)shortLines.push([l.line.id,best]);
 }
 const allNames=new Set(),allFigures=new Set();
 for(const mid of [...p.values(),...lines.map(e=>{const a=p.get(e.source),b=p.get(e.target);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}})]){
 const near=test(2.4,mid,false);
 for(const id of near.placed.labels.keys())if(hit(near.frame,near.at(id))?.institution===id)allNames.add(id);
 for(const x of near.placed.figures)if(hit(near.frame,{x:(x.left+x.right)/2,y:(x.top+x.bottom)/2})?.line===x.line)allFigures.add(x.line.id);
 }
 const lostNames=[...old.placed.labels.keys()].filter(id=>!placed.labels.has(id));
 const nearNames=nodes.filter(n=>!allNames.has(n.id)).map(n=>n.id);
 const nearFigures=lines.filter(l=>l.value&&!allFigures.has(l.id)).map(l=>l.id);
 const ok=placed.symbols.size===nodes.length&&placed.labels.has(focus)&&placed.labels.has(target)&&scene.lines.length===lines.length&&!wrongNodes.length&&!wrongLines.length&&!shortLines.length&&!nearNames.length&&!nearFigures.length;
 console.log(JSON.stringify({a:f.a,b:f.b,v:f.v,f:focus,screen,ok,symbols:placed.symbols.size,requiredSymbols:nodes.length,edges:scene.lines.length,requiredEdges:lines.length,focus:placed.labels.has(focus),target:placed.labels.has(target),wrongNodes,wrongLines,shortLines,nearNames,nearFigures,lostNames,oldNames:old.placed.labels.size,newNames:placed.labels.size}));
}
