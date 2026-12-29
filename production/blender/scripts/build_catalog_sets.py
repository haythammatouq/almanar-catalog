"""Sunlit plaster sets for the printed catalog (2026-12-29). All white: the page paints them in each product's own colour.

  niche   an arched niche with a round two-step plinth (product pages, 130 x 210 mm)
  step1   a painted wall behind one long ledge (brand openers, one row of packs)
  step2   the same with two ledges (many products)
  cover   a round opening, three columns and a low stage (front cover)
Each gives <name>.png and <name>_mask.png (white = the surface that takes the colour). 1 unit = 100 mm on the page.
sets.json: where packs stand, in mm from the picture's left and bottom edges.
Run: blender -b --factory-startup -P build_catalog_sets.py -- [--preview] [niche] [step1] [step2] [cover]
Then: node scripts/build-catalog-sets.mjs
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from bpy_extras.object_utils import world_to_camera_view
from v10_common import RENDERS, bsdf, box, camera, cyl, cycles, fresh_scene, light, mask_pass, mat, render, setp, world

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in ARGS
WANT = [a for a in ARGS if not a.startswith("--")] or ["niche", "step1", "step2", "cover"]
OUT = os.path.join(RENDERS, "catalog")
os.makedirs(OUT, exist_ok=True)
SPOTS = os.path.join(OUT, "sets.json")
spots = json.load(open(SPOTS)) if os.path.exists(SPOTS) else {}
SUN = Vector((0.62, -1.0, 0.86)).normalized()  # towards the sun: right, front, high


def outline(kind, w, h, z0=0.0, cx=0.0, n=64):
    """Points (x, z) of an arch or a circle, counter-clockwise."""
    r = w / 2
    if kind == "circle":
        return [(cx + r * math.cos(2 * math.pi * i / n), z0 + r + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    top = z0 + h - r
    return [(cx - r, z0), (cx + r, z0)] + [(cx + r * math.cos(math.pi * i / n), top + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


def wall_with_hole(pts, m, half=4.0, bevel=0.012):
    cu = bpy.data.curves.new("wall", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = 0.02, bevel, 4
    for ring in ([(-half, -1), (half, -1), (half, 5), (-half, 5)], pts):
        sp = cu.splines.new("POLY")
        sp.points.add(len(ring) - 1)
        for p, (x, z) in zip(sp.points, ring):
            p.co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new("wall", cu)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(m)
    return ob


def niche(pts, depth, m):
    n = len(pts)
    me = bpy.data.meshes.new("paint")
    vs = [(x, 0.0, z) for x, z in pts] + [(x, depth, z) for x, z in pts]
    me.from_pydata(vs, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))])
    ob = bpy.data.objects.new("paint", me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(m)
    return ob


def leaves(at, spread, count, seed, size=0.11):
    """Olive sprays between the sun and the wall: seen only as shadows."""
    rnd = random.Random(seed)
    vs, fs = [], []
    side = SUN.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(SUN).normalized()
    c = Vector(at) + SUN * 1.7
    for _ in range(count):
        a, L = rnd.uniform(-2.7, -1.2), rnd.uniform(0.6, 1.0) * spread
        root = c + side * rnd.uniform(-0.5, 0.5) * spread
        curl = rnd.uniform(-0.5, 0.5)
        for k in range(12):
            t = 0.12 + 0.88 * k / 11
            bend = a + t * curl
            p = root + (side * math.cos(bend) + up * math.sin(bend)) * L * t
            for s in (-1, 1):
                la = bend + s * rnd.uniform(0.3, 0.75)
                d, q = side * math.cos(la) + up * math.sin(la), side * -math.sin(la) + up * math.cos(la)
                l, w = size * rnd.uniform(1.0, 1.7), size * 0.16
                i = len(vs)
                vs += [p, p + d * l * 0.35 + q * w, p + d * l, p + d * l * 0.35 - q * w]
                fs.append((i, i + 1, i + 2, i + 3))
    me = bpy.data.meshes.new("leaves")
    me.from_pydata([tuple(v) for v in vs], [], fs)
    ob = bpy.data.objects.new("leaves", me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat("leaf", "#333333", 0.9))
    ob.visible_camera = False
    ob.visible_diffuse = ob.visible_glossy = False
    return ob


def stone():
    """Pale limestone: soft drifting tone, fine pores."""
    m = mat("stone", "#efe9df", 0.55, bump=0.12, bump_scale=70)
    nt, p = m.node_tree, bsdf(m)
    tc, mp, ns, rp = (nt.nodes.new(f"ShaderNode{k}") for k in ("TexCoord", "Mapping", "TexNoise", "ValToRGB"))
    mp.inputs["Scale"].default_value = (1.0, 1.0, 5.0)
    ns.inputs["Scale"].default_value, ns.inputs["Detail"].default_value, ns.inputs["Distortion"].default_value = 2.4, 9, 0.7
    e = rp.color_ramp.elements
    e[0].position, e[1].position = 0.36, 0.66
    e[0].color, e[1].color = (0.76, 0.72, 0.66, 1), (0.87, 0.85, 0.81, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], rp.inputs["Fac"])
    nt.links.new(rp.outputs["Color"], p.inputs["Base Color"])
    return m


def build(name, wmm):
    sc = fresh_scene(name)
    W = wmm / 100
    px = 5 if PREVIEW else 9.45  # 240 dpi
    cycles(sc, round(wmm * px), round(210 * px), 40 if PREVIEW else 160)
    sc.view_settings.view_transform = "Standard"
    try:
        sc.view_settings.look = "None"
    except TypeError:
        pass
    world(sc, "#e6eef8", 0.5)
    sun = light("sun", "SUN", (0, 0, 5), 2.22, "#fff4e6", size=0.9)
    sun.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler()
    plaster = mat("plaster", "#f3f1ed", 0.9, spec=0.2, bump=0.35, bump_scale=9)
    paint = mat("paintm", "#f6f5f3", 0.8, spec=0.25, bump=0.22, bump_scale=16)
    st = stone()
    brass = mat("brass", "#d8a24a", 0.24, metal=1.0)
    # a long lens far away, a little above the packs
    dist = 14.0
    cam = camera("cam", (0, -dist, 1.05 + dist * math.tan(math.radians(6.5))), (0, 0, 1.05), 36.0 * dist / W * math.cos(math.radians(6.5)))
    paint_names, marks = {"paint"}, {}
    if name == "niche":
        pts = outline("arch", 0.98, 1.62, z0=0.2)
        wall_with_hole(pts, plaster)
        niche(pts, 0.42, paint)
        box("floor", (9, 4, 0.1), (0, -2.0, -0.05), plaster)
        cyl("base", 0.6, 0.2, (0, -0.12, 0.1), st, 160, bevel=0.012)
        cyl("line", 0.553, 0.016, (0, -0.12, 0.207), brass, 160)
        cyl("top", 0.55, 0.2, (0, -0.12, 0.31), st, 160, bevel=0.012)
        leaves((0.3, 0, 1.75), 1.0, 5, 4)
        marks["floor"] = (0, -0.22, 0.41)
    elif name in ("step1", "step2"):
        w = box("paint", (9, 0.1, 6), (0, 0.45, 2), paint)
        w.data.name = "paint"
        if name == "step1":
            box("ledge", (9, 1.0, 0.36), (0, -0.05, 0.18), st, bevel=0.012)
            box("line", (9, 0.01, 0.012), (0, -0.552, 0.30), brass)
            marks["floor"] = (0, -0.3, 0.36)
        else:
            box("back", (9, 0.5, 0.74), (0, 0.15, 0.37), st, bevel=0.012)
            box("line2", (9, 0.01, 0.012), (0, -0.102, 0.70), brass)
            box("ledge", (9, 0.62, 0.24), (0, -0.4, 0.12), st, bevel=0.012)
            box("line", (9, 0.01, 0.012), (0, -0.712, 0.20), brass)
            marks["back"], marks["floor"] = (0, 0.05, 0.74), (0, -0.45, 0.24)
        box("floor", (9, 4, 0.1), (0, -2.0, -0.05), plaster)
        leaves((0.95, 0.4, 1.75), 1.3, 7, 9, 0.13)
    else:
        cx = 0.6
        pts = outline("circle", 1.62, 0, z0=0.3, cx=cx)
        wall_with_hole(pts, plaster)
        niche(pts, 0.5, paint)
        box("floor", (9, 4, 0.1), (0, -2.0, -0.05), plaster)
        for i, (x, z) in enumerate(((-0.46, 0.60), (0, 0.76), (0.46, 0.60))):
            cyl(f"col{i}", 0.225, z, (cx + x, -0.16, z / 2), st, 128, bevel=0.01)
            cyl(f"ring{i}", 0.2275, 0.012, (cx + x, -0.16, z - 0.05), brass, 128)
            marks[f"b{i}"] = (cx + x, -0.22, z)
        s = cyl("stage", 0.86, 0.22, (cx, -0.55, 0.11), st, 200, bevel=0.012)
        s.scale = (1, 0.42, 1)
        r = cyl("stageline", 0.863, 0.012, (cx, -0.55, 0.17), brass, 200)
        r.scale = (1, 0.42, 1)
        for i, x in enumerate((-0.57, -0.19, 0.19, 0.57)):
            marks[f"f{i}"] = (cx + x, -0.62, 0.22)
        leaves((1.15, 0, 1.95), 1.1, 6, 21, 0.12)
    bpy.context.view_layer.update()
    at = {k: world_to_camera_view(sc, cam, Vector(p)) for k, p in marks.items()}
    spots[name] = {"w": wmm, **{k: [round(q.x * wmm, 1), round(q.y * 210, 1)] for k, q in at.items()}}
    json.dump(spots, open(SPOTS, "w"), indent=1)
    render(sc, os.path.join(OUT, f"{name}.png"))
    mask_pass(sc, paint_names, os.path.join(OUT, f"{name}_mask.png"))


for n in WANT:
    build(n, {"niche": 130}.get(n, 297))
