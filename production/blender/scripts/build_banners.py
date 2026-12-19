"""The homepage hero banners (2026-12-19): five independent pictures, all our own renders.

  living_<colour>.png   the walk-in house's living room, its walls in six colours
  villa_day/night.png   the walk-in house's exterior, morning and evening
  putty_raw/done.png    one wall, cracked and then filled and painted (the page's before/after slider)
  roof.png              a flat roof, half coated with the bitumen emulsion
  luxses.png            the five Luxses pails, the front one pure white
  bedroom.png           the decorative-finishes card (asked for by name)
  spots.json            where each pail stands in its picture, in % (the page's product buttons)
Needs the .blend files of build_house_interior.py and build_house_exterior.py. Pails: pack.glb with the packs' own labels.
Run: blender -b --factory-startup -P build_banners.py -- [--preview] [living] [villa] [putty] [roof] [luxses]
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
from v10_common import RENDERS, ROOT, box, bsdf, camera, cyl, cycles, emit, fresh_scene, light, look_at, mat, render, setp, srgb, tube, wood, world

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in ARGS
WANT = [a for a in ARGS if not a.startswith("--")] or ["living", "villa", "putty", "roof", "luxses"]
OUT = os.path.join(RENDERS, "banners")
os.makedirs(OUT, exist_ok=True)
WEB = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "al-manar-web")
PACKS = {p["id"]: p for p in json.load(open(os.path.join(WEB, "src", "data", "hero-pyramid.json"), encoding="utf8"))["packs"]}
W, H = (800, 500) if PREVIEW else (1920, 1200)
rad = math.radians
SPOTS_FILE = os.path.join(OUT, "spots.json")
SPOTS = json.load(open(SPOTS_FILE)) if os.path.exists(SPOTS_FILE) else {}


def setup(sc, samples, view="AgX", look="AgX - Medium High Contrast", exposure=0.0):
    cycles(sc, W, H, 48 if PREVIEW else samples)
    for attr, v in (("view_transform", view), ("look", look)):
        try:
            setattr(sc.view_settings, attr, v)
        except TypeError as e:
            print("VIEW", e)
    sc.view_settings.exposure = exposure
    sc.render.use_persistent_data = True


def shot(sc, name):
    render(sc, os.path.join(OUT, f"{name}{'_p' if PREVIEW else ''}.png"))


def nodes_of(m):
    nt = m.node_tree
    return nt, nt.nodes, nt.links, bsdf(m)


def rich(m, bump=0.0, scale=300.0, vary=0.0, vscale=4.0, stretch=(1, 1, 1), sheen=0.0, rough=None):
    """Give a flat material some life: colour variation and fine relief from noise in object space."""
    nt, N, L, p = nodes_of(m)
    tc, mp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    if vary:
        n, mr, mx = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = vscale, 8
        mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.3, 0.7
        mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1 - vary, 1 + vary * 0.4
        mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
        mx.inputs["Factor"].default_value = 1
        mx.inputs[6].default_value = p.inputs["Base Color"].default_value
        L.new(mp.outputs["Vector"], n.inputs["Vector"])
        L.new(n.outputs["Fac"], mr.inputs["Value"])
        L.new(mr.outputs["Result"], mx.inputs[7])
        L.new(mx.outputs[2], p.inputs["Base Color"])
    if bump:
        n, b = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 6
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = bump, 0.002
        L.new(mp.outputs["Vector"], n.inputs["Vector"])
        L.new(n.outputs["Fac"], b.inputs["Height"])
        L.new(b.outputs["Normal"], p.inputs["Normal"])
    setp(p, "Sheen Weight", sheen)
    if rough is not None:
        setp(p, "Roughness", rough)


def paint_of(m, color):
    setp(bsdf(m), "Base Color", (*srgb(color), 1))


def sky(sc, top, low, strength):
    """A soft vertical gradient, seen by the camera and lighting the scene."""
    w = world(sc, low, strength)
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    tc, sep, ramp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, (*srgb(low), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.55, (*srgb(top), 1)
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    return bg


def pail(pid, loc, size=1.0, turn=0.0):
    """The hero pail model, wearing this pack's own label, at its own proportions, with a white lid."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(WEB, "public", "media", "v10", "pack.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None)
    img = bpy.data.images.load(os.path.join(WEB, "public", PACKS[pid]["label"].lstrip("/")), check_existing=True)
    for ob in new:
        if ob.type != "MESH":
            continue
        base = ob.name.split(".")[0]
        mm = ob.active_material.copy()
        ob.active_material = mm
        if base == "Label":
            next(n for n in mm.node_tree.nodes if n.type == "TEX_IMAGE").image = img
        elif base.startswith("Lid") or base == "Body":
            p = bsdf(mm)
            for l in list(p.inputs["Base Color"].links):
                mm.node_tree.links.remove(l)
            setp(p, "Base Color", (0.93, 0.93, 0.94, 1))
            setp(p, "Roughness", 0.34)
    holder = bpy.data.objects.new(f"Pail_{pid}", None)
    bpy.context.scene.collection.objects.link(holder)
    holder.location, holder.rotation_euler = loc, (0, 0, turn)
    k = PACKS[pid]["widen"]
    holder.scale = (size * k, size * k, size)
    root.parent = holder
    bpy.context.view_layer.update()
    lo, hi = Vector((9e9,) * 3), Vector((-9e9,) * 3)
    for ob in new:
        if ob.type == "MESH":
            for c in ob.bound_box:
                v = ob.matrix_world @ Vector(c)
                lo, hi = Vector(map(min, lo, v)), Vector(map(max, hi, v))
    print("PAIL", pid, [round(x, 3) for x in hi - lo])
    return (lo + hi) / 2, lo, hi


def spots(sc, name, centres):
    bpy.context.view_layer.update()
    SPOTS[name] = {pid: [round(100 * c.x, 1), round(100 * (1 - c.y), 1)] for pid, v in centres.items() for c in [world_to_camera_view(sc, sc.camera, v)]}
    json.dump(SPOTS, open(SPOTS_FILE, "w"), indent=1)


def roller(at, turn, sleeve, frame, grip, wide=0.25, reach=0.5, up=0.35):
    """A paint roller lying on the surface, its handle rising towards the viewer."""
    holder = bpy.data.objects.new("Roller", None)
    bpy.context.scene.collection.objects.link(holder)
    s = cyl("Sleeve", 0.032, wide, (0, 0, 0.034), sleeve, bevel=0.006)
    s.rotation_euler = (0, rad(90), 0)
    t = tube("Frame", [(wide / 2, 0, 0.034), (wide / 2 + 0.03, 0, 0.034), (wide / 2 + 0.035, -0.06, 0.05), (0, -0.12, 0.08), (0, -0.2, 0.11)], 0.0042, frame)
    d = Vector((0, -reach, up)).normalized()
    g = cyl("Grip", 0.015, 0.16, (0, -0.2 + d.y * 0.08, 0.11 + d.z * 0.08), grip, bevel=0.005)
    g.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    for o in (s, t, g):
        o.parent = holder
    holder.location, holder.rotation_euler = at, (0, 0, turn)


# ------------------------------------------------------------ 1 · the living room, six colours
LIVING = {"sage": "#a9b596", "white": "#f1eee8", "sand": "#d8c3a0", "clay": "#bf7d62", "sky": "#9db9cc", "navy": "#2f4a6b"}


def living():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "scenes", "am_house_interior.blend"))
    sc = bpy.context.scene
    setup(sc, 150, exposure=0.5)
    M = bpy.data.materials
    for m in M:
        n = m.name
        if not m.use_nodes or not any(q.type == "BSDF_PRINCIPLED" for q in m.node_tree.nodes):
            continue
        if n == "wall":
            rich(m, bump=0.12, scale=160)
        elif n.startswith(("fabric", "curtain", "linen", "rug")):
            rich(m, bump=0.6, scale=420, vary=0.1, vscale=9, sheen=0.35)
        elif n in ("oak", "walnut", "door"):
            rich(m, bump=0.08, scale=60, vary=0.32, vscale=9, stretch=(1, 1, 0.12) if n == "door" else (0.18, 1, 1.6))
        elif n == "marble":
            rich(m, vary=0.14, vscale=3, rough=0.18)
        elif n == "stone":
            rich(m, bump=0.5, scale=60, vary=0.18, vscale=5)
        elif n.startswith(("leaf", "plant")):
            rich(m, vary=0.3, vscale=14)
    fl = wood("FloorWood", "#b58a5f", "#93693f", plank_w=1.6, plank_h=0.18, rough=0.34)
    for o in sc.objects:
        if o.type == "MESH" and o.name.endswith("_floor"):
            o.data.materials.clear()
            o.data.materials.append(fl)
    bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[1].default_value = 5.5
    for o in sc.objects:
        if o.type == "LIGHT":
            o.hide_render = False
            if o.name == "SUN":
                o.data.energy, o.data.color = 7.0, srgb("#ffe6c2")
                o.rotation_euler = (rad(56), 0, rad(-24))
            elif o.name.startswith("L_"):
                o.data.energy *= 0.22
    if "bedroom" in WANT:                       # the decorative-finishes card
        setp(bsdf(M["wall"]), "Base Color", (*srgb("#7d8f93"), 1))
        for o in sc.objects:
            if o.name.startswith(("L_bed", "L_pend")):
                o.data.energy *= 2.5
        camera("Cam", (-3.3, 0.75, 1.45), (-6.6, 3.2, 0.98), lens=23)
        shot(sc, "bedroom")
        return
    camera("Cam", (5.75, 0.62, 1.42), (1.75, 4.6, 1.22), lens=21)
    for k, c in LIVING.items():
        if PREVIEW and k not in ("sage", "navy"):
            continue
        paint_of(M["wall"], c)
        shot(sc, f"living_{k}")


# ------------------------------------------------------------ 2 · the villa, morning and evening
def villa():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "scenes", "am_house_exterior.blend"))
    sc = bpy.context.scene
    setup(sc, 140, exposure=0.1)
    M = bpy.data.materials
    for m in M:
        n = m.name
        if not m.use_nodes or not any(q.type == "BSDF_PRINCIPLED" for q in m.node_tree.nodes):
            continue
        if n == "facade":
            paint_of(m, "#efe6d6")
            rich(m, bump=0.35, scale=90, vary=0.04)
        elif n == "feature":
            rich(m, bump=0.8, scale=40, vary=0.2, vscale=3)
        elif n == "grass":
            rich(m, bump=1.0, scale=120, vary=0.45, vscale=2.5)
        elif n == "cedar":
            rich(m, bump=0.1, scale=60, vary=0.3, vscale=8, stretch=(0.2, 1, 1))
        elif n.startswith(("leaf", "cypress", "olive", "shrub", "lavender")):
            rich(m, vary=0.4, vscale=6)
    z = min((o.matrix_world @ Vector(c)).z for o in sc.objects if o.type == "MESH" for c in o.bound_box)
    far = mat("FarGround", "#8d9468", 0.95)
    rich(far, vary=0.3, vscale=0.4)
    box("Far", (400, 400, 0.1), (0, 100, -0.62), far)
    rnd = random.Random(4)
    hill = mat("Hill", "#a7ab86", 1.0)
    for i in range(9):
        x = -110 + i * 27
        s = __import__("v10_common").sphere(f"Hill{i}", 1, (x, 120 + rnd.uniform(-10, 25), -3), hill, scale=(34, 20, rnd.uniform(7, 13)))
    print("GROUND", round(z, 2))
    bg = sky(sc, "#5f9bd0", "#dfe9ee", 1.0)
    camera("Cam", (-9.0, -14.2, 1.8), (-0.1, 1.2, 3.05), lens=34)
    sun = sc.objects["SUN"]
    lamps = [o for o in sc.objects if o.type == "LIGHT" and o is not sun]
    sun.data.energy, sun.data.color, sun.data.angle = 4.6, srgb("#fff0d8"), rad(0.7)
    sun.rotation_euler = (rad(50), 0, rad(-48))
    for o in lamps:
        o.hide_render = True
    shot(sc, "villa_day")
    ramp = next(n for n in sc.world.node_tree.nodes if n.type == "VALTORGB").color_ramp.elements
    ramp[0].color, ramp[1].color = (*srgb("#c98d7a"), 1), (*srgb("#16264f"), 1)
    ramp[1].position = 0.42
    bg.inputs[1].default_value = 0.34
    sun.hide_render = True
    for o in lamps:
        o.hide_render = False
        o.data.energy *= 1.5
    sc.view_settings.exposure = 0.55
    shot(sc, "villa_night")


# ------------------------------------------------------------ 3 · the wall, before and after the putty
def cracked(name):
    m = mat(name, "#cfc8bb", 0.95)
    nt, N, L, p = nodes_of(m)
    tc = N.new("ShaderNodeTexCoord")

    def noise(scale, detail=8, src=None):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        L.new(src or tc.outputs["Object"], n.inputs["Vector"])
        return n

    def rng(src, a, b, c, d):
        r = N.new("ShaderNodeMapRange")
        for k, v in (("From Min", a), ("From Max", b), ("To Min", c), ("To Max", d)):
            r.inputs[k].default_value = v
        L.new(src, r.inputs["Value"])
        return r.outputs["Result"]

    def math_(op, a, b):
        q = N.new("ShaderNodeMath")
        q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                q.inputs[i].default_value = v
            else:
                L.new(v, q.inputs[i])
        return q.outputs[0]

    warp = N.new("ShaderNodeMix")
    warp.data_type = "RGBA"
    warp.blend_type = "LINEAR_LIGHT"
    warp.inputs["Factor"].default_value = 0.16
    L.new(tc.outputs["Object"], warp.inputs[6])
    L.new(noise(3.2, 12).outputs["Color"], warp.inputs[7])
    v = N.new("ShaderNodeTexVoronoi")
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Scale"].default_value = 1.15
    L.new(warp.outputs[2], v.inputs["Vector"])
    line = rng(v.outputs["Distance"], 0.0, 0.011, 1, 0)
    some = rng(noise(1.1, 3).outputs["Fac"], 0.43, 0.5, 0, 1)
    crack = math_("MULTIPLY", line, some)
    chip = rng(noise(1.55, 10).outputs["Fac"], 0.625, 0.64, 0, 1)
    dirt = rng(noise(2.2, 10).outputs["Fac"], 0.35, 0.7, 0.82, 1.06)
    col = N.new("ShaderNodeMix")
    col.data_type = "RGBA"
    col.inputs[6].default_value, col.inputs[7].default_value = (*srgb("#d3cabb"), 1), (*srgb("#9a9186"), 1)
    L.new(chip, col.inputs["Factor"])
    mul = N.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = 1
    L.new(col.outputs[2], mul.inputs[6])
    L.new(dirt, mul.inputs[7])
    dark = N.new("ShaderNodeMix")
    dark.data_type = "RGBA"
    dark.inputs[7].default_value = (*srgb("#3a332c"), 1)
    L.new(crack, dark.inputs["Factor"])
    L.new(mul.outputs[2], dark.inputs[6])
    L.new(dark.outputs[2], p.inputs["Base Color"])
    height = math_("SUBTRACT", math_("MULTIPLY", noise(45, 10).outputs["Fac"], 0.12), math_("ADD", math_("MULTIPLY", crack, 1.0), math_("MULTIPLY", chip, 0.7)))
    b = N.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 1.0, 0.012
    L.new(height, b.inputs["Height"])
    L.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def putty():
    sc = fresh_scene("AM_Banner_Putty")
    setup(sc, 160, "Khronos PBR Neutral", "None", 0.0)
    raw, done = cracked("WallRaw"), mat("WallDone", "#e9e4da", 0.8, bump=0.04, bump_scale=120)
    wall = box("Wall", (7, 0.1, 4), (0, 0.05, 1.6), raw)
    bench = wood("Bench", "#b98d62", "#8f653f", plank_w=2.6, plank_h=0.2, rough=0.5)
    box("Top", (4.4, 0.62, 0.05), (0, -0.46, 0.725), bench, bevel=0.006)
    steel, grip = mat("Steel", "#c9ccd0", 0.25, metal=1.0), mat("Grip", "#1d2c55", 0.45, coat=0.3)
    white = mat("Putty", "#f4f2ee", 0.65, bump=0.25, bump_scale=30)
    c, lo, hi = pail("am-12", (0.46, -0.42, 0.75), 1.16, rad(-4))
    # a filling knife, flat on the bench, with a ribbon of putty on its blade
    knife = bpy.data.objects.new("Knife", None)
    sc.collection.objects.link(knife)
    parts = [box(nm, size, at, m, bevel=bv) for nm, size, at, m, bv in (("Blade", (0.15, 0.13, 0.003), (0, 0, 0.006), steel, 0.001), ("Neck", (0.03, 0.06, 0.008), (0, -0.085, 0.01), steel, 0.003), ("Handle", (0.036, 0.14, 0.026), (0, -0.18, 0.016), grip, 0.011))]
    sph = __import__("v10_common").sphere
    parts += [sph(f"Blob{i}", 0.02, (-0.055 + i * 0.018, 0.045 + 0.008 * math.sin(i * 2), 0.016), white, scale=(1.15, 1.2 + 0.4 * math.sin(i), 0.6)) for i in range(7)]
    for o in parts:
        o.parent = knife
    knife.location, knife.rotation_euler = (-0.2, -0.47, 0.75), (0, 0, rad(52))
    sky(sc, "#ffffff", "#f4ece0", 0.45)
    light("Window", "AREA", (-2.6, -1.5, 2.6), 120, "#fff0da", size=0.7, size_y=1.6, target=(0.3, 0, 1.2))
    light("Front", "AREA", (1.5, -3.2, 2.4), 45, "#eef4ff", size=2.4, target=(0.3, 0, 1.0))
    camera("Cam", (0.0, -2.25, 1.24), (0.0, 0, 1.12), lens=34)
    spots(sc, "putty", {"am-12": c})
    shot(sc, "putty_raw")
    wall.data.materials[0] = done
    shot(sc, "putty_done")


# ------------------------------------------------------------ 4 · the roof
def roof():
    sc = fresh_scene("AM_Banner_Roof")
    setup(sc, 160, exposure=-0.15)
    m = mat("Roof", "#b9b2a6", 0.9)
    nt, N, L, p = nodes_of(m)
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])

    def noise(scale, detail=8, stretch=None):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        if stretch:
            mp = N.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = stretch
            L.new(tc.outputs["Object"], mp.inputs["Vector"])
            L.new(mp.outputs["Vector"], n.inputs["Vector"])
        else:
            L.new(tc.outputs["Object"], n.inputs["Vector"])
        return n.outputs["Fac"]

    def calc(op, a, b):
        q = N.new("ShaderNodeMath")
        q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                q.inputs[i].default_value = v
            else:
                L.new(v, q.inputs[i])
        return q.outputs[0]

    def rng(src, a, b, c, d):
        r = N.new("ShaderNodeMapRange")
        for k, v in (("From Min", a), ("From Max", b), ("To Min", c), ("To Max", d)):
            r.inputs[k].default_value = v
        L.new(src, r.inputs["Value"])
        return r.outputs["Result"]

    # the coated side ends in roller strokes: long along x, uneven in steps of one roller width
    step = N.new("ShaderNodeTexNoise")
    step.inputs["Scale"].default_value, step.inputs["Detail"].default_value = 1.0, 0
    snap = calc("MULTIPLY", calc("FLOOR", calc("DIVIDE", sep.outputs["Y"], 0.27), 0), 3.71)
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(snap, comb.inputs[0])
    L.new(comb.outputs[0], step.inputs["Vector"])
    edge = calc("ADD", calc("MULTIPLY", calc("SUBTRACT", step.outputs["Fac"], 0.5), 1.9), calc("MULTIPLY", calc("SUBTRACT", noise(26, 6, (0.5, 3, 1)), 0.5), 0.22))
    coat = rng(calc("SUBTRACT", sep.outputs["X"], calc("ADD", edge, 0.15)), -0.006, 0.006, 0, 1)
    conc, black, mix = N.new("ShaderNodeValToRGB"), N.new("ShaderNodeRGB"), N.new("ShaderNodeMix")
    conc.color_ramp.elements[0].position, conc.color_ramp.elements[0].color = 0.3, (*srgb("#958c7f"), 1)
    conc.color_ramp.elements[1].position, conc.color_ramp.elements[1].color = 0.7, (*srgb("#b9b0a2"), 1)
    L.new(noise(2.6, 12), conc.inputs["Fac"])
    black.outputs[0].default_value = (*srgb("#1a1817"), 1)
    mix.data_type = "RGBA"
    L.new(coat, mix.inputs["Factor"])
    L.new(conc.outputs["Color"], mix.inputs[6])
    L.new(black.outputs[0], mix.inputs[7])
    L.new(mix.outputs[2], p.inputs["Base Color"])
    wet = rng(noise(1.3, 3), 0.56, 0.6, 0, 1)
    rough = calc("SUBTRACT", 0.92, calc("MULTIPLY", coat, calc("ADD", 0.56, calc("MULTIPLY", wet, 0.1))))
    L.new(rough, p.inputs["Roughness"])
    relief = calc("MULTIPLY", calc("ADD", calc("MULTIPLY", noise(70, 8), 0.5), calc("MULTIPLY", noise(55, 5, (0.12, 2, 1)), calc("MULTIPLY", coat, 0.8))), calc("SUBTRACT", 1.0, calc("MULTIPLY", calc("MULTIPLY", wet, coat), 0.25)))
    b = N.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.6, 0.004
    L.new(calc("ADD", relief, calc("MULTIPLY", coat, 0.4)), b.inputs["Height"])
    L.new(b.outputs["Normal"], p.inputs["Normal"])
    box("Slab", (14, 11, 0.1), (0, 2.5, -0.05), m)
    plaster = mat("Parapet", "#ece4d5", 0.9, bump=0.3, bump_scale=70)
    cap = mat("Cap", "#d5c8b2", 0.8, bump=0.3, bump_scale=40)
    box("ParBack", (14, 0.2, 0.5), (0, 4.6, 0.25), plaster)
    box("CapBack", (14.1, 0.3, 0.07), (0, 4.6, 0.535), cap, bevel=0.01)
    # the city beyond: pale stone blocks, as seen from any roof here
    rnd = random.Random(11)
    stones = [mat(f"City{i}", c, 0.95) for i, c in enumerate(("#e6dccb", "#dccfba", "#efe8db", "#d3c4ae"))]
    dark = mat("CityWin", "#6f7a84", 0.4)
    for i in range(150):
        y = rnd.uniform(28, 150)
        x = rnd.uniform(-1.0, 1.0) * y * 0.95
        w, d, h = rnd.uniform(5, 11), rnd.uniform(5, 10), rnd.uniform(4, 11)
        base = -12 + (y - 28) * 0.115
        box(f"B{i}", (w, d, h), (x, y, base + h / 2), rnd.choice(stones))
        for f in range(int(h // 3)):
            for k in range(3):
                box(f"W{i}_{f}_{k}", (w * 0.14, 0.1, 1.2), (x + (k - 1) * w * 0.28, y - d / 2 - 0.02, base + h - 1.8 - f * 3), dark)
        if rnd.random() < 0.5:
            cyl(f"T{i}", 0.6, 1.3, (x + w * 0.2, y, base + h + 0.65), stones[2], verts=16)
    c, lo, hi = pail("am-21", (-0.42, 0.05, 0), 1.3, rad(7))
    roller((0.5, -0.1, 0.0), rad(24), mat("Sleeve", "#201d1b", 0.45, bump=0.8, bump_scale=240), mat("Wire", "#c9ccd0", 0.25, metal=1.0), mat("Grip", "#d8a32c", 0.4, coat=0.3), wide=0.26)
    bg = sky(sc, "#2f78c4", "#c4dbea", 0.85)
    s = light("Sun", "SUN", (0, 0, 9), 4.4, "#ffe9c8", size=0.8)
    s.rotation_euler = (rad(52), 0, rad(-52))
    camera("Cam", (0.2, -1.95, 0.8), (0.16, 0.75, 0.4), lens=32)
    spots(sc, "roof", {"am-21": c})
    shot(sc, "roof")


# ------------------------------------------------------------ 5 · the five Luxses pails
def luxses():
    sc = fresh_scene("AM_Banner_Luxses")
    setup(sc, 220, "Khronos PBR Neutral", "None", 0.22)
    blue, gold = mat("Set", "#1c3566", 0.6, bump=0.03, bump_scale=200), mat("Gold", "#d7a548", 0.22, metal=1.0)
    stepm = mat("Step", "#274480", 0.45)
    # a seamless set: floor, a quarter curve, wall
    import bmesh
    me, bm = bpy.data.meshes.new("Cyc"), bmesh.new()
    prof = [(-4.0, 0.0)] + [(1.6 + 0.8 * math.sin(a), 0.8 - 0.8 * math.cos(a)) for a in [i / 24 * math.pi / 2 for i in range(25)]] + [(2.4, 5.0)]
    cols = [[bm.verts.new((x, y, z)) for y, z in prof] for x in (-6, 6)]
    for i in range(len(prof) - 1):
        bm.faces.new((cols[0][i], cols[1][i], cols[1][i + 1], cols[0][i + 1]))
    bm.to_mesh(me)
    for f in me.polygons:
        f.use_smooth = True
    me.materials.append(blue)
    sc.collection.objects.link(bpy.data.objects.new("Cyc", me))
    ring = tube("Arch", [(0.8 * math.cos(a), 1.5, 0.5 + 0.8 * math.sin(a)) for a in [i / 48 * math.pi * 2 for i in range(49)]], 0.011, gold)
    cyl("Dais", 0.34, 0.05, (0, -0.42, 0.025), stepm, bevel=0.008)
    cyl("DaisLine", 0.343, 0.006, (0, -0.42, 0.043), gold)
    cyl("Riser", 0.98, 0.16, (0, 0.8, 0.08), stepm, verts=160, bevel=0.008)
    cyl("RiserLine", 0.983, 0.006, (0, 0.8, 0.15), gold, verts=160)
    at = {"am-12": (-0.68, 0.5, 0.16, 0.98, 12), "am-26": (-0.33, 0.14, 0.16, 1.02, 6), "am-22": (0, -0.42, 0.05, 1.2, 0), "am-20": (0.33, 0.14, 0.16, 1.02, -6), "am-21": (0.68, 0.5, 0.16, 0.98, -12)}
    c = {k: pail(k, v[:3], v[3], rad(v[4]))[0] for k, v in at.items()}
    world(sc, "#ccd4e4", 0.4)
    light("Key", "AREA", (-1.9, -2.6, 3.0), 105, "#fffaf2", size=1.6, target=(0, 0, 0.35))
    light("FillL", "AREA", (2.6, -2.2, 1.5), 60, "#ffffff", size=1.8, target=(0, 0, 0.3))
    light("Back", "SPOT", (0, 0.9, 3.2), 150, "#cfe0ff", size=0.5, target=(0, 2.2, 1.0), spot=rad(95))
    light("RimR", "AREA", (1.7, 1.7, 1.5), 22, "#fff0d8", size=0.8, target=(0.2, 0, 0.4))
    light("RimL", "AREA", (-1.7, 1.7, 1.5), 22, "#fff0d8", size=0.8, target=(-0.2, 0, 0.4))
    camera("Cam", (0, -3.1, 0.66), (0, 0.2, 0.42), lens=55)
    spots(sc, "luxses", c)
    shot(sc, "luxses")


for w in WANT:
    {"living": living, "bedroom": living, "villa": villa, "putty": putty, "roof": roof, "luxses": luxses}[w]()
print("BANNERS DONE")
