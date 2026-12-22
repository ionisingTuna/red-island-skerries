#!/usr/bin/env python3
"""Rebuild the independent local vector and height snapshots from upstream files.
Usage: python build-geodata.py /path/to/osm.json /path/to/copernicus.tif /path/to/islands-osm.json
Requires numpy, rasterio, shapely and pyproj. See SOURCES.md for downloads.
"""
import json
import sys
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, box
from shapely import points, contains_xy, distance

CX, CY = 725628, 760988
X0, X1, Z0, Z1 = -336, 352, -368, 516
STEP = 2.0
bbox = box(X0, Z0, X1, Z1)

def write(name, value):
    with open(name, 'w') as f:
        f.write(json.dumps(value, separators=(',', ':')) + '\n')

def main(osm_file, dem_file, islands_file):
    proj = Transformer.from_crs(4326, 2157, always_xy=True).transform
    def local(e):
        x, y = proj(e['lon'], e['lat'])
        return [round(x - CX, 2), round(CY - y, 2)]

    with open(osm_file) as f:
        es = json.load(f)['elements']
    nodes = {e['id']: local(e) for e in es if e['type'] == 'node'}
    rows = {'paths': [], 'areas': [], 'buildings': [], 'coast': [], 'props': [], 'barriers': [], 'islands': []}
    land_line = None
    for e in es:
        t = e.get('tags', {})
        eid = e['id']
        if e['type'] == 'node' and bbox.covers(points(*nodes[eid])):
            typ = t.get('natural') if t.get('natural') == 'tree' else t.get('amenity')
            if typ in ('bench', 'tree'):
                rows['props'].append([eid, typ, nodes[eid]])
        if e['type'] != 'way' or not t or len(e['nodes']) < 2 or not all(n in nodes for n in e['nodes']):
            continue
        xy = [nodes[n] for n in e['nodes']]
        line = LineString(xy)
        if not bbox.intersects(line):
            continue
        name = t.get('name', '')
        kind = t.get('highway')
        close = xy[0] == xy[-1] and len(xy) >= 4
        if t.get('natural') == 'coastline':
            rows['coast'].append([eid, xy]); land_line = xy
        elif close and 'building' in t and t['building'] not in ('roof', 'ruins'):
            try: levels = int(t.get('building:levels', 2))
            except ValueError: levels = 2
            rows['buildings'].append([eid, xy, t['building'], levels, name if name in ('Red Island Martello Tower','Skerries Lifeboat Station','Lambay House','Skerries Coast Guard') else ''])
        elif close and (t.get('natural') in ('beach','grassland','bare_rock','scrub') or t.get('leisure') in ('park','playground') or t.get('amenity') == 'parking' or t.get('man_made') == 'breakwater' or t.get('area') == 'yes' and kind):
            k = t.get('natural') or t.get('leisure') or t.get('amenity') or t.get('man_made') or kind
            rows['areas'].append([eid, xy, k, name, t.get('surface', '')])
        elif t.get('barrier') in ('wall','retaining_wall','fence'):
            try: height = float(t.get('height', '0.9'))
            except ValueError: height = 0.9
            rows['barriers'].append([eid, xy, t['barrier'], height])
        elif kind in ('primary','secondary') and name=='Strand Street':
            rows['paths'].append([eid, xy, 'secondary', t.get('surface','asphalt'), name])
        elif kind in ('footway','path','pedestrian','steps','residential','unclassified','service','living_street','tertiary','track'):
            if kind in ('footway','path') and t.get('footway') == 'crossing': continue
            rows['paths'].append([eid, xy, kind, t.get('surface',''), name])

    if len(rows['coast']) != 1 or not land_line:
        raise ValueError('Expected a single mainland coast in this clip. Inspect changes before rebuilding.')
    # OSM coastline has land to the left. The two ends are well outside our play patch.
    land = Polygon(land_line + [[-2400, -50], [-2400, 1600], [210, 1600]])
    if not land.is_valid:
        raise ValueError('Unexpected coastline geometry')
    w, h = round((X1-X0)/STEP)+1, round((Z1-Z0)/STEP)+1
    X, Z = np.meshgrid(np.linspace(X0, X1, w), np.linspace(Z0, Z1, h))
    gridpts = points(X, Z)
    coast = LineString(land_line)
    distance_grid = distance(gridpts, coast) * np.where(contains_xy(land, X, Z), 1, -1)
    hm = np.empty((h,w), dtype=np.float32)
    with rasterio.open(dem_file) as f:
        reproject(rasterio.band(f,1), hm, src_transform=f.transform,
                  src_crs=f.crs, dst_crs='EPSG:2157', resampling=Resampling.bilinear,
                  dst_transform=from_bounds(CX+X0-STEP/2,CY-Z1-STEP/2,CX+X1+STEP/2,CY-Z0+STEP/2,w,h))
    with open(islands_file) as f:
        offshore = json.load(f)['elements']
    island_nodes = {e['id']: local(e) for e in offshore if e['type'] == 'node'}
    distant_height = {}
    for e in offshore:
        if e['type']!='way' or e['id'] not in (23610837, 23610841, 917227026):
            continue
        xy = [island_nodes[n] for n in e['nodes']]
        rows['islands'].append([e['id'],xy,e['tags']['name']])
        ix,iz,ex,ez = Polygon(xy).bounds
        ix,iz,ex,ez=map(int,(ix//10*10-10,iz//10*10-10,(ex//10+2)*10,(ez//10+2)*10))
        iw,ih=(ex-ix)//10+1,(ez-iz)//10+1
        arr = np.empty((ih,iw), dtype=np.float32)
        with rasterio.open(dem_file) as f:
            reproject(rasterio.band(f,1), arr, src_transform=f.transform,src_crs=f.crs,
                      dst_crs='EPSG:2157',resampling=Resampling.bilinear,
                      dst_transform=from_bounds(CX+ix-5,CY-ez-5,CX+ex+5,CY-iz+5,iw,ih))
        distant_height[e['id']]=[ix,iz,iw,ih,np.round(arr*10).astype(int).ravel().tolist()]
    if len(distant_height)!=3:
        raise ValueError('Expected three offshore islands')
    write('islands-dem.json',distant_height)
    write('osm-red-island.json', rows)
    # Pack raw, bilinearly downsampled elevations and independent signed shoreline distances.
    # Decimetres; Web JS uses explicit little-endian decoding.
    with open('red-island-height.bin', 'wb') as f:
        f.write(np.stack((np.round(hm*10),np.round(distance_grid*10)),axis=-1).astype('<i2').tobytes())
    print({k:len(v) for k,v in rows.items()}, w,h,'elevation',float(hm.min()), float(hm.max()))

if __name__ == '__main__':
    main(*sys.argv[1:])
