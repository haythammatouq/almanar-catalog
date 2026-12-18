"""The villa from outside, on its round plot: same plan, door and windows as the walk-in interior.

Output for the web (al-manar-web/public/media/house/exterior.glb): one mesh per paintable part (p_facade,
p_feature, p_roof, p_door, p_metal), the front door leaf (its origin on the hinge), the glass, and everything
else as `deco`. Light is baked per source (sky, sun, lamps) into renders/v10/house_bake/exterior_*.npy
(pack_house_light.py turns them into webp). Everything is procedural.
Run: blender -b --factory-startup -P build_house_exterior.py -- [--preview] [--nobake] [--res 2048] [--samples 256]
"""
import math
import os
import random
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import v10_common
from v10_common import RENDERS, ROOT, box, camera, cyl, cycles, fresh_scene, lathe, light, mat, render, tube, world

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW, NOBAKE = "--preview" in ARGS, "--nobake" in ARGS
RES = int(ARGS[ARGS.index("--res") + 1]) if "--res" in ARGS else 2048
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 256
OUT = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "al-manar-web", "public", "media", "house")
TMP = os.path.join(RENDERS, "house_bake")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
rad = math.radians
rnd = random.Random(12)
sc = fresh_scene("AM_House_Exterior")
cycles(sc, 1100, 820, 64)

M = {}


def m(name, color, rough=0.7):
    if name not in M:
        M[name] = mat(name, color, rough=rough)
    return M[name]


# paintable parts, then the rest
FAC, FEAT, ROOF, DOOR, METAL = m("facade", "#cfc5b4", 0.95), m("feature", "#cbbb9f", 0.9), m("roof", "#9a958d", 0.95), m("door", "#8c7257", 0.7), m("metal", "#6d6966", 0.7)
SLAB, GLASS, GLOWIN = m("slab", "#e6e0d5", 0.8), m("glass", "#8fa4b0", 0.05), m("room_glow", "#f3dfbd", 0.9)
ALU, BRASS, WOOD = m("frame_dark", "#2b2825", 0.45), m("brass", "#b98f52", 0.3), m("cedar", "#8d5f3d", 0.6)
GRASS, PAVE, GRAVEL = m("grass", "#5c6b3c", 1.0), m("pave", "#cfc6b6", 0.9), m("gravel", "#b9ae9c", 1.0)
LAMP, CURT, WHITE = m("lamp", "#ffe6bd", 0.9), m("curtain", "#ddd3c3", 0.95), m("white", "#eeebe4", 0.5)
BARK, LEAF, CYP = m("bark", "#6b5a45", 0.9), m("leaf", "#6f7c52", 0.7), m("cypress", "#3f5136", 0.8)
LAV, POT, FAB = m("lavender", "#7d6f9c", 0.9), m("pot", "#b98f6c", 0.8), m("fabric_cream", "#ddd4c6", 0.95)
PLINTH, GOLD, PANEL = m("plinth", "#15110d", 0.35), m("gold", "#c99a4e", 0.3), m("solar", "#1b2638", 0.2)


def mesh_ob(name, vs, fs, mm, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mm)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    return ob


def ball(name, r, loc, mm, n=12, scale=(1, 1, 1)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(5, n // 2), radius=r)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mm)
    ob = bpy.data.objects.new(name, me)
    ob.location, ob.scale = loc, scale
    sc.collection.objects.link(ob)
    return ob


def bx(x0, y0, z0, x1, y1, z1, mm, bevel=0.0, name="B", segs=2):
    return box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mm, bevel=bevel, segs=segs)


def wall(axis, at, thick, a0, a1, z0, z1, holes, mm):
    """A wall with rectangular openings (a0, a1, z0, z1), cut into boxes."""
    cuts = sorted({a0, a1, *[v for h in holes for v in h[:2]]})
    for p, q in zip(cuts, cuts[1:]):
        z = z0
        for h in sorted((h for h in holes if h[0] <= p and h[1] >= q), key=lambda h: h[2]) + [(0, 0, z1, z1)]:
            if h[2] > z:
                if axis == "x":
                    bx(p, at, z, q, at + thick, h[2], mm)
                else:
                    bx(at, p, z, at + thick, q, h[2], mm)
            z = h[3]


# ------------------------------------------------------------ the plot
GZ = -0.42                                     # ground level; the ground floor stands on a plinth
CX, CY = -0.3, 1.7
cyl("Table", 10.6, 0.5, (CX, CY, GZ - 0.31), PLINTH, verts=128, bevel=0.03)
bpy.ops.mesh.primitive_torus_add(major_radius=10.58, minor_radius=0.05, major_segments=128, minor_segments=8, location=(CX, CY, GZ - 0.06))
bpy.context.object.data.materials.append(GOLD)
cyl("Lawn", 10.4, 0.1, (CX, CY, GZ - 0.05), GRASS, verts=96)

# ------------------------------------------------------------ ground floor (openings as in the interior)
W0, W1, N0, N1, H1 = -7.3, 6.7, -0.3, 5.5, 3.3
FDOOR, LWIN, BWIN = (-1.85, -0.85, 0.0, 2.25), (1.3, 5.1, 0.0, 2.5), (-6.1, -3.8, 0.85, 2.4)
BACK = [(-6.0, -4.6, 1.0, 2.3), (-1.9, -1.0, 1.4, 2.3), (1.6, 3.4, 1.0, 2.3)]
bx(W0 - 0.06, N0 - 0.06, GZ, W1 + 0.06, N1 + 0.06, 0.0, SLAB, bevel=0.02)
wall("x", N0, 0.3, W0, W1, 0, H1, [FDOOR, LWIN, BWIN], FAC)
wall("x", N1 - 0.3, 0.3, W0, W1, 0, H1, BACK, FAC)
wall("y", W0, 0.3, N0 + 0.3, N1 - 0.3, 0, H1, [(1.8, 3.2, 1.0, 2.3)], FAC)
wall("y", W1 - 0.3, 0.3, N0 + 0.3, N1 - 0.3, 0, H1, [(1.6, 3.6, 0.9, 2.3)], FAC)
bx(W0 - 0.22, N0 - 0.22, H1, W1 + 0.22, N1 + 0.22, H1 + 0.2, SLAB, bevel=0.015)
bx(W0 - 0.12, N0 - 0.12, H1 - 0.08, W1 + 0.12, N1 + 0.12, H1, SLAB)

# ------------------------------------------------------------ upper floor, set back, with a terrace in front
U0, U1 = H1 + 0.2, H1 + 3.15
UX0, UX1, UY0 = -4.9, 2.6, 1.5
UWIN, UBACK = [(-4.2, -2.9, U0 + 0.75, U0 + 2.25), (-0.1, 1.9, U0 + 0.02, U0 + 2.25)], [(-3.9, -2.5, U0 + 0.8, U0 + 2.1), (0.2, 1.6, U0 + 0.8, U0 + 2.1)]
wall("x", UY0, 0.3, UX0, UX1, U0, U1, UWIN, FAC)
wall("x", N1 - 0.3, 0.3, UX0, UX1, U0, U1, UBACK, FAC)
wall("y", UX0, 0.3, UY0 + 0.3, N1 - 0.3, U0, U1, [(2.6, 3.9, U0 + 0.8, U0 + 2.1)], FAC)
wall("y", UX1 - 0.3, 0.3, UY0 + 0.3, N1 - 0.3, U0, U1, [(2.6, 3.9, U0 + 0.8, U0 + 2.1)], FAC)
bx(UX0 - 0.25, UY0 - 0.5, U1, UX1 + 0.25, N1 + 0.2, U1 + 0.2, SLAB, bevel=0.015)


def parapet(x0, x1, y0, y1, z, h, t=0.18, front=True):
    sides = [(x0, y1 - t, x1, y1), (x0, y0, x0 + t, y1 - t), (x1 - t, y0, x1, y1 - t)] + ([(x0 + t, y0, x1 - t, y0 + t)] if front else [])
    for a, b, c, d in sides:
        bx(a, b, z, c, d, z + h, FAC)
        bx(a - 0.03, b - 0.03, z + h, c + 0.03, d + 0.03, z + h + 0.05, SLAB, bevel=0.012)


parapet(UX0 - 0.2, UX1 + 0.2, UY0 - 0.45, N1 + 0.15, U1 + 0.2, 0.42)
parapet(W0 - 0.15, UX0 + 0.02, N0 - 0.15, N1 + 0.15, H1 + 0.2, 0.55)
parapet(UX1 - 0.02, W1 + 0.15, N0 - 0.15, N1 + 0.15, H1 + 0.2, 0.55, front=False)
RZ = U1 + 0.205
for a, b, c, d, z in ((UX0, UY0 - 0.28, UX1, N1 - 0.02, RZ), (W0, N0, UX0 - 0.16, N1, H1 + 0.206), (UX1 + 0.17, N0 + 0.1, W1, N1, H1 + 0.206)):
    n = 6
    mesh_ob("RoofTop", [(a + (c - a) * i / n, b + (d - b) * j / n, z) for j in range(n + 1) for i in range(n + 1)],
            [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], ROOF)
bx(UX0 - 0.1, N0 - 0.2, H1 + 0.2, UX1 + 0.1, UY0, H1 + 0.215, PAVE)         # the upper terrace's floor

# ------------------------------------------------------------ stone: the entrance tower, pillars and a side panel
def ashlar(x0, x1, z0, z1, y, depth, row=0.27, face="y", out=-1):
    """Split-face limestone: every block its own depth, with open joints."""
    bx(*((x0, min(y, y + 0.02), z0, x1, max(y, y + 0.02), z1) if face == "y" else (y - 0.01, x0, z0, y + 0.01, x1, z1)), m("mortar", "#a89a82", 1.0))
    n = max(1, round((z1 - z0) / row))
    h = (z1 - z0) / n
    for j in range(n):
        x = x0
        first = True
        while x < x1 - 1e-6:
            w = rnd.uniform(0.34, 0.62) * (0.6 if first and j % 2 else 1.0)
            first = False
            if x1 - (x + w) < 0.2:
                w = x1 - x
            d = depth * rnd.uniform(0.75, 1.15)
            lo, hi = (y + out * d, y) if out < 0 else (y, y + d)
            g = 0.006
            if face == "y":
                bx(x + g, lo, z0 + j * h + g, x + w - g, hi, z0 + (j + 1) * h - g, FEAT, bevel=0.014, segs=1)
            else:
                bx(lo, x + g, z0 + j * h + g, hi, x + w - g, z0 + (j + 1) * h - g, FEAT, bevel=0.014, segs=1)
            x += w


TX0, TX1 = -2.75, 0.15
for a, b, z0, z1 in ((TX0, FDOOR[0] - 0.08, 0, 2.33), (FDOOR[1] + 0.08, TX1, 0, 2.33), (TX0, TX1, 2.33, H1 - 0.09)):
    ashlar(a, b, z0, z1, N0, 0.09)
ashlar(N0, N1, 0, 1.1, W0, 0.06, face="x")
ashlar(N0, N1, 0, 1.1, W1, 0.06, face="x", out=1)
ashlar(-2.35, -0.6, U0, U1, UY0, 0.09)
# the entrance canopy, its lamps
bx(TX0 - 0.1, N0 - 1.15, 2.62, TX1 + 0.1, N0, 2.78, SLAB, bevel=0.015)
bx(TX0 - 0.04, N0 - 1.09, 2.595, TX1 + 0.04, N0 - 0.05, 2.62, WOOD)
for x in (-1.9, -0.8):
    cyl("Spot", 0.06, 0.012, (x, N0 - 0.6, 2.59), LAMP, verts=20)


def sconce(x, y, z, sy=-1):
    bx(x - 0.045, y - 0.07 if sy < 0 else y, z - 0.16, x + 0.045, y if sy < 0 else y + 0.07, z + 0.16, ALU, bevel=0.006)
    for s in (-1, 1):
        bx(x - 0.032, y - 0.06 if sy < 0 else y + 0.01, z + s * 0.163 - 0.004, x + 0.032, y - 0.01 if sy < 0 else y + 0.06, z + s * 0.163 + 0.004, LAMP)


SCONCES = [(-2.3, N0 - 0.09, 1.75), (-0.35, N0 - 0.09, 1.75), (0.75, N0, 1.9), (5.75, N0, 1.9), (-7.06, N0, 1.9), (-0.35, UY0, U0 + 1.8), (2.25, UY0, U0 + 1.8)]
for s in SCONCES:
    sconce(*s)

# ------------------------------------------------------------ doors and windows
def window(axis, at, out, a0, a1, z0, z1, panes, sill=True, shutters=False, deep=0.13):
    """Painted timber frame (part `door`), glass, a lit room with curtains behind it, a stone sill."""
    f, fr = 0.07, 0.06

    def put(p, q, u0, u1, v0, v1, mm, bev=0.0):
        lo, hi = sorted((at + out * p, at + out * q))
        return bx(u0, lo, v0, u1, hi, v1, mm, bevel=bev, segs=1) if axis == "x" else bx(lo, u0, v0, hi, u1, v1, mm, bevel=bev, segs=1)
    A, B = -deep - fr, -deep
    for u0, u1, v0, v1 in ((a0, a1, z0, z0 + f), (a0, a1, z1 - f, z1), (a0, a0 + f, z0 + f, z1 - f), (a1 - f, a1, z0 + f, z1 - f)):
        put(A, B, u0, u1, v0, v1, DOOR, 0.006)
    for i in range(1, panes):
        u = a0 + (a1 - a0) * i / panes
        put(A, B, u - 0.04, u + 0.04, z0 + f, z1 - f, DOOR, 0.006)
    put(A + 0.025, A + 0.03, a0 + f, a1 - f, z0 + f, z1 - f, GLASS)
    put(-0.62, -0.6, a0 - 0.3, a1 + 0.3, z0 - 0.2, z1 + 0.2, GLOWIN)
    # gathered curtains at both sides
    for s0, s1 in ((a0 + 0.02, a0 + (a1 - a0) * 0.24), (a1 - (a1 - a0) * 0.24, a1 - 0.02)):
        n = 40
        vs, fs = [], []
        for i in range(n + 1):
            u, d = s0 + (s1 - s0) * i / n, at + out * (-0.34 + 0.035 * math.sin(i / n * math.tau * 5))
            vs += [((u, d, z0) if axis == "x" else (d, u, z0)), ((u, d, z1) if axis == "x" else (d, u, z1))]
        fs = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
        mesh_ob("Curt", vs, fs, CURT, smooth=True)
    if sill:
        put(-deep, 0.07, a0 - 0.08, a1 + 0.08, z0 - 0.07, z0, SLAB, 0.01)
    put(0.0, 0.035, a0 - 0.1, a1 + 0.1, z1, z1 + 0.13, SLAB, 0.008)
    if shutters:
        w = (a1 - a0) / 2 * 0.62
        for u0, u1 in ((a0 - 0.03 - w, a0 - 0.03), (a1 + 0.03, a1 + 0.03 + w)):
            for q in (u0, u1 - 0.05):
                put(0.012, 0.05, q, q + 0.05, z0, z1, DOOR, 0.004)
            for v in (z0, (z0 + z1) / 2 - 0.03, z1 - 0.06):
                put(0.012, 0.05, u0 + 0.05, u1 - 0.05, v, v + 0.06, DOOR, 0.004)
            k = int((z1 - z0) / 0.075)
            for i in range(k):
                v = z0 + 0.06 + (z1 - z0 - 0.12) * (i + 0.5) / k
                o = put(0.024, 0.036, u0 + 0.05, u1 - 0.05, v - 0.034, v + 0.034, DOOR)
                o.rotation_euler = (rad(-28) if axis == "x" else 0, rad(28 * out) if axis == "y" else 0, 0)


window("x", N0, -1, *LWIN, 4, sill=False)
window("x", N0, -1, *BWIN, 3, shutters=True)
for b in BACK:
    window("x", N1, 1, *b, 2, shutters=b[1] - b[0] > 1.2)
window("y", W0, -1, 1.8, 3.2, 1.0, 2.3, 2, shutters=True)
window("y", W1, 1, 1.6, 3.6, 0.9, 2.3, 3)
window("x", UY0, -1, *UWIN[0], 2, shutters=True)
window("x", UY0, -1, *UWIN[1], 3, sill=False)
for b in UBACK:
    window("x", N1, 1, *b, 2, shutters=True)
window("y", UX0, -1, 2.6, 3.9, U0 + 0.8, U0 + 2.1, 2)
window("y", UX1, 1, 2.6, 3.9, U0 + 0.8, U0 + 2.1, 2)

# the iron grille on the bedroom window (as inside) and the front door's frame
for i in range(15):
    bx(BWIN[0] + (BWIN[1] - BWIN[0]) * (i + 0.5) / 15 - 0.007, -0.3, BWIN[2], BWIN[0] + (BWIN[1] - BWIN[0]) * (i + 0.5) / 15 + 0.007, -0.286, BWIN[3], METAL)
for z in (BWIN[2] + 0.2, BWIN[3] - 0.2):
    bx(BWIN[0], -0.302, z - 0.014, BWIN[1], -0.284, z + 0.014, METAL)
for a, b, c, d in ((FDOOR[0], FDOOR[0] + 0.05, 0, 2.25), (FDOOR[1] - 0.05, FDOOR[1], 0, 2.25), (FDOOR[0], FDOOR[1], 2.2, 2.25)):
    bx(a, -0.2, c, b, -0.08, d, DOOR, bevel=0.006)
for a, b, c, d in ((FDOOR[0] - 0.08, FDOOR[0], 0, 2.33), (FDOOR[1], FDOOR[1] + 0.08, 0, 2.33), (FDOOR[0], FDOOR[1], 2.25, 2.33)):
    bx(a, N0 - 0.11, c, b, N0 + 0.1, d, SLAB, bevel=0.01)
# what you see through the open door: the hall's light
bx(-2.5, 0.02, 0, -0.2, 0.04, 2.9, GLOWIN)

# ------------------------------------------------------------ the front door leaf (kept apart: it opens)
LEAF_OBS = []
_b = set(sc.objects)
LX0, LX1 = FDOOR[0] + 0.05, FDOOR[1] - 0.05
bx(LX0, -0.17, 0.01, LX1, -0.12, 2.2, DOOR, bevel=0.004)
for za, zb in ((0.16, 0.86), (1.0, 2.05)):
    for zz in (za, zb):
        bx(LX0 + 0.1, -0.186, zz - 0.012, LX1 - 0.1, -0.168, zz + 0.012, DOOR, bevel=0.005)
    for xx in (LX0 + 0.1, LX1 - 0.1):
        bx(xx - 0.012, -0.186, za, xx + 0.012, -0.168, zb, DOOR, bevel=0.005)
tube("Pull", [(LX1 - 0.07, -0.17, 0.75), (LX1 - 0.07, -0.23, 0.78), (LX1 - 0.07, -0.23, 1.0), (LX1 - 0.07, -0.23, 1.22), (LX1 - 0.07, -0.17, 1.25)], 0.013, BRASS, res=6)
LEAF_OBS = [o for o in sc.objects if o not in _b]

# ------------------------------------------------------------ iron: the terrace railing and the gate
def rail(x0, x1, y, z, h, curls=True):
    bx(x0, y - 0.025, z + h - 0.045, x1, y + 0.025, z + h, METAL, bevel=0.008)
    for zz in (z + 0.1, z + h - 0.2):
        bx(x0, y - 0.012, zz, x1, y + 0.012, zz + 0.022, METAL)
    n = max(2, round((x1 - x0) / 0.125))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        if i % 12 == 0 or i == n:
            bx(x - 0.022, y - 0.022, z, x + 0.022, y + 0.022, z + h + 0.03, METAL, bevel=0.004, segs=1)
            ball("Knob", 0.032, (x, y, z + h + 0.055), METAL, n=10)
        else:
            bx(x - 0.008, y - 0.008, z + 0.1, x + 0.008, y + 0.008, z + h - 0.02, METAL)
            if curls and i % 2:
                bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.007, major_segments=14, minor_segments=4, location=(x, y, z + h * 0.52), rotation=(math.pi / 2, 0, 0))
                bpy.context.object.data.materials.append(METAL)


rail(UX0 - 0.02, UX1 + 0.02, N0 - 0.1, H1 + 0.2, 1.0)
FY = -5.1                                                          # the street side
GX0, GX1 = -2.3, -0.4
rail(GX0 + 0.04, GX0 + 0.93, FY, GZ + 0.06, 1.55)
rail(GX0 + 0.97, GX1 - 0.04, FY, GZ + 0.06, 1.55)
for s in (-1, 1):
    bx((GX0 + GX1) / 2 + s * 0.09 - 0.012, FY - 0.06, GZ + 0.78, (GX0 + GX1) / 2 + s * 0.09 + 0.012, FY - 0.035, GZ + 1.0, BRASS, bevel=0.004)

# boundary: rendered wall with a coping, stone pillars with lanterns, iron infill
for x in (GX0 - 0.28, GX1 + 0.28, -5.6, 5.0):
    z1 = GZ + (1.85 if abs(x + 1.35) < 2 else 1.25)
    bx(x - 0.2, FY - 0.2, GZ, x + 0.2, FY + 0.2, z1, m("mortar", "#a89a82", 1.0))
    ashlar(x - 0.24, x + 0.24, GZ, z1, FY - 0.2, 0.045, row=0.24)
    ashlar(x - 0.24, x + 0.24, GZ, z1, FY + 0.2, 0.045, row=0.24, out=1)
    ashlar(FY - 0.2, FY + 0.2, GZ, z1, x - 0.2, 0.045, row=0.24, face="x")
    ashlar(FY - 0.2, FY + 0.2, GZ, z1, x + 0.2, 0.045, row=0.24, face="x", out=1)
    bx(x - 0.3, FY - 0.3, z1, x + 0.3, FY + 0.3, z1 + 0.07, SLAB, bevel=0.015)
    if abs(x + 1.35) < 2:
        bx(x - 0.1, FY - 0.1, z1 + 0.07, x + 0.1, FY + 0.1, z1 + 0.1, ALU)
        bx(x - 0.075, FY - 0.075, z1 + 0.1, x + 0.075, FY + 0.075, z1 + 0.31, LAMP)
        for sx in (-1, 1):
            for sy in (-1, 1):
                bx(x + sx * 0.085 - 0.01, FY + sy * 0.085 - 0.01, z1 + 0.1, x + sx * 0.085 + 0.01, FY + sy * 0.085 + 0.01, z1 + 0.32, ALU)
        cyl("LanTop", 0.15, 0.1, (x, FY, z1 + 0.37), ALU, verts=4, r2=0.02).rotation_euler = (0, 0, rad(45))
for a, b in ((-5.4, GX0 - 0.52), (GX1 + 0.52, 4.8)):
    bx(a, FY - 0.09, GZ, b, FY + 0.09, GZ + 0.62, FAC)
    bx(a, FY - 0.13, GZ + 0.62, b, FY + 0.13, GZ + 0.68, SLAB, bevel=0.012)
    rail(a + 0.02, b - 0.02, FY, GZ + 0.68, 0.5, curls=False)

# ------------------------------------------------------------ ground: steps, pavers, the terrace with seats, pergola
for i in range(3):
    bx(-2.35 + 0.0 * i, N0 - 1.5 + 0.32 * i, GZ, -0.35, N0 - 0.06, GZ + 0.14 * (i + 1), SLAB, bevel=0.012)
for j in range(5):
    for i in range(2):
        bx(-2.25 + i * 0.92, -2.6 - j * 0.6, GZ - 0.02, -2.25 + i * 0.92 + 0.86, -2.6 - j * 0.6 + 0.54, GZ + 0.03, PAVE, bevel=0.012)
bx(0.5, N0 - 3.0, GZ, 6.4, N0 - 0.06, -0.06, SLAB, bevel=0.015)
for j in range(5):
    for i in range(9):
        bx(0.56 + i * 0.645, N0 - 2.94 + j * 0.575, -0.065, 0.56 + i * 0.645 + 0.63, N0 - 2.94 + j * 0.575 + 0.56, -0.045, PAVE, bevel=0.005, segs=1)
bx(0.5, N0 - 3.35, GZ, 3.0, N0 - 3.0, GZ + 0.19, SLAB, bevel=0.012)
for x in (0.75, 6.15):
    bx(x - 0.06, N0 - 2.8, -0.05, x + 0.06, N0 - 2.68, 2.62, WOOD, bevel=0.008)
bx(0.5, N0 - 2.83, 2.62, 6.4, N0 - 2.65, 2.8, WOOD, bevel=0.008)
for i in range(15):
    x = 0.62 + i * 0.404
    bx(x - 0.025, N0 - 3.05, 2.8, x + 0.025, N0 - 0.02, 2.92, WOOD, bevel=0.005, segs=1)
# a hanging bulb string under the pergola
for i in range(11):
    t = i / 10
    ball("Bulb", 0.035, (0.75 + 5.4 * t, N0 - 2.74, 2.56 - 0.22 * math.sin(math.pi * ((t * 2) % 1.0 if t < 1 else 0))), LAMP, n=10)
# outdoor sofa and table
bx(3.0, -2.95, 0.02, 5.4, -2.3, 0.16, WOOD, bevel=0.01)
for i in range(3):
    bx(3.04 + i * 0.78, -2.86, 0.16, 3.79 + i * 0.78, -2.3, 0.32, FAB, bevel=0.04, segs=3)
    bx(3.04 + i * 0.78, -2.98, 0.3, 3.79 + i * 0.78, -2.8, 0.66, FAB, bevel=0.05, segs=3)
cyl("OT", 0.4, 0.04, (4.2, -1.55, 0.3), SLAB, verts=40, bevel=0.01)
cyl("OTb", 0.2, 0.32, (4.2, -1.55, 0.12), WOOD, verts=24)

# ------------------------------------------------------------ roof life: tanks, a solar heater, a dish
for i in range(2):
    x = -4.0 + i * 1.25
    t = cyl("Tank", 0.5, 1.02, (x, 4.5, RZ + 1.02), WHITE, verts=36, bevel=0.05)
    for dx in (-0.35, 0.35):
        for dy in (-0.35, 0.35):
            bx(x + dx - 0.025, 4.5 + dy - 0.025, RZ, x + dx + 0.025, 4.5 + dy + 0.025, RZ + 0.5, ALU)
    bx(x - 0.42, 4.08, RZ + 0.46, x + 0.42, 4.92, RZ + 0.5, ALU)
    for z in (0.75, 1.02, 1.28):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=0.014, major_segments=36, minor_segments=6, location=(x, 4.5, RZ + z))
        bpy.context.object.data.materials.append(WHITE)
    cyl("TLid", 0.2, 0.06, (x, 4.5, RZ + 1.56), m("blue", "#3d6f93", 0.5), verts=24)
sol = box("Solar", (1.9, 1.15, 0.06), (0.6, 4.0, RZ + 0.62), PANEL, bevel=0.01, rot=(rad(42), 0, 0))
box("SolarF", (1.98, 1.22, 0.04), (0.6, 4.012, RZ + 0.604), ALU, rot=(rad(42), 0, 0))
t = cyl("SolarT", 0.19, 1.9, (0.6, 4.5, RZ + 1.14), WHITE, verts=28, bevel=0.03)
t.rotation_euler = (0, math.pi / 2, 0)
for x in (-0.2, 1.4):
    bx(x - 0.02, 4.5, RZ, x + 0.02, 4.54, RZ + 1.0, ALU)
    bx(x - 0.02, 3.55, RZ, x + 0.02, 3.59, RZ + 0.25, ALU)
d = lathe("Dish", [(0.0, 0.0), (0.16, 0.02), (0.32, 0.09), (0.42, 0.17), (0.41, 0.175), (0.3, 0.1), (0, 0.012)], (2.2, 4.9, RZ + 0.75), WHITE, steps=32)
d.rotation_euler = (rad(62), 0, rad(25))
cyl("DishP", 0.02, 0.75, (2.2, 4.9, RZ + 0.37), ALU, verts=10)

# ------------------------------------------------------------ planting
def leaves(cx, cy, cz, rx, ry, rz, n, size, mm, up=0.3):
    """A canopy of small crossed leaf cards spread through an ellipsoid, denser near its skin."""
    vs, fs = [], []
    for _ in range(n):
        a, b = rnd.uniform(0, math.tau), math.acos(rnd.uniform(-0.85, 1))
        r = rnd.uniform(0.72, 1.0)
        p = Vector((cx + rx * r * math.sin(b) * math.cos(a), cy + ry * r * math.sin(b) * math.sin(a), cz + rz * r * math.cos(b)))
        nrm = Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b) + up)).normalized()
        t = nrm.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))).normalized()
        s = nrm.cross(t) * size * 0.3
        t = t * size * rnd.uniform(0.7, 1.2)
        k = len(vs)
        vs += [p - t * 0.5, p + s + nrm * size * 0.06, p + t * 0.5, p - s + nrm * size * 0.06]
        fs += [(k, k + 1, k + 2, k + 3)]
    o = mesh_ob("Leaves", vs, fs, mm)
    return o


def olive(x, y, h, s, seed):
    rr = random.Random(seed)
    tube("Trunk", [(x, y, GZ - 0.02), (x + 0.06 * s, y, GZ + h * 0.2), (x - 0.04 * s, y + 0.05, GZ + h * 0.42)], 0.09 * s, BARK, res=4)
    for k in range(5):
        a = k * 1.26 + rr.random()
        e = (x + 0.75 * s * math.cos(a), y + 0.75 * s * math.sin(a), GZ + h * rr.uniform(0.7, 0.9))
        tube("Bough", [(x - 0.04 * s, y + 0.05, GZ + h * 0.38), ((x + e[0]) / 2, (y + e[1]) / 2, GZ + h * 0.55), e], 0.035 * s, BARK, res=3)
        ball("Core", 0.3 * s, e, CYP, n=10, scale=(1.1, 1.1, 0.85))
        leaves(*e, 0.6 * s, 0.6 * s, 0.5 * s, 520, 0.17, LEAF)
    ball("Core", 0.38 * s, (x, y, GZ + h * 0.92), CYP, n=10)
    leaves(x, y, GZ + h * 0.92, 0.75 * s, 0.75 * s, 0.6 * s, 680, 0.17, LEAF)


def cypress(x, y, h, r):
    cyl("CT", 0.06, 0.4, (x, y, GZ + 0.15), BARK, verts=8)
    lathe("CC", [(0, 0), (r * 0.7, 0.1), (r * 0.82, h * 0.25), (r * 0.6, h * 0.6), (r * 0.25, h * 0.88), (0, h * 0.97)], (x, y, GZ + 0.2), CYP, steps=14)
    vs, fs = [], []
    for _ in range(900):
        t = rnd.random() ** 1.25
        a = rnd.uniform(0, math.tau)
        rr = r * (1.0 - t) ** 0.62 * (0.75 + 0.25 * min(1, t * 8)) * rnd.uniform(0.85, 1.08) + 0.02
        p = Vector((x + rr * math.cos(a), y + rr * math.sin(a), GZ + 0.22 + t * h))
        o, w = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)) * 0.035
        k = len(vs)
        vs += [p - w, p + w, p + o * 0.05 + Vector((0, 0, 0.2))]
        fs.append((k, k + 1, k + 2))
    mesh_ob("CL", vs, fs, CYP)


def shrub(x, y, r, mm=LEAF, n=220):
    ball("SC", r * 0.7, (x, y, GZ + r * 0.6), CYP, n=12)
    leaves(x, y, GZ + r * 0.62, r, r, r * 0.95, n * 2, 0.12, mm)


def lavender(x, y, n=26):
    vs, fs, vf, ff = [], [], [], []
    for _ in range(n):
        a, l = rnd.uniform(0, math.tau), rnd.uniform(0.02, 0.16)
        bx0, by0 = x + l * 0.5 * math.cos(a), y + l * 0.5 * math.sin(a)
        tx, ty, h = x + l * 1.8 * math.cos(a), y + l * 1.8 * math.sin(a), rnd.uniform(0.28, 0.42)
        k = len(vs)
        vs += [(bx0 - 0.006, by0, GZ), (bx0 + 0.006, by0, GZ), (tx, ty, GZ + h)]
        fs.append((k, k + 1, k + 2))
        k = len(vf)
        vf += [(tx - 0.014, ty, GZ + h - 0.1), (tx + 0.014, ty, GZ + h - 0.1), (tx, ty, GZ + h + 0.05), (tx, ty - 0.014, GZ + h - 0.1), (tx, ty + 0.014, GZ + h - 0.1)]
        ff += [(k, k + 1, k + 2), (k + 3, k + 4, k + 2)]
    mesh_ob("LvS", vs, fs, LEAF)
    mesh_ob("LvF", vf, ff, LAV)


olive(-5.0, -2.9, 3.6, 1.25, 3)
olive(7.9, -0.9, 3.0, 1.0, 8)
olive(-8.7, 3.6, 3.3, 1.1, 5)
for x, y, h in ((8.0, 3.2, 4.6), (8.15, 4.6, 5.3), (7.6, 6.0, 4.4), (-8.4, 6.3, 4.8)):
    cypress(x, y, h, 0.5)
for x, y, r in ((-6.9, -0.95, 0.4), (-6.1, -0.85, 0.32), (-3.2, -0.85, 0.36), (-7.9, 1.0, 0.42), (6.9, -1.2, 0.38), (5.6, -4.4, 0.42), (-5.9, 6.4, 0.45), (-2.0, 6.5, 0.4), (3.0, 6.5, 0.45), (5.4, 6.3, 0.38)):
    shrub(x, y, r)
for i in range(9):
    lavender(-2.75 - (i % 2) * 0.14, -2.3 - i * 0.3)
    lavender(0.05 + (i % 2) * 0.14, -3.4 - i * 0.17)
for i in range(7):
    lavender(-5.6 + i * 0.36, -0.78 - (i % 2) * 0.12)
for x in (-2.6, -0.1):
    lathe("Pot", [(0, 0), (0.15, 0), (0.22, 0.34), (0.24, 0.38), (0.21, 0.38), (0.19, 0.3), (0, 0.3)], (x, N0 - 0.62, 0.0), POT, steps=28)
    ball("PotC", 0.24, (x, N0 - 0.62, 0.62), CYP, n=12)
    leaves(x, N0 - 0.62, 0.62, 0.3, 0.3, 0.3, 240, 0.08, CYP)
for x in (-4.6, -1.5, 2.3):
    bx(x - 0.36, N0 + 0.1, H1 + 0.215, x + 0.36, N0 + 0.38, H1 + 0.5, POT, bevel=0.012)
    leaves(x, N0 + 0.24, H1 + 0.58, 0.4, 0.2, 0.2, 200, 0.1, LEAF)
# tufts of grass near the edges of things, so the lawn is not a flat disc
vs, fs = [], []
for _ in range(5200):
    a, r = rnd.uniform(0, math.tau), 10.2 * math.sqrt(rnd.random())
    x, y = CX + r * math.cos(a), CY + r * math.sin(a)
    if (W0 - 0.1 < x < W1 + 0.1 and N0 - 0.1 < y < N1 + 0.1) or (0.4 < x < 6.5 and -3.8 < y < 0) or (-2.4 < x < -0.3 and -5.4 < y < 0):
        continue
    k, w, h, t = len(vs), 0.012, rnd.uniform(0.04, 0.11), rnd.uniform(0, math.pi)
    vs += [(x - w * math.cos(t), y - w * math.sin(t), GZ), (x + w * math.cos(t), y + w * math.sin(t), GZ), (x + rnd.uniform(-0.04, 0.04), y + rnd.uniform(-0.04, 0.04), GZ + h)]
    fs.append((k, k + 1, k + 2))
mesh_ob("Tufts", vs, fs, GRASS)

# ------------------------------------------------------------ join by part, lay out one light atlas
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
PARTS = {"facade": "p_facade", "feature": "p_feature", "roof": "p_roof", "door": "p_door", "metal": "p_metal", "glass": "glass"}
bins = {}
for o in [o for o in sc.objects if o.type in ("MESH", "CURVE")]:
    key = "leaf" if o in LEAF_OBS else PARTS.get(o.material_slots[0].material.name, "deco")
    bins.setdefault(key, []).append(o)
OBS = {}
for key, obs in bins.items():
    bm, mats = bmesh.new(), []
    for o in obs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        me.transform(o.matrix_world)
        mm = o.material_slots[0].material
        if mm not in mats:
            mats.append(mm)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = mats.index(mm)
        ev.to_mesh_clear()
    me = bpy.data.meshes.new(key)
    bm.to_mesh(me)
    bm.free()
    for mm in mats:
        me.materials.append(mm)
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    OBS[key] = bpy.data.objects.new(key, me)
    sc.collection.objects.link(OBS[key])
    print("PART", key, sum(len(p.vertices) - 2 for p in me.polygons))
for obs in bins.values():
    for o in obs:
        bpy.data.objects.remove(o)
for ob in OBS.values():
    me = ob.data
    for o in sc.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    wn = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    wn.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier="wn")
    uv0 = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        n = p.normal
        a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv0.data[li].uv = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)
    me.uv_layers.new(name="Light")
    me.uv_layers.active = me.uv_layers["Light"]
# one unwrap for everything, so all parts share the texel density
for ob in OBS.values():
    ob.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=rad(70), island_margin=0.0008, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode="OBJECT")

# ------------------------------------------------------------ light
world(sc, "#cfe0f2", 1.0)
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
sun = light("SUN", "SUN", (0, 0, 8), 4.0, "#ffffff", size=1.2, rot=(rad(54), 0, rad(-34)))
LAMPS = [light(f"S{i}", "POINT", (x, y - 0.14, z + dz), 9, "#ffd19a", size=0.03) for i, (x, y, z) in enumerate(SCONCES) for dz in (-0.2, 0.2)]
LAMPS += [light(f"C{i}", "SPOT", (x, N0 - 0.6, 2.56), 60, "#ffdcae", size=0.05, rot=(0, 0, 0), spot=rad(95)) for i, x in enumerate((-1.9, -0.8))]
LAMPS += [light(f"G{i}", "POINT", (x, FY, GZ + 2.35), 22, "#ffd19a", size=0.1) for i, x in enumerate((GX0 - 0.28, GX1 + 0.28))]
LAMPS += [light("Perg", "AREA", (3.4, N0 - 2.74, 2.4), 42, "#ffd7a3", size=5.2, size_y=0.1)]
LAMPS += [light(f"Up{i}", "SPOT", p, 70, "#ffd19a", size=0.05, rot=(rad(180), 0, 0), spot=rad(70)) for i, p in enumerate(((-5.0, -3.5, GZ + 0.06), (7.9, -1.5, GZ + 0.06)))]
# light falling out of the windows
for x0, x1, z0, z1 in (LWIN, BWIN):
    LAMPS.append(light("Win", "AREA", ((x0 + x1) / 2, N0 - 0.02, (z0 + z1) / 2), 46 * (x1 - x0) / 3.8, "#ffdcae", size=x1 - x0, size_y=z1 - z0, rot=(rad(-90), 0, 0)))
for x0, x1, z0, z1 in UWIN:
    LAMPS.append(light("Win", "AREA", ((x0 + x1) / 2, UY0 - 0.02, (z0 + z1) / 2), 24 * (x1 - x0) / 2, "#ffdcae", size=x1 - x0, size_y=z1 - z0, rot=(rad(-90), 0, 0)))


def only(k):
    bg.inputs[1].default_value = 0.9 if k in ("sky", "all") else 0.0
    sun.hide_render = k not in ("sun", "all")
    for o in LAMPS:
        o.hide_render = k not in ("lamps", "all")


bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_house_exterior.blend"))
if PREVIEW:
    sc.view_settings.exposure = -0.5
    for k, p, t, lens, li in (("front", (-9, -17, 6.5), (-0.3, 1.2, 1.9), 42, "all"), ("night", (9, -16, 5.0), (-0.3, 1.2, 1.9), 42, "lamps"), ("door", (-2.4, -4.6, 1.5), (-1.3, 0, 1.5), 30, "all"), ("back", (11, 17, 9), (-0.3, 1.2, 1.9), 42, "all")):
        only(li)
        camera("Cam", p, t, lens=lens)
        render(sc, os.path.join(RENDERS, f"housex_{k}.png"))
    sys.exit(0)

# ------------------------------------------------------------ export (the door leaf turns on its hinge)
hinge = Vector((LX0, -0.145, 0))
OBS["leaf"].data.transform(__import__("mathutils").Matrix.Translation(-hinge))
OBS["leaf"].location = hinge
bpy.context.view_layer.update()
for o in sc.objects:
    o.select_set(o in OBS.values())
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "exterior.glb"), use_selection=True, export_yup=True, export_image_format="NONE",
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=15,
                          export_draco_normal_quantization=9, export_draco_texcoord_quantization=14)
print("GLB", os.path.getsize(os.path.join(OUT, "exterior.glb")))
if NOBAKE:
    sys.exit(0)

for d in bpy.context.preferences.addons["cycles"].preferences.devices:
    d.use = d.type != "CPU"                       # hybrid CPU + GPU is slower for bakes
sc.render.use_persistent_data = True
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 4
bk = sc.render.bake
bk.use_pass_color, bk.use_pass_direct, bk.use_pass_indirect, bk.margin = False, True, True, 5
for o in sc.objects:
    o.select_set(o in OBS.values())
bpy.context.view_layer.objects.active = OBS["deco"]
bpy.ops.object.join()                             # one mesh = one pass per light
objs = [bpy.context.view_layer.objects.active]
for k in ("sky", "sun", "lamps"):
    t0 = time.time()
    only(k)
    im = bpy.data.images.new(k, RES, RES, float_buffer=True, alpha=False)
    for mm in {s.material for o in objs for s in o.material_slots}:
        nt = mm.node_tree
        n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
        n.name, n.image = "BAKE", im
        for q in nt.nodes:
            q.select = q == n
        nt.nodes.active = n
    for o in sc.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE")
    a = np.empty(RES * RES * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(RES, RES, 4)[..., :3]
    np.save(os.path.join(TMP, f"exterior_{k}.npy"), a.astype(np.float16))
    print("BAKED exterior", k, round(time.time() - t0), "s  p50/p99", np.percentile(a, [50, 99]), flush=True)
print("EXTERIOR DONE")
