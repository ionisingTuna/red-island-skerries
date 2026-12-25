"""Bake CC0 Kenney Nature Kit 2.1 scenery into the existing game materials.

Usage: python bake-coastal-rocks.py '/path/to/Nature Kit (2.1).zip'
"""
import json
import struct
import sys
import zipfile
from pathlib import Path


def bake(source, name, material=None):
    data = source.read(f'Models/GLTF format/{name}.glb')
    magic, version, size, json_size, json_type = struct.unpack_from('<4s4I', data)
    assert (magic, version, size, json_type) == (b'glTF', 2, len(data), 0x4E4F534A)
    doc = json.loads(data[20:20 + json_size])
    binary_start = 28 + json_size

    def read_accessor(index, fmt, dims, component, kind):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        assert (a['type'], a['componentType'], v['buffer']) == (kind, component, 0)
        assert not a.get('sparse') and 'byteStride' not in v
        return struct.unpack_from('<' + fmt * (a['count'] * dims), data,
                                  binary_start + v.get('byteOffset', 0) + a.get('byteOffset', 0))

    parts = doc['meshes'][0]['primitives']
    if material:
        parts = [p for p in parts if doc['materials'][p['material']]['name'] == material]
    attr = parts[0]['attributes']['POSITION']
    pos = read_accessor(attr, 'f', 3, 5126, 'VEC3')
    info = doc['accessors'][attr]
    lo, hi = info['min'], info['max']
    if material:
        used = {i for p in parts for i in read_accessor(p['indices'], 'I', 1, 5125, 'SCALAR')}
        lo = [min(pos[i*3+k] for i in used) for k in range(3)]
        hi = [max(pos[i*3+k] for i in used) for k in range(3)]
    pos = tuple(2 * (v - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) - 1 for i, v in enumerate(pos))
    p, uv = [], []
    for part in parts:
        assert part['attributes']['POSITION'] == attr and part['mode'] == 4
        idx = read_accessor(part['indices'], 'I', 1, 5125, 'SCALAR')
        for a, b, c in zip(idx[::3], idx[1::3], idx[2::3], strict=True):
            face = [pos[i * 3:i * 3 + 3] for i in (a, b, c)]
            u, v = [[x - y for x, y in zip(point, face[0])] for point in face[1:]]
            axis = max(range(3), key=lambda i: abs(u[(i+1)%3]*v[(i+2)%3] - u[(i+2)%3]*v[(i+1)%3]))
            for vertex in face:
                p.extend(round(coord, 4) for coord in vertex)
                uv.extend(round(vertex[i] * .49 + .5, 4) for i in range(3) if i != axis)
    return {'positions': p, 'uv': uv}


if __name__ == '__main__':
    with zipfile.ZipFile(sys.argv[1]) as archive:
        for filename, assets in [
            ('coastal-rock-meshes.js', [('fastRock', 'rock_smallA'), ('detailedRock', 'rock_largeC')]),
            ('coastal-shrub-meshes.js', [('fastShrub', 'tree_fat', 'leafsGreen'), ('detailedShrub', 'tree_small', 'leafsGreen')]),
        ]:
            output = '// Kenney Nature Kit 2.1 (CC0), baked by bake-coastal-rocks.py. See SOURCES.md.\n'
            for name, *asset in assets:
                output += f'export const {name}=' + json.dumps(bake(archive, *asset), separators=(',', ':')) + ';\n'
            Path(__file__).with_name(filename).write_text(output, encoding='utf-8')
