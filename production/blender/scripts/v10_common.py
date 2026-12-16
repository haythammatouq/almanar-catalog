"""Shared helpers for the V10 web scenes (room and office). Blender 5.x, Z up, metres.

Everything is procedural: no downloaded assets, no generation services.
"""
import math
import os

import bmesh
import bpy
from mathutils import Vector

ROOT = r"D:/Al Manar/production/blender"
RENDERS = os.path.join(ROOT, "renders", "v10")
os.makedirs(RENDERS, exist_ok=True)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def fresh_scene(name):
    for s in list(bpy.data.scenes):
        if s.name == name:
            bpy.data.scenes.remove(s)
    sc = bpy.data.scenes.new(name)
    bpy.context.window.scene = sc
    for s in list(bpy.data.scenes):
        if s != sc:
            bpy.data.scenes.remove(s)
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.curves, bpy.data.images):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)
    return sc


def cycles(sc, w, h, samples):
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for t in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = t
            break
        except TypeError:
            continue
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Base Contrast"
    except TypeError:
        pass


def bsdf(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def setp(p, name, v):
    if name in p.inputs:
        p.inputs[name].default_value = v


def mat(name, color, rough=0.5, metal=0.0, coat=0.0, spec=0.5, bump=0.0, bump_scale=60.0, sheen=0.0):
    """Principled material; optional fine noise bump (plaster, fabric, stone)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = bsdf(m)
    setp(p, "Base Color", (*(srgb(color) if isinstance(color, str) else color), 1))
    setp(p, "Roughness", rough)
    setp(p, "Metallic", metal)
    setp(p, "Coat Weight", coat)
    setp(p, "Coat Roughness", 0.05)
    setp(p, "Specular IOR Level", spec)
    setp(p, "Sheen Weight", sheen)
    if bump:
        nt = m.node_tree
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 8
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.002
        nt.links.new(noise.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def emit(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*(srgb(color) if isinstance(color, str) else color), 1)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], out.inputs["Surface"])
    return m


def wood(name, base="#a8794f", dark="#7a5232", plank_w=1.4, plank_h=0.19, rough=0.42, seams=True, grain_k=0.0, spec=0.5):
    """Planks from the brick texture (per-plank tone); grain_k > 0 adds distorted wave grain."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = bsdf(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Color1"].default_value = (*srgb(base), 1)
    brick.inputs["Color2"].default_value = (*srgb(dark), 1)
    brick.inputs["Mortar"].default_value = (*srgb("#5a3d26"), 1)
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.0015 if seams else 0.0
    brick.inputs["Brick Width"].default_value = plank_w
    brick.inputs["Row Height"].default_value = plank_h
    brick.offset = 0.37
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1, 18, 1)
    grain = nt.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 3.0
    grain.inputs["Detail"].default_value = 10
    grain.inputs["Distortion"].default_value = 0.6
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.35
    nt.links.new(tc.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], grain.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], mix.inputs[6])
    nt.links.new(grain.outputs["Color"], mix.inputs[7])
    out_col = mix.outputs[2]
    if grain_k:
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = "Y"
        wave.inputs["Scale"].default_value = 26.0
        wave.inputs["Distortion"].default_value = 6.0
        wave.inputs["Detail"].default_value = 3.0
        wave.inputs["Detail Scale"].default_value = 1.2
        gmap = nt.nodes.new("ShaderNodeMapping")
        gmap.inputs["Scale"].default_value = (0.12, 1.0, 1.0)   # long streaks along the plank
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.35
        ramp.color_ramp.elements[0].color = (*srgb(dark), 1)
        ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
        nt.links.new(tc.outputs["Object"], gmap.inputs["Vector"])
        nt.links.new(gmap.outputs["Vector"], wave.inputs["Vector"])
        nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
        g = nt.nodes.new("ShaderNodeMix")
        g.data_type = "RGBA"
        g.blend_type = "MULTIPLY"
        g.inputs["Factor"].default_value = grain_k
        nt.links.new(out_col, g.inputs[6])
        nt.links.new(ramp.outputs["Color"], g.inputs[7])
        out_col = g.outputs[2]
    nt.links.new(out_col, p.inputs["Base Color"])
    setp(p, "Roughness", rough)
    setp(p, "Specular IOR Level", spec)
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.08
    nt.links.new(brick.outputs["Fac"], b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def image_mat(name, img, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], bsdf(m).inputs["Base Color"])
    setp(bsdf(m), "Roughness", rough)
    return m


def link(ob, sc=None):
    (sc or bpy.context.scene).collection.objects.link(ob)
    return ob


def box(name, size, loc, m=None, bevel=0.0, segs=3, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.rotation_euler = rot
    link(ob)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segs
        mod.limit_method = "NONE"
        for f in me.polygons:
            f.use_smooth = True
        ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    if m:
        me.materials.append(m)
    return ob


def cyl(name, r, h, loc, m=None, verts=96, r2=None, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    link(ob)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
        ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    if m:
        me.materials.append(m)
    return ob


def sphere(name, r, loc, m=None, scale=(1, 1, 1)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.scale = scale
    link(ob)
    if m:
        me.materials.append(m)
    return ob


def lathe(name, prof, loc, m=None, steps=96):
    """Revolve (radius, z) points around Z: vases, bowls, lamp shades."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for i in range(steps):
        a = 2 * math.pi * i / steps
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in prof])
    for i in range(steps):
        a, b = rings[i], rings[(i + 1) % steps]
        for j in range(len(prof) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    link(ob)
    if m:
        me.materials.append(m)
    return ob


def tube(name, pts, radius, m=None, res=12):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    sp.resolution_u = res
    ob = bpy.data.objects.new(name, cu)
    link(ob)
    if m:
        cu.materials.append(m)
    return ob


def branch(name, base, height, lean, m_stem, m_leaf, seed=1, leaves=14):
    """A sculptural olive-like branch: a bent stem with small elongated leaves."""
    import random
    rnd = random.Random(seed)
    bx, by, bz = base
    pts = []
    for i in range(6):
        t = i / 5
        pts.append((bx + lean[0] * t * t, by + lean[1] * t * t, bz + height * t))
    tube(name + "_stem", pts, 0.0045, m_stem)
    for k in range(leaves):
        t = 0.25 + 0.75 * rnd.random()
        x = bx + lean[0] * t * t + rnd.uniform(-0.03, 0.03)
        y = by + lean[1] * t * t + rnd.uniform(-0.03, 0.03)
        z = bz + height * t
        leaf = sphere(f"{name}_leaf{k}", 0.03, (x, y, z), m_leaf, scale=(0.32, 1.0, 0.07))
        leaf.rotation_euler = (rnd.uniform(-0.9, 0.9), rnd.uniform(-0.6, 0.6), rnd.uniform(0, math.pi))
    return pts[-1]


def look_at(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def camera(name, loc, target, lens, sensor=36.0, dof_target=None, fstop=None):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = sensor
    cd.sensor_fit = "HORIZONTAL"
    cam = bpy.data.objects.new(name, cd)
    cam.location = loc
    link(cam)
    look_at(cam, target)
    if dof_target is not None:
        cd.dof.use_dof = True
        cd.dof.focus_distance = (Vector(dof_target) - Vector(loc)).length
        cd.dof.aperture_fstop = fstop or 2.0
    bpy.context.scene.camera = cam
    return cam


def light(name, kind, loc, energy, color="#ffffff", size=0.5, rot=None, target=None, size_y=None, spot=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = srgb(color)
    if kind == "AREA":
        ld.shape = "RECTANGLE" if size_y else "SQUARE"
        ld.size = size
        if size_y:
            ld.size_y = size_y
    elif kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = size
        if kind == "SPOT" and spot:
            ld.spot_size = spot
            ld.spot_blend = 0.6
    elif kind == "SUN":
        ld.angle = math.radians(size)
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    link(ob)
    if rot:
        ob.rotation_euler = rot
    if target:
        look_at(ob, target)
    return ob


def world(sc, color, strength):
    w = bpy.data.worlds.new(sc.name + "_World")
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*srgb(color), 1)
    bg.inputs[1].default_value = strength
    sc.world = w
    return w


def render(sc, path):
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)


def mask_pass(sc, keep, path, samples=24):
    """Re-render with every surface black except `keep` (white): an anti-aliased matte of
    `keep` as seen by the camera, occluded by whatever stands in front of it."""
    black = emit("MASK_black", "#000000", 0.0)
    white = emit("MASK_white", "#ffffff", 1.0)
    saved_world = sc.world
    world(sc, "#000000", 0.0)
    for ob in sc.objects:
        if ob.type in ("MESH", "CURVE"):
            m = white if ob.name in keep else black
            if ob.type == "MESH":
                ob.data.materials.clear()
                ob.data.materials.append(m)
            else:
                ob.data.materials.clear()
                ob.data.materials.append(m)
            ob.visible_shadow = False
        if ob.type == "LIGHT":
            ob.hide_render = True
    cam = sc.camera.data
    dof = cam.dof.use_dof
    cam.dof.use_dof = dof   # keep the same depth of field so edges match the beauty pass
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.color_mode = "BW"
    render(sc, path)
    sc.world = saved_world
