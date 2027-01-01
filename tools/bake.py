"""Режет выгрузку OSM на статические кварталы tiles/*.json"""
import json, math, os, sys
import osmium

LAT, LON, K, DY, DX = 55.752, 37.6175, 111320, .006, .01
KX = K * math.cos(math.radians(LAT))
KEEP = {'building', 'building:part', 'height', 'building:levels', 'min_height', 'building:min_level', 'roof:shape',
        'roof:height', 'roof:colour', 'building:colour', 'highway', 'barrier', 'natural', 'leisure', 'area', 'tunnel', 'layer', 'location',
        'name', 'shop', 'amenity', 'railway', 'addr:housenumber', 'building:material', 'design:ref', 'bridge', 'historic', 'tourism', 'memorial',
        'building:use', 'building:architecture', 'roof:orientation', 'roof:levels', 'building:levels:underground',
        'start_date', 'architect', 'addr:street', 'addr:city', 'addr:postcode', 'wikidata', 'wikipedia'}
tiles, big, count = {}, [], 0

def xy(n):
    return [round((n.lon - LON) * KX, 1), round((n.lat - LAT) * K, 1)]

def add(item, pts):
    global count
    lat = [p[1] / K + LAT for p in pts]
    lon = [p[0] / KX + LON for p in pts]
    if max(lat) < 55.57 or min(lat) > 55.92 or max(lon) < 37.36 or min(lon) > 37.85:
        return
    count += 1
    i0, i1 = math.floor(min(lat) / DY), math.floor(max(lat) / DY)
    j0, j1 = math.floor(min(lon) / DX), math.floor(max(lon) / DX)
    if i1 - i0 > 2 or j1 - j0 > 2:
        big.append(item)
        return
    tiles.setdefault(f'{(i0 + i1) // 2}_{(j0 + j1) // 2}', []).append(item)

keys = osmium.filter.KeyFilter('building', 'building:part', 'highway', 'barrier', 'natural', 'leisure', 'shop', 'amenity', 'railway', 'historic')
for o in osmium.FileProcessor(sys.argv[1]).with_areas().with_filter(keys):
    t = {g.k: g.v for g in o.tags if g.k in KEEP}
    mon = t.get('historic') in ('monument', 'memorial') and t.get('name') and t.get('memorial') not in ('plaque', 'stolperstein')
    if mon and o.is_area() and 'building' not in t:
        for k, r in enumerate(o.outer_rings()):
            v = [xy(n) for n in r]
            p = [sum(a[0] for a in v) / len(v), sum(a[1] for a in v) / len(v)]
            add({'id': f'm{o.id}_{k}', 't': t, 'pt': p, 'outer': [], 'inner': []}, [p])
    elif o.is_node():
        metro = t.get('railway') == 'subway_entrance'
        if o.location.valid() and (mon or metro or t.get('highway') == 'bus_stop' or t.get('name') and ('shop' in t or t.get('amenity') in ('cafe', 'restaurant', 'fast_food', 'pharmacy', 'bank', 'bar'))):
            p = xy(o.location)
            add({'id': f'n{o.id}', 't': t, 'pt': p, 'outer': [], 'inner': []}, [p])
    elif o.is_way() and ('highway' in t or t.get('barrier') == 'city_wall' or t.get('railway') in ('tram', 'rail', 'light_rail')):
        line = [xy(n) for n in o.nodes if n.location.valid()]
        if len(line) > 1:
            add({'id': f'w{o.id}', 't': t, 'line': line, 'outer': [], 'inner': []}, line)
    elif o.is_area() and ('building' in t or 'building:part' in t or t.get('natural') == 'water' or t.get('leisure') in ('park', 'garden')):
        for k, r in enumerate(o.outer_rings()):
            outer = [xy(n) for n in r][:-1]
            inner = [[xy(n) for n in h][:-1] for h in o.inner_rings(r)]
            add({'id': f'a{o.id}_{k}', 't': t, 'outer': [outer], 'inner': inner}, outer)

# контуры с детальными частями помечаем заранее, по всему городу
def inside(p, r):
    c = False
    for a, b in zip(r, r[-1:] + r[:-1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c

every = [f for items in [*tiles.values(), big] for f in items if f['outer']]
grid = {}
for f in every:
    if 'building:part' in f['t']:
        r = f['outer'][0]
        p = [sum(v[0] for v in r) / len(r), sum(v[1] for v in r) / len(r)]
        grid.setdefault((p[0] // 200, p[1] // 200), []).append(p)
for f in every:
    t, r = f['t'], f['outer'][0]
    if 'building' in t and 'building:part' not in t:
        xs, ys = [v[0] for v in r], [v[1] for v in r]
        if any(inside(p, r) for i in range(int(min(xs) // 200), int(max(xs) // 200) + 1)
               for j in range(int(min(ys) // 200), int(max(ys) // 200) + 1) for p in grid.get((i, j), [])):
            t['hasparts'] = '1'

assert count > 1000, 'слишком мало объектов'
os.makedirs('tiles', exist_ok=True)
for name, items in [*tiles.items(), ('big', big)]:
    with open(f'tiles/{name}.json', 'w') as f:
        json.dump(items, f, separators=(',', ':'), ensure_ascii=False)
print(count, 'объектов,', len(tiles), 'кварталов')

# рельеф из открытых Terrain Tiles; при сбое город останется плоским
def relief():
    import array, io, urllib.request
    from PIL import Image
    cache, n = {}, 2 ** 12
    def elev(lat, lon):
        x = (lon + 180) / 360 * n
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        k = (int(x), int(y))
        if k not in cache:
            u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{k[0]}/{k[1]}.png'
            cache[k] = Image.open(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())).convert('RGB').load()
        r, g, b = cache[k][int(x % 1 * 256), int(y % 1 * 256)]
        return r * 256 + g + b / 256 - 32768
    x0, y0 = (37.36 - LON) * KX, (55.57 - LAT) * K
    nx, ny = int(.49 * KX / 50) + 1, int(.35 * K / 50) + 1
    raw = [[elev(LAT + (y0 + j * 50) / K, LON + (x0 + i * 50) / KX) for i in range(nx)] for j in range(ny)]
    base = elev(55.7485, 37.6175)
    h = [[sum(raw[min(ny - 1, max(0, j + b))][min(nx - 1, max(0, i + a))] for a in (-1, 0, 1) for b in (-1, 0, 1)) / 9 - base
          for i in range(nx)] for j in range(ny)]
    wet = set()
    for f in every:
        if f['t'].get('natural') != 'water':
            continue
        rows = {}
        for r in f['outer'] + f['inner']:
            for a, b in zip(r, r[1:] + r[:1]):
                lo, hi = sorted((a[1], b[1]))
                for j in range(max(0, math.ceil((lo - y0) / 50)), min(ny, math.ceil((hi - y0) / 50))):
                    rows.setdefault(j, []).append(a[0] + (b[0] - a[0]) * (y0 + j * 50 - a[1]) / (b[1] - a[1]))
        for j, xs in rows.items():
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                wet.update((i, j) for i in range(max(0, math.ceil((a - x0) / 50)), min(nx, int((b - x0) / 50) + 1)))
    for i, j in wet:
        if {(i - 1, j), (i + 1, j), (i, j - 1), (i, j + 1)} <= wet:
            pass
    with open('tiles/dem.bin', 'wb') as out:
        array.array('h', [round(v * 10) for row in h for v in row]).tofile(out)
    with open('tiles/dem.json', 'w') as out:
        json.dump({'x0': x0, 'y0': y0, 'nx': nx, 'ny': ny}, out)
    print('рельеф: готов', nx, ny)

try:
    relief()
except Exception as e:
    print('::warning::рельеф не построен:', e)
