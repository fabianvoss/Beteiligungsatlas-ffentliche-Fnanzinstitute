import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {atlas,hyphenated} = await import(pathToFileURL(resolve(process.env.STOCK_CHECKOUT, "src/model.ts")).href);
const {stepLines} = await import(pathToFileURL(resolve(process.env.STOCK_CHECKOUT, "src/surroundings.ts")).href);
const {Lettering} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/lettering.ts")).href);
const {plexWidth} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "tests/plex-widths.ts")).href);
const {layoutWay} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/way-layout.ts")).href);
const {figureWidth} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/lines.ts")).href);
const {halfSymbol} = await import(pathToFileURL(resolve(process.env.CODE_CHECKOUT, "src/sizes.ts")).href);
const names = new Map(atlas.graph.institutions.map(i=>[i.id,i.short]));
const measure = new Lettering(id=>hyphenated(names.get(id)),plexWidth);
const {createHash}=await import('node:crypto');
if(createHash('sha256').update(JSON.stringify(atlas.graph,(_,v)=>typeof v==='bigint'?v+'n':v)).digest('hex')!=='0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe')throw Error('wrong graph digest');
if (atlas.graph.institutions.length!==2197||atlas.graph.relationships.length!==3350) throw Error('wrong graph');
const specs=[
 ['svb','bgg-bayern','assetsNet'], ['svb','bgg-bayern','assetsNet','bgg-bayern','svb'], ['svb','bgg-bayern','influenceNet','bgg-bayern'],
 ['lbbw','mbg-baden-wuerttemberg','assetsNet'], ['lbbw','mbg-baden-wuerttemberg','influenceNet'],
 ['helaba','s-markt-mehrwert-geschaeftsfuehrung','assetsNet'], ['ni','nordlb','assetsNet'], ['helaba','private-equity-thueringen','assetsNet'], ['landkreis-mayen-koblenz','oev-online-dienste','assetsNet'], ['landkreis-kelheim','assistance-partner-verwaltung','assetsNet'],
];
const fixtures=[];
for(const [a,b,v,f=a,lookup=f] of specs){
 const s=atlas[v](lookup,[]).stakes.find(s=>s.source===a&&s.target===b);
 if(!s){console.error('not found',a,b,v,f,lookup);continue;}
 const lines=stepLines(s.steps);
 const ids=[...new Set(lines.flatMap(l=>[l.source,l.target]))];
 const nodes=ids.map(id=>({id,name:names.get(id),radius:halfSymbol(id===f,true),...measure.block(id)}));
 const edges=lines.map(l=>({from:l.source,to:l.target,figure:l.value?figureWidth(l,measure):undefined}));
 for (const [width,height] of [[393,538],[393,545],[375,538],[414,545]]) {
 const screen={width,height,foot:103,narrow:true};const old=layoutWay(nodes,edges,{width,height:height-123,down:true});
 fixtures.push({a,b,v,f,nodes,edges,lines,screen,old:{...old,places:[...old.places]}});
 }
}
console.log(JSON.stringify(fixtures));
