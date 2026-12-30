import { Picture } from "../src/picture.ts";
import { atlas } from "../src/model.ts";
import { sightNets } from "../src/holdings.tsx";
import { calculatedLines, membersOf } from "../src/surroundings.ts";
import { rowsOf, touches, type Line } from "../src/lines.ts";
import { namedCircle } from "../src/selection-names.ts";
import { room } from "../src/circle.ts";
import { nameWidth } from "../src/lettering.ts";
import { symbolSizes } from "../src/sizes.ts";
import { denseArrangement } from "../src/selection-clouds.ts";
import { arrange as beforeRim } from "./star-arrangement-before-rim.ts";
import type { Measure, Screen } from "../src/open-sky.ts";
import type { Point } from "../src/point.ts";
import { ends, isOwn, type Frame } from "../src/frame.ts";
import { center, passage, gap, square, overlaps } from "../src/point.ts";
import { within } from "../src/way-layout.ts";
import { visibleStrokeLength } from "../src/texts.ts";
import {
  hit,
  hitReference,
  sceneOf,
  type Drawn,
  type Scene,
} from "../src/touch.ts";

// Capture the Picture the application actually uses, not another simulation.
let live: Picture | undefined;
const resize = Picture.prototype.resize;
Picture.prototype.resize = function (...args) {
  live = this;
  return Reflect.apply(resize, this, args);
};
const show = Picture.prototype.show;
Picture.prototype.show = function (...args) {
  live = this;
  return Reflect.apply(show, this, args);
};

export type PictureObserver = {
  look: (id: string) => ReturnType<Picture["look"]>;
  hit: (p: Point) => ReturnType<Picture["hit"]>;
  referenceHit: (p: Point) => ReturnType<typeof hitReference>;
  zoom: () => number | undefined;
  screen: () => Frame["screen"] | undefined;
  note: (foot: number) => void;
  hold: (held: boolean) => void;
  move: (factor: number, from: Point, to?: Point) => void;
  frame: () => Frame | undefined;
  scene: () => Scene | undefined;
  opening: () => void;
  markerAudit: () => ReturnType<typeof auditMarkers>;
  lbbwAudit: typeof lbbwAudit;
  lbbwShift: typeof lbbwShift;
  lbbwNear: typeof lbbwNear;
  surveyClouds: typeof surveyClouds;
  openingVisibility: (
    strokes: readonly { from: Point; to: Point; alpha: number }[],
  ) => ReturnType<typeof openingVisibility>;
};

declare global {
  interface Window {
    atlasPicture?: PictureObserver;
  }
}
function auditMarkers(f: Frame | undefined) {
  if (!f?.figures.some((x) => x.marker)) return;
  const before = { ...f, figures: f.figures.filter((x) => !x.marker) };
  const old = sceneOf(before).lines,
    after = new Map(sceneOf(f).lines.map((t) => [t.line.id, t]));
  const exact = (frame: Frame, t: Drawn, p: Point) => {
    const h = hit(frame, p),
      reference = hitReference(frame, p);
    const id = (h: ReturnType<typeof hit>) =>
      h && ("line" in h ? "line:" + h.line.id : "institution:" + h.institution);
    if (id(h) !== id(reference))
      throw new Error("Cloud candidate changed exact marker audit hit");
    return !!h && "line" in h && h.line === t.line;
  };
  const robust = (frame: Frame, t: Drawn) => {
    const c = center(t.box),
      p = { x: Math.round(c.x), y: Math.round(c.y) };
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        if (!exact(frame, t, { x: p.x + x, y: p.y + y })) return false;
    if (t.figure) return true;
    const dx = t.to.x - t.from.x,
      dy = t.to.y - t.from.y,
      d = Math.hypot(dx, dy);
    for (let i = -7; i <= 7; i++)
      if (
        !exact(frame, t, {
          x: Math.round(p.x + (dx / d) * i),
          y: Math.round(p.y + (dy / d) * i),
        })
      )
        return false;
    return true;
  };
  const proof = old.flatMap((t) => {
    const p = center(t.box);
    if (!exact(before, t, p)) return [];
    const n = after.get(t.line.id),
      q = n && center(n.box);
    const own =
      t.own ||
      t.line.source === f.selection?.id ||
      t.line.target === f.selection?.id;
    return [
      {
        id: t.line.id,
        own,
        oldFigure: t.figure,
        newFigure: n?.figure,
        moved: !!q && Math.hypot(p.x - q.x, p.y - q.y) > 1e-6,
        oldRobust: robust(before, t),
        newRobust: !!n && robust(f, n),
        same: !!n && !!q && exact(f, n, q),
      },
    ];
  });
  const allowedWeak = proof
    .filter(
      (t) =>
        t.same &&
        t.moved &&
        !t.oldRobust &&
        !t.newRobust &&
        !t.own &&
        !t.oldFigure &&
        !t.newFigure,
    )
    .map((t) => t.id);
  const allow = new Set(allowedWeak);
  const visible = {
      left: 0,
      top: 0,
      right: f.screen.width,
      bottom: f.screen.height - f.screen.foot,
    },
    drawn = [...f.open],
    known = new Set(drawn.map((o) => o.line));
  for (const line of f.shown.recorded) {
    if (known.has(line) || (f.selection && isOwn(line, f.selection))) continue;
    const [from, to] = ends(line, f);
    if (passage(from, to, visible)) drawn.push({ line, from, to, own: false });
  }
  const erased = (frame: Frame) => [
      ...frame.labels.values(),
      ...frame.figures,
      ...(frame.headings ?? []),
    ],
    a = erased(before),
    b = erased(f);
  return {
    oldExact: proof.length,
    oldRobust: proof.filter((t) => t.oldRobust).length,
    moved: proof.filter((t) => t.moved).length,
    movedRobust: proof.filter((t) => t.moved && t.newRobust).length,
    allowedWeak,
    missing: proof.filter((t) => !t.same).map((t) => t.id),
    degraded: proof
      .filter(
        (t) =>
          (t.own || t.oldRobust || t.moved) && !t.newRobust && !allow.has(t.id),
      )
      .map((t) => t.id),
    newlyWholeHidden: drawn
      .filter(
        (o) =>
          visibleStrokeLength(o, visible, a) > 1e-6 &&
          visibleStrokeLength(o, visible, b) <= 1e-6,
      )
      .map((o) => o.line.id),
  };
}

// Actual production gate survey, without paying for the surroundingNet which
// is laid out *after* the cloud eligibility decision. The area prefilter is
// the exact necessary rejection already in denseArrangement, in native fonts.
function surveyClouds(ids: readonly string[], screens: readonly Screen[]) {
  const internal = live as unknown as {
    last: Frame;
    text: Measure;
    nets: {
      roomFor(
        id: string,
        old: Map<string, Point>,
        figures: ReadonlyMap<string, readonly Line[]>,
        screen: Screen,
      ): number;
    };
  };
  const { last, text: measure, nets } = internal,
    recorded = last.shown.recorded,
    sky = last.sky;
  const counts = new Map<string, Record<string, number>>();
  const positives = [],
    areaCandidates = [],
    boundaries = [];
  for (const id of ids) {
    const sights = sightNets(id, []);
    const variants = [
      { view: "direct", own: recorded.filter((l) => touches(l, id)) },
      ...(sights
        ? [
            {
              view: "influence",
              own: calculatedLines(sights.influence.net).filter((l) =>
                touches(l, id),
              ),
            },
            {
              view: "assets",
              own: calculatedLines(sights.assets.net).filter((l) =>
                touches(l, id),
              ),
            },
          ]
        : []),
    ];
    for (const shape of screens)
      for (const { view, own } of variants) {
        const screen = {
          ...shape,
          foot: view !== "direct" && shape.narrow ? 28 : 0,
        };
        const key = [shape.width, shape.height, shape.narrow, view].join("/");
        const c = counts.get(key) ?? {
          checked: 0,
          areaReject: 0,
          boundaryChecked: 0,
          areaCandidate: 0,
          gapReject: 0,
          nearReject: 0,
          layoutReject: 0,
          positive: 0,
        };
        counts.set(key, c);
        c.checked++;
        const members = membersOf(atlas.graph, id, own),
          diameter = symbolSizes(screen.narrow).small;
        const figures = new Map<string, Line[]>();
        for (const line of own)
          if (line.value) {
            const other = line.source === id ? line.target : line.source;
            figures.set(other, [...(figures.get(other) ?? []), line]);
          }
        const area = members.reduce(
          (sum, m) =>
            sum +
            diameter * diameter +
            Math.min(
              ...[72, nameWidth, 130, 150].map((wrap) => {
                const b = measure.block(
                  m.id,
                  (figures.get(m.id) ?? []).flatMap(rowsOf),
                  wrap,
                );
                return b.width * b.height;
              }),
            ),
          diameter * diameter,
        );
        const available = screen.width * (screen.height - screen.foot);
        const areaReject = area <= available;
        if (areaReject) c.areaReject++;
        else c.areaCandidate++;
        // A mathematical area rejection is necessary regardless of old circle
        // or near limit. Independently execute production gate for all near
        // boundary rejects (>=85% of capacity), and the actual known fixtures.
        const boundary =
          areaReject &&
          (area >= 0.85 * available ||
            ["svbw", "svwl", "svb", "svn", "sgvht", "helaba"].includes(id));
        if (areaReject && !boundary) continue;
        if (boundary) c.boundaryChecked++;
        const old = namedCircle(
          id,
          members,
          own,
          sky,
          room(screen.width, screen.height - screen.foot, members.length),
          screen,
          measure,
          recorded,
        );
        const points = [...old.values()];
        let gap = Infinity;
        for (let i = 0; i < points.length; i++)
          for (let j = 0; j < i; j++)
            gap = Math.min(
              gap,
              Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y),
            );
        let near: number | undefined;
        const oldNear = () =>
          (near ??= nets.roomFor(id, old, figures, screen)) >= 12;
        const plan = denseArrangement(
          id,
          members,
          own,
          old,
          screen,
          measure,
          oldNear,
        );
        const result = {
          id,
          view,
          screen,
          area,
          available,
          gap: Number.isFinite(gap) ? gap : null,
          near,
          own: own.map((l) => l.id),
          memberCount: members.length,
          positive: !!plan,
        };
        if (boundary) {
          boundaries.push(result);
          if (plan)
            throw new Error(
              "Exact necessary area prefilter false negative " + id,
            );
        } else {
          areaCandidates.push(result);
          if (plan) {
            c.positive++;
            const measured = members.map((m) => ({
              ...m,
              rows: (figures.get(m.id) ?? []).flatMap(rowsOf),
            }));
            const oldPlan = beforeRim(
              measured,
              screen,
              measure,
              screen.narrow ? id : undefined,
            );
            const relativeSame =
              JSON.stringify([...plan.at]) ===
                JSON.stringify([...oldPlan.at]) &&
              JSON.stringify([...plan.opens]) ===
                JSON.stringify([...oldPlan.opens]) &&
              JSON.stringify(plan.clouds) === JSON.stringify(oldPlan.clouds);
            if (!relativeSame)
              throw new Error(
                "Rim correction changed relative cloud geometry " + id,
              );
            positives.push({
              ...result,
              headings: plan.clouds.map((g) => g.heading.text),
              relativeSame,
              oldMiddle: oldPlan.middle,
              middle: plan.middle,
              shift: plan.middle.y - oldPlan.middle.y,
            });
          } else if (gap >= diameter + 2) c.gapReject++;
          else if (gap >= diameter / 2 && !oldNear()) c.nearReject++;
          else c.layoutReject++;
        }
      }
  }
  return { ids, counts: [...counts], positives, areaCandidates, boundaries };
}

function openingVisibility(
  f: Frame | undefined,
  strokes: readonly { from: Point; to: Point; alpha: number }[],
) {
  if (!f) return undefined;
  const visible = {
    left: 0,
    top: 0,
    right: f.screen.width,
    bottom: f.screen.height - f.screen.foot,
  };
  const erased = [...f.labels.values(), ...f.figures, ...(f.headings ?? [])];
  const remaining = [...strokes];
  return f.open
    .filter((o) => o.own)
    .map((o) => {
      const i = remaining.findIndex(
        (s) =>
          Math.hypot(s.from.x - o.from.x, s.from.y - o.from.y) < 1e-6 &&
          Math.hypot(s.to.x - o.to.x, s.to.y - o.to.y) < 1e-6 &&
          s.alpha > 0,
      );
      if (i >= 0) remaining.splice(i, 1);
      return {
        id: o.line.id,
        painted: i >= 0,
        visible: visibleStrokeLength(o, visible, erased),
      };
    });
}


function lbbwAudit() {
  const f=(live as unknown as {last:Frame}).last;
  const sel=f.selection;
  if(!f.active || sel?.id!=="lbbw" || !sel.way) throw Error("Not the actual LBBW way");
  const route=sel.way.lines;
  const ids=new Set(route.flatMap(l=>[l.source,l.target]));
  if(route.length!==14||ids.size!==9||!ids.has("mbg-baden-wuerttemberg"))
    throw Error("Actual route identity changed");
  const sc=sceneOf(f);
  const members=sc.institutions.filter(n=>ids.has(n.id));
  const lines=sc.lines.filter(l=>l.own);
  const found=members.map(n=>({id:n.id,x:n.x,y:n.y,radius:n.size/2,symbol:n.symbol,pale:n.pale,name:!!n.name,nameBox:n.name}));
  const byId=new Map(found.map(n=>[n.id,n]));
  const hitId=(p:Point)=>{
    const h=live!.hit(p), ref=hitReference(f,p);
    const id=(x:typeof h)=>x&&("line" in x?"line:"+x.line.id:"institution:"+x.institution);
    if(id(h)!==id(ref))throw Error("Exact/reference hit disagreement");
    return id(h);
  };
  const chord=(a:Point,b:Point,n:typeof found[number])=>
    within(a,b,square(n,n.radius),1)>0;
  const chords=lines.flatMap(l=>found.filter(n=>n.id!==l.line.source&&n.id!==l.line.target&&chord(l.from,l.to,n)).map(n=>({line:l.line.id,station:n.id})));
  const crossing=(a:Point,b:Point,c:Point,d:Point)=>{
    const turn=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const s=(a:Point,b:Point,c:Point)=>Math.abs(turn(a,b,c))<=1e-10*gap(a,b)*gap(a,c)?0:Math.sign(turn(a,b,c));
    return s(a,b,c)*s(a,b,d)<0&&s(c,d,a)*s(c,d,b)<0;
  };
  const crossingPairs=lines.flatMap((l,i)=>lines.slice(i+1).filter(o=>new Set([l.line.source,l.line.target,o.line.source,o.line.target]).size===4&&crossing(l.from,l.to,o.from,o.to)).map(o=>[l.line.id,o.line.id].sort().join(" / "))).sort();
  const floor=f.screen.height-f.screen.foot-20;
  const rim=found.filter(n=>n.x-n.radius<3||n.x+n.radius>f.screen.width-3||n.y-n.radius<3||n.y+n.radius>floor-3).map(n=>n.id);
  const overlapsOwn=found.flatMap((n,i)=>found.slice(i+1).filter(o=>overlaps(square(n,n.radius),square(o,o.radius))).map(o=>n.id+"/"+o.id));
  const short=lines.filter(l=>gap(l.from,l.to)-byId.get(l.line.source)!.radius-byId.get(l.line.target)!.radius<26||l.from.y>=l.to.y).map(l=>l.line.id);
  const lineAudit=lines.map(l=>{
    let run=0,best=0;
    if(!l.figure){
      const len=gap(l.from,l.to);
      for(let d=0;d<=len;d++){
        const t=d/len;
        const p={x:l.from.x+(l.to.x-l.from.x)*t,y:l.from.y+(l.to.y-l.from.y)*t};
        if(hitId(p)==="line:"+l.line.id)best=Math.max(best,++run);else run=0;
      }
    }
    return {id:l.line.id,source:l.line.source,target:l.line.target,from:l.from,to:l.to,figure:l.figure,box:l.box,centerHit:hitId(center(l.box)),bareInterval:l.figure?null:best-1};
  });
  const allText=[...members.flatMap(n=>n.name?[{id:n.id,box:n.name}]:[]),...lines.flatMap(l=>l.figure?[{id:l.line.id,box:l.box}]:[])];
  const textOverlap=allText.flatMap((t,i)=>allText.slice(i+1).filter(o=>overlaps(t.box,o.box)).map(o=>t.id+"/"+o.id));
  const textChords=lines.flatMap(l=>allText.filter(t=>t.id!==l.line.source&&t.id!==l.line.target&&t.id!==l.line.id&&within(l.from,l.to,t.box)>0).map(t=>l.line.id+" / "+t.id));
  return {screen:f.screen,camera:f.camera,morph:f.morph,z:f.camera.k/sel.k0,route:route.map(l=>l.id),members:found.map(n=>({...n,centerHit:hitId(n)})),lineAudit,chords,crossingPairs,rim,overlapsOwn,short,textOverlap,textChords};
}
function lbbwShift() {
  const a=lbbwAudit();
  if(!a.chords.length) return {status:"no-chord",before:a};
  if(a.chords.length!==1||a.chords[0].line!=="step lbbw kgg-allgemein-baden-wuerttemberg"||a.chords[0].station!=="kgg-gartenbau-baden-wuerttemberg")
    return {status:"different-blocker",before:a};
  const station=a.members.find(n=>n.id===a.chords[0].station)!;
  // Exact forbidden x intervals at this station's unchanged horizontal rank.
  const intervals:[number,number][]=[];
  const r=station.radius+1;
  for(const l of a.lineAudit){
    if(l.source===station.id||l.target===station.id)continue;
    const lo=Math.max(Math.min(l.from.y,l.to.y),station.y-r);
    const hi=Math.min(Math.max(l.from.y,l.to.y),station.y+r);
    if(lo>hi)continue;
    const x=(y:number)=>l.from.x+(l.to.x-l.from.x)*(y-l.from.y)/(l.to.y-l.from.y);
    const [x0,x1]=l.from.y===l.to.y?[l.from.x,l.to.x]:[x(lo),x(hi)];
    intervals.push([Math.min(x0,x1)-r,Math.max(x0,x1)+r]);
  }
  for(const n of a.members){
    if(n.id!==station.id&&Math.abs(n.y-station.y)<n.radius+station.radius)
      intervals.push([n.x-n.radius-station.radius,n.x+n.radius+station.radius]);
  }
  intervals.sort((x,y)=>x[0]-y[0]);
  const joined:[number,number][]=[];
  for(const x of intervals){
    const last=joined.at(-1);
    if(last&&x[0]<=last[1])last[1]=Math.max(last[1],x[1]);
    else joined.push([...x]);
  }
  const block=joined.find(x=>x[0]<=station.x&&station.x<=x[1]);
  if(!block)return {status:"no-boundary",before:a};
  const candidates=[block[0]-1e-6,block[1]+1e-6].filter(x=>x>=station.radius+3&&x<=a.screen.width-3-station.radius).sort((x,y)=>Math.abs(x-station.x)-Math.abs(y-station.x));
  if(!candidates.length)return {status:"no-boundary",before:a};
  const dx=candidates[0]-station.x;
  const frame=(live as unknown as {last:Frame}).last;
  const net=frame.selection!.net as Map<string,Point>;
  const old=net.get(station.id)!;
  const scale=frame.morph*frame.camera.k/frame.selection!.k0;
  if(!(scale>0))throw Error("Way is not standing");
  // Diagnostic-only mutation of the actual live Picture selection, never production code.
  net.set(station.id,{...old,x:old.x+dx/scale});
  live!.draw();
  return {status:"shifted",before:a,dx,block};
}
function lbbwNear() {
  const f=(live as unknown as {last:Frame}).last;
  const ids=new Set(f.selection!.way!.lines.flatMap(l=>[l.source,l.target]));
  const sc=sceneOf(f);
  const names=sc.institutions.filter(n=>ids.has(n.id)&&n.symbol&&n.name&&"institution" in (live!.hit(n)??{})&&(live!.hit(n) as {institution:string}).institution===n.id).map(n=>n.id);
  const figures=sc.lines.filter(l=>l.own&&l.figure&&"line" in (live!.hit(center(l.box))??{})&&(live!.hit(center(l.box)) as {line:Line}).line===l.line).map(l=>l.line.id);
  return {names,figures};
}

window.atlasPicture = {
  lbbwAudit,
  lbbwShift,
  lbbwNear,
  look: (id) => live?.look(id),
  hit: (p) => live?.hit(p),
  referenceHit: (p) => {
    const f = (live as unknown as { last?: Frame } | undefined)?.last;
    return f && hitReference(f, p);
  },
  zoom: () => live?.place().zoom,
  screen: () => (live as unknown as { last?: Frame } | undefined)?.last?.screen,
  note: (foot) => {
    const frame = (live as unknown as { last: Frame }).last;
    live!.show({ ...frame.shown, foot }, "here");
  },
  hold: (held) => live!.hold(held),
  move: (factor, from, to) => live!.move(factor, from, to),
  frame: () => (live as unknown as { last?: Frame } | undefined)?.last,
  scene: () => {
    const f = (live as unknown as { last?: Frame } | undefined)?.last;
    return f && sceneOf(f);
  },
  opening: () => {
    const f = (live as unknown as { last: Frame }).last;
    live!.show(f.shown, "opening");
  },
  markerAudit: () =>
    auditMarkers((live as unknown as { last?: Frame } | undefined)?.last),
  surveyClouds,
  openingVisibility: (strokes) =>
    openingVisibility(
      (live as unknown as { last?: Frame } | undefined)?.last,
      strokes,
    ),
};
