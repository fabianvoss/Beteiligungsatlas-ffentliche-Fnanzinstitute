"""One bounded deterministic octilinear grid router, using fixed physical symbol radii."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import json, math, heapq, time, numpy as np
from scipy.optimize import linear_sum_assignment
G=4
DIR=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]
def norm(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def bbox(p,r):return (p[0]-r,p[1]-r,p[0]+r,p[1]+r)
def over(a,b):return a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]
def boxhit(a,b,q,pad=0):
 lo=0.;hi=1.
 for d in range(2):
  delta=b[d]-a[d]; s=q[d]-pad;t=q[d+2]+pad
  if abs(delta)<1e-10:
   if not s<=a[d]<=t:return False
  else:
   v=sorted(((s-a[d])/delta,(t-a[d])/delta));lo=max(lo,v[0]);hi=min(hi,v[1])
 return lo<=hi
def compress(ps):
 out=[]
 for p in ps:
  if out and norm(p,out[-1])<1e-8:continue
  if len(out)>1:
   u=np.array(out[-1])-out[-2];v=np.array(p)-out[-1]
   if abs(u[0]*v[1]-u[1]*v[0])<1e-8 and np.dot(u,v)>0:out.pop()
  out.append(p)
 return out
def rect_name(p,r,w,h,side):
 x,y=p
 if side==0:return (x+r+3,y-h/2,x+r+3+w,y+h/2)
 if side==1:return (x-r-3-w,y-h/2,x-r-3,y+h/2)
 if side==2:return (x-w/2,y+r+3,x+w/2,y+r+3+h)
 return (x-w/2,y-r-3-h,x+w/2,y-r-3)
def one(f):
 t=time.monotonic();W=f['screen']['width'];H=f['screen']['height']-123
 ns=f['nodes'];ps=[tuple(p) for p in f['positions']];ids=[n['id'] for n in ns];n=len(ids)
 radii=[x['radius'] for x in ns];boxes=[bbox(p,r) for p,r in zip(ps,radii)]
 focus=ids.index(f['f']);target=ids.index(f['b'] if f['f']==f['a'] else f['a'])
 edges=[(ids.index(e['source']),ids.index(e['target'])) for e in f['lines']]
 labels={}
 for i in [focus,target]:
  p=ps[i];r=radii[i];w=ns[i]['width'];h=ns[i]['height']
  order=[3,0,1,2] if p[1]<H/2 else [2,0,1,3]
  for side in order:
   q=rect_name(p,r,w,h,side)
   if q[0]<3 or q[1]<3 or q[2]>W-3 or q[3]>H-3:continue
   if any(over(q,_box) for _box in boxes) or any(over(q,q0) for q0 in labels.values()):continue
   labels[i]=q;break
 fail=[]
 if len(labels)<2:fail.append("endpoint label box unavailable")
 obstacles=boxes+list(labels.values())
 NX=int((W-3)//G)+1;NY=int((H-3)//G)+1
 def pix(c):return c[0]*G,c[1]*G
 def cell(p):return round(p[0]/G),round(p[1]/G)
 blocked=set()
 for x in range(1,NX):
  for y in range(1,NY):
   p=pix((x,y))
   if any(q[0]-2<=p[0]<=q[2]+2 and q[1]-2<=p[1]<=q[3]+2 for q in obstacles):blocked.add((x,y))
 # assign unique grid ports using each institution's exact center and outward angular slots.
 ports={};port_owner={}
 for i,base in enumerate(ps):
  inc=[(j,k) for j,(u,v) in enumerate(edges) for k in ([v] if u==i else [u] if v==i else [])]
  if not inc:continue
  r=radii[i];available=[]
  for j in range(32):
   a=math.tau*j/32;dx,dy=math.cos(a),math.sin(a);d=(r+8)/max(abs(dx),abs(dy))
   c=cell((base[0]+d*dx,base[1]+d*dy));p=pix(c)
   if c in blocked or c in available or not(1<=c[0]<NX and 1<=c[1]<NY):continue
   if any(boxhit(base,p,q) for k,q in enumerate(obstacles) if k!=i):continue
   available.append(c)
  if len(available)<len(inc):
   fail.append(f"ports {ids[i]}: {len(available)}<{len(inc)}");continue
  def cost(k,c):
   v=np.array(ps[k])-base;d=np.array(pix(c))-base
   return 1-float(np.dot(v,d))/(np.linalg.norm(v)*np.linalg.norm(d))+0.002*np.linalg.norm(d)
  C=np.array([[cost(k,c) for c in available] for _,k in inc])
  row,col=linear_sum_assignment(C)
  for a,b in zip(row,col):
   j,k=inc[a];c=available[b];ports[(j,i)]=c;port_owner[c]=(j,i)
 # shortest exposed edges first. Reserve exact used segments; avoid occupied cells / expensive crossings.
 occupied={};used=set();routes=[None]*len(edges)
 order=sorted(range(len(edges)),key=lambda j:(norm(ps[edges[j][0]],ps[edges[j][1]])-radii[edges[j][0]]-radii[edges[j][1]],j))
 def key(a,b):return tuple(sorted((a,b)))
 # precompute valid moves using exact box clipping for cell boundaries.
 valid={}
 for x in range(1,NX):
  for y in range(1,NY):
   a=(x,y)
   if a in blocked:continue
   moves=[]
   for di,(dx,dy) in enumerate(DIR):
    b=x+dx,y+dy
    if not(1<=b[0]<NX and 1<=b[1]<NY) or b in blocked:continue
    if any(boxhit(pix(a),pix(b),q,1.5) for q in obstacles):continue
    moves.append((b,di,math.hypot(dx,dy)*G))
   valid[a]=moves
 for j in order:
  u,v=edges[j];s=ports.get((j,u));g=ports.get((j,v))
  if s is None or g is None:continue
  # Heuristic A* with direction memory; path-specific bends are part of state via last direction.
  queue=[(norm(pix(s),pix(g)),0.,s,8)];dist={(s,8):0.};prev={};finish=None
  while queue:
   _,cost,a,di=heapq.heappop(queue);state=a,di
   if cost!=dist.get(state):continue
   if a==g:finish=state;break
   for b,d,L in valid.get(a,[]):
    if b in port_owner and b not in (s,g):continue
    if key(a,b) in used:continue
    # crossing at diagonal center or shared occupied grid point. Penalize strongly, but don't
    # claim crossing-free from raster alone: exact vector intersection measured separately.
    cross=0
    if b in occupied:cross+=1
    if a[0]!=b[0] and a[1]!=b[1] and key((a[0],b[1]),(b[0],a[1])) in used:cross+=1
    near=sum((b[0]+dx,b[1]+dy) in occupied for dx,dy in DIR)
    value=cost+L+(0 if di in (d,8) else 6)+70*cross+1.5*near+(13 if b[1]<a[1] else 0)
    nxt=b,d
    if value>=dist.get(nxt,math.inf):continue
    dist[nxt]=value;prev[nxt]=state;heapq.heappush(queue,(value+norm(pix(b),pix(g)),value,b,d))
  if finish is None:
   fail.append("unrouted "+f['lines'][j]['id']);continue
  seq=[finish[0]]
  while finish in prev:
   finish=prev[finish];seq.append(finish[0])
  seq.reverse()
  for a,b in zip(seq,seq[1:]):used.add(key(a,b))
  for a in seq:occupied.setdefault(a,[]).append(j)
  routes[j]=compress([ps[u],*[pix(c) for c in seq],ps[v]])
 output={"case":[f[k] for k in ['a','b','f']],"width":W,"height":H,"nodes":[{**x,'x':p[0],'y':p[1]} for x,p in zip(ns,ps)],"edges":[{**e,'path':p} for e,p in zip(f['lines'],routes)],"labels":[{'id':ids[i],'box':q} for i,q in labels.items()],"baselineCross":f['before']['cross'],"failed":fail,"elapsedMs":round((time.monotonic()-t)*1000,1)}
 return output
if __name__=='__main__':
 import sys
 out=[]
 for f in json.load(open(sys.argv[1])):
  o=one(f);out.append(o)
  print(o['case'],len([e for e in o['edges'] if e['path']]),len(o['edges']),o['failed'],o['elapsedMs'],flush=True)
 json.dump(out,open(sys.argv[2],'w'))
