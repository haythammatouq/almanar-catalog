"""The walk-in house: hall, living room and bedroom, furnished, with light baked per source.

Everything is procedural (no downloaded assets). Output for the web (al-manar-web/public/media/house/):
  interior.glb                 shell surfaces (paintable, one mesh each) + all furniture as one mesh
  interior.json                the surfaces' planes and the view spots
  renders/v10/house_bake/*.npy irradiance per light source (pack_house_light.py turns them into webp)
The page mixes the three light sources to move from morning to night, and paints the shell surfaces.
Run: blender -b --factory-startup -P build_house_interior.py -- [--preview] [--nobake] [--res 2048] [--samples 384]
"""
import json
import math
import os
import random
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, os.path.dirname(__file__))
import v10_common
from v10_common import RENDERS, ROOT, box, branch, camera, cyl, cycles, fresh_scene, lathe, light, mat, render, tube, world


def sphere(name, r, loc, mm=None, scale=(1, 1, 1)):
    """Spheres with as many faces as their size needs (leaves and knobs are tiny)."""
    n = 32 if r > 0.1 else 16 if r > 0.035 else 8
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(5, n // 2), radius=r)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location, ob.scale = loc, scale
    bpy.context.scene.collection.objects.link(ob)
    if mm:
        me.materials.append(mm)
    return ob


v10_common.sphere = sphere

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW, NOBAKE = "--preview" in ARGS, "--nobake" in ARGS
RES = int(ARGS[ARGS.index("--res") + 1]) if "--res" in ARGS else 2048
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 384
OUT = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "al-manar-web", "public", "media", "house")
TMP = os.path.join(RENDERS, "house_bake")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
rad = math.radians

sc = fresh_scene("AM_House_Interior")
cycles(sc, 1100, 720, 64)

# ------------------------------------------------------------ materials (the page restyles them by name)
M = {}


def m(name, color, rough=0.7):
    if name not in M:
        M[name] = mat(name, color, rough=rough)
    return M[name]


WALL, STONE, DOOR = m("wall", "#ddd5c8", 0.9), m("stone", "#cdbfa8", 0.9), m("door", "#b09a80", 0.6)
CEIL, FLOOR, TRIM = m("ceiling", "#ebe7df", 0.95), m("floor", "#a27a52", 0.5), m("trim", "#ece8e0", 0.5)
BRASS, WOOD, WOODD = m("brass", "#b98f52", 0.3), m("oak", "#a87c53", 0.5), m("walnut", "#6a4730", 0.5)
ALU, MARB = m("frame_dark", "#2b2825", 0.45), m("marble", "#dcd6cb", 0.3)
FAB, FABD, FABG = m("fabric_cream", "#ddd4c6", 0.95), m("fabric_rust", "#a65a3c", 0.95), m("fabric_olive", "#6c7050", 0.95)
FABS, FABB = m("fabric_sand", "#bfa986", 0.95), m("fabric_blue", "#4b5f6e", 0.95)
CURT, LINEN = m("curtain", "#cfc3b0", 0.95), m("linen", "#eeeae2", 0.95)
CERD, CERL = m("ceramic_dark", "#34332f", 0.3), m("ceramic_sand", "#c3aa88", 0.6)
SHADE, LEDM, GLOBE = m("shade", "#f6e6c8", 0.9), m("led", "#ffe2b0", 0.9), m("globe", "#fff0d6", 0.9)
DTRIM, WARD, MIRROR = m("door_trim", "#b09a80", 0.6), m("wardrobe", "#cfc5b5", 0.5), m("mirror", "#d8dcdc", 0.05)
LEAF, STEM = m("leaf", "#4d6238", 0.5), m("stem", "#5d4a35", 0.8)

# ------------------------------------------------------------ the shell
H = 2.95
ROOMS = {"living": (0.0, 6.4, 0.0, 5.2), "hall": (-2.55, -0.15, 0.0, 5.2), "bed": (-7.0, -2.7, 0.0, 5.2)}
SURF = []


def surf(sid, room, kind, o, u, v, w, h, holes=(), crack=0.0):
    """A flat surface: origin, unit u and v, size; holes are polygons in (u, v) metres."""
    o, u, v = Vector(o), Vector(u), Vector(v)
    notches = [q for q in holes if min(p[1] for p in q) <= 1e-6]      # openings that reach the floor
    inside = [q for q in holes if min(p[1] for p in q) > 1e-6]
    outer = [(0, 0)]
    for q in sorted(notches, key=lambda q: q[0][0]):
        outer += q
    outer += [(w, 0), (w, h), (0, h)]
    loops = [[Vector((x, y, 0)) for x, y in lp] for lp in [outer, *inside]]
    flat = [p for lp in loops for p in lp]
    faces = []
    for t in tessellate_polygon(loops):
        a, b, c = (flat[i] for i in t)
        z = (b - a).cross(c - a).z
        if abs(z) > 1e-9:
            faces.append(tuple(t) if z > 0 else (t[0], t[2], t[1]))
    me = bpy.data.meshes.new(sid)
    me.from_pydata([o + u * p.x + v * p.y for p in flat], [], faces)
    uv = me.uv_layers.new(name="UVMap")
    for lp in me.loops:
        p = flat[lp.vertex_index]
        uv.data[lp.index].uv = (p.x, p.y)
    ob = bpy.data.objects.new(sid, me)
    sc.collection.objects.link(ob)
    me.materials.append({"wall": WALL, "stone": STONE, "door": DOOR, "ceiling": CEIL, "floor": FLOOR}[kind])
    SURF.append(dict(id=sid, room=room, kind=kind, o=o, u=u, v=v, n=u.cross(v), w=w, h=h, crack=crack, ob=ob))


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]


def arch(x0, x1, spring, top, n=24):
    """Left foot, up, over an elliptic arch, down to the right foot."""
    cx, rx, ry = (x0 + x1) / 2, (x1 - x0) / 2, top - spring
    pts = [(x0, 0)]
    for i in range(n + 1):
        a = math.pi - math.pi * i / n
        pts.append((cx + rx * math.cos(a), spring + ry * math.sin(a)))
    return pts + [(x1, 0)]


ARCH = (1.4, 3.5, 1.75, 2.5)       # hall <-> living, along y
BDOOR = (2.9, 3.8, 2.15)           # hall <-> bedroom, along y
FDOOR = (-1.85, -0.85, 2.25)       # the front door, along x
LWIN = (1.3, 5.1, 0.0, 2.5)        # living room glass doors
BWIN = (-6.1, -3.8, 0.85, 2.4)     # bedroom window
X, Y, Z, NX, NY = (1, 0, 0), (0, 1, 0), (0, 0, 1), (-1, 0, 0), (0, -1, 0)
for r, (x0, x1, y0, y1) in ROOMS.items():
    surf(f"{r}_floor", r, "floor", (x0, y0, 0), X, Y, x1 - x0, y1 - y0)
    surf(f"{r}_ceiling", r, "ceiling", (x0, y1, H), X, NY, x1 - x0, y1 - y0)
surf("living_north", "living", "wall", (0, 5.2, 0), X, Z, 6.4, H)
surf("hall_north", "hall", "wall", (-2.55, 5.2, 0), X, Z, 2.4, H)
surf("bed_north", "bed", "wall", (-7.0, 5.2, 0), X, Z, 4.3, H)
surf("living_south", "living", "wall", (6.4, 0, 0), NX, Z, 6.4, H, [rect(6.4 - LWIN[1], 6.4 - LWIN[0], 0, LWIN[3])])
surf("hall_south", "hall", "wall", (-0.15, 0, 0), NX, Z, 2.4, H, [rect(-0.15 - FDOOR[1], -0.15 - FDOOR[0], 0, FDOOR[2])])
surf("bed_south", "bed", "wall", (-2.7, 0, 0), NX, Z, 4.3, H, [rect(-2.7 - BWIN[1], -2.7 - BWIN[0], BWIN[2], BWIN[3])])
surf("living_stone", "living", "stone", (6.4, 5.2, 0), NY, Z, 5.2, H)
surf("living_west", "living", "wall", (0, 0, 0), Y, Z, 5.2, H, [arch(*ARCH)])
surf("hall_east", "hall", "wall", (-0.15, 5.2, 0), NY, Z, 5.2, H, [arch(5.2 - ARCH[1], 5.2 - ARCH[0], ARCH[2], ARCH[3])])
surf("hall_west", "hall", "wall", (-2.55, 0, 0), Y, Z, 5.2, H, [rect(BDOOR[0], BDOOR[1], 0, BDOOR[2])], crack=1.0)
surf("bed_east", "bed", "wall", (-2.7, 5.2, 0), NY, Z, 5.2, H, [rect(5.2 - BDOOR[1], 5.2 - BDOOR[0], 0, BDOOR[2])])
surf("bed_west", "bed", "wall", (-7.0, 0, 0), Y, Z, 5.2, H)
# the front door (closed, from inside) and the bedroom door (open into the bedroom, both faces)
surf("front_door", "hall", "door", (FDOOR[1] - 0.05, -0.02, 0.01), NX, Z, 0.9, 2.19)
surf("bed_door", "bed", "door", (-3.62, 3.86, 0.01), X, Z, 0.88, 2.1)
surf("bed_door_back", "bed", "door", (-2.74, 3.9, 0.01), NX, Z, 0.88, 2.1)

_shell = set(sc.objects)


def mesh_ob(name, vs, fs, mm, smooth=False, recalc=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mm)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------ joinery
def seg(name, a, b, size, z, mm=TRIM):
    """A straight moulding from a to b, (depth, height) in section, standing on the wall to its right."""
    a, b = Vector(a), Vector(b)
    d = b - a
    ang = math.atan2(d.y, d.x)
    p = (a + b) / 2 + Vector((-math.sin(ang), math.cos(ang))) * (size[0] / 2)
    return box(name, (d.length, size[0], size[1]), (p.x, p.y, z), mm, bevel=min(size) * 0.22, segs=2, rot=(0, 0, ang))


GAPS = {"living": {"s": LWIN[:2], "w": (ARCH[1], ARCH[0])}, "hall": {"s": FDOOR[:2], "e": ARCH[:2], "w": (BDOOR[1], BDOOR[0])}, "bed": {"e": BDOOR[:2]}}
for r, (x0, x1, y0, y1) in ROOMS.items():
    # walked with the room on the left
    for k, (a, b) in {"s": ((x0, y0), (x1, y0)), "e": ((x1, y0), (x1, y1)), "n": ((x1, y1), (x0, y1)), "w": ((x0, y1), (x0, y0))}.items():
        g = GAPS[r].get(k)
        runs = [(a, b)]
        if g:
            s = 0.07 if k in "se" else -0.07
            at = (lambda t, a=a: (t, a[1])) if k in "sn" else (lambda t, a=a: (a[0], t))
            runs = [(a, at(g[0] - s)), (at(g[1] + s), b)]
        if not (r == "living" and k == "e"):
            for i, (p, q) in enumerate(runs):
                seg(f"Skirt_{r}{k}{i}", p, q, (0.018, 0.12), 0.06)
                seg(f"SkirtTop_{r}{k}{i}", p, q, (0.01, 0.02), 0.13)
        seg(f"Crown1_{r}{k}", a, b, (0.085, 0.035), H - 0.0175)
        seg(f"Crown2_{r}{k}", a, b, (0.05, 0.05), H - 0.06)
        seg(f"Crown3_{r}{k}", a, b, (0.022, 0.03), H - 0.1)


def jamb(pts, plane, at, depth, name):
    """The thickness of an opening: its outline extruded through the wall, facing the opening."""
    vs = []
    for a, z in pts:
        for t in (at, at + depth):
            vs.append((t, a, z) if plane == "x" else (a, t, z))
    c = Vector((sum(v[0] for v in vs), sum(v[1] for v in vs), sum(v[2] for v in vs))) / len(vs)
    fs = []
    for i in range(len(pts) - 1):
        f = (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)
        p = [Vector(vs[j]) for j in f]
        n = (p[1] - p[0]).cross(p[2] - p[0])
        fs.append(f if n.dot(c - p[0]) > 0 else f[::-1])
    return mesh_ob(name, vs, fs, TRIM)


def casing(pts, plane, at, out, name, width=0.07, thick=0.018):
    """An architrave around an opening, following its outline (arches included)."""
    P = [Vector(p) for p in pts]
    n = len(P)
    c = Vector((sum(p.x for p in P) / n, 1.0))
    vs, fs = [], []
    for i, p in enumerate(P):
        ds = [(P[j + 1] - P[j]).normalized() for j in (i - 1, i) if 0 <= j < n - 1]
        d = sum(ds, Vector((0, 0))).normalized()
        q = Vector((-d.y, d.x))
        if q.dot(p - c) < 0:
            q = -q
        if len(ds) == 2:
            q = q / max(0.5, abs(d.dot(ds[0])))                     # mitre
        for k, t in ((0.0, 0.0), (0.0, thick * 0.6), (0.25, thick), (0.8, thick), (1.0, thick * 0.55), (1.0, 0.0)):
            a = p + q * width * k
            vs.append((at + out * t, a.x, a.y) if plane == "x" else (a.x, at + out * t, a.y))
    for i in range(n - 1):
        for j in range(5):
            a, b = i * 6 + j, (i + 1) * 6 + j
            fs.append((a, b, b + 1, a + 1))
    ob = mesh_ob(name, vs, fs, TRIM)
    # face the room: the profile's flat front must look along `out`
    me = ob.data
    s = sum((p.normal.x if plane == "x" else p.normal.y) * p.area for p in me.polygons) * out
    if s < 0:
        me.flip_normals()
    return ob


A = arch(*ARCH, n=32)
jamb(A, "x", -0.15, 0.15, "Jamb_Arch")
casing(A, "x", 0.0, 1, "Casing_ArchL", 0.1)
casing(A, "x", -0.15, -1, "Casing_ArchH", 0.1)
D = rect(BDOOR[0], BDOOR[1], 0, BDOOR[2])
jamb(D, "x", -2.7, 0.15, "Jamb_Bed")
casing(D, "x", -2.55, 1, "Casing_BedH")
casing(D, "x", -2.7, -1, "Casing_BedB")
D = rect(FDOOR[0], FDOOR[1], 0, FDOOR[2])
jamb(D, "y", -0.2, 0.2, "Jamb_Front")
casing(D, "y", 0.0, 1, "Casing_Front")
D = rect(LWIN[0], LWIN[1], 0, LWIN[3])
jamb(D, "y", -0.25, 0.25, "Jamb_LWin")
casing(D, "y", 0.0, 1, "Casing_LWin", 0.06)
D = rect(*BWIN)
jamb(D + [D[0]], "y", -0.25, 0.25, "Jamb_BWin")
casing(D, "y", 0.0, 1, "Casing_BWin", 0.06)
box("Sill_BWin", (BWIN[1] - BWIN[0] + 0.24, 0.16, 0.035), ((BWIN[0] + BWIN[1]) / 2, 0.06, BWIN[2] - 0.017), MARB, bevel=0.008)
box("Threshold", (LWIN[1] - LWIN[0], 0.25, 0.012), ((LWIN[0] + LWIN[1]) / 2, -0.125, 0.0), MARB)


def window(x0, x1, z0, z1, n, y=-0.16):
    f = 0.045
    for z in (z0 + f / 2, z1 - f / 2):
        box("WinH", (x1 - x0, 0.06, f), ((x0 + x1) / 2, y, z), ALU)
    for i in range(n + 1):
        x = min(max(x0 + (x1 - x0) * i / n, x0 + f / 2), x1 - f / 2)
        box("WinV", (f, 0.06, z1 - z0), (x, y, (z0 + z1) / 2), ALU)
    for s in (1, -1):
        box("WinHandle", (0.014, 0.03, 0.2), (x0 + (x1 - x0) * (n // 2) / n + s * 0.04, y + 0.045, z0 + (z1 - z0) * 0.42), BRASS, bevel=0.004, segs=2)


window(*LWIN, 4)
window(*BWIN, 3)
# the iron grille on the bedroom window
for i in range(15):
    box("Grille", (0.012, 0.012, BWIN[3] - BWIN[2]), (BWIN[0] + (BWIN[1] - BWIN[0]) * (i + 0.5) / 15, -0.23, (BWIN[2] + BWIN[3]) / 2), ALU)
for z in (BWIN[2] + 0.2, BWIN[3] - 0.2):
    box("GrilleH", (BWIN[1] - BWIN[0], 0.014, 0.025), ((BWIN[0] + BWIN[1]) / 2, -0.23, z), ALU)


def handle(x, y, z, sy, flip=1):
    cyl("Rose", 0.026, 0.01, (x, y + sy * 0.005, z), BRASS, verts=24).rotation_euler = (math.pi / 2, 0, 0)
    tube("Lever", [(x, y, z), (x, y + sy * 0.05, z), (x + flip * 0.02, y + sy * 0.055, z), (x + flip * 0.13, y + sy * 0.055, z)], 0.0085, BRASS, res=6)


def door_panels(x0, x1, y, sy, z1):
    """Raised mouldings on a door leaf."""
    cx, w = (x0 + x1) / 2, x1 - x0
    for za, zb in ((0.16, 0.86), (1.0, z1 - 0.15)):
        for zz in (za, zb):
            box("DP", (w - 0.2, 0.014, 0.022), (cx, y + sy * 0.005, zz), DTRIM, bevel=0.005, segs=2)
        for xx in (x0 + 0.1, x1 - 0.1):
            box("DP", (0.022, 0.014, zb - za), (xx, y + sy * 0.005, (za + zb) / 2), DTRIM, bevel=0.005, segs=2)


# the front door's own frame (closes the gap around the leaf), and a threshold in every opening
for a, b, c, d in ((FDOOR[0], FDOOR[0] + 0.05, 0.0, FDOOR[2]), (FDOOR[1] - 0.05, FDOOR[1], 0.0, FDOOR[2]), (FDOOR[0], FDOOR[1], 2.2, FDOOR[2])):
    box("FFrame", (b - a, 0.09, d - c), ((a + b) / 2, -0.045, (c + d) / 2), TRIM)
for x, (p, q) in ((-0.075, ARCH[:2]), (-2.625, BDOOR[:2])):
    box("Sill", (0.15, q - p, 0.02), (x, (p + q) / 2, -0.008), MARB)
box("SillF", (1.0, 0.2, 0.02), (-1.35, -0.1, -0.008), MARB)
handle(FDOOR[0] + 0.1, -0.02, 1.0, 1)
handle(-3.57, 3.86, 0.94, -1)
handle(-3.57, 3.9, 0.94, 1)
door_panels(FDOOR[0] + 0.05, FDOOR[1] - 0.05, -0.02, 1, 2.19)
door_panels(-3.62, -2.74, 3.86, -1, 2.1)
door_panels(-3.62, -2.74, 3.9, 1, 2.1)
box("Leaf_Edge", (0.004, 0.04, 2.1), (-3.622, 3.88, 1.06), DTRIM)


# ------------------------------------------------------------ soft things
def grid_mesh(name, fn, nu, nv, mm, loc=(0, 0, 0), rot=(0, 0, 0)):
    vs = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    ob = mesh_ob(name, vs, fs, mm, smooth=True)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def pillow(name, w, h, t, loc, rot, mm, n=12):
    """A filled cushion: puffed in the middle, corners drawn out."""
    for side in (1, -1):
        def fn(a, b, side=side):
            x, y = (a * 2 - 1) * -side, b * 2 - 1
            px = x * (1 - 0.07 * (1 - y * y) * abs(x) ** 3)
            py = y * (1 - 0.07 * (1 - x * x) * abs(y) ** 3)
            e = max(0.0, 1 - abs(x) ** 2.6) ** 0.55 * max(0.0, 1 - abs(y) ** 2.6) ** 0.55
            return (px * w / 2, side * t / 2 * e * (1 + 0.06 * math.sin(x * 7 + y * 3) * (1 - e)), py * h / 2)
        grid_mesh(name, fn, n, n, mm, loc=loc, rot=rot)


def curtain(name, x0, x1, z0, z1, y, mm, folds=6, depth=0.06, seed=1):
    rr = random.Random(seed)
    ph = [rr.uniform(-0.5, 0.5) for _ in range(4)]

    def fn(a, b):
        x = x0 + (x1 - x0) * (0.5 + (a - 0.5) * (1 - 0.12 * b))
        s = math.sin(a * folds * math.tau + ph[0] + 0.5 * math.sin(b * 2 + ph[1]))
        d = depth * (0.75 + 0.35 * math.sin(a * 5 + ph[2])) * (0.7 + 0.45 * (1 - b))
        return (x + 0.012 * math.cos(a * folds * 2 * math.tau), y + d * s, z0 + (z1 - z0) * b)
    return grid_mesh(name, fn, folds * 10, 8, mm)


for zt, r0, r1 in ((2.66, 0.75, 5.65), (2.62, -6.6, -3.3)):
    tube("Rod", [(r0, 0.13, zt + 0.03), ((r0 + r1) / 2, 0.13, zt + 0.03), (r1, 0.13, zt + 0.03)], 0.012, BRASS, res=2)
    for xx in (r0, r1):
        sphere("Finial", 0.025, (xx, 0.13, zt + 0.03), BRASS)
    curtain("Curtain_L", r0 + 0.05, r0 + 0.62, 0.02, zt, 0.13, CURT, seed=2)
    curtain("Curtain_R", r1 - 0.62, r1 - 0.05, 0.02, zt, 0.13, CURT, seed=5)


def rug(name, w, d, loc, mm):
    box(name, (w, d, 0.016), (loc[0], loc[1], 0.009), mm, bevel=0.005, segs=2)


# ------------------------------------------------------------ the living room
rug("Rug", 3.5, 2.4, (3.15, 3.15), m("rug", "#c8bba6", 1.0))
SX, SY, SW = 2.95, 4.62, 2.75
for sx in (-1, 1):
    for sy in (-1, 1):
        cyl("SofaLeg", 0.018, 0.13, (SX + sx * (SW / 2 - 0.14), SY + sy * 0.36, 0.065), BRASS, verts=16)
    box("Arm", (0.21, 0.94, 0.43), (SX + sx * (SW / 2 - 0.105), SY, 0.4), FAB, bevel=0.085, segs=4)
box("SofaBase", (SW, 0.94, 0.17), (SX, SY, 0.215), FAB, bevel=0.05, segs=3)
box("BackFrame", (SW - 0.04, 0.14, 0.46), (SX, SY + 0.4, 0.46), FAB, bevel=0.06, segs=4)
sw = (SW - 0.44) / 3
for i in range(3):
    x = SX + sw * (i - 1)
    box("Seat", (sw - 0.012, 0.74, 0.17), (x, SY - 0.06, 0.375), FAB, bevel=0.065, segs=4)
    box("Back", (sw - 0.015, 0.2, 0.4), (x, SY + 0.27, 0.61), FAB, bevel=0.085, segs=4, rot=(rad(-11), 0, 0))
pillow("P1", 0.5, 0.5, 0.2, (SX - 0.95, SY + 0.1, 0.68), (rad(-18), rad(6), rad(14)), FABD)
pillow("P2", 0.46, 0.46, 0.18, (SX - 0.62, SY + 0.02, 0.66), (rad(-20), rad(-5), rad(-6)), FABS)
pillow("P3", 0.52, 0.5, 0.2, (SX + 0.9, SY + 0.1, 0.68), (rad(-18), rad(-7), rad(-12)), FABG)
pillow("P4", 0.58, 0.34, 0.16, (SX + 0.5, SY - 0.02, 0.6), (rad(-24), 0, rad(8)), FABD)


def throw(a, b):
    """A blanket over the arm of the sofa, hanging outside."""
    prof = [(0.96, 0.47), (1.15, 0.5), (1.17, 0.6), (1.2, 0.628), (1.33, 0.628), (1.385, 0.6), (1.395, 0.45), (1.4, 0.2)]
    t = b * (len(prof) - 1)
    i = min(int(t), len(prof) - 2)
    f = t - i
    x = prof[i][0] * (1 - f) + prof[i + 1][0] * f
    z = prof[i][1] * (1 - f) + prof[i + 1][1] * f
    return (SX + x + 0.006 * math.sin(a * 18), SY - 0.28 + 0.5 * a, z + 0.006 * math.sin(a * 16 + b * 3))


o = grid_mesh("Throw", throw, 18, 28, FABS)
s = o.modifiers.new("s", "SOLIDIFY")
s.thickness = 0.014
for i in range(18):
    yy = SY - 0.27 + 0.48 * i / 17
    tube("Fringe", [(SX + 1.4, yy, 0.205), (SX + 1.405, yy + 0.004, 0.17), (SX + 1.4, yy, 0.135)], 0.0035, FABS, res=2)

CT = (3.1, 3.2)
cyl("Coffee_Top", 0.5, 0.035, (*CT, 0.385), MARB, bevel=0.01)
cyl("Coffee_Base", 0.3, 0.02, (*CT, 0.028), BRASS)
for k in range(28):
    a = k / 28 * math.tau
    cyl("Flute", 0.02, 0.34, (CT[0] + 0.2 * math.cos(a), CT[1] + 0.2 * math.sin(a), 0.2), WOODD, verts=10)
T2 = (CT[0] + 0.68, CT[1] - 0.36)
cyl("Coffee_B2", 0.31, 0.03, (*T2, 0.275), WOODD, bevel=0.006)
cyl("Coffee_B2s", 0.03, 0.26, (*T2, 0.14), BRASS, verts=20)
cyl("Coffee_B2f", 0.17, 0.015, (*T2, 0.025), BRASS)
BOWL = [(0.0, 0.0), (0.06, 0.0), (0.1, 0.02), (0.15, 0.07), (0.165, 0.11), (0.158, 0.11), (0.14, 0.072), (0.09, 0.028), (0.0, 0.018)]
lathe("Bowl", BOWL, (CT[0] + 0.18, CT[1] + 0.12, 0.403), CERD, steps=40)
for k in range(4):
    sphere("Fruit", 0.04, (CT[0] + 0.18 + 0.055 * math.cos(k * 1.6), CT[1] + 0.12 + 0.055 * math.sin(k * 1.6), 0.47), m("orange", "#d98a35", 0.55))


def books(x, y, z, n, rot, seed):
    r2 = random.Random(seed)
    for _ in range(n):
        t = r2.uniform(0.02, 0.035)
        c = r2.choice([("book_a", "#2f3d3d"), ("book_b", "#b49a74"), ("book_c", "#8c4a36"), ("book_d", "#e4ddd0")])
        box("Book", (r2.uniform(0.24, 0.3), r2.uniform(0.17, 0.21), t), (x, y, z + t / 2), m(*c, 0.7), bevel=0.003, segs=1, rot=(0, 0, rot + r2.uniform(-0.2, 0.2)))
        z += t


books(CT[0] - 0.2, CT[1] - 0.08, 0.403, 3, 0.3, 3)
# an Arabic coffee set: a dallah and two finjans on a small tray
cyl("Tray", 0.15, 0.012, (*T2, 0.297), BRASS, bevel=0.004)
DX, DY = T2[0] - 0.04, T2[1] + 0.03
lathe("Dallah", [(0, 0), (0.05, 0), (0.058, 0.03), (0.05, 0.07), (0.028, 0.105), (0.024, 0.125), (0.036, 0.15), (0.03, 0.165), (0.012, 0.185), (0.006, 0.2), (0.01, 0.208), (0, 0.215)], (DX, DY, 0.303), BRASS, steps=36)
tube("Spout", [(DX + 0.035, DY, 0.39), (DX + 0.07, DY, 0.43), (DX + 0.115, DY, 0.47)], 0.009, BRASS, res=5)
tube("DHandle", [(DX - 0.032, DY, 0.455), (DX - 0.09, DY, 0.46), (DX - 0.085, DY, 0.38), (DX - 0.048, DY, 0.34)], 0.007, BRASS, res=6)
for dx, dy in ((0.04, -0.07), (-0.04, -0.1)):
    lathe("Finjan", [(0, 0), (0.016, 0), (0.026, 0.03), (0.03, 0.05), (0.027, 0.05), (0.02, 0.02), (0, 0.012)], (T2[0] + dx, T2[1] + dy, 0.303), m("porcelain", "#f4f1ea", 0.25), steps=24)


def armchair(cx, cy, ang, mm):
    e = bpy.data.objects.new("chair", None)
    sc.collection.objects.link(e)
    parts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = cyl("CLeg", 0.014, 0.3, (sx * 0.27, sy * 0.25, 0.16), WOODD, verts=14, r2=0.02)
            leg.rotation_euler = (rad(-8 * sy), rad(8 * sx), 0)
            parts.append(leg)
    parts.append(box("CSeat", (0.62, 0.62, 0.15), (0, -0.02, 0.37), mm, bevel=0.06, segs=4))

    def shell(a, b):
        """A wrap-around back: high behind, low at the arms."""
        th = rad(-20) + rad(220) * a
        r = 0.36 + 0.05 * b
        return (r * math.cos(th), 0.32 * math.sin(th) * (1 + 0.15 * b), 0.3 + b * (0.22 + 0.26 * math.sin(math.pi * a) ** 1.4))
    o = grid_mesh("CShell", shell, 28, 8, mm)
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.085
    s.offset = 0
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.limit_method = 0.036, 3, "ANGLE"
    parts.append(o)
    for p in parts:
        p.parent = e
    e.location, e.rotation_euler = (cx, cy, 0), (0, 0, ang)


armchair(5.0, 3.75, rad(-62), FABG)
armchair(1.2, 3.1, rad(84), FABG)

cyl("FL_Base", 0.14, 0.02, (1.28, 4.72, 0.012), BRASS)
cyl("FL_Stem", 0.009, 1.5, (1.28, 4.72, 0.77), BRASS, verts=12)
lathe("FL_Shade", [(0.2, 0.0), (0.15, 0.27)], (1.28, 4.72, 1.42), SHADE, steps=48)


def leafy(name, x, y, z0, height, n, size, seed, spread=0.32):
    """A fiddle-leaf plant: three curved stems with broad, drooping leaves."""
    r3 = random.Random(seed)
    for s in range(3):
        a0 = s * 2.1 + r3.random()
        lean, h = spread * r3.uniform(0.5, 1.0), height * r3.uniform(0.78, 1.0)

        def P(t):
            return Vector((x + lean * math.cos(a0) * t * t, y + lean * math.sin(a0) * t * t, z0 + h * t))
        tube(name + "_stem", [P(t / 5) for t in range(6)], 0.009, STEM, res=3)
        for k in range(n):
            t = 0.22 + 0.78 * k / (n - 1)
            p, yaw, L = P(t), k * 2.4 + a0, size * r3.uniform(0.75, 1.1) * (1 - 0.25 * t)
            droop = r3.uniform(0.1, 0.7) - t * 0.9

            def fn(a, b):
                w = L * 0.36 * math.sin(math.pi * min(1, a * 0.94 + 0.05)) ** 0.75 * (b * 2 - 1)
                f = a * L + 0.03
                return (p.x + f * math.cos(droop) * math.cos(yaw) - w * math.sin(yaw), p.y + f * math.cos(droop) * math.sin(yaw) + w * math.cos(yaw),
                        p.z - math.sin(droop) * f - 0.3 * f * f / L + abs(w) * 0.35)
            grid_mesh(name + "_leaf", fn, 7, 4, LEAF)


lathe("Planter", [(0, 0), (0.15, 0), (0.19, 0.16), (0.2, 0.36), (0.18, 0.36), (0.172, 0.3), (0, 0.3)], (5.85, 4.65, 0), CERL, steps=48)
leafy("Fig", 5.8, 4.6, 0.3, 1.45, 9, 0.34, 4)
lathe("Planter2", [(0, 0), (0.12, 0), (0.155, 0.14), (0.16, 0.3), (0.145, 0.3), (0.14, 0.25), (0, 0.25)], (0.36, 0.5, 0), CERD, steps=48)
leafy("Fig2", 0.4, 0.55, 0.25, 0.95, 7, 0.26, 9, spread=0.2)
box("Console", (0.42, 2.3, 0.34), (6.14, 2.35, 0.33), WOODD, bevel=0.01)
for k in range(46):
    box("Slat", (0.012, 0.022, 0.3), (5.925, 1.25 + k * 0.0489, 0.33), WOOD)
box("ConsoleTop", (0.45, 2.34, 0.025), (6.14, 2.35, 0.515), MARB, bevel=0.006)
for yy in (1.4, 3.3):
    box("CLegB", (0.3, 0.03, 0.16), (6.15, yy, 0.08), BRASS)
box("TV", (0.035, 1.5, 0.86), (6.36, 2.35, 1.32), m("tv", "#0c0c0e", 0.15), bevel=0.008)
books(6.12, 1.5, 0.528, 3, 1.5, 8)
lathe("VaseT", [(0, 0), (0.06, 0), (0.1, 0.09), (0.085, 0.21), (0.04, 0.3), (0.045, 0.36), (0.034, 0.36), (0, 0.3)], (6.14, 3.28, 0.528), CERL, steps=40)
for k, (lean, h) in enumerate((((-0.2, 0.1), 0.7), ((-0.05, -0.12), 0.6), ((-0.1, 0.22), 0.5))):
    branch(f"Br{k}", (6.14, 3.28, 0.86), h, lean, STEM, m("leaf_olive", "#71784f", 0.6), seed=k + 3, leaves=16)
RING = (3.1, 2.75)
for R, zz in ((0.46, 2.2), (0.3, 2.32)):
    for nm, rr, dz, mm in (("Ring", 0.017, 0.0, BRASS), ("RingL", 0.012, -0.012, LEDM)):
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=rr, major_segments=112, minor_segments=8, location=(*RING, zz + dz))
        bpy.context.object.data.materials.append(mm)
    for k in range(3):
        a = k * math.tau / 3
        tube("Wire", [(RING[0] + R * math.cos(a), RING[1] + R * math.sin(a), zz), (*RING, H - 0.03)], 0.0018, BRASS, res=1)
cyl("Canopy", 0.07, 0.03, (*RING, H - 0.015), BRASS)


def sheet(a, b):
    """The painter's dust sheet in the corner (the page puts the pails on it)."""
    return (0.12 + 1.0 * a + 0.03 * math.sin(b * 7), 3.95 + 1.1 * b + 0.03 * math.sin(a * 6), 0.006 + 0.01 * (math.sin(a * 19 + b * 5) * math.sin(b * 13 + a * 3)) ** 2)


grid_mesh("DustSheet", sheet, 30, 26, m("canvas", "#d9d0bf", 1.0))

# ------------------------------------------------------------ the hall
rug("Runner", 0.95, 3.1, (-1.35, 2.45), m("runner", "#8f4a35", 1.0))
box("Doormat", (0.8, 0.45, 0.014), (-1.35, 0.4, 0.008), m("mat", "#7d6a50", 1.0), bevel=0.004)
box("HConsole", (1.15, 0.32, 0.035), (-1.35, 5.02, 0.82), MARB, bevel=0.006)
for sx in (-1, 1):
    for yy in (4.9, 5.14):
        box("HLeg", (0.025, 0.025, 0.8), (-1.35 + sx * 0.5, yy, 0.4), BRASS)
box("HShelf", (1.0, 0.26, 0.02), (-1.35, 5.02, 0.22), WOODD, bevel=0.004)
lathe("HVase", [(0, 0), (0.07, 0), (0.1, 0.1), (0.075, 0.22), (0.035, 0.27), (0.045, 0.3), (0.03, 0.3), (0, 0.25)], (-1.75, 5.02, 0.838), CERD, steps=40)
for k in range(8):
    a = k / 8 * math.tau
    tip = (-1.75 + 0.17 * math.cos(a), 4.98 + 0.1 * math.sin(a), 1.66)
    tube("Pampas", [(-1.75, 5.02, 1.1), (-1.75 + 0.06 * math.cos(a), 5.0 + 0.04 * math.sin(a), 1.4), tip], 0.0035, FABS, res=4)
    s = sphere("PampasH", 0.03, (tip[0], tip[1], tip[2] + 0.05), m("pampas", "#d9c6a2", 1.0), scale=(0.6, 0.6, 2.8))
    s.rotation_euler = (0.3 * math.sin(a), 0.4 * math.cos(a), 0)
lathe("KeyBowl", [(r * 0.7, z * 0.7) for r, z in BOWL], (-1.02, 5.0, 0.838), CERL, steps=36)
bpy.ops.mesh.primitive_torus_add(major_radius=0.4, minor_radius=0.018, major_segments=72, minor_segments=10, location=(-1.3, 5.17, 1.62), rotation=(math.pi / 2, 0, 0))
bpy.context.object.data.materials.append(BRASS)
cyl("Mirror", 0.4, 0.01, (-1.3, 5.18, 1.62), MIRROR, verts=72).rotation_euler = (math.pi / 2, 0, 0)
box("Basket", (0.34, 0.2, 0.2), (-1.6, 5.02, 0.335), FABS, bevel=0.04)
books(-1.1, 5.02, 0.232, 2, 0.1, 12)
sphere("Globe", 0.13, (-1.35, 2.45, 2.32), GLOBE)
cyl("GlobeCap", 0.05, 0.05, (-1.35, 2.45, 2.46), BRASS)
cyl("GlobeRod", 0.006, 0.46, (-1.35, 2.45, 2.7), BRASS, verts=10)
cyl("GlobeCan", 0.07, 0.025, (-1.35, 2.45, H - 0.0125), BRASS)
box("HookRail", (0.022, 1.0, 0.09), (-0.161, 0.72, 1.72), WOODD, bevel=0.005)
for k in range(4):
    yy = 0.37 + k * 0.235
    tube("Hook", [(-0.175, yy, 1.73), (-0.23, yy, 1.71), (-0.24, yy, 1.76)], 0.007, BRASS, res=4)


def coat(a, b):
    w = 0.06 + 0.17 * min(1, b * 2.2)
    return (-0.2 - 0.045 * (1 + math.sin(a * 22 + b * 2)) * (0.3 + b) - 0.03 * math.sin(math.pi * a), 0.605 + (a - 0.5) * 2 * w, 1.7 - 0.85 * b)


grid_mesh("Coat", coat, 40, 16, FABG)

# ------------------------------------------------------------ the bedroom
BY = 2.35
rug("RugB", 2.5, 2.7, (-5.2, BY), m("rug_b", "#b9a78f", 1.0))
box("BedBase", (2.08, 1.82, 0.2), (-5.88, BY, 0.22), WOODD, bevel=0.02)
for yy in (-0.75, 0.75):
    for xx in (-6.75, -4.98):
        cyl("BLeg", 0.025, 0.12, (xx, BY + yy, 0.06), BRASS, verts=16)
box("Mattress", (2.0, 1.74, 0.24), (-5.88, BY, 0.43), LINEN, bevel=0.07, segs=4)
for k in range(8):
    w = 2.1 / 8
    box("HeadCh", (0.1, w - 0.004, 0.98), (-6.93, BY - 1.05 + w * (k + 0.5), 0.66), FABB, bevel=0.045, segs=4)


def cover(x0, x1, z0, over, amp, lift):
    """Bedding that lies on the mattress and falls down both sides."""
    top = 0.9 + lift

    def fn(a, b):
        s = (b * 2 - 1) * over
        drop = max(0.0, abs(s) - top)
        y = max(-top, min(top, s))
        z = z0 + amp * math.sin(a * 9 + b * 4) * math.sin(b * 12 + a * 2)
        if drop > 0:
            e = min(1.0, drop / 0.1)
            z -= drop * e
            y += math.copysign(0.03 * e + amp * 0.8 * math.sin(a * 17 + b), s)
        return (x0 + (x1 - x0) * a, BY + y, z)
    return fn




def duvet(a, b):
    """Falls over both sides and the foot; the corners gather."""
    s, t = (b * 2 - 1) * 1.27, 1.86 * a
    dy, dx = max(0.0, abs(s) - 0.9), max(0.0, t - 1.5)
    x, y = -6.28 + min(t, 1.5), max(-0.9, min(0.9, s))
    z = 0.572 + 0.022 * math.sin(a * 10 + b * 4) * math.sin(b * 12 + a * 2)
    drop = max(dx, dy)
    if drop > 0:
        e = min(1.0, drop / 0.1)
        z -= drop * e
        both = min(dx, dy) / 0.36
        y += math.copysign((0.035 * min(1.0, dy / 0.1) + 0.016 * math.sin(a * 22) * e + 0.05 * both) if dy else 0.0, s)
        x += (0.035 * min(1.0, dx / 0.1) + 0.016 * math.sin(b * 26) * e + 0.05 * both) if dx else 0.0
    return (x, BY + y, z)


o = grid_mesh("Duvet", duvet, 56, 64, LINEN)
s = o.modifiers.new("s", "SOLIDIFY")
s.thickness = 0.03
o = grid_mesh("Blanket", cover(-5.5, -5.0, 0.612, 1.22, 0.006, 0.062), 16, 64, FABD)
s = o.modifiers.new("s", "SOLIDIFY")
s.thickness = 0.015
for sy in (-1, 1):
    pillow("BP1", 0.72, 0.48, 0.2, (-6.68, BY + sy * 0.42, 0.76), (rad(-22), 0, rad(90)), LINEN)
    pillow("BP2", 0.6, 0.42, 0.18, (-6.48, BY + sy * 0.4, 0.74), (rad(-26), 0, rad(90 + sy * 5)), FABB)
pillow("BP3", 0.5, 0.3, 0.15, (-6.28, BY, 0.7), (rad(-30), 0, rad(90)), FABD)
for sy in (-1, 1):
    y = BY + sy * 1.38
    box("Night", (0.42, 0.46, 0.34), (-6.74, y, 0.36), WOOD, bevel=0.012)
    box("NightGap", (0.004, 0.43, 0.006), (-6.528, y, 0.36), WOODD)
    for z in (0.28, 0.45):
        sphere("Knob", 0.013, (-6.52, y, z), BRASS)
    for a in (-0.17, 0.17):
        cyl("NLeg", 0.012, 0.19, (-6.74, y + a, 0.095), BRASS, verts=12)
    lathe("BLamp", [(0, 0), (0.07, 0), (0.085, 0.07), (0.06, 0.16), (0.02, 0.2), (0.012, 0.26), (0, 0.26)], (-6.8, y, 0.53), CERL, steps=36)
    lathe("BShade", [(0.15, 0), (0.105, 0.2)], (-6.8, y, 0.75), SHADE, steps=40)
books(-6.62, BY + 1.3, 0.53, 2, 0.4, 21)
WX = -5.35
box("Wardrobe", (2.2, 0.58, 2.35), (WX, 4.89, 1.2), WARD, bevel=0.008)
for k in range(4):
    x = WX - 1.1 + 0.55 * (k + 0.5)
    box("WDoor", (0.535, 0.02, 2.22), (x, 4.595, 1.22), WARD, bevel=0.004, segs=2)
    for z, h in ((0.62, 0.86), (1.72, 1.04)):
        box("WPanel", (0.4, 0.014, h), (x, 4.584, z), WARD, bevel=0.006, segs=3)
    box("WHandle", (0.014, 0.025, 0.3), (x + (0.235 if k % 2 == 0 else -0.235), 4.57, 1.15), BRASS, bevel=0.004, segs=2)
box("Dresser", (0.46, 1.25, 0.72), (-2.96, 1.5, 0.46), WOOD, bevel=0.012)
for i in range(2):
    for j in range(3):
        y, z = 1.195 + i * 0.61, 0.225 + j * 0.225
        box("Drawer", (0.016, 0.59, 0.205), (-3.194, y, z), WOOD, bevel=0.005, segs=2)
        tube("Pull", [(-3.2, y - 0.065, z + 0.015), (-3.225, y, z + 0.01), (-3.2, y + 0.065, z + 0.015)], 0.006, BRASS, res=5)
box("MirF", (0.03, 0.8, 1.1), (-2.72, 1.5, 1.45), BRASS, bevel=0.012)
box("MirB", (0.012, 0.76, 1.06), (-2.737, 1.5, 1.45), MIRROR)
lathe("DVase", [(0, 0), (0.05, 0), (0.07, 0.07), (0.03, 0.2), (0.035, 0.23), (0, 0.2)], (-2.95, 1.02, 0.82), CERD, steps=32)
books(-2.95, 1.85, 0.82, 3, 1.5, 31)
cyl("Pouf", 0.27, 0.38, (-4.35, 0.75, 0.2), FABG, bevel=0.07)
lathe("Planter3", [(0, 0), (0.12, 0), (0.15, 0.14), (0.155, 0.3), (0.14, 0.3), (0, 0.25)], (-6.55, 0.5, 0), CERL, steps=40)
leafy("Fig3", -6.5, 0.55, 0.25, 1.05, 7, 0.26, 14, spread=0.2)
lathe("PendBS", [(0.3, 0), (0.24, 0.16), (0.08, 0.22)], (-5.0, BY, 2.24), SHADE, steps=48)
cyl("PendB", 0.085, 0.02, (-5.0, BY, 2.465), BRASS)
cyl("PendBR", 0.005, 0.5, (-5.0, BY, 2.7), BRASS, verts=8)

# two framed pieces (the page draws the abstract shapes)
box("Frame", (0.03, 0.68, 0.88), (-0.165, 4.35, 1.6), WOODD, bevel=0.005, segs=2)
box("Frame", (0.03, 0.56, 0.74), (0.015, 0.85, 1.62), WOODD, bevel=0.005, segs=2)
ART = [("art_a", (-0.181, 4.66, 1.19), NY, 0.62, 0.82), ("art_b", (0.031, 0.6, 1.28), Y, 0.5, 0.68)]

PROPS = [o for o in sc.objects if o not in _shell and o.type in ("MESH", "CURVE")]

# ------------------------------------------------------------ join the furniture and lay out both atlases
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
joined = bmesh.new()
mats = []
for o in PROPS:
    ev = o.evaluated_get(dg)
    me = ev.to_mesh()
    me.transform(o.matrix_world)
    slot = {}
    for i, s in enumerate(o.material_slots):
        if s.material not in mats:
            mats.append(s.material)
        slot[i] = mats.index(s.material)
    n0 = len(joined.faces)
    joined.from_mesh(me)
    joined.faces.ensure_lookup_table()
    for f in joined.faces[n0:]:
        f.material_index = slot.get(f.material_index, 0)
    ev.to_mesh_clear()
pm = bpy.data.meshes.new("props")
joined.to_mesh(pm)
joined.free()
for mm in mats:
    pm.materials.append(mm)
for o in PROPS:
    bpy.data.objects.remove(o)
props = bpy.data.objects.new("props", pm)
sc.collection.objects.link(props)
while pm.uv_layers:
    pm.uv_layers.remove(pm.uv_layers[0])
print("PROPS tris", sum(len(p.vertices) - 2 for p in pm.polygons), "materials", len(mats))
for o in sc.objects:
    o.select_set(o == props)
bpy.context.view_layer.objects.active = props
wn = props.modifiers.new("wn", "WEIGHTED_NORMAL")
wn.keep_sharp = True
bpy.ops.object.modifier_apply(modifier="wn")

# UV0: metres, projected along each face's main axis (the page's fabric, wood and stone textures)
uv0 = pm.uv_layers.new(name="UVMap")
for p in pm.polygons:
    n = p.normal
    a = max(range(3), key=lambda i: abs(n[i]))
    for li in p.loop_indices:
        c = pm.vertices[pm.loops[li].vertex_index].co
        uv0.data[li].uv = (c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)
pm.uv_layers.new(name="Light")
pm.uv_layers.active = pm.uv_layers["Light"]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=rad(70), island_margin=0.0012, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode="OBJECT")


def pack(items, pad):
    """Rectangles on shelves, tallest first, all at the same pixels per metre."""
    lo, hi, best = 10.0, 600.0, None
    for _ in range(24):
        ppm = (lo + hi) / 2
        x = y = pad
        row, pos, ok = 0.0, {}, True
        for s in sorted(items, key=lambda s: (-s["h"], -s["w"])):
            w, h = s["w"] * ppm, s["h"] * ppm
            if x + w + pad > RES:
                x, y, row = pad, y + row + 2 * pad, 0
            if y + h + pad > RES or x + w + pad > RES:
                ok = False
                break
            pos[s["id"]] = (x, y)
            x += w + 2 * pad
            row = max(row, h)
        if ok:
            best, lo = (ppm, pos), ppm
        else:
            hi = ppm
    return best


ppm, pos = pack(SURF, 5 * RES / 2048)
print("SHELL px/m", round(ppm))
for s in SURF:
    me = s["ob"].data
    me.uv_layers.new(name="Light")
    l0, l1 = me.uv_layers["UVMap"], me.uv_layers["Light"]
    me.uv_layers.active = l1
    px, py = pos[s["id"]]
    for i in range(len(me.loops)):
        u, v = l0.data[i].uv
        l1.data[i].uv = ((px + u * ppm) / RES, (py + v * ppm) / RES)

# a closed shell outside the rooms, so daylight only comes through the openings
OUTM = m("outer", "#bbbbbb", 1.0)


def outer(a, b):
    box("Outer", tuple(q - p for p, q in zip(a, b)), tuple((p + q) / 2 for p, q in zip(a, b)), OUTM)


W0, W1, N0, N1 = -7.3, 6.7, -0.3, 5.5
for a, b in (((W0, N0, H + 0.03), (W1, N1, H + 0.2)), ((W0, N0, -0.2), (W1, N1, -0.03)), ((W0, 5.23, -0.2), (W1, N1, H)), ((W0, N0, -0.2), (-7.03, N1, H)), ((6.43, N0, -0.2), (W1, N1, H)),
             ((W0, N0, -0.1), (BWIN[0], -0.03, H)), ((BWIN[1], N0, -0.1), (LWIN[0], -0.21, H)), ((LWIN[1], N0, -0.1), (W1, -0.03, H)), ((LWIN[0], N0, LWIN[3]), (LWIN[1], -0.03, H)),
             ((BWIN[0], N0, -0.1), (BWIN[1], -0.03, BWIN[2])), ((BWIN[0], N0, BWIN[3]), (BWIN[1], -0.03, H)),
             ((BWIN[1], -0.21, -0.1), (FDOOR[0], -0.03, H)), ((FDOOR[1], -0.21, -0.1), (LWIN[0], -0.03, H)),
             ((-2.68, -0.1, -0.1), (-2.57, BDOOR[0] - 0.03, H)), ((-2.68, BDOOR[1] + 0.03, -0.1), (-2.57, 5.3, H)), ((-2.68, 2.8, BDOOR[2] + 0.03), (-2.57, 3.9, H)),
             ((-0.13, -0.1, -0.1), (-0.02, ARCH[0] - 0.03, H)), ((-0.13, ARCH[1] + 0.03, -0.1), (-0.02, 5.3, H)), ((-0.13, 1.3, ARCH[3] + 0.03), (-0.02, 3.6, H))):
    outer(a, b)
box("Terrace", (16, 6, 0.1), (0, -3.3, -0.16), m("terrace", "#cfc5b4", 0.9))

# ------------------------------------------------------------ the three light sources
world(sc, "#cfe0f2", 1.0)
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
sun = light("SUN", "SUN", (0, 0, 8), 6.0, "#ffffff", size=0.6, rot=(rad(54), 0, rad(-30)))     # from the south-west, down through the windows
LAMPS = [
    light("L_ring", "POINT", (*RING, 2.1), 62, "#ffd9a8", size=0.35),
    light("L_floor", "POINT", (1.28, 4.72, 1.56), 24, "#ffcf94", size=0.07),
    light("L_globe", "POINT", (-1.35, 2.45, 2.12), 34, "#ffdcae", size=0.05),
    light("L_bed1", "POINT", (-6.8, BY - 1.38, 0.86), 11, "#ffcb8c", size=0.05),
    light("L_bed2", "POINT", (-6.8, BY + 1.38, 0.86), 11, "#ffcb8c", size=0.05),
    light("L_pend", "POINT", (-5.0, BY, 2.2), 40, "#ffd9a8", size=0.15),
    light("L_stone", "AREA", (6.22, 2.6, H - 0.12), 16, "#ffd5a0", size=0.08, size_y=4.6, rot=(0, rad(-12), 0)),
]
PORTALS = []
for x0, x1, z0, z1 in (LWIN, BWIN):
    p = light("Portal", "AREA", ((x0 + x1) / 2, -0.28, (z0 + z1) / 2), 1, size=x1 - x0, size_y=z1 - z0, rot=(rad(90), 0, 0))
    p.data.cycles.is_portal = True
    PORTALS.append(p)


def only(k):
    bg.inputs[1].default_value = 2.6 if k in ("sky", "all") else 0.0
    sun.hide_render = k not in ("sun", "all")
    for o in LAMPS:
        o.hide_render = k not in ("lamps", "all")
    for o in PORTALS:
        o.hide_render = k not in ("sky", "all")


SPOTS = {
    "hall_in": ((-1.35, 0.75, 1.58), (-1.2, 5.2, 1.35)),
    "hall_mid": ((-0.75, 3.9, 1.58), (-2.5, 1.6, 1.3)),
    "living_a": ((0.85, 0.95, 1.58), (4.6, 5.2, 1.1)),
    "living_b": ((5.5, 0.75, 1.58), (1.6, 5.0, 1.1)),
    "living_c": ((2.2, 1.9, 1.58), (6.4, 2.6, 1.2)),
    "bed_a": ((-3.35, 0.55, 1.58), (-6.7, 3.6, 1.0)),
    "bed_b": ((-4.1, 3.5, 1.58), (-6.4, 0.6, 1.1)),
}
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_house_interior.blend"))

if PREVIEW:
    only("all")
    sc.view_settings.exposure = -0.6
    for k, (p, t) in SPOTS.items():
        camera("Cam", p, t, lens=20)
        render(sc, os.path.join(RENDERS, f"house_{k}.png"))
    sys.exit(0)

# ------------------------------------------------------------ export
def yup(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


art_obs = []
for aid, o, u, w, h in ART:
    o, u, v = Vector(o), Vector(u), Vector(Z)
    ob = mesh_ob(aid, [o, o + u * w, o + u * w + v * h, o + v * h], [(0, 1, 2, 3)], m(aid, "#e8e0d2", 0.9))
    uv = ob.data.uv_layers.new(name="UVMap")
    for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = q
    art_obs.append(ob)
keep = [s["ob"] for s in SURF] + [props] + art_obs
for o in sc.objects:
    o.select_set(o in keep)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "interior.glb"), use_selection=True, export_yup=True, export_image_format="NONE",
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14,
                          export_draco_normal_quantization=9, export_draco_texcoord_quantization=14)
with open(os.path.join(OUT, "interior.json"), "w") as f:
    json.dump({"surfaces": [dict(id=s["id"], room=s["room"], kind=s["kind"], crack=s["crack"], o=yup(s["o"]), u=yup(s["u"]), v=yup(s["v"]), n=yup(s["n"]), w=round(s["w"], 4), h=round(s["h"], 4)) for s in SURF],
               "spots": {k: dict(p=yup(p), t=yup(t)) for k, (p, t) in SPOTS.items()}}, f)
print("GLB", os.path.getsize(os.path.join(OUT, "interior.glb")))
for o in art_obs:
    bpy.data.objects.remove(o)
if NOBAKE:
    sys.exit(0)

# ------------------------------------------------------------ bake: irradiance of each source, without surface colour
for d in bpy.context.preferences.addons["cycles"].preferences.devices:
    d.use = d.type != "CPU"
    print("DEVICE", d.name, d.type, d.use, flush=True)
sc.render.use_persistent_data = True
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 7
bk = sc.render.bake
bk.use_pass_color, bk.use_pass_direct, bk.use_pass_indirect, bk.margin = False, True, True, 6


def bake(objs, image):
    for mm in {s.material for o in objs for s in o.material_slots}:
        nt = mm.node_tree
        n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage")
        n.name, n.image = "BAKE", image
        for q in nt.nodes:
            q.select = q == n
        nt.nodes.active = n
    for o in sc.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE")


for o in sc.objects:
    o.select_set(o in [s["ob"] for s in SURF])
bpy.context.view_layer.objects.active = SURF[0]["ob"]
bpy.ops.object.join()
for atlas, objs in (("shell", [bpy.context.view_layer.objects.active]), ("props", [props])):
    for k in ("sky", "sun", "lamps"):
        t0 = time.time()
        only(k)
        im = bpy.data.images.new(f"{atlas}_{k}", RES, RES, float_buffer=True, alpha=False)
        bake(objs, im)
        a = np.empty(RES * RES * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(RES, RES, 4)[..., :3]
        np.save(os.path.join(TMP, f"{atlas}_{k}.npy"), a.astype(np.float16))
        print("BAKED", atlas, k, round(time.time() - t0), "s  p50/p99", np.percentile(a, [50, 99]), flush=True)
print("INTERIOR DONE")
