"""Freeze C6 seeds for the public catalogue. Only exceptions to the lattice ship.
Run from the root with a Natural Earth 10m directory and a C6.1 plan as inputs.
No users, counts or gameplay state are copied into the site.
"""
from pathlib import Path
import math, json, subprocess, sys
import numpy as np
import shapefile
import shapely as geo
from shapely.geometry import shape

source,reference,out=map(Path,sys.argv[1:4])
catalog=json.loads(subprocess.check_output(['node','tools/territory-catalog.cjs']))
catalog.sort(key=lambda c:c[0])
W=558000
def raw(lat,lng):
    return math.floor((lng-9.08)*1550)%W,math.floor((45.825-lat)*2224)
def world(x,y):
    return ((x+.5)/1550+9.08+180)%360-180,45.825-(y+.5)/2224
def shapes(name):
    for row in shapefile.Reader(str(source/('ne_10m_'+name))).iterShapes():
        for g in geo.get_parts(shape(row.__geo_interface__)):
            if not g.is_valid:g=geo.make_valid(g)
            for p in geo.get_parts(g):
                if p.geom_type=='Polygon':yield p

def contains(polys,xy):
    # Reuse prepared coastlines. Only test points inside a polygon's envelope.
    answer=np.zeros(len(xy),dtype=bool)
    tree=geo.STRtree(geo.points(xy))
    for poly in polys:
        ids=tree.query(poly)
        if len(ids):
            geo.prepare(poly)
            answer[ids]|=geo.contains_xy(poly,xy[ids,0],xy[ids,1])
    return answer
land=list(shapes('land'))+list(shapes('minor_islands'))
lakes=list(shapes('lakes'))
def dry(points):
    xy=np.array([world(*p) for p in points])
    return contains(land,xy)&~contains(lakes,xy)

reserved=set()
fixed={}
for c in json.loads(reference.read_text())['cities']:
    assert c['seed']==c['cells'][0]
    for i,k in enumerate(c['cells']):
        p=((k%1024-512)%W,k//1024-1024)
        assert p not in reserved
        if not i:fixed['gn-'+str(c['id'])]=p
        reserved.add(p)
seeds={i:raw(lat,lon) for i,lat,lon,*_ in catalog}
assert fixed.keys()<=seeds.keys()
selected=dict(fixed)
pending=[]
for i,ok in zip(seeds,dry(seeds.values())):
    if i in fixed:continue
    p=seeds[i]
    if ok and p not in reserved:
        selected[i]=p
        reserved.add(p)
    else:pending.append(i)
print('Mapped',len(selected),'to resolve',len(pending),flush=True)
# C6 reserves the centre before any outward growth. Do not shift a small
# island to another shore simply because the coarse polygon omits it.
def offsets(n):
    return sorted(((a,b) for a in range(-n,n+1) for b in range(-n,n+1) if a*a+b*b<=n*n),key=lambda d:(d[0]**2+d[1]**2,d[1],d[0]))
def candidates(p,steps):
    for a,b in steps:
        q=((p[0]+a)%W,p[1]+b)
        if q not in reserved:yield q
steps=offsets(7)
checks=list({q for i in pending for q in candidates(seeds[i],steps)})
safe={p for p,ok in zip(checks,dry(checks)) if ok}
fallbacks=0
for i in pending:
    p=seeds[i]
    q=next((v for v in candidates(p,steps) if v in safe),None)
    if q is None:
        q=next(candidates(p,offsets(16)))
        fallbacks+=1
    selected[i]=q
    reserved.add(q)
assert len(selected)==len(set(selected.values()))==len(catalog)
delta={i:[(x-seeds[i][0]+W//2)%W-W//2,z-seeds[i][1]] for i,(x,z) in sorted(selected.items()) if seeds[i]!=(x,z)}
print('catalogue',len(selected),'adjusted',len(delta),'local terrain aprons',fallbacks,'reference',len(fixed))
out.write_text(json.dumps(delta,separators=(',',':'))+'\n')
