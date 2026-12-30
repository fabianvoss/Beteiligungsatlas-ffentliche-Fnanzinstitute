// Pure route geometry shared by SVG paint, hit, clipping, name and figure placement.
export const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
export const segments=p=>p.slice(1).map((b,i)=>[p[i],b]);
export const length=p=>segments(p).reduce((s,[a,b])=>s+gap(a,b),0);
export function along(p,d){for(const [a,b] of segments(p)){const l=gap(a,b);if(d<=l)return mix(a,b,l?d/l:0);d-=l;}return p.at(-1)}
export const box=(p,r)=>[p[0]-r,p[1]-r,p[0]+r,p[1]+r];
export const center=q=>[(q[0]+q[2])/2,(q[1]+q[3])/2];
export const contains=(q,p)=>p[0]>=q[0]&&p[0]<=q[2]&&p[1]>=q[1]&&p[1]<=q[3];
export const over=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const expand=(q,r)=>[q[0]-r,q[1]-r,q[2]+r,q[3]+r];
export function meets(a,b,q,pad=0){q=expand(q,pad);let lo=0,hi=1;for(let i=0;i<2;i++){let d=b[i]-a[i];if(Math.abs(d)<1e-10){if(a[i]<q[i]||a[i]>q[i+2])return false;}else{const t=[(q[i]-a[i])/d,(q[i+2]-a[i])/d].sort((a,b)=>a-b);lo=Math.max(lo,t[0]);hi=Math.min(hi,t[1]);}}return lo<=hi;}
export function distanceTo(a,b,p){const v=[b[0]-a[0],b[1]-a[1]],l=v[0]**2+v[1]**2;const t=Math.max(0,Math.min(1,l?((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])/l:0));return gap(mix(a,b,t),p)}
export const pathDistance=(path,p)=>Math.min(...segments(path).map(([a,b])=>distanceTo(a,b,p)));
export const pathMeets=(path,q,pad=0)=>segments(path).some(([a,b])=>meets(a,b,q,pad));
export const svgPath=p=>p.map((a,i)=>(i?'L':'M')+a.join(' ')).join(' ');
const nameBox=(p,r,w,h,side)=>side===0?[p[0]+r+3,p[1]-h/2,p[0]+r+3+w,p[1]+h/2]:side===1?[p[0]-r-3-w,p[1]-h/2,p[0]-r-3,p[1]+h/2]:side===2?[p[0]-w/2,p[1]+r+3,p[0]+w/2,p[1]+r+3+h]:[p[0]-w/2,p[1]-r-3-h,p[0]+w/2,p[1]-r-3];
export function zoomGrip(caseData,cam,point,target,factor){
 const k=Math.max(1,Math.min(2.4/.44,cam.k*factor)), world=[(point[0]-cam.x)/cam.k,(point[1]-cam.y)/cam.k];
 // Match the explicit public grip semantics in the prototype; clamp to transformed route
 // extents, allowing half-viewport panning so endpoint and edge grips can reach center.
 const x=target[0]-world[0]*k,y=target[1]-world[1]*k;
 const {width:w,height:h}=caseData;
 return {k,x:Math.max(w/2-w*k,Math.min(w/2,x)),y:Math.max(h/2-h*k,Math.min(h/2,y))};
}
export function frame(data,cam={k:1,x:0,y:0}){
 const at=p=>[cam.x+p[0]*cam.k,cam.y+p[1]*cam.k],screen=[0,0,data.width,data.height];
 const nodes=data.nodes.map(n=>({...n,p:at([n.x,n.y])}));
 const movedEdges=data.edges.filter(e=>e.path).map(e=>({...e,path:e.path.map(at)}));
 const nodesById=new Map(nodes.map(n=>[n.id,n]));
 const labels=[],figures=[];
 const fit=q=>q[0]>=3&&q[1]>=3&&q[2]<=screen[2]-3&&q[3]<=screen[3]-3;
 const free=q=>fit(q)&&!nodes.some(n=>over(q,box(n.p,n.radius+2)))&&!labels.some(n=>over(q,n.box))&&!figures.some(n=>over(q,n.box));
 const nameFree=q=>free(q)&&!movedEdges.some(e=>pathMeets(e.path,q,1.5));
 if(cam.k===1&&cam.x===0&&cam.y===0){
 for(const l of data.labels){const n=nodesById.get(l.id);if(nameFree(l.box))labels.push({...l,lines:n.lines});}
 }
 const priority=[data.case[2],data.case[2]===data.case[0]?data.case[1]:data.case[0]];
 for(const n of [...nodes].sort((a,b)=>Number(priority.includes(b.id))-Number(priority.includes(a.id)))){
  if(labels.some(l=>l.id===n.id))continue;
  const order=n.p[1]<screen[3]/2?[3,0,1,2]:[2,0,1,3];
  for(const side of order){const q=nameBox(n.p,n.radius,n.width,n.height,side);if(nameFree(q)){labels.push({id:n.id,box:q,lines:n.lines});break}}
 }
 for(const e of movedEdges){
  if(!e.value)continue;const l=length(e.path),w=e.figureWidth||40;
  for(const t of [.5,.4,.6,.3,.7,.2,.8,.25,.75,.15,.85]){
   const p=along(e.path,l*t),q=[p[0]-w/2,p[1]-7,p[0]+w/2,p[1]+7];
   if(free(q)&&!movedEdges.some(o=>o.id!==e.id&&pathMeets(o.path,q,1.5))){figures.push({id:e.id,box:q,text:e.value});break}
  }
 }
 return {nodes,edges:movedEdges,labels,figures,width:data.width,height:data.height};
}
export function hit(f,p){
 if(!contains([0,0,f.width,f.height],p))return;
 const figure=f.figures.find(x=>contains(x.box,p));if(figure)return {kind:"edge",id:figure.id};
 let near,dist=20;
 for(const n of f.nodes){const d=gap(n.p,p);if(d<dist){dist=d;near=n;}}
 if(near)return {kind:"node",id:near.id};
 const label=f.labels.find(x=>contains(x.box,p));if(label)return {kind:"node",id:label.id};
 let edge;dist=12;
 for(const e of f.edges){const d=pathDistance(e.path,p);if(d<dist){dist=d;edge=e}}
 if(edge)return {kind:"edge",id:edge.id};
}
export function interval(f,e){
 let best=0,streak=0,mid;let start=0;
 for(let d=0,l=length(e.path);d<=l;d+=1){const p=along(e.path,d),h=hit(f,p);if(h?.kind==="edge"&&h.id===e.id){if(!streak)start=d;streak++;if(streak>best){best=streak;mid=along(e.path,(start+d)/2)}}else streak=0}
 return {samples:best,span:Math.max(0,best-1),point:mid}
}
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
function intersect(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(c,a),den=cross(u,v),eps=1e-8;
 if(Math.abs(den)<eps){
   if(Math.abs(cross(u,w))>eps)return;
   const i=Math.abs(u[0])>Math.abs(u[1])?0:1;if(Math.abs(u[i])<eps)return;
   const [s,t]=[(c[i]-a[i])/u[i],(d[i]-a[i])/u[i]].sort((a,b)=>a-b),lo=Math.max(0,s),hi=Math.min(1,t);
   if(hi<lo-eps)return;
   return hi-lo>eps?{type:"overlap",points:[mix(a,b,lo),mix(a,b,hi)]}:{type:"contact",points:[mix(a,b,lo)]};
 }
 const s=cross(w,v)/den,t=cross(w,u)/den;
 if(s< -eps||s>1+eps||t< -eps||t>1+eps)return;
 return {type:s>eps&&s<1-eps&&t>eps&&t<1-eps?"strict":"contact",points:[mix(a,b,s)]};
}
export function conflicts(f){
 const chord=[],crossings=[],contacts=[],overlaps=[];
 for(const e of f.edges)for(const n of f.nodes)if(n.id!==e.source&&n.id!==e.target&&pathMeets(e.path,box(n.p,n.radius)))chord.push([e.id,n.id]);
 for(const [i,e] of f.edges.entries())for(const o of f.edges.slice(i+1)){
  const shared=[e.source,e.target].filter(n=>n===o.source||n===o.target);
  const ownBox=shared.map(id=>f.nodes.find(n=>n.id===id)).map(n=>box(n.p,n.radius));
  const seen=new Set();
  for(const [a,b] of segments(e.path))for(const [c,d] of segments(o.path)){
   const h=intersect(a,b,c,d);if(!h)continue;
   if(ownBox.some(q=>h.points.every(p=>contains(q,p))))continue;
   const key=h.type+":"+h.points.map(p=>p.map(x=>Math.round(x*1e6)).join()).join(';');if(seen.has(key))continue;seen.add(key);
   const detail={edges:[e.id,o.id],points:h.points,shared:shared.length>0};
   (h.type==='strict'?crossings:h.type==='contact'?contacts:overlaps).push(detail)
  }
 }
 return {chord,crossings,contacts,overlaps};
}
export function arrowHead(path,r){
 const l=length(path),tip=along(path,Math.max(0,l-r-3)),behind=along(path,Math.max(0,l-r-10));const d=gap(tip,behind)||1;
 const u=[(tip[0]-behind[0])/d,(tip[1]-behind[1])/d];
 return [[tip[0]-u[0]*7-u[1]*4,tip[1]-u[1]*7+u[0]*4],tip,[tip[0]-u[0]*7+u[1]*4,tip[1]-u[1]*7-u[0]*4]];
}
