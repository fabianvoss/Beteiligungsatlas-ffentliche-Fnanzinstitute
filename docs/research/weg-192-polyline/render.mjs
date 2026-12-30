import {svgPath,arrowHead,length,center} from './geometry.mjs';
const col={Kapitalbeteiligung:"#76b8ff",Trägerschaft:"#ffc46d",Mitgliedschaft:"#6de6bc",Zentralbankfunktion:"#de9bfd","Organisatorische Zuordnung":"#aeb8d2",Treuhand:"#ff8da0",Komplementärstellung:"#d6e87a"};
export const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export function svgContent(f,focus){
 const color=e=>col[e.kind]||'#aeb8d2';
 const nodes=new Map(f.nodes.map(n=>[n.id,n]));
 const lines=f.edges.map(e=>{const dash=e.style==="unproven"?"1 4":e.style==="computed"?"6 4":"";return '<path d="'+svgPath(e.path)+'" fill="none" stroke="'+color(e)+'" stroke-width="1.6" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'+ (length(e.path)>=40?'<path d="'+svgPath(arrowHead(e.path,nodes.get(e.target).radius))+'" fill="none" stroke="'+color(e)+'" stroke-width="1.6"/>':'')}).join('');
 const stations=f.nodes.map(n=>'<circle cx="'+n.p[0]+'" cy="'+n.p[1]+'" r="'+(n.id===focus?20:14)+'" fill="#121726" stroke="#92b6d8" stroke-width="1.5"/>'+(n.id===focus?'<circle cx="'+n.p[0]+'" cy="'+n.p[1]+'" r="23" fill="none" stroke="#ffffff" stroke-width="1"/>':'')+'<circle cx="'+n.p[0]+'" cy="'+n.p[1]+'" r="3" fill="#d9eaff"/>').join('');
 const names=f.labels.map(l=>{const q=l.box;return '<rect x="'+q[0]+'" y="'+q[1]+'" width="'+(q[2]-q[0])+'" height="'+(q[3]-q[1])+'" rx="3" fill="#090d18"/>'+l.lines.map((s,i)=>'<text x="'+center(q)[0]+'" y="'+(q[1]+11+14*i)+'" text-anchor="middle" fill="#f3f5ff" font-weight="'+(l.id===focus?700:500)+'" font-size="12">'+esc(s)+'</text>').join('')}).join('');
 const figures=f.figures.map(l=>{const q=l.box,e=f.edges.find(e=>e.id===l.id);return '<rect x="'+q[0]+'" y="'+q[1]+'" width="'+(q[2]-q[0])+'" height="'+(q[3]-q[1])+'" rx="3" fill="#0b101b"/><text x="'+center(q)[0]+'" y="'+(q[1]+11)+'" font-size="11" fill="'+color(e||{})+'" text-anchor="middle">'+esc(l.text)+'</text>'}).join('');
 return '<rect width="100%" height="100%" fill="#090d18"/><g stroke-linecap="round">'+lines+'</g>'+stations+names+figures;
}
