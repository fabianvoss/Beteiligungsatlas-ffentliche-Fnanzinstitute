import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import fs from 'node:fs';
const {Lettering} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/lettering.ts")).href);
const {plexWidth} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "tests/plex-widths.ts")).href);
const {hyphenated} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/model.ts")).href);
const {placeTexts} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/texts.ts")).href);
const {sceneOf,hit} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/touch.ts")).href);
const {symbolSizes} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/sizes.ts")).href);
const fspec=JSON.parse(fs.readFileSync('input.json'));
for(const f of fspec){
 if(f.a!=='svb'||f.f!=='svb')continue;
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

 const baseline={width:screen.width,height:screen.height-screen.foot-20,nodes:nodes.map(n=>({...n,p:[old.at(n.id).x,old.at(n.id).y]})),edges:lines.map(e=>({...e,path:[[old.at(e.source).x,old.at(e.source).y],[old.at(e.target).x,old.at(e.target).y]]})),labels:[...old.placed.labels.entries()].map(([id,l])=>({id,box:[l.left,l.top,l.right,l.bottom],lines:l.lines})),figures:old.placed.figures.map(q=>({id:q.line.id,text:q.text,box:[q.left,q.top,q.right,q.bottom]}))};
 fs.writeFileSync('baseline.json',JSON.stringify(baseline));
}
