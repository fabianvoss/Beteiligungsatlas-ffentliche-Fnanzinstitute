"""Read-only, conservative 1px-grid probe of an anchored, distant full name.
Rectangles retain every old label/point/figure/line target, 14px clearance
from any open line, and 2px from all actually drawn stroke centerlines.
Leader uses 2px stroke clearance and protects old target boxes.
No changes to rendering, data, positions or tests.
"""
import json, math, sys
import numpy as np
from scipy.ndimage import label

def inspect(f):
    w,h=f["screen"]["width"],f["screen"]["height"]
    floor=h-f["screen"]["foot"]-20
    xx,yy=np.meshgrid(np.arange(w)+.5,np.arange(h)+.5)
    zero=np.zeros((h,w),dtype=bool)
    def mark_rect(mask,b,pad=.71):
        l=max(0,math.floor(b["left"]-pad));r=min(w,math.ceil(b["right"]+pad))
        t=max(0,math.floor(b["top"]-pad));d=min(h,math.ceil(b["bottom"]+pad))
        if r>l and d>t:mask[t:d,l:r]=True
    def mark_line(mask,l,dist):
        a,b=l["from"],l["to"];r=dist+.71
        x1=max(0,math.floor(min(a["x"],b["x"])-r));x2=min(w,math.ceil(max(a["x"],b["x"])+r))
        y1=max(0,math.floor(min(a["y"],b["y"])-r));y2=min(h,math.ceil(max(a["y"],b["y"])+r))
        if x1>=x2 or y1>=y2:return
        X,Y=xx[y1:y2,x1:x2],yy[y1:y2,x1:x2]
        dx,dy=b["x"]-a["x"],b["y"]-a["y"]
        t=np.clip(((X-a["x"])*dx+(Y-a["y"])*dy)/(dx*dx+dy*dy or 1),0,1)
        mask[y1:y2,x1:x2]|=(X-a["x"]-t*dx)**2+(Y-a["y"]-t*dy)**2<=r*r
    fixed=zero.copy(); text=zero.copy(); plain=zero.copy()
    # Entire symbol radius and every old point's 9px reserve.
    for p in f["points"]:
        r=max(p["size"]/2,9)
        mark_rect(fixed,dict(left=p["x"]-r,right=p["x"]+r,top=p["y"]-r,bottom=p["y"]+r))
    for b in f["labels"]:mark_rect(text if b["rows"] else plain,b)
    for b in f["figures"]+f["targets"]:mark_rect(fixed,b)
    open14=zero.copy(); all2=zero.copy()
    for l in f["open"]:mark_line(open14,l,14)
    for l in f["strokes"]:mark_line(all2,l,2)
    boundary=zero.copy();boundary[:6]=True;boundary[floor:]=True;boundary[:,:6]=True;boundary[:,w-6:]=True
    # Label boxes cannot cover the icon, open-line tappable strip, actual
    # drawing, former target boxes, or text. Withhold permissive variant only
    # to determine whether displacing plain names could possibly open space.
    focus=f["focus"];d=np.hypot(xx-focus["x"],yy-focus["y"]);ring=focus["size"]/2+4
    stationary=fixed|text|plain|boundary
    permissive=fixed|text|boundary
    box_masks=[stationary,stationary|open14,stationary|open14|all2,permissive|open14|all2]
    # Leader cannot draw through anything, including a foreign hit rectangle.
    # No allowance for removing other labels on the leader.
    walk_block=stationary|all2|(d<ring)
    walk=~walk_block
    starts=walk&(d>=ring)&(d<=ring+1.5)
    labels,_=label(walk,structure=np.array([[0,1,0],[1,1,1],[0,1,0]]))
    comps=set(labels[starts].tolist())-{0}
    reach=np.isin(labels,list(comps)) if comps else zero.copy()
    counts=np.zeros(4,dtype=np.int64); reachable=0; example=None
    measured=set()
    for b in f["blocks"]:
        # Actual nominal full-name box padded 2px on each side.
        W=math.ceil(b["width"])+4;H=math.ceil(b["height"])+4
        if (W,H) in measured or W>=w or H>=h:continue
        measured.add((W,H))
        oks=[]
        for i,m in enumerate(box_masks):
            a=np.pad(m.astype(np.int32),((1,0),(1,0))).cumsum(0).cumsum(1)
            ok=(a[H:,W:]-a[:-H,W:]-a[H:,:-W]+a[:-H,:-W])==0
            counts[i]+=np.count_nonzero(ok)
            oks.append(ok)
        for y,x in np.argwhere(oks[2]):
            # Box boundary already contains no obstruction. A reached pixel on
            # any boundary is enough for a hypothetical non-crossing leader;
            # still not a browser or actual leader-rendering assertion.
            if reach[y,x:x+W].any() or reach[y+H-1,x:x+W].any() or reach[y:y+H,x].any() or reach[y:y+H,x+W-1].any():
                reachable+=1
                if example is None:example=[int(x),int(y),W,H]
    print(json.dumps({"id":f["id"],"viewport":[w,h],"existing_name":f["shown"],"strokes":len(f["strokes"]),"open_lines":len(f["open"]),"prior_boxes":len(f["labels"]),"full_name_candidates":{"points_text_targets":int(counts[0]),"plus_open_14":int(counts[1]),"plus_drawn_2":int(counts[2]),"drop_plain_text_upper_bound":int(counts[3])},"ring_start_pixels":int(starts.sum()),"reached_pixels":int(reach.sum()),"reachable_rectangles":reachable,"example":example}))

for l in open(sys.argv[1]):
    if l.startswith("FRAME "):inspect(json.loads(l[6:]))
