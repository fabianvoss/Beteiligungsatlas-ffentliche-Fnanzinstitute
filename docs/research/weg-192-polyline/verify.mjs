import fs from 'node:fs';import{frame,hit,interval,conflicts,center,zoomGrip,length,along}from './geometry.mjs';
const cases=JSON.parse(fs.readFileSync('output.json')),original=JSON.parse(fs.readFileSync('input.json'));
for(const [i,c] of cases.entries())for(const [j,e] of c.edges.entries())e.figureWidth=original[i].edges[j].figure;
const results=[];
for(const c of cases){
 const f=frame(c),labels=new Set(f.labels.map(x=>x.id)),requiredNames=new Set(c.nodes.map(x=>x.id));
 const wrongNodes=f.nodes.filter(n=>hit(f,n.p)?.id!==n.id).map(n=>n.id);
 const wrongFigures=f.figures.filter(q=>hit(f,center(q.box))?.id!==q.id).map(q=>q.id);
 const lines=f.edges.map(e=>({id:e.id,...interval(f,e)}));
 const short=lines.filter(e=>e.span<14);
 const cfl=conflicts(f);
 // Actual prototype camera uses a visible opening hit, not arbitrary world coordinates.
 const nearNames=new Set(),nearFigures=new Set();
 const gripPoints=[...f.nodes.filter(n=>hit(f,n.p)?.id===n.id).map(n=>n.p),...lines.filter(l=>l.point&&hit(f,l.point)?.id===l.id).map(l=>l.point)];
 for(const p of gripPoints){
    const cam=zoomGrip(c,{k:1,x:0,y:0},p,[f.width/2,f.height/2],2.4/.44);
    const near=frame(c,cam);
    for(const n of near.labels)if(hit(near,center(n.box))?.id===n.id)nearNames.add(n.id);
    for(const q of near.figures)if(hit(near,center(q.box))?.id===q.id)nearFigures.add(q.id);
 }
 const target=c.case[2]===c.case[0]?c.case[1]:c.case[0];
 const r={case:c.case,stations:f.nodes.length,edges:f.edges.length,requiredEdges:c.edges.length,focusNamed:labels.has(c.case[2]),targetNamed:labels.has(target),openingNameCount:f.labels.length,openingFigures:f.figures.length,wrongNodes,wrongFigures,short,cfl,baselineCross:c.baselineCross,nearNamesMissing:[...requiredNames].filter(x=>!nearNames.has(x)),nearFiguresMissing:c.edges.filter(e=>e.value&&!nearFigures.has(e.id)).map(e=>e.id),elapsedMs:c.elapsedMs,fail:c.failed,lines};
 results.push(r);
 console.log(JSON.stringify({case:r.case,stations:r.stations,edges:r.edges,focus:r.focusNamed,target:r.targetNamed,wrongNodes:r.wrongNodes.length,wrongFigures:r.wrongFigures.length,names:r.openingNameCount,figures:r.openingFigures,short:r.short.length,cross:r.cfl.crossings.length,contacts:r.cfl.contacts.length,overlap:r.cfl.overlaps.length,chord:r.cfl.chord.length,baseline:r.baselineCross,nearNamesMissing:r.nearNamesMissing.length,nearFiguresMissing:r.nearFiguresMissing.length,ms:r.elapsedMs}));
}
fs.writeFileSync('results.json',JSON.stringify(results,null,2));fs.writeFileSync('cases.json',JSON.stringify(cases));
