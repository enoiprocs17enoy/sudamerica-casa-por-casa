"""Generate self-contained 5° tiles from the local Natural Earth and ETOPO5 files.
Usage and provenance in GEOGRAPHY_SOURCES.md. No network calls.
"""
from pathlib import Path
import math
import struct
import sys
import numpy as np
from scipy.io import netcdf_file
import shapefile
import shapely as geo
from shapely.geometry import shape

source, output = map(Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)
with netcdf_file(source/'etopo5.nc','r',mmap=False) as dem:
    grid = np.rint(np.sqrt(np.maximum(0,dem.variables['topo'][:]))*2.6).clip(0,255).astype('u1')
    assert grid.shape == (2161,4320)

def features(layer):
    reader = shapefile.Reader(str(source/('ne_10m_'+layer)))
    for row in reader.iterShapeRecords():
        rec = row.record
        if layer=='roads' and ('Ferry' in rec.type or rec.type=='Track'): continue
        if layer=='railroads' and rec.featurecla!='Railroad': continue
        if layer.startswith('rivers') and rec.featurecla not in ('River','Canal'): continue
        kind = {'land':1,'minor_islands':1,'lakes':3,'roads':6,'railroads':7}.get(layer,5)
        if kind==5 and rec.scalerank<=3: kind=8
        if kind==6 and rec.type in ('Major Highway','Beltway'): kind=9
        for g in geo.get_parts(shape(row.shape.__geo_interface__)):
            if not g.is_valid: g=geo.make_valid(g)
            for part in geo.get_parts(g):
                if not part.is_empty:
                    yield kind, part.simplify(.00065 if kind<=3 else .00125, preserve_topology=kind<=3)

kinds, geometries = zip(*(item for name in ['land','minor_islands','lakes','rivers_lake_centerlines','roads','railroads'] for item in features(name)))
tree = geo.STRtree(geometries)

def vectors(buf,kind,coords,lon,lat):
    xy = np.rint((np.asarray(coords)[:,:2] - [lon,lat])*1000).astype('<i2')
    if len(xy)<2: return
    buf.extend(struct.pack('<BH',kind,len(xy)))
    buf.extend(xy.tobytes())

def tile(ix,iy):
    x,y=ix*5-180,iy*5-90
    margin=math.ceil(6/max(.02,math.cos(math.radians(max(abs(y),abs(y+5))))))
    west,east=x-margin/12,x+5+margin/12
    south,north=max(-90,y-.5),min(90,y+5.5)
    result=bytearray()
    for wrap in ([0,360] if west < -180 else [0,-360] if east>180 else [0]):
        bbox=(west+wrap,south,east+wrap,north)
        for k in sorted(tree.query(geo.box(*bbox))):
            item=geometries[k]
            if item.geom_type=='Point': continue
            for part in geo.get_parts(geo.clip_by_rect(item,*bbox)):
                if part.is_empty: continue
                if part.geom_type=='Polygon':
                    vectors(result,kinds[k],part.exterior.coords,x+wrap,y)
                    for hole in part.interiors: vectors(result,kinds[k]+1,hole.coords,x+wrap,y)
                elif part.geom_type=='LineString':
                    vectors(result,kinds[k],part.coords,x+wrap,y)
    if not result: return b'MC10'
    # Two extra ETOPO samples for bilinear interpolation at tile margins.
    cols=np.arange(x*12-margin-1,x*12+62+margin)%4320
    rows=np.arange((y+90)*12-7,(y+90)*12+68).clip(0,2160)
    return b'MC11'+struct.pack('<H',margin)+grid[np.ix_(rows,cols)].tobytes()+result

for row in range(36):
    for col in range(72):
        path=output/str(row)
        path.mkdir(exist_ok=True)
        (path/f'{col}.bin').write_bytes(tile(col,row))
    print(row,flush=True)
