// Isolated native #191 classification; not a production or permanent test.
import { atlas } from "../src/model.ts";
import { Picture } from "../src/picture.ts";
import type { Frame } from "../src/frame.ts";
import { recordedLines } from "../src/surroundings.ts";
import { loadSprites } from "../src/sprites.tsx";

export type Sample = {
  id: string; related: boolean; x: number; y: number; modelSize: number;
  symbol: boolean; name: { left: number; top: number; right: number; bottom: number; lines: readonly string[] } | null;
  paint: { type: string; diameter: number; alpha: number }[];
};

export async function transition(width: number, height: number) {
  await document.fonts.load("500 12px Plex");
  await document.fonts.load("400 11px Plex");
  const [below, above] = [0, 1].map(() => document.createElement("canvas"));
  const sprites = await loadSprites();
  const recorded = recordedLines(atlas.graph), id = "helaba";
  const own = recorded.filter(l => l.source === id || l.target === id);
  const related = new Set(own.flatMap(l => [l.source, l.target]));
  const chosen = { recorded, focus: id, own };
  const sky = { recorded, own: [] };
  const events: (string | null)[] = [];
  let done: (() => void) | undefined;
  const picture = new Picture(below, above, atlas.graph, {
    moving() {},
    rest() { done?.(); done = undefined; },
    focused(focus) {
      events.push(focus ?? null);
      picture.show(focus ? chosen : sky, "here");
    },
  });
  const canvas = above.getContext("2d")!;
  const images = new Map<unknown, string>([
    ...[...sprites.stars].map(([kind, image]) => [image, "star:" + kind] as const),
    ...[...sprites.symbols].map(([kind, image]) => [image, "symbol:" + kind] as const),
  ]);
  let painted = new Map<string, Sample["paint"]>();
  const draw = canvas.drawImage, clear = canvas.clearRect;
  const key = (x: number, y: number) => [x,y].map(v=>v.toFixed(3)).join(",");
  canvas.clearRect = function(...args) { painted = new Map(); clear.apply(this,args); };
  canvas.drawImage = function(...args: unknown[]) {
    const [image,x,y,w,h] = args as [unknown,number,number,number,number];
    if (args.length === 5 && images.has(image) && this.globalAlpha > .01) {
      const k = key(x+w/2,y+h/2), marks = painted.get(k) ?? [];
      marks.push({type:images.get(image)!,diameter:w,alpha:this.globalAlpha});
      painted.set(k,marks);
    }
    Reflect.apply(draw,this,args);
  } as typeof draw;
  const settle = (act:()=>void) => new Promise<void>((resolve,reject)=>{
    const timer = setTimeout(()=>reject(new Error("Native map did not rest")),10000);
    done=()=>{clearTimeout(timer);resolve();};
    act();
  });
  // Read only the exact frame that was composed and painted by the native
  // browser, no synthetic frame or setter. Scene omits stars at these zooms.
  const frame = () => (picture as unknown as {last: Frame}).last;
  const snapshot = (step:string) => {
    const f=frame(), place=picture.place();
    const samples: Sample[]=f.items
      .filter(n=>n.x>=22&&n.x<=width-22&&n.y>=22&&n.y<=height-22)
      .map(n=>{
        const label=f.labels.get(n);
        return {id:n.id,related:related.has(n.id),x:n.x,y:n.y,modelSize:n.size,
          symbol:f.symbols.has(n),
          name:label?{left:label.left,top:label.top,right:label.right,bottom:label.bottom,lines:label.lines}:null,
          paint:painted.get(key(n.x,n.y))??[]};
      });
    return {step,zoom:place.zoom,active:f.active,morph:f.morph,focus:f.selection?.id??null,
      events:[...events],samples};
  };
  const steps: ReturnType<typeof snapshot>[]=[];
  const middle={x:width/2,y:height/2};
  await settle(()=>{picture.show(sky,"home");picture.resize(width,height,1);picture.dress(sprites);});
  await settle(()=>picture.show(chosen,"home"));
  steps.push(snapshot("chosen"));
  for (const z of [1.6,1.25,1.1]) {
    await settle(()=>picture.move(z/picture.place().zoom,middle));
    steps.push(snapshot("out "+z));
  }
  // Release occurs on reversing zoom elsewhere, not on zooming out.
  const low=frame(), focus=low.positions.get(id)!;
  const candidates=low.items.filter(n=>!related.has(n.id)&&n.x>30&&n.x<width-30&&n.y>30&&n.y<height-30)
    .filter(n=>{
      const hit=picture.hit(n);
      return hit&&"institution" in hit&&hit.institution===n.id;
    }).sort((a,b)=>Math.hypot(b.x-focus.x,b.y-focus.y)-Math.hypot(a.x-focus.x,a.y-focus.y)||a.id.localeCompare(b.id));
  const away=candidates.find(n=>Math.hypot(n.x-focus.x,n.y-focus.y)>90);
  if (!away) {picture.destroy();return {events,steps,anchor:null};}
  const anchor={id:away.id,x:away.x,y:away.y};
  for (const z of [1.2,1.35,1.5,1.6]) {
    await settle(()=>picture.move(z/picture.place().zoom,anchor));
    steps.push(snapshot("in "+z));
  }
  picture.destroy();
  return {events,steps,anchor};
}
declare global { interface Window { temporary191Transition: typeof transition } }
window.temporary191Transition=transition;
