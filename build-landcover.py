"""Fetch and clip the CC BY 4.0 Tailte Éireann / EPA 2018 National Land Cover.
Requires Python 3.10+ and shapely 2.x. No API key required.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
from shapely import box, make_valid
from shapely.geometry import Polygon, MultiPolygon, GeometryCollection

SERVICE = 'https://services-eu1.arcgis.com/FH5XCsx8rYXqnjF5/arcgis/rest/services/MapGenieNationalLandCover2018ITM/FeatureServer/0/query'
CLASSES = {'Amenity Grassland':'grass', 'Wet Grassland':'wetGrass', 'Exposed Rock and Sediments':'rock',
           'Coastal Sediments':'sand', 'Other Artificial Surfaces':'hard'}
ORIGIN = (725628, 760988)
EXTENT = (725292, 760656, 725980, 761356)

def parts(g):
    if isinstance(g, Polygon):
        yield g
    elif isinstance(g, (MultiPolygon, GeometryCollection)):
        for v in g.geoms:
            yield from parts(v)

def local(coords):
    return [[round(x-ORIGIN[0], 2), round(ORIGIN[1]-y, 2)] for x, y in coords]

def run(source, target):
    search = urlencode({'where':'1=1', 'geometry':','.join(map(str,EXTENT)), 'geometryType':'esriGeometryEnvelope',
                        'inSR':2157,'outSR':2157,'outFields':'OBJECTID,LEVEL_2_VALUE','geometryPrecision':2,'f':'json'})
    if source:
        raw = json.loads(Path(source).read_text())
    else:
        with urlopen(SERVICE + '?' + search, timeout=45) as reply:
            raw = json.load(reply)
    if raw.get('exceededTransferLimit') or not raw.get('features') or raw['spatialReference']['wkid'] != 2157:
        raise RuntimeError('Expected a complete EPSG:2157 extract')
    bbox = box(*EXTENT)
    output = []
    for f in sorted(raw['features'], key=lambda f: f['attributes']['OBJECTID']):
        attrs = f['attributes']; kind = CLASSES.get(attrs['LEVEL_2_VALUE'])
        if not kind:
            continue
        # ArcGIS polygon rings use even/odd fill. XOR preserves holes and disjoint parts.
        geom = GeometryCollection()
        for ring in f['geometry']['rings']:
            if len(ring) >= 4:
                geom = geom.symmetric_difference(make_valid(Polygon(ring)).intersection(bbox))
        for part in parts(geom.simplify(.42, preserve_topology=True)):
            if part.area > .8:
                output.append([attrs['OBJECTID'], kind, [local(part.exterior.coords)] + [local(r.coords) for r in part.interiors]])
    if set(CLASSES.values()) != {item[1] for item in output}:
        raise RuntimeError('Expected all five local terrain classes')
    target.write_text(json.dumps(output, separators=(',',':')) + '\n')
    print(f'{len(output)} clipped polygons, {target.stat().st_size} bytes')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', help='Optional previously downloaded Esri JSON response')
    parser.add_argument('--out', type=Path, default=Path(__file__).with_name('red-island-cover.json'))
    args = parser.parse_args()
    run(args.source, args.out)
