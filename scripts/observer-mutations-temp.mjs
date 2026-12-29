import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const controls='tests/controls.ts', camera='src/camera.ts';
const originals = new Map([controls,camera].map(p=>[p,fs.readFileSync(p,'utf8')]));
const digest=s=>createHash('sha256').update(s).digest('hex');
const restore=()=>{ for(const [p,s] of originals){fs.writeFileSync(p,s);assert.equal(digest(fs.readFileSync(p)),digest(s));}};
function mutate(p,before,after){let s=originals.get(p);assert.equal(s.split(before).length,2);fs.writeFileSync(p,s.replace(before,after));}
const project=process.env.TEST_PROJECT;
const full='An SVN heran|Halb herausgezoomt und anderswo heran|Auch nach der Gesamtansicht';
function run(name,grep,count,expected){
 const file=process.cwd()+'/observer-'+name+'.json';
 const result=spawnSync('pnpm',['exec','playwright','test','tests/explore.spec.ts','tests/release.spec.ts','--project='+project,'--workers=1','--reporter=json','-g',grep],{encoding:'utf8',env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_FILE:file},timeout:240000});
 assert.equal(result.error,undefined);
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 const cases=[];
 function walk(s){for(const x of s.specs??[])for(const t of x.tests??[])cases.push({title:x.title,status:t.results.at(-1)?.status,errors:t.results.at(-1)?.errors?.map(e=>[e.message,e.stack,e.location?.file+':'+e.location?.line].filter(Boolean).join('\n'))??[]});for(const child of s.suites??[])walk(child);}
 for(const s of data.suites)walk(s);
 console.log(JSON.stringify({name,project,exit:result.status,cases},null,2));
 assert.equal(cases.length,count);
 assert.equal(data.errors.length,0);
 if(!expected){assert.equal(result.status,0);assert(cases.every(c=>c.status==='passed'));return;}
 assert.equal(result.status,1);
 for(const c of cases){assert.equal(c.status,'failed','not an assertion failure: '+c.title);const errors=c.errors.join('\n').replace(/\x1b\[[0-9;]*m/g,'');assert(expected(c.title,errors),c.title+' wrong failure: '+errors);}
}
try {
 run('baseline',full,5);
 mutate(controls,'if (!phone(page)) {','if (direction === "in") return;\n  if (!phone(page)) {');
 run('no-inward-gesture','An SVN heran|Halb herausgezoomt und anderswo heran',3,(t,e)=>t.startsWith('An SVN')?e.includes('toBeGreaterThan')&&e.includes('1.1'):e.includes('A pinch actually enlarged the map'));
 restore();
 mutate(camera,'const home = wholeSky(sky);','const home = { ...wholeSky(sky), x: wholeSky(sky).x + 12 / sky.fit };');
 run('wrong-home','An SVN heran',1,(_,e)=>(/explore\.spec\.ts:63\b/.test(e)&&e.includes('toBeLessThan'))||(/explore\.spec\.ts:61\b/.test(e)&&e.includes('toBe')));
 restore();
 mutate(camera,'if (selection && left) {','if (false && selection && left) {');
 run('no-selection-restore','Auch nach der Gesamtansicht',2,(_,e)=>e.includes('toHaveText')||e.includes('toBeVisible'));
 restore();
 run('restored',full,5);
} finally {restore();}
