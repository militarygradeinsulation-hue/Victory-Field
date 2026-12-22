"""Builds the rigged, animated ballplayer used in the 3D game.

Run headless with Blender's Python module (bpy 4.2):
    python build_player.py ../../public/models/ballplayer.glb

Units are feet (the game world uses feet). Character faces -Y in Blender,
which the glTF exporter turns into +Z in three.js. The character's own right
side is -X here.
"""
import math
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else 'ballplayer.glb'
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS

# ---------------------------------------------------------------- joints
J = {
    'pelvis': (0, 0, 3.30), 'spine': (0, 0, 3.95), 'chest': (0, 0.02, 4.55), 'neck': (0, 0, 5.08),
    'head': (0, 0, 5.30), 'top': (0, 0, 6.05),
    'sh.R': (-0.78, 0.02, 4.86), 'el.R': (-1.28, 0.08, 4.08), 'wr.R': (-1.62, 0.02, 3.40), 'hd.R': (-1.72, -0.02, 3.12),
    'sh.L': (0.78, 0.02, 4.86), 'el.L': (1.28, 0.08, 4.08), 'wr.L': (1.62, 0.02, 3.40), 'hd.L': (1.72, -0.02, 3.12),
    'hip.R': (-0.40, 0, 3.18), 'kn.R': (-0.44, -0.06, 1.78), 'an.R': (-0.44, 0.06, 0.36), 'to.R': (-0.44, -0.52, 0.12),
    'hip.L': (0.40, 0, 3.18), 'kn.L': (0.44, -0.06, 1.78), 'an.L': (0.44, 0.06, 0.36), 'to.L': (0.44, -0.52, 0.12),
}
RAD = {  # skin modifier radii (x, y)
    'pelvis': (0.62, 0.42), 'spine': (0.56, 0.38), 'chest': (0.72, 0.44), 'neck': (0.21, 0.21), 'head': (0.40, 0.44), 'top': (0.30, 0.32),
    'sh.R': (0.27, 0.27), 'el.R': (0.18, 0.18), 'wr.R': (0.13, 0.13), 'hd.R': (0.16, 0.12),
    'sh.L': (0.27, 0.27), 'el.L': (0.18, 0.18), 'wr.L': (0.13, 0.13), 'hd.L': (0.16, 0.12),
    'hip.R': (0.33, 0.33), 'kn.R': (0.22, 0.22), 'an.R': (0.14, 0.14), 'to.R': (0.15, 0.12),
    'hip.L': (0.33, 0.33), 'kn.L': (0.22, 0.22), 'an.L': (0.14, 0.14), 'to.L': (0.15, 0.12),
}
EDGES = [('pelvis', 'spine'), ('spine', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'top'),
         ('chest', 'sh.R'), ('sh.R', 'el.R'), ('el.R', 'wr.R'), ('wr.R', 'hd.R'),
         ('chest', 'sh.L'), ('sh.L', 'el.L'), ('el.L', 'wr.L'), ('wr.L', 'hd.L'),
         ('pelvis', 'hip.R'), ('hip.R', 'kn.R'), ('kn.R', 'an.R'), ('an.R', 'to.R'),
         ('pelvis', 'hip.L'), ('hip.L', 'kn.L'), ('kn.L', 'an.L'), ('an.L', 'to.L')]
names = list(J)

# ---------------------------------------------------------------- body mesh (skin modifier)
me = bpy.data.meshes.new('BodySkel')
me.from_pydata([J[n] for n in names], [(names.index(a), names.index(b)) for a, b in EDGES], [])
body = bpy.data.objects.new('Body', me)
scene.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
skin = body.modifiers.new('Skin', 'SKIN')
for i, n in enumerate(names):
    body.data.skin_vertices[0].data[i].radius = RAD[n]
body.data.skin_vertices[0].data[0].use_root = True
sub = body.modifiers.new('Sub', 'SUBSURF')
sub.levels = 2
bpy.ops.object.modifier_apply(modifier='Skin')
bpy.ops.object.modifier_apply(modifier='Sub')
bpy.ops.object.shade_smooth()

# ---------------------------------------------------------------- materials by body region
def mk(name, rgb, rough=0.7):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = rough
    return m

MATS = {k: mk(k, c, r) for k, c, r in [
    ('Jersey', (0.92, 0.91, 0.87), 0.75), ('Pants', (0.90, 0.89, 0.85), 0.8), ('Skin', (0.62, 0.42, 0.30), 0.55),
    ('Socks', (0.07, 0.10, 0.16), 0.8), ('Shoes', (0.04, 0.04, 0.05), 0.4), ('Belt', (0.07, 0.10, 0.16), 0.5),
    ('Cap', (0.10, 0.14, 0.20), 0.6), ('Bat', (0.70, 0.52, 0.30), 0.45), ('Leather', (0.38, 0.20, 0.09), 0.55)]}
for k in ['Jersey', 'Pants', 'Skin', 'Socks', 'Shoes', 'Belt']:
    body.data.materials.append(MATS[k])
idx = {k: i for i, k in enumerate(['Jersey', 'Pants', 'Skin', 'Socks', 'Shoes', 'Belt'])}
for p in body.data.polygons:
    c = p.center
    ax = abs(c.x)
    if c.z < 0.45:
        k = 'Shoes'
    elif c.z < 1.45 and ax < 0.75:
        k = 'Socks'
    elif ax > 0.62 and c.z > 2.9:  # arms
        k = 'Jersey' if c.z > 4.25 else 'Skin'
    elif c.z > 5.08:
        k = 'Skin'
    elif c.z >= 3.42:
        k = 'Jersey'
    else:
        k = 'Pants'
    p.material_index = idx[k]

# ---------------------------------------------------------------- armature
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Player', arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
BONES = [  # name, head, tail, parent
    ('hips', 'pelvis', 'spine', None), ('spine', 'spine', 'chest', 'hips'), ('chest', 'chest', 'neck', 'spine'),
    ('neck', 'neck', 'head', 'chest'), ('head', 'head', 'top', 'neck'),
    ('upper_arm.R', 'sh.R', 'el.R', 'chest'), ('forearm.R', 'el.R', 'wr.R', 'upper_arm.R'), ('hand.R', 'wr.R', 'hd.R', 'forearm.R'),
    ('upper_arm.L', 'sh.L', 'el.L', 'chest'), ('forearm.L', 'el.L', 'wr.L', 'upper_arm.L'), ('hand.L', 'wr.L', 'hd.L', 'forearm.L'),
    ('thigh.R', 'hip.R', 'kn.R', 'hips'), ('shin.R', 'kn.R', 'an.R', 'thigh.R'), ('foot.R', 'an.R', 'to.R', 'shin.R'),
    ('thigh.L', 'hip.L', 'kn.L', 'hips'), ('shin.L', 'kn.L', 'an.L', 'thigh.L'), ('foot.L', 'an.L', 'to.L', 'shin.L'),
]
eb = arm_data.edit_bones
for n, h, t, par in BONES:
    b = eb.new(n)
    b.head, b.tail = Vector(J[h]), Vector(J[t])
    b.roll = 0
    if par:
        b.parent = eb[par]
        b.use_connect = n not in ('upper_arm.R', 'upper_arm.L', 'thigh.R', 'thigh.L')
bpy.ops.object.mode_set(mode='OBJECT')

# skin binding with automatic (heat) weights
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# ---------------------------------------------------------------- props parented to bones
def bone_child(obj, bone):
    obj.parent = rig
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    pb = rig.data.bones[bone]
    # place relative to the bone tail in armature space
    obj.matrix_world = obj.matrix_world  # keep world placement


def add_prop(name, mesh_fn, mat, bone):
    mesh_fn()
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(MATS[mat])
    bpy.ops.object.shade_smooth()
    mw = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = 'BONE'
    o.parent_bone = bone
    o.matrix_world = mw
    return o

# Cap: crown + brim
add_prop('Cap', lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=0.43, location=(0, 0.02, 5.74), segments=24, ring_count=12), 'Cap', 'head')
cap = bpy.data.objects['Cap']
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
for v in cap.data.vertices:
    if v.co.z < -0.02:
        v.select = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.delete(type='VERT')
bpy.ops.object.mode_set(mode='OBJECT')
cap.scale = (1.0, 1.08, 0.82)
add_prop('Brim', lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.32, depth=0.04, location=(0, -0.42, 5.72), vertices=24), 'Cap', 'head')
bpy.data.objects['Brim'].scale = (1.1, 0.9, 1)

# Bat in right hand, pointing up along the forearm direction then tilted back
def make_bat():
    bpy.ops.mesh.primitive_cone_add(radius1=0.055, radius2=0.12, depth=2.8, vertices=16, location=(0, 0, 0))
    o = bpy.context.active_object
    o.location = Vector(J['hd.R']) + Vector((0, 0, 1.35))
add_prop('Bat', make_bat, 'Bat', 'hand.R')

# Glove on left hand
add_prop('Glove', lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(1.76, -0.05, 3.02), segments=16, ring_count=10), 'Leather', 'hand.L')
bpy.data.objects['Glove'].scale = (0.75, 1.1, 1.25)

# ---------------------------------------------------------------- face, hair, uniform trim and gear
for k, c, r in [('Eye', (0.95, 0.95, 0.93), 0.3), ('Iris', (0.06, 0.04, 0.03), 0.2), ('Hair', (0.08, 0.06, 0.05), 0.7),
                ('Mouth', (0.35, 0.12, 0.1), 0.6), ('Trim', (0.70, 0.10, 0.16), 0.6), ('Helmet', (0.08, 0.12, 0.2), 0.18),
                ('Gear', (0.07, 0.09, 0.13), 0.45), ('BackDecal', (1, 1, 1), 0.7), ('ChestDecal', (1, 1, 1), 0.7)]:
    MATS[k] = mk(k, c, r)


def sphere(name, loc, r, mat, bone, scale=(1, 1, 1), seg=12, rings=8):
    o = add_prop(name, lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=rings), mat, bone)
    o.scale = scale
    return o


HZ = 5.62  # head center height
for sx in (-1, 1):
    sphere(f'EyeW{sx}', (0.14 * sx, -0.37, HZ + 0.05), 0.065, 'Eye', 'head', (1, 0.6, 1))
    sphere(f'Iris{sx}', (0.14 * sx, -0.415, HZ + 0.05), 0.035, 'Iris', 'head')
    sphere(f'Ear{sx}', (0.42 * sx, 0.0, HZ), 0.1, 'Skin', 'head', (0.5, 0.9, 1.2))
    add_prop(f'Brow{sx}', lambda sx=sx: bpy.ops.mesh.primitive_cube_add(size=1, location=(0.14 * sx, -0.39, HZ + 0.15)), 'Hair', 'head').scale = (0.12, 0.03, 0.025)
sphere('Nose', (0, -0.43, HZ - 0.04), 0.07, 'Skin', 'head', (0.8, 1.0, 1.2))
add_prop('Mouth', lambda: bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.385, HZ - 0.2)), 'Mouth', 'head').scale = (0.15, 0.03, 0.025)
sphere('HairBack', (0, 0.1, HZ + 0.02), 0.42, 'Hair', 'head', (1.0, 0.95, 0.9), 16, 10)

# batting helmet with ear flap on the pitcher's side (+X for a right-handed hitter)
sphere('Helmet', (0, 0.02, HZ + 0.12), 0.47, 'Helmet', 'head', (1.0, 1.08, 0.9), 20, 12)
add_prop('HelmetFlap', lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.06, location=(0.46, 0.0, HZ - 0.08), vertices=16, rotation=(0, math.pi / 2, 0)), 'Helmet', 'head')
add_prop('HelmetBrim', lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=0.04, location=(0, -0.44, HZ + 0.16), vertices=16), 'Helmet', 'head').scale = (1.05, 0.7, 1)

# catcher / umpire gear
mask = add_prop('Mask', lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.36, depth=0.5, location=(0, -0.3, HZ), vertices=12, rotation=(math.pi / 2, 0, 0)), 'Gear', 'head')
mask.scale = (1, 1, 0.9)
add_prop('ChestPro', lambda: bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.5, 4.35)), 'Gear', 'chest').scale = (0.95, 0.12, 1.15)
for sx, side in ((-1, 'R'), (1, 'L')):
    add_prop(f'Shin{side}', lambda sx=sx: bpy.ops.mesh.primitive_cube_add(size=1, location=(0.44 * sx, -0.22, 1.1)), 'Gear', f'shin.{side}').scale = (0.32, 0.12, 1.35)

# uniform trim: belt, placket, sock stripes
add_prop('Belt', lambda: bpy.ops.mesh.primitive_torus_add(major_radius=0.56, minor_radius=0.06, location=(0, 0, 3.47)), 'Belt', 'hips').scale = (1.06, 0.74, 1.4)
add_prop('Placket', lambda: bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.47, 4.25)), 'Trim', 'chest').scale = (0.05, 0.02, 1.25)
for sx, side in ((-1, 'R'), (1, 'L')):
    add_prop(f'SockStripe{side}', lambda sx=sx: bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.035, location=(0.44 * sx, 0.0, 1.05)), 'Trim', f'shin.{side}')


def curved_plate(name, mat, bone, z0, z1, front, a=0.74, b=0.5, half_w=0.5):
    """A patch wrapped around the torso ellipse; UVs run left-to-right as seen from outside."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    cols = 10
    rows = 2
    verts = []
    for j in range(rows + 1):
        row = []
        for i in range(cols + 1):
            u = i / cols
            x = (-half_w + u * 2 * half_w)
            # u runs left-to-right for a viewer facing the plate: +X is the viewer's right on the front, left on the back
            px = x if front else -x
            t = max(-1, min(1, px / a))
            py = b * math.sqrt(max(0.0, 1 - t * t)) * (-1 if front else 1)
            z = z0 + (z1 - z0) * j / rows
            row.append((bm.verts.new((px, py, z)), u, j / rows))
        verts.append(row)
    for j in range(rows):
        for i in range(cols):
            q = [verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]]
            f = bm.faces.new([v[0] for v in q])
            for loop, v in zip(f.loops, q):
                loop[uv].uv = (v[1], v[2])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    mw = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = 'BONE'
    o.parent_bone = bone
    o.matrix_world = mw
    return o


curved_plate('BackPlate', 'BackDecal', 'chest', 3.85, 4.9, front=False, a=0.76, b=0.5)
curved_plate('ChestPlate', 'ChestDecal', 'chest', 4.25, 4.78, front=True, a=0.76, b=0.5)

# ---------------------------------------------------------------- animation helpers
rest_q = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
AX = {'X': Vector((1, 0, 0)), 'Y': Vector((0, 1, 0)), 'Z': Vector((0, 0, 1))}


def q_world(bone, rots):
    """Rotations given about armature axes (degrees), applied in order, converted to bone-local."""
    q = Quaternion()
    for ax, deg in rots:
        q = Quaternion(AX[ax], math.radians(deg)) @ q
    r = rest_q[bone]
    return r.inverted() @ q @ r


def set_pose(spec, frame, hips_drop=0.0, hips_shift=(0, 0)):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = q_world(pb.name, spec.get(pb.name, []))
        pb.location = (0, 0, 0)
        pb.keyframe_insert('rotation_quaternion', frame=frame)
    hp = rig.pose.bones['hips']
    # hips bone points up: local Y is world up, local X world X, local Z world -Y
    hp.location = (hips_shift[0], hips_drop * -1 if False else -hips_drop, -hips_shift[1])
    hp.keyframe_insert('location', frame=frame)


def action(name, keys, loop=True):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for t, spec, drop, shift in keys:
        set_pose(spec, int(round(t * FPS)) + 1, drop, shift)
    for fc in act.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
    return act

ARMS_DOWN = {'upper_arm.R': [('Y', -18)], 'upper_arm.L': [('Y', 18)]}

def P(**kw):
    d = {k.replace('_R', '.R').replace('_L', '.L'): v for k, v in kw.items()}
    return d

# idle: relaxed breathing
idle = [
    (0.0, P(upper_arm_R=[('Y', -16)], upper_arm_L=[('Y', 16)], chest=[('X', 1)]), 0, (0, 0)),
    (1.0, P(upper_arm_R=[('Y', -19)], upper_arm_L=[('Y', 19)], chest=[('X', 3)], head=[('X', -2)]), 0.03, (0, 0)),
    (2.0, P(upper_arm_R=[('Y', -16)], upper_arm_L=[('Y', 16)], chest=[('X', 1)]), 0, (0, 0)),
]
action('idle', idle)

# run cycle
def run_pose(s):
    return P(hips=[('Z', 6 * s)], spine=[('X', 12)], chest=[('Z', -10 * s)],
             thigh_L=[('X', -42 * s)], shin_L=[('X', 18 + 40 * max(0, s))],
             thigh_R=[('X', 42 * s)], shin_R=[('X', 18 + 40 * max(0, -s))],
             upper_arm_L=[('Y', 12), ('X', 45 * s)], forearm_L=[('X', -70)],
             upper_arm_R=[('Y', -12), ('X', -45 * s)], forearm_R=[('X', -70)])
action('run', [(0.0, run_pose(1), 0.1, (0, 0)), (0.17, run_pose(0), 0.0, (0, 0)),
               (0.33, run_pose(-1), 0.1, (0, 0)), (0.5, run_pose(0), 0.0, (0, 0)), (0.66, run_pose(1), 0.1, (0, 0))])

# batting stance (right-handed; pitcher is toward the character's left, +X)
STANCE = P(hips=[('Z', -12)], spine=[('X', 14)], chest=[('Z', -18)], head=[('Z', 60), ('X', -10)],
           thigh_R=[('X', -18), ('Y', -10)], shin_R=[('X', 30)], thigh_L=[('X', -14), ('Y', 12)], shin_L=[('X', 28)],
           upper_arm_R=[('X', -35), ('Y', -55), ('Z', -20)], forearm_R=[('X', -95), ('Z', 20)], hand_R=[('X', 75)],
           upper_arm_L=[('X', -60), ('Z', -45), ('Y', 10)], forearm_L=[('X', -70), ('Z', -30)])
action('stance', [(0.0, STANCE, 0.25, (0, 0)),
                  (0.6, {**STANCE, 'chest': [('Z', -22)]}, 0.28, (0, 0)),
                  (1.2, STANCE, 0.25, (0, 0))])

# swing: load, stride, rotate hips then shoulders, extend, follow through
SW_CONTACT = P(hips=[('Z', 55)], spine=[('X', 18), ('Y', -8)], chest=[('Z', 45)], head=[('Z', 15), ('X', -12)],
               thigh_L=[('X', -10), ('Y', 26)], shin_L=[('X', 8)], thigh_R=[('X', -8), ('Y', -6)], shin_R=[('X', 40)],
               upper_arm_R=[('X', -75), ('Z', 30)], forearm_R=[('X', -20)], hand_R=[('X', 55)],
               upper_arm_L=[('X', -80), ('Z', 15)], forearm_L=[('X', -10)])
SW_FOLLOW = P(hips=[('Z', 85)], spine=[('X', 10), ('Y', -6)], chest=[('Z', 80)], head=[('Z', 0)],
              thigh_L=[('Y', 20)], shin_L=[('X', 4)], thigh_R=[('X', -10)], shin_R=[('X', 55)], foot_R=[('X', 30)],
              upper_arm_R=[('X', -110), ('Z', 70)], forearm_R=[('X', -60)], hand_R=[('X', 40)],
              upper_arm_L=[('X', -120), ('Z', 60)], forearm_L=[('X', -80)])
action('swing', [(0.0, STANCE, 0.25, (0, 0)),
                 (0.10, {**STANCE, 'hips': [('Z', -20)], 'chest': [('Z', -28)], 'thigh_L': [('X', -35), ('Y', 8)], 'shin.L': [('X', 50)]}, 0.22, (-0.1, 0)),
                 (0.20, SW_CONTACT, 0.3, (0.35, 0)),
                 (0.34, SW_FOLLOW, 0.22, (0.45, 0)),
                 (0.60, SW_FOLLOW, 0.2, (0.45, 0))], loop=False)

# pitching delivery (faces home: -Y). Leg lift, coil, stride, whip, follow through
SET = P(upper_arm_R=[('X', -40), ('Z', -30)], forearm_R=[('X', -80)], upper_arm_L=[('X', -40), ('Z', 30)], forearm_L=[('X', -80)])
LIFT = P(hips=[('Z', 70)], chest=[('Z', 15)], thigh_L=[('X', -85)], shin_L=[('X', 90)], shin_R=[('X', 10)],
         upper_arm_R=[('X', -45), ('Z', -20)], forearm_R=[('X', -85)], upper_arm_L=[('X', -45), ('Z', 20)], forearm_L=[('X', -85)])
COCK = P(hips=[('Z', 45)], spine=[('X', -6)], chest=[('Z', 50)], thigh_L=[('X', -40), ('Y', 25)], shin_L=[('X', 25)], shin_R=[('X', 30)],
         upper_arm_R=[('Y', -85), ('X', 20)], forearm_R=[('Y', -10), ('X', -90)], upper_arm_L=[('X', -80), ('Y', 30)], forearm_L=[('X', -20)])
RELEASE = P(hips=[('Z', -15)], spine=[('X', 30)], chest=[('Z', -25)], thigh_L=[('X', -55)], shin_L=[('X', 20)], thigh_R=[('X', 25)], shin_R=[('X', 40)],
            upper_arm_R=[('X', -150), ('Z', -20)], forearm_R=[('X', -20)], upper_arm_L=[('X', 20), ('Y', 35)], forearm_L=[('X', -90)])
FINISH = P(hips=[('Z', -30)], spine=[('X', 40)], chest=[('Z', -40)], thigh_L=[('X', -45)], shin_L=[('X', 30)], thigh_R=[('X', 50)], shin_R=[('X', 70)],
           upper_arm_R=[('X', -20), ('Y', 25), ('Z', -40)], forearm_R=[('X', -60)], upper_arm_L=[('X', 25), ('Y', 25)], forearm_L=[('X', -90)])
action('pitch', [(0.0, SET, 0, (0, 0)), (0.45, LIFT, 0.05, (0, 0.1)), (0.75, COCK, 0.35, (0, -0.8)),
                 (0.88, RELEASE, 0.6, (0, -1.6)), (1.1, FINISH, 0.5, (0, -1.8)), (1.4, FINISH, 0.4, (0, -1.8))], loop=False)

# catcher crouch with small target shift
CROUCH = P(hips=[('X', 0)], spine=[('X', 28)], chest=[('X', 6)], head=[('X', -25)],
           thigh_R=[('X', -100), ('Y', -25)], shin_R=[('X', 135)], foot_R=[('X', -30)],
           thigh_L=[('X', -100), ('Y', 25)], shin_L=[('X', 135)], foot_L=[('X', -30)],
           upper_arm_L=[('X', -70), ('Y', 10)], forearm_L=[('X', -30)], upper_arm_R=[('X', -20), ('Y', -25)], forearm_R=[('X', -60)])
action('crouch', [(0.0, CROUCH, 1.7, (0, 0)), (1.0, {**CROUCH, 'upper_arm.L': [('X', -75), ('Y', 14)]}, 1.68, (0, 0)), (2.0, CROUCH, 1.7, (0, 0))])

# fielder ready position
READY = P(spine=[('X', 30)], head=[('X', -25)], thigh_R=[('X', -35), ('Y', -12)], shin_R=[('X', 55)], foot_R=[('X', -20)],
          thigh_L=[('X', -35), ('Y', 12)], shin_L=[('X', 55)], foot_L=[('X', -20)],
          upper_arm_R=[('X', -35), ('Y', -10)], forearm_R=[('X', -40)], upper_arm_L=[('X', -45), ('Y', 10)], forearm_L=[('X', -40)])
action('ready', [(0.0, READY, 0.7, (0, 0)), (0.5, READY, 0.62, (0, 0)), (1.0, READY, 0.7, (0, 0))])

# celebrate: arms up, hop
UP = P(upper_arm_R=[('X', -165), ('Y', -10)], forearm_R=[('X', -10)], upper_arm_L=[('X', -165), ('Y', 10)], forearm_L=[('X', -10)], head=[('X', 15)])
action('celebrate', [(0.0, UP, 0, (0, 0)), (0.25, {**UP, 'thigh.R': [('X', -20)], 'thigh.L': [('X', -20)], 'shin.R': [('X', 35)], 'shin.L': [('X', 35)]}, -0.9, (0, 0)),
                     (0.5, UP, 0, (0, 0))])

# throw (fielder) quick crow-hop throw
action('throw', [(0.0, READY, 0.6, (0, 0)), (0.25, COCK, 0.3, (0, 0.2)), (0.4, RELEASE, 0.5, (0, -0.8)), (0.7, FINISH, 0.4, (0, -1.0))], loop=False)

rig.animation_data.action = bpy.data.actions['idle']
scene.frame_set(1)

# ---------------------------------------------------------------- export
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
                          export_force_sampling=True, export_frame_range=False, export_apply=False,
                          export_yup=True, export_skins=True, export_morph=False, export_materials='EXPORT',
                          export_def_bones=False, export_optimize_animation_size=True)
print('EXPORTED', OUT, len(body.data.polygons), 'faces')
