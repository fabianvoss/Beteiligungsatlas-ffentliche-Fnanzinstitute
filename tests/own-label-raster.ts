import type { Scene } from "../src/picture.ts";
import { lineHeight } from "../src/lettering.ts";

/** Observe only the actual own-name drawing operations and replay their exact
 * glyph raster on a transparent canvas; empty corners of its text box are not
 * evidence of an obscured symbol. */
export function ownNameRaster<T>(
  canvas: HTMLCanvasElement,
  place: Scene["institutions"][number],
  draw: () => T,
) {
  const name = place.name!;
  const source = canvas.getContext("2d")!;
  const scratch = document.createElement("canvas");
  scratch.width = canvas.width;
  scratch.height = canvas.height;
  const mask = scratch.getContext("2d")!;
  const fill = source.fillText;
  const stroke = source.strokeText;
  const x = name.align === "left" ? name.left + 2 : name.align === "right" ? name.right - 2 : (name.left + name.right) / 2;
  const expected = name.lines.map((text,i)=>({text,x,y:name.top+(i+0.5)*lineHeight.name}));
  const fills = new Set<number>(), strokes = new Set<number>();
  let exact = true;
  const replay=(kind:"fillText"|"strokeText", text:string, x:number,y:number,max?:number)=>{
    const i=expected.findIndex(w=>w.text===text&&Math.hypot(w.x-x,w.y-y)<1e-6);
    if(i<0)return;
    const t=source.getTransform();
    if(source.globalCompositeOperation!=="source-over"||source.shadowBlur!==0||source.shadowOffsetX!==0||source.shadowOffsetY!==0||source.filter!=="none")exact=false;
    mask.setTransform(t);
    mask.font=source.font;
    mask.textAlign=source.textAlign;
    mask.textBaseline=source.textBaseline;
    mask.direction=source.direction;
    mask.lineWidth=source.lineWidth;
    mask.lineJoin=source.lineJoin;
    mask.miterLimit=source.miterLimit;
    mask.lineCap=source.lineCap;
    mask.globalAlpha=source.globalAlpha;
    mask.fillStyle=source.fillStyle;
    mask.strokeStyle=source.strokeStyle;
    if(max===undefined)mask[kind](text,x,y);else mask[kind](text,x,y,max);
    (kind==="fillText"?fills:strokes).add(i);
  };
  source.fillText=function(text,x,y,max){
    replay("fillText",text,x,y,max);
    if(max===undefined)fill.call(this,text,x,y);else fill.call(this,text,x,y,max);
  };
  source.strokeText=function(text,x,y,max){
    replay("strokeText",text,x,y,max);
    if(max===undefined)stroke.call(this,text,x,y);else stroke.call(this,text,x,y,max);
  };
  let value:T;
  try { value=draw(); } finally {source.fillText=fill;source.strokeText=stroke;}
  const t=source.getTransform();
  const cx=t.a*place.x+t.c*place.y+t.e, cy=t.b*place.x+t.d*place.y+t.f;
  const ratio=Math.hypot(t.a,t.b);
  const radius=(place.size/2-1)*ratio;
  const left=Math.max(0,Math.floor(cx-radius)),top=Math.max(0,Math.floor(cy-radius));
  const width=Math.min(canvas.width-left,Math.ceil(cx+radius)-left),height=Math.min(canvas.height-top,Math.ceil(cy+radius)-top);
  const data=width>0&&height>0?mask.getImageData(left,top,width,height).data:new Uint8ClampedArray();
  let overlapPixels=0,maxAlpha=0,allAlpha=0;
  for(let yy=0;yy<height;yy++)for(let xx=0;xx<width;xx++){
    if(Math.hypot(left+xx+0.5-cx,top+yy+0.5-cy)>=radius)continue;
    const alpha=data[(yy*width+xx)*4+3];
    if(alpha>0){overlapPixels++;maxAlpha=Math.max(maxAlpha,alpha);allAlpha+=alpha;}
  }
  return {value,proof:{exact,expected:expected.length,fills:fills.size,strokes:strokes.size,overlapPixels,maxAlpha,allAlpha,radius}};
}
