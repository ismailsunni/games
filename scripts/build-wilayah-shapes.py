"""Build src/data/wilayah-shapes.json from geoBoundaries IDN ADM2 (CC BY 3.0 IGO).

  curl -L <simplifiedGeometryGeoJSON from https://www.geoboundaries.org/api/current/gbOpen/IDN/ADM2/> -o adm2.geojson
  python3 scripts/build-wilayah-shapes.py adm2.geojson

Output is aligned with wilayah.json: one multipolygon per place ([polygon][ring], outer ring first),
each ring a flat delta-encoded list of [lng, lat] * 1000 integers.
"""
import json, re, sys

TOL = 0.004  # degrees (~450 m)
places = json.load(open('src/data/wilayah.json'))
feats = json.load(open(sys.argv[1]))['features']
norm = lambda s: re.sub(r'[^a-z]', '', s.lower())
# geoBoundaries (2020) still uses the old names of these renamed regencies
ALIAS = {'kepulauansiautagulandangbiaro': 'siautagulandangbiaro', 'kepulauantanimbar': 'malukutenggarabarat',
         'mahakamulu': 'mahakamhulu', 'pasangkayu': 'mamujuutara', 'toba': 'tobasamosir'}
by_name = {norm(f['properties']['shapeName']): f['geometry'] for f in feats}


def simplify(pts):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    L = (dx * dx + dy * dy) ** 0.5 or 1e-12
    i, d = max(((i, abs(dy * (x - x1) - dx * (y - y1)) / L) for i, (x, y) in enumerate(pts[1:-1], 1)), key=lambda t: t[1])
    return simplify(pts[:i + 1])[:-1] + simplify(pts[i:]) if d > TOL else [pts[0], pts[-1]]


def encode(ring):
    out, px, py = [], 0, 0
    for x, y in ring:
        x, y = round(x * 1000), round(y * 1000)
        if (x, y) != (px, py):
            out += [x - px, y - py]
            px, py = x, y
    return out


sys.setrecursionlimit(100000)
shapes = []
for name, *_ in places:
    key = norm(name[4:] if name.startswith('Kab.') else name)
    key = ALIAS.get(key, key)
    g = by_name.get(key) or by_name.get('kota' + key) or by_name.get(key.removeprefix('kota'))
    if not g:
        sys.exit(f'no shape for {name}')
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    mp = [[encode(r) for r in map(simplify, (r[:-1] for r in p)) if len(r) >= 3] for p in polys]
    shapes.append([p for p in mp if p])

json.dump(shapes, open('src/data/wilayah-shapes.json', 'w'), separators=(',', ':'))
