#!/usr/bin/env python3
"""Build the Courtlough vector and elevation snapshot from OSM JSON and Copernicus GLO-30."""
import json
import sys
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, Point, box

CX, CY = 720292, 758424
X0, X1, Z0, Z1, STEP = -248, 248, -272, 272, 8


def build(osm, dem, output):
    f = Transformer.from_crs(4326, 2157, always_xy=True).transform
    def local(p):
        x, y = f(p['lon'], p['lat'])
        return [round(x-CX, 2), round(CY-y, 2)]
    elements = json.loads(Path(osm).read_text())['elements']
    xy = {p['id']: local(p) for p in elements if p['type'] == 'node'}
    bounds = box(X0, Z0, X1, Z1)
    data = dict(paths=[], areas=[], buildings=[], barriers=[], trees=[])
    for e in elements:
        tags, ident = e.get('tags', {}), e['id']
        if e['type'] == 'node' and tags.get('natural') == 'tree' and bounds.covers(Point(xy[ident])):
            data['trees'].append([ident, xy[ident]])
        if e['type'] != 'way' or len(e['nodes']) < 2 or any(i not in xy for i in e['nodes']):
            continue
        ps = [xy[i] for i in e['nodes']]
        closed = ps[0] == ps[-1] and len(ps) >= 4
        if not (Polygon(ps) if closed else LineString(ps)).intersects(bounds):
            continue
        road, land = tags.get('highway'), tags.get('landuse') or tags.get('natural')
        if road in {'unclassified','residential','service','track','footway','path','tertiary'}:
            data['paths'].append([ident, ps, road, tags.get('surface',''), tags.get('name',''), tags.get('ref','')])
        elif closed and tags.get('building') not in (None,'roof'):
            data['buildings'].append([ident, ps, tags['building']])
        elif tags.get('barrier') in {'wall','hedge','fence'}:
            data['barriers'].append([ident, ps, tags['barrier']])
        elif closed and land in {'farmland','farmyard','residential','commercial','meadow','wood','grass','forest','scrub'}:
            data['areas'].append([ident, ps, land])
    w,h=(X1-X0)//STEP+1,(Z1-Z0)//STEP+1
    heights=np.zeros((h,w),dtype='float32')
    with rasterio.open(dem) as src:
        reproject(rasterio.band(src,1),heights,src_transform=src.transform,src_crs=src.crs,
                  dst_crs='EPSG:2157',resampling=Resampling.bilinear,
                  dst_transform=from_bounds(CX+X0-STEP/2,CY-Z1-STEP/2,CX+X1+STEP/2,CY-Z0+STEP/2,w,h))
    if heights.min() < 20 or heights.max() > 180 or 65473843 not in [row[0] for row in data['buildings']]:
        raise ValueError('Unexpected Courtlough map data')
    data.update(origin=[CX,CY],bounds=[X0,Z0,X1,Z1,STEP],heights=np.rint(heights*10).astype(int).ravel().tolist())
    Path(output).write_text(json.dumps(data,separators=(',',':'))+'\n')
    print(w,h,round(float(heights.min()),1),round(float(heights.max()),1),{k:len(data[k]) for k in ['paths','areas','buildings','barriers','trees']})

if __name__=='__main__':
    build(*sys.argv[1:])
