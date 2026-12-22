"""Turn the true-scale Victory Field CAD export (one STL per part, 1 mm = 1 m,
north up, Z up) into the game's assets:

  public/models/victory_field.glb   one mesh per look, in game feet
  src/data/trueScalePark.ts         fence, seat slots, footprint, board and light spots

Game frame: 1 unit = 1 ft, home plate at the origin, Y up, center field on -Z,
left field on -X. Usage: python3 export_true_scale.py STL_DIR REPO_DIR
"""
import json, math, os, random, struct, sys
sys.path.insert(0, os.path.dirname(__file__))
from stl_read import read

STL, REPO = sys.argv[1], sys.argv[2]
FT = 3.28084
HOME = (-53.5, -49.3)          # world mm, from field.part
CF_DEG = 50.6                  # center field heading, east of north
FIELD_Z = 5.0                  # mm, top of the playing surface
A = math.radians(CF_DEG)
CF = (math.sin(A), math.cos(A))
RF = (math.cos(A), -math.sin(A))

def T(v):
    dx, dy = v[0] - HOME[0], v[1] - HOME[1]
    return ((dx * RF[0] + dy * RF[1]) * FT, (v[2] - FIELD_Z) * FT, -(dx * CF[0] + dy * CF[1]) * FT)

def tri_info(t):
    a, b, c = t
    u = [b[i] - a[i] for i in range(3)]; w = [c[i] - a[i] for i in range(3)]
    n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    l = math.sqrt(sum(x * x for x in n)) or 1.0
    n = [x / l for x in n]
    cz = (a[2] + b[2] + c[2]) / 3
    flat = abs(a[2] - b[2]) < 1e-3 and abs(a[2] - c[2]) < 1e-3
    return n, cz, flat, l / 2

FENCE_MM = [[-44.05, 47.78], [22.39, 53.04], [52.2, 14.06], [43.58, -58.75]]
fence = [T((x, y, 0)) for x, y in FENCE_MM]
fence_xz = [(round(p[0], 2), round(p[2], 2)) for p in fence]
POLES = [fence_xz[0], fence_xz[-1]]

def dist_seg(px, pz, a, b):
    ax, az = a; bx, bz = b
    vx, vz = bx - ax, bz - az
    t = max(0, min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)))
    return math.hypot(px - ax - t * vx, pz - az - t * vz)

def near_fence(p, d):
    return min(dist_seg(p[0], p[2], fence_xz[i], fence_xz[i + 1]) for i in range(len(fence_xz) - 1)) < d

buckets = {}
def put(look, t):
    buckets.setdefault(look, []).append(t)

# look of each part, then face rules for the per-face colors that STL drops
PART_LOOK = {
    'base': 'plaza', 'north_tile': 'plaza', 'east_tile': 'plaza', 'ne_tile': 'plaza',
    'streets': 'asphalt', 'lawns': 'turf', 'trees': 'foliage',
    'bowl': 'seats', 'upper': 'seats', 'concourse': 'concrete',
    'facade': 'limestone', 'gate': 'limestone', 'roof': 'canopy', 'deck': 'roofdeck',
    'board': 'boardframe', 'patio': 'umbrella_red', 'rf_patio': 'umbrella_teal',
    'landing': 'landing', 'hotel': 'glass', 'podium': 'stone_tan', 'garage': 'brick',
    'halls': 'hall', 'lights': 'lightsteel',
}

surface, seat_faces, lawn_faces = [], [], []
for part, look in PART_LOOK.items():
    path = os.path.join(STL, part + '.stl')
    if part == 'lights':
        continue
    for tr in read(path):
        n, cz, flat, area = tri_info(tr)
        L = look
        if part in ('bowl', 'upper'):
            if flat and n[2] > 0:
                lv = round(cz, 1)
                if part == 'bowl' and lv in (6.5, 8.0, 9.5, 11.0): seat_faces.append(tr)
                elif part == 'upper' and lv in (17.0, 20.0, 23.0, 26.0): seat_faces.append(tr)
                else: L = 'aisle'
            elif part == 'upper' and cz > 26.2 and abs(n[2]) < 0.2:
                L = 'suiteglass'
            elif abs(n[2]) < 0.2:
                L = 'riser'
        elif part == 'facade' and abs(n[2]) < 0.2 and cz > 30: L = 'limestone_dark'
        elif part == 'landing' and cz > 8.5: L = 'pavilion'
        elif part == 'halls' and abs(n[2]) < 0.2: L = 'hall_side'
        elif part == 'hotel' and cz > 100: L = 'crown'
        elif part == 'podium' and abs(n[2]) < 0.2: L = 'stone_tan_dark'
        elif part in ('patio', 'rf_patio') and cz < 4.0: L = 'concrete'
        put(L, tr)

# the field part: its top is the game's playing surface, its wall and poles are the game's own
for tr in read(os.path.join(STL, 'field.stl')):
    n, cz, flat, area = tri_info(tr)
    g = [T(v) for v in tr]
    cen = [sum(v[i] for v in g) / 3 for i in range(3)]
    if flat and n[2] > 0 and abs(cz - 5.0) < 0.01:
        surface.append(tr); continue
    if flat and abs(cz - 4.2) < 0.01: continue                      # dirt pocket floors
    if any(math.hypot(cen[0] - px, cen[2] - pz) < 7 for px, pz in POLES): continue
    if near_fence(cen, 9.5) and cen[1] > 4.0 and not (flat and abs(cz - 6.5) < 0.01): continue
    if flat and n[2] > 0 and abs(cz - 6.5) < 0.01:
        lawn_faces.append(tr); put('turf', tr); continue
    if cz > 6.6 and not near_fence(cen, 9.5): put('foliage', tr); continue
    put('plinth', tr)
for tr in read(os.path.join(STL, 'dirt.stl')):
    n, cz, flat, area = tri_info(tr)
    if flat and n[2] > 0: surface.append(tr)

# light towers: the triangles of the whole assembly that no part file holds
key = lambda tr: tuple(sorted(tuple(round(c, 2) for c in v) for v in tr))
known = set()
for part in list(PART_LOOK) + ['field', 'dirt', 'stripes', 'lines', 'wallcap']:
    p = os.path.join(STL, part + '.stl')
    if os.path.exists(p): known |= {key(t) for t in read(p)}
lights = [t for t in read(os.path.join(STL, 'all.stl')) if key(t) not in known]
lamp_tops = []
for tr in lights:
    n, cz, flat, area = tri_info(tr)
    put('lamp' if cz > 40 else 'lightsteel', tr)

# ---- GLB ----
def glb(meshes, out):
    bin_ = bytearray(); views = []; accs = []; nodes = []; gl_meshes = []
    for name, tris in meshes:
        pos, nor = [], []
        for tr in tris:
            g = [T(v) for v in tr]
            u = [g[1][i] - g[0][i] for i in range(3)]; w = [g[2][i] - g[0][i] for i in range(3)]
            n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
            l = math.sqrt(sum(x * x for x in n))
            if l < 1e-9: continue
            n = [x / l for x in n]
            for v in g: pos += v; nor += n
        cnt = len(pos) // 3
        if not cnt: continue
        mn = [min(pos[i::3]) for i in range(3)]; mx = [max(pos[i::3]) for i in range(3)]
        for arr, typ, extra in ((pos, 'VEC3', {'min': mn, 'max': mx}), (nor, 'VEC3', {})):
            off = len(bin_); bin_ += struct.pack('<%df' % len(arr), *arr)
            views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(arr) * 4, 'target': 34962})
            accs.append(dict({'bufferView': len(views) - 1, 'componentType': 5126, 'count': cnt, 'type': typ}, **extra))
        gl_meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': len(accs) - 2, 'NORMAL': len(accs) - 1}}]})
        nodes.append({'name': name, 'mesh': len(gl_meshes) - 1})
    doc = {'asset': {'version': '2.0', 'generator': 'export_true_scale.py'},
           'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': gl_meshes,
           'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(out, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(bin_), 0x004E4942)); f.write(bin_)
    return total

meshes = [('surface', surface)] + sorted(buckets.items())
size = glb(meshes, os.path.join(REPO, 'public/models/victory_field.glb'))

# ---- seats: sample the seat treads, one fan per ~10 sq ft at about 3 in 4 seats taken ----
rng = random.Random(1902)
def sample(faces, per_sqft, lawn):
    out = []
    for tr in faces:
        g = [T(v) for v in tr]
        ax, az = g[1][0] - g[0][0], g[1][2] - g[0][2]; bx, bz = g[2][0] - g[0][0], g[2][2] - g[0][2]
        area = abs(ax * bz - az * bx) / 2
        k = area * per_sqft; m = int(k) + (1 if rng.random() < k - int(k) else 0)
        for _ in range(m):
            r1, r2 = rng.random(), rng.random()
            if r1 + r2 > 1: r1, r2 = 1 - r1, 1 - r2
            x = g[0][0] + r1 * ax + r2 * bx; z = g[0][2] + r1 * az + r2 * bz
            out.append((round(x, 1), round(g[0][1] + 0.35, 1), round(z, 1), 1 if lawn else 0))
    return out
seats = sample(seat_faces, 0.072, False) + sample(lawn_faces, 0.006, True)

def bbox_xz(tris):
    P = [T(v) for tr in tris for v in tr]
    return [min(p[0] for p in P), max(p[0] for p in P), min(p[2] for p in P), max(p[2] for p in P), max(p[1] for p in P)]
board = bbox_xz(read(os.path.join(STL, 'board.stl')))
# site footprint: the four plates' corners
corners = []
for part in ('base', 'north_tile', 'east_tile', 'ne_tile'):
    bb = None
    for tr in read(os.path.join(STL, part + '.stl')):
        for v in tr:
            bb = [min(bb[0], v[0]), max(bb[1], v[0]), min(bb[2], v[1]), max(bb[3], v[1])] if bb else [v[0], v[0], v[1], v[1]]
    corners.append([[round(c, 1) for c in T((x, y, 0))[::2]] for x, y in ((bb[0], bb[2]), (bb[1], bb[2]), (bb[1], bb[3]), (bb[0], bb[3]))])
lamp = [T(v) for tr in buckets.get('lamp', []) for v in tr]
lamp_groups = []
for p in lamp:
    for g in lamp_groups:
        if math.hypot(g[0] - p[0], g[2] - p[2]) < 30: break
    else: lamp_groups.append([round(p[0], 1), round(p[1], 1), round(p[2], 1)])

flat = []
for s in seats: flat += s
ts = f"""// Generated by tools/cad/export_true_scale.py from the true-scale Victory Field CAD model
// (1:1000, OpenStreetMap outline, published distances). Do not edit by hand.
// Game frame: 1 unit = 1 ft, home plate at the origin, center field on -Z, left field on -X.

/** Outfield fence, LF pole -> deep left-center corner (418 ft) -> center (402 ft) -> RF pole. */
export const TRUE_SCALE_FENCE: [number, number][] = {json.dumps(fence_xz)};
/** Wall height per fence segment, ft (the model's 3 m wall). */
export const TRUE_SCALE_WALL_HEIGHTS: number[] = [9.8, 9.8, 9.8];
/** Video board box from the model: [minX, maxX, minZ, maxZ, topY]. */
export const TRUE_SCALE_BOARD: number[] = {json.dumps([round(x, 1) for x in board])};
/** The model's ground plates, each as four [x, z] corners: anything of the old city inside them is replaced. */
export const TRUE_SCALE_PLATES: [number, number][][] = {json.dumps(corners)};
/** Height of the plaza and streets below the playing surface, ft. */
export const TRUE_SCALE_PLAZA_Y = {round((3.4 - FIELD_Z) * FT, 2)};
/** Light tower lamp banks [x, y, z]. */
export const TRUE_SCALE_LAMPS: [number, number, number][] = {json.dumps(lamp_groups)};
/** Fan spots on the seat treads and the outfield lawn: x, y, z, isLawn, repeated. */
export const TRUE_SCALE_SEATS: number[] = {json.dumps(flat, separators=(',', ':'))};
"""
open(os.path.join(REPO, 'src/data/trueScalePark.ts'), 'w').write(ts)
print('glb bytes', size, 'surface tris', len(surface), 'seats', len(seats), 'lawn', sum(s[3] for s in seats))
print({k: len(v) for k, v in buckets.items()})
print('fence', fence_xz, 'board', board, 'lamps', lamp_groups)
