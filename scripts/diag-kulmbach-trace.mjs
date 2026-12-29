import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const id = "zv-sparkasse-kulmbach-kronach";
const replace = (s,a,b) => {assert.equal(s.split(a).length,2,"anchor: "+a.slice(0,100));return s.replace(a,b)};
const scoped=(path,start,end,edit)=>{
  const s=readFileSync(path,"utf8"),a=s.indexOf(start),b=end?s.indexOf(end,a+start.length):s.length;
  assert.ok(a>=0&&b>a,path);
  writeFileSync(path,s.slice(0,a)+edit(s.slice(a,b))+s.slice(b));
};
scoped("src/texts.ts","function lateCompactNames(","type Given =",s=>{
  s=replace(s,"  const { ground, measure } = board;",`  const { ground, measure } = board;
  const observed = wants.find(w=>w.id === "${id}");
  const trace = (value:unknown) => {
    if(observed) (globalThis as any).__atlasCompactTrace?.push(value);
  };
  if(observed) trace({phase:"compact-gate", want:{id:observed.id,x:observed.x,y:observed.y,size:observed.size,name:observed.name,role:observed.role,promised:observed.promised,rows:observed.rows.map(r=>r.text)},symbol:symbols.has(observed.id),hasLabel:board.labels.has(observed.id),screen:ground.screen,zoom:ground.zoom,compactSky:ground.compactSky,nearSky:ground.nearSky,growing:!!ground.growing,net:!!ground.net,unfolding:!!ground.unfolding,sparse:ground.sparse,compactEnabled:!!measure.compactBlock});
`);
  s=replace(s,"    if (\n      !measure.compactBlock(want.id, want.rows) ||",`    if(want.id==="${id}") trace({phase:"compact-measure",compact:measure.compactBlock(want.id,want.rows),fullHeight:measure.block(want.id,want.rows).height});
    if (
      !measure.compactBlock(want.id, want.rows) ||`);
  s=replace(s,"        if (seen.has(key)) continue;",`        if(want.id==="${id}") {
          const room={left:box.left-14,right:box.right+14,top:box.top-14,bottom:box.bottom+14};
          trace({phase:"compact-candidate",wrap,side,box,duplicate:seen.has(key),inside:board.inside(box),free:board.free(box),centers:wants.filter(other=>other!==want&&overlaps(box,square(other,9))).map(w=>w.id),foreign14:ground.open.filter(({line,from,to})=>!touches(line,want.id)&&crosses(from,to,room)).map(o=>o.line.id)});
        }
        if (seen.has(key)) continue;`);
  s=replace(s,"        candidates.push({ id: want.id, label: box });",`        if(want.id==="${id}") trace({phase:"compact-candidate-accepted-board",wrap,side,box});
        candidates.push({ id: want.id, label: box });`);
  return s;
});
scoped("src/picture.ts","  private compose(view: View)","  /** Who asks for symbol and name in the open sky. */",s=>{
  return replace(s,"    const byItem = new Map(items.map((item) => [item.id, item]));",`    if(wants.some(w=>w.id==="${id}")) (globalThis as any).__atlasCompactTrace?.push({phase:"picture-compose",screen,zoom:camera.k/sky.fit,near:sky.near,active:active?.id,glide:!!glide,held:!!this.held,static:!!view.compactSky,morph,focus,compactCandidates:placed.compactCandidates?.filter(c=>c.id==="${id}"),visibleName:placed.labels.get("${id}")});
    const byItem = new Map(items.map((item) => [item.id, item]));`);
});
scoped("src/touch.ts","export function chooseCompact(","/** A line that loses some pixels",s=>{
  s=replace(s,"    const { id, label } = candidate;",`    const { id, label } = candidate;
    const trace=(v:unknown)=>{if(id==="${id}") (globalThis as any).__atlasCompactTrace?.push({phase:"compact-hit",label,...v as object});};`);
  s=replace(s,"    if (!item || frame.labels.has(item)) continue;",'    if (!item || frame.labels.has(item)) {trace({reason:"missing-item-or-already-labeled"});continue;}');
  s=replace(s,"    if (affected.some(({ line }) => line.source !== id && line.target !== id))\n      continue;",'    if (affected.some(({ line }) => line.source !== id && line.target !== id)) {trace({reason:"foreign14",ids:affected.filter(({line})=>line.source!==id&&line.target!==id).map(o=>o.line.id)});continue;}');
  s=replace(s,"    if (!same({ institution: id }, hit(next, center(label)))) continue;",'    if (!same({ institution: id }, hit(next, center(label)))) {trace({reason:"label-center-hit",actual:hit(next,center(label))});continue;}');
  s=replace(s,"    if (targets.some(({ p, before }) => !same(before, hit(next, p)))) continue;",'    if (targets.some(({ p, before }) => !same(before, hit(next, p)))) {trace({reason:"prior-target-hit",lost:targets.filter(({p,before})=>!same(before,hit(next,p))).map(({p,before})=>({p,before,after:hit(next,p)}))});continue;}');
  s=replace(s,"    if (affected.some((o) => !keepsTapRoom(frame, next, o))) continue;",'    if (affected.some((o) => !keepsTapRoom(frame, next, o))) {trace({reason:"interval"});continue;}');
  s=replace(s,"    if (old.lines.some(({ line }) => !lines.has(line))) continue;",'    if (old.lines.some(({ line }) => !lines.has(line))) {trace({reason:"old-line-missing",ids:old.lines.filter(({line})=>!lines.has(line)).map(o=>o.line.id)});continue;}');
  return replace(s,"    return candidate;",'    trace({reason:"accepted"});return candidate;');
});
scoped("src/touch.ts","function keepsTapRoom(","/** The part of a line",s=>{
  return replace(s,"  return longest(after) >= Math.min(14, longest(before));",`  const afterLength=longest(after), beforeLength=longest(before);
  (globalThis as any).__atlasCompactTrace?.push({phase:"compact-interval",id:o.line.id,afterLength,beforeLength,required:Math.min(14,beforeLength),part});
  return afterLength >= Math.min(14,beforeLength);`);
});
scoped("tests/all-nets.tsx","    closest() {","\n  };\n}\ndeclare global",s=>{
  s=replace(s,"      const found: string[] = [];","      const found: string[] = [];\n      const trace: unknown[]=[];");
  s=replace(s,"        rest(() => picture.show(sky, { ...home, ...at, zoom }));","        (globalThis as any).__atlasCompactTrace=[];\n        rest(() => picture.show(sky, { ...home, ...at, zoom }));");
  s=replace(s,'          if (!symbol || !name)\n            found.push(short.get(id) + " ohne Zeichen oder Namen");',`          if (!symbol || !name) {
            found.push(short.get(id) + " ohne Zeichen oder Namen");
            if(id==="${id}") trace.push({width,height,zoom:zoom/home.zoom,camera:picture.place(),position:{x,y,name,symbol},scene:{items:scene.institutions.map(i=>({id:i.id,x:i.x,y:i.y,name:i.name,symbol:i.symbol})),lines:scene.lines.map(l=>({id:l.line.id,own:l.own,box:l.box,figure:l.figure,from:l.from,to:l.to}))},steps:(globalThis as any).__atlasCompactTrace});
          }`);
  return replace(s,"      return { found, zoom: zoom / home.zoom };","      delete (globalThis as any).__atlasCompactTrace;\n      return { found, zoom: zoom / home.zoom, trace };");
});
scoped("tests/all-nets.spec.ts",'test(`Ganz nah hat jede Institution Zeichen und Namen','  for (const [index, at]',s=>{
  s=replace(s,"const { found, zoom } = await page.evaluate(","const { found, zoom, trace } = await page.evaluate(");
  return replace(s,"    expect(found).toEqual([]);",'    console.log("ATLAS_KULMBACH_TRACE",JSON.stringify({found,zoom,trace}));\n    expect(found).toEqual([]);');
});
