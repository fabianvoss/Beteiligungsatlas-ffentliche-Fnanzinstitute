import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, json,subprocess, time
from scipy.optimize import least_squares
def contacts(p,ed):
    a=p[ed[:,0]];b=p[ed[:,1]]
    strict=deg=0
    for i,(u,v) in enumerate(ed):
      for j,(s,t) in enumerate(ed[:i]):
       if len({u,v,s,t})<4:continue
       if np.any(np.maximum(a[i],b[i])<np.minimum(a[j],b[j])) or np.any(np.maximum(a[j],b[j])<np.minimum(a[i],b[i])):continue
       def o(x,y,z):
         h=y-x;k=z-x;c=h[0]*k[1]-h[1]*k[0]
         return 0 if abs(c)<=1e-10*np.linalg.norm(h)*np.linalg.norm(k) else np.sign(c)
       h=o(a[i],b[i],a[j])*o(a[i],b[i],b[j]);k=o(a[j],b[j],a[i])*o(a[j],b[j],b[i])
       if h<=0 and k<=0:
        if h<0 and k<0:strict+=1
        else:deg+=1
    return strict,deg
def geometry(p,r,ed,W,H):
    a=p[ed[:,0]];b=p[ed[:,1]];L=np.linalg.norm(b-a,axis=1)
    bounds=sum(np.any((p<r[:,None]+3)|(p>np.array([W,H])-r[:,None]-3),axis=1))
    pairs=[(i,j) for i in range(len(r)) for j in range(i) if np.max(np.abs(p[i]-p[j]))<r[i]+r[j]]
    chords=[]
    # Liang-Barsky exact segment-box intersection including touch
    for j,(u,v) in enumerate(ed):
      for k in range(len(r)):
       if k in (u,v):continue
       lo=0.;hi=1.
       for d in range(2):
        delta=b[j,d]-a[j,d]; s=p[k,d]-r[k];t=p[k,d]+r[k]
        if abs(delta)<1e-10:
         if not s<=a[j,d]<=t:lo=1;hi=0;break
        else:
         z=sorted(((s-a[j,d])/delta,(t-a[j,d])/delta));lo=max(lo,z[0]);hi=min(hi,z[1])
       if lo<=hi:chords.append((j,k))
    short=np.sum((L-r[ed[:,0]]-r[ed[:,1]]<26)|(b[:,1]-a[:,1]<20))
    return {'bounds':int(bounds),'overlap':len(pairs),'chord':len(chords),'short':int(short),'cross':contacts(p,ed),'minFree':round(float(np.min(L-r[ed[:,0]]-r[ed[:,1]])),2)}
def solve(f):
 t=time.monotonic(); W=f['screen']['width'];H=f['screen']['height']-123
 ids=[n['id'] for n in f['nodes']];r=np.array([n['radius'] for n in f['nodes']]);N=len(ids)
 ed=np.array([[ids.index(e['from']),ids.index(e['to'])] for e in f['edges']]);u,v=ed.T
 old=np.array([[dict(f['old']['places'])[i][d]-f['old']['middle'][d] for d in ['x','y']] for i in ids])*f['old']['zoom']+np.array([W/2,(f['screen']['height']-103)/2])
 before=geometry(old,r,ed,W,H)
 # Do not replace geometry if this exact old opening passes all hard geometry.
 if not any(before[k] for k in ['bounds','chord','overlap','short']) and before['cross'][1]==0:
   return {'before':before,'after':before,'status':'old geometry retained','positions':old.tolist(),'ms':0}
 src='digraph{ graph[rankdir=TB,ranksep=0.5,nodesep=0.5];node[shape=box,width=.5,height=.5,fixedsize=true,label=""];'+''.join(f'n{i};' for i in range(N))+''.join(f'n{i}->n{j};' for i,j in ed)+'}'
 plain=subprocess.check_output(['dot','-Tplain'],input=src.encode()).decode()
 p=np.zeros((N,2))
 for line in plain.splitlines():
    a=line.split()
    if a[0]=='node':p[int(a[1][1:])]=[float(a[2]),-float(a[3])]
 # Preserve DOT ordering, scale into actual screen with endpoint label bands.
 for d,extent in enumerate([W,H]):
   m=p[:,d].min();M=p[:,d].max();pad=40 if d==0 else 31
   p[:,d]=extent/2 if M==m else pad+(p[:,d]-m)/(M-m)*(extent-2*pad)
 # Continuous constrained projection; not independent candidate variants.
 # Keep exact order through rank monotonicity; allow zigzag to create exposed line length.
 ii,jj=np.triu_indices(N,1)
 kk,ee=np.nonzero(np.ones((N,len(ed)),dtype=bool)&(np.arange(N)[:,None]!=u)&(np.arange(N)[:,None]!=v))
 p0=p.copy()
 def res(flat):
   p=flat.reshape(N,2);a=p[u];b=p[v];d=b-a;L=np.linalg.norm(d,axis=1)+1e-9
   D=p[ii]-p[jj]; sep=np.linalg.norm(D,axis=1)
   # Smooth Euclidean separation is conservative relative to selected squares; exact guard follows.
   pair=np.maximum(0,(r[ii]+r[jj]+2)*1.414-sep)
   s=p[kk]-a[ee];seg=d[ee];ell=L[ee]
   # Distance to segment; support of exact square along its normal.
   proj=np.clip(np.sum(s*seg,axis=1)/(ell**2),0,1)
   foot=s-proj[:,None]*seg
   dist=np.linalg.norm(foot,axis=1)
   normal=seg[:,::-1]/ell[:,None]
   extent=(r[kk]+1.5)*np.sum(np.abs(normal),axis=1)
   chord=np.maximum(0,extent-dist)
   return np.r_[pair*3,chord*4,np.maximum(0,21-d[:,1])*3,np.maximum(0,r[u]+r[v]+27-L)*3,(p-p0).ravel()*.035]
 low=np.repeat(r+3,2);high=(np.array([W,H])-r[:,None]-3).ravel()
 X=np.clip(p.ravel(),low+.01,high-.01)
 opt=least_squares(res,X,bounds=(low,high),max_nfev=100,ftol=1e-5,xtol=1e-6,diff_step=1e-5)
 p=opt.x.reshape(N,2);after=geometry(p,r,ed,W,H)
 valid=not any(after[k] for k in ['bounds','chord','overlap','short']) and after['cross'][0]<=before['cross'][0] and after['cross'][1]==0
 return {'before':before,'after':after,'status':'geometry candidate' if valid else 'rejected','positions':p.tolist(),'ms':round((time.monotonic()-t)*1000,1),'evals':opt.nfev}
if __name__=='__main__':
 fs=json.load(open('fixtures.json'));out=[]
 for f in fs:
  result=solve(f);out.append({**f,**result})
  print(f['a'],f['b'],f['v'],f['f'],f['screen']['width'],f['screen']['height'],result['status'],result['before'],result['after'],result['ms'],flush=True)
 json.dump(out,open('solved.json','w'))
