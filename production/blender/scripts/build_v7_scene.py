"""Al Manar International - V7 "The Art of Color" product film scene.

Separate from the V5 scene (build_hero_scene.py / am_hero.blend is kept for recovery).
Builds a pail that follows the supplied reference's proportions and packaging composition
(tapered body, ribbed overhanging lid with tear tab, chrome bail handle, full-wrap glossy
printed label). The label art is production/packaging/label.html: company name in type only,
no third-party marks. The label image node is named LABEL_SLOT so artwork can be swapped.

Shots (24 fps, 240 frames), bound to cameras with timeline markers:
  A   1-63   closed product, slow orbit, label close-up          (CamA)
  B  64-99   lid separation and elevation                        (CamA)
  C 100-121  paint material reveal, top-down macro               (CamC)
  D 122-204  controlled tilt, Mantaflow viscous pour, spreading  (CamD)
  F 205-240  roller application, architectural colour reveal     (CamF)

The pour is a real Mantaflow liquid simulation (domain AM_FluidDomain); bake it with
bake_v7_fluid.py before rendering frames 150+.
Run: blender -b -P build_v7_scene.py   (saves scenes/am_v7.blend)
"""
import math
import os

import bmesh
import bpy
from mathutils import Vector

ROOT = r"D:/Al Manar/production/blender"
SCENE = "AM_V7"
LABEL = os.path.join(ROOT, "textures", "label_reference_original.png")   # original design, per user
CACHE = os.path.join(ROOT, "cache", "v7_fluid")
OUT = os.path.join(ROOT, "renders", "v7_seq", "v7_")

TILT = 52.0                 # degrees, final pour tilt
PIVOT_X = 0.151             # bottom edge the pail tips over
POUR_START, POUR_END = 150, 196


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


PAINT = srgb("#f2f0ea")        # silk white, matching the pack ("White 700 / Vinyl Silk")
PLASTIC = srgb("#f4f4f1")
STUDIO = srgb("#9fa3a1")
WALL = srgb("#776e63")           # raw cement plaster before painting (reads clearly against white paint)


# ------------------------------------------------------------------ helpers
def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def setp(p, name, v):
    if name in p.inputs:
        p.inputs[name].default_value = v


def mat(name, color, rough, metal=0.0, coat=0.0, sss=0.0, spec=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = principled(m)
    setp(p, "Base Color", (*color, 1))
    setp(p, "Roughness", rough)
    setp(p, "Metallic", metal)
    setp(p, "Coat Weight", coat)
    setp(p, "Coat Roughness", 0.04)
    setp(p, "Subsurface Weight", sss)
    setp(p, "Specular IOR Level", spec)
    return m


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def lathe(name, pts, steps=160, thick=0.0, smooth=True):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    prev = None
    rings = []
    for (r, z) in pts:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / steps), r * math.sin(2 * math.pi * i / steps), z)) for i in range(steps)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if smooth:
        for f in me.polygons:
            f.use_smooth = True
    if thick:
        s = ob.modifiers.new("Solidify", "SOLIDIFY")
        s.thickness = thick
        s.offset = -1
    return ob


def key(ob, path, frame, value, interp="BEZIER"):
    setattr(ob, path, value) if not isinstance(value, tuple) else None
    if isinstance(value, tuple):
        getattr(ob, path)[:] = value
    ob.keyframe_insert(path, frame=frame)
    if ob.animation_data and ob.animation_data.action:
        for fc in _fcurves(ob.animation_data.action):
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if int(kp.co[0]) == frame:
                        kp.interpolation = interp


def _fcurves(action):
    # Blender 4.4+ layered actions keep curves in channelbags
    if hasattr(action, "fcurves") and len(action.fcurves):
        return list(action.fcurves)
    out = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                out.extend(bag.fcurves)
    return out


def area(name, loc, rot, power, size, color=(1, 1, 1), size_y=None):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = power
    ld.color = color
    if size_y:
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = size, size_y
    else:
        ld.size = size
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    return ob


def aim(ob, target):
    c = ob.constraints.new("TRACK_TO")
    c.target = target
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"


def empty(name, loc):
    e = link(bpy.data.objects.new(name, None))
    e.location = loc
    e.empty_display_size = 0.05
    return e


def camera(name, lens=50, fstop=4.0):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36
    cd.clip_start = 0.01
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    ob = link(bpy.data.objects.new(name, cd))
    tgt = empty(name + "_Target", (0, 0, 0.2))
    aim(ob, tgt)
    cd.dof.focus_object = tgt
    return ob, tgt


# ------------------------------------------------------------------ scene
def build():
    old = bpy.data.scenes.get(SCENE)
    tmp = None
    if old:
        tmp = bpy.data.scenes.new("AM_TMP")          # a file must always keep one scene
        bpy.context.window.scene = tmp
        for ob in list(old.objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.scenes.remove(old)
    sc = bpy.data.scenes.new(SCENE)
    bpy.context.window.scene = sc
    if tmp:
        bpy.data.scenes.remove(tmp)
    sc.frame_start, sc.frame_end = 1, 240
    sc.render.fps = 24
    try:
        sc.render.engine = "BLENDER_EEVEE"
    except TypeError:
        sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.filepath = OUT
    ee = sc.eevee
    ee.taa_render_samples = 64
    for attr, v in (("use_raytracing", True), ("use_shadows", True), ("use_gtao", True)):
        if hasattr(ee, attr):
            setattr(ee, attr, v)
    if hasattr(ee, "ray_tracing_options"):
        ee.ray_tracing_options.resolution_scale = "2"
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    sc.view_settings.exposure = -0.35

    world = bpy.data.worlds.new("AM_V7_World")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*srgb("#c9ccc9"), 1)
    bg.inputs[1].default_value = 0.35
    sc.world = world

    # ---------------- studio cyclorama (light mineral, controlled gloss)
    m_studio = mat("V7_Studio", STUDIO, 0.32, spec=0.45)
    bpy.ops.mesh.primitive_plane_add(size=1)
    cyc = bpy.context.active_object
    bpy.context.scene.collection.objects.link(cyc) if cyc.name not in sc.collection.objects else None
    me = cyc.data
    bm = bmesh.new()
    prof = [(-3.0, 0.0)] + [(1.6 + 0.6 * math.sin(math.radians(a)), 0.6 - 0.6 * math.cos(math.radians(a))) for a in range(0, 91, 6)] + [(2.2, 2.5)]
    rows = []
    for (y, z) in prof:
        rows.append([bm.verts.new((x, y, z)) for x in (-3.0, 3.0)])
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
    bm.to_mesh(me)
    bm.free()
    cyc.name = "V7_Cyclorama"
    for f in me.polygons:
        f.use_smooth = True
    cyc.data.materials.append(m_studio)

    # ---------------- pail rig: pivot at the bottom edge it tips over
    rig = empty("V7_PailRig", (PIVOT_X, 0, 0))
    spin = empty("V7_PailSpin", (0, 0, 0))
    spin.parent = rig
    spin.location = (-PIVOT_X, 0, 0)

    m_plastic = mat("V7_Plastic", PLASTIC, 0.22, coat=0.25, sss=0.04)
    body_pts = [(0.0, 0.004), (0.138, 0.004), (0.147, 0.008), (0.150, 0.016), (0.151, 0.03)]
    for i in range(1, 14):
        z = 0.03 + (0.345 - 0.03) * i / 13
        body_pts.append((0.151 + (0.1665 - 0.151) * i / 13, z))
    body_pts += [(0.169, 0.349), (0.1745, 0.353), (0.1755, 0.362), (0.171, 0.366), (0.171, 0.379), (0.1765, 0.383), (0.1765, 0.391), (0.170, 0.395), (0.165, 0.395)]
    body = lathe("V7_PailBody", body_pts, thick=0.0028)
    body.data.materials.append(m_plastic)
    body.parent = spin
    sub = body.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = sub.render_levels = 1

    # label: tapered sleeve, u = 0.5 faces the camera (-Y)
    lme = bpy.data.meshes.new("V7_Label")
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    N, z0, z1 = 256, 0.030, 0.346
    rr = lambda z: 0.151 + (0.1665 - 0.151) * (z - 0.03) / (0.345 - 0.03) + 0.0009
    cols = []
    for i in range(N + 1):
        u = i / N
        th = -math.pi / 2 + (u - 0.5) * 2 * math.pi
        cols.append([bm.verts.new((rr(z) * math.cos(th), rr(z) * math.sin(th), z)) for z in (z0, z1)])
    for i in range(N):
        a, b = cols[i], cols[i + 1]
        f = bm.faces.new((a[0], b[0], b[1], a[1]))
        for loop, (uu, vv) in zip(f.loops, ((i / N, 0), ((i + 1) / N, 0), ((i + 1) / N, 1), (i / N, 1))):
            loop[uv].uv = (uu, vv)
    bm.to_mesh(lme)
    bm.free()
    label = link(bpy.data.objects.new("V7_Label", lme))
    for f in lme.polygons:
        f.use_smooth = True
    m_label = mat("V7_LabelPrint", (1, 1, 1), 0.3, coat=0.55, spec=0.5)
    nt = m_label.node_tree
    img = nt.nodes.new("ShaderNodeTexImage")
    img.name = img.label = "LABEL_SLOT"
    img.image = bpy.data.images.load(LABEL, check_existing=True)
    img.interpolation = "Cubic"
    nt.links.new(img.outputs["Color"], principled(m_label).inputs["Base Color"])
    label.data.materials.append(m_label)
    label.parent = spin

    # paint inside
    m_paint = mat("V7_Paint", PAINT, 0.07, coat=0.0, spec=0.6, sss=0.08)
    pn = m_paint.node_tree
    noise = pn.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7
    bump = pn.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    pn.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    pn.links.new(bump.outputs["Normal"], principled(m_paint).inputs["Normal"])
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=0.1685, fill_type="NGON", location=(0, 0, 0.369))
    paint = bpy.context.active_object
    paint.name = "V7_PaintSurface"
    paint.data.materials.append(m_paint)
    paint.parent = spin
    paint.location = (0, 0, 0.369)

    # lid: ribbed overhanging skirt, concentric deck, tear tab
    lid_pts = [(0.0, 0.415), (0.112, 0.415), (0.116, 0.421), (0.140, 0.421), (0.144, 0.427), (0.164, 0.427), (0.172, 0.424),
               (0.181, 0.420), (0.1845, 0.412), (0.1825, 0.405), (0.1845, 0.399), (0.1845, 0.372), (0.1825, 0.367), (0.1845, 0.362), (0.1845, 0.352), (0.180, 0.349)]
    lid = lathe("V7_Lid", lid_pts, thick=0.0026)
    lid.data.materials.append(m_plastic)
    lsub = lid.modifiers.new("Subsurf", "SUBSURF")
    lsub.levels = lsub.render_levels = 1
    lid_grp = empty("V7_LidGroup", (0, 0, 0))
    lid_grp.parent = spin
    lid.parent = lid_grp
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.1875, 0.381))
    tab = bpy.context.active_object
    tab.name = "V7_LidTab"
    tab.scale = (0.055, 0.008, 0.034)
    bv = tab.modifiers.new("Bevel", "BEVEL")
    bv.width, bv.segments = 0.003, 3
    tab.data.materials.append(m_plastic)
    tab.parent = lid_grp
    # skirt ribs: 72 small vertical ribs, built as real geometry
    rme = bpy.data.meshes.new("V7_LidRibs")
    bm = bmesh.new()
    for i in range(72):
        a = 2 * math.pi * i / 72
        g = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        for v in g:
            v.co.x *= 0.004; v.co.y *= 0.005; v.co.z *= 0.022
            x, y = v.co.x + 0.1857, v.co.y
            v.co.x, v.co.y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
            v.co.z += 0.386
    bm.to_mesh(rme)
    bm.free()
    rib = link(bpy.data.objects.new("V7_LidRibs", rme))
    rib.data.materials.append(m_plastic)
    rib.parent = lid_grp

    # handle ears + chrome bail
    m_chrome = mat("V7_Chrome", (0.9, 0.9, 0.9), 0.1, metal=1.0)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.176, 0, 0.343))
        ear = bpy.context.active_object
        ear.name = f"V7_Ear{'L' if sx < 0 else 'R'}"
        ear.scale = (0.014, 0.034, 0.03)
        b2 = ear.modifiers.new("Bevel", "BEVEL")
        b2.width, b2.segments = 0.006, 3
        ear.data.materials.append(m_plastic)
        ear.parent = spin
    cu = bpy.data.curves.new("V7_Bail", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0032
    cu.bevel_resolution = 4
    sp = cu.splines.new("POLY")
    pts = []
    for i in range(41):
        a = math.pi * i / 40
        pts.append((-0.188 * math.cos(a), 0, -0.21 * math.sin(a)))
    pts = [(-0.181, 0, 0.0)] + pts + [(0.181, 0, 0.0)]
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    bail = link(bpy.data.objects.new("V7_Bail", cu))
    bail.location = (0, 0, 0.345)
    bail.rotation_euler[0] = math.radians(62)   # hangs down behind the pail, clear of the body, as in the reference
    bail.data.materials.append(m_chrome)
    bail.parent = spin

    # ---------------- animation: product, lid, tilt
    sc.frame_set(1)
    key(spin, "rotation_euler", 1, (0, 0, math.radians(-16)))
    key(spin, "rotation_euler", 63, (0, 0, math.radians(0)))
    key(lid_grp, "location", 70, (0, 0, 0))
    key(lid_grp, "location", 76, (0, 0, 0.012))
    key(lid_grp, "rotation_euler", 76, (0, 0, 0))
    key(lid_grp, "location", 97, (0.16, 0.10, 0.24))
    key(lid_grp, "rotation_euler", 97, (math.radians(-24), math.radians(-18), math.radians(10)))
    lid_parts = [lid, tab, rib]
    for ob in lid_parts:
        ob.hide_render = False
        ob.keyframe_insert("hide_render", frame=99)
        ob.hide_render = True
        ob.keyframe_insert("hide_render", frame=100)
    key(rig, "rotation_euler", 126, (0, 0, 0))
    key(rig, "rotation_euler", 148, (0, math.radians(TILT), 0))
    key(rig, "rotation_euler", 240, (0, math.radians(TILT + 2), 0))

    # ---------------- Mantaflow viscous liquid
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.66, 0, 0.19))
    dom = bpy.context.active_object
    dom.name = "AM_FluidDomain"
    dom.scale = (1.0, 0.7, 0.38)
    bpy.ops.object.transform_apply(scale=True)
    fm = dom.modifiers.new("Fluid", "FLUID")
    fm.fluid_type = "DOMAIN"
    ds = fm.domain_settings
    ds.domain_type = "LIQUID"
    ds.resolution_max = 128
    ds.use_mesh = True
    ds.mesh_scale = 2
    ds.use_flip_particles = False
    ds.cache_directory = CACHE
    ds.cache_type = "ALL"
    ds.cache_frame_start, ds.cache_frame_end = POUR_START - 2, 240
    ds.use_collision_border_bottom = True
    for name, v in (("use_viscosity", True), ("viscosity_value", 0.022), ("surface_tension", 0.6)):
        if hasattr(ds, name):
            setattr(ds, name, v)
    dom.data.materials.append(m_paint)
    dom.display_type = "WIRE"
    # render the domain only while cached liquid exists; before that it would be its cube
    dom.hide_render = True
    dom.keyframe_insert("hide_render", frame=POUR_START - 2)
    dom.hide_render = False
    dom.keyframe_insert("hide_render", frame=POUR_START - 1)

    # inflow sits at the lip once the pail is tilted (TILT degrees around the pivot)
    t = math.radians(TILT)
    lx, lz = 0.1765 - PIVOT_X, 0.393
    lip = (PIVOT_X + lx * math.cos(t) + lz * math.sin(t), 0.0, -lx * math.sin(t) + lz * math.cos(t))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=(lip[0] + 0.010, 0, lip[2] - 0.006), segments=24, ring_count=12)
    inflow = bpy.context.active_object
    inflow.name = "AM_FluidInflow"
    inflow.scale = (0.8, 1.6, 0.8)
    ffm = inflow.modifiers.new("Fluid", "FLUID")
    ffm.fluid_type = "FLOW"
    fs = ffm.flow_settings
    fs.flow_type = "LIQUID"
    fs.flow_behavior = "INFLOW"
    fs.flow_source = "MESH"
    fs.use_initial_velocity = True
    fs.velocity_coord = (0.38, 0.0, -0.06)
    fs.use_plane_init = False
    fs.use_inflow = False
    fs.keyframe_insert("use_inflow", frame=POUR_START - 1)
    fs.use_inflow = True
    fs.keyframe_insert("use_inflow", frame=POUR_START)
    fs.keyframe_insert("use_inflow", frame=POUR_END)
    fs.use_inflow = False
    fs.keyframe_insert("use_inflow", frame=POUR_END + 1)
    inflow.hide_render = True
    inflow.display_type = "WIRE"
    # the pail itself deflects the liquid at the rim
    em = body.modifiers.new("FluidEffector", "FLUID")
    em.fluid_type = "EFFECTOR"
    em.effector_settings.effector_type = "COLLISION"
    em.effector_settings.use_effector = True

    # ---------------- architectural set: roller and wall (x = +5)
    SX = 5.0
    m_wall = bpy.data.materials.new("V7_WallReveal")
    m_wall.use_nodes = True
    wn = m_wall.node_tree
    pw = principled(m_wall)
    plaster = (*WALL, 1)
    tc = wn.nodes.new("ShaderNodeTexCoord")
    sep = wn.nodes.new("ShaderNodeSeparateXYZ")
    wn.links.new(tc.outputs["Object"], sep.inputs[0])
    rollz = wn.nodes.new("ShaderNodeValue")
    rollz.name = rollz.label = "ROLL_Z"
    reveal = wn.nodes.new("ShaderNodeValue")
    reveal.name = reveal.label = "REVEAL"
    edge = wn.nodes.new("ShaderNodeTexNoise")
    edge.inputs["Scale"].default_value = 6
    # stripe: |x| < 0.12 + reveal*2.0 (+ noise), z < roll_z + reveal*4
    absx = wn.nodes.new("ShaderNodeMath"); absx.operation = "ABSOLUTE"
    wn.links.new(sep.outputs["X"], absx.inputs[0])
    widen = wn.nodes.new("ShaderNodeMath"); widen.operation = "MULTIPLY_ADD"
    wn.links.new(reveal.outputs[0], widen.inputs[0]); widen.inputs[1].default_value = 2.2; widen.inputs[2].default_value = 0.115
    nadd = wn.nodes.new("ShaderNodeMath"); nadd.operation = "MULTIPLY_ADD"
    wn.links.new(edge.outputs["Fac"], nadd.inputs[0]); nadd.inputs[1].default_value = 0.06
    wn.links.new(widen.outputs[0], nadd.inputs[2])
    inx = wn.nodes.new("ShaderNodeMath"); inx.operation = "LESS_THAN"
    wn.links.new(absx.outputs[0], inx.inputs[0]); wn.links.new(nadd.outputs[0], inx.inputs[1])
    top = wn.nodes.new("ShaderNodeMath"); top.operation = "MULTIPLY_ADD"
    wn.links.new(reveal.outputs[0], top.inputs[0]); top.inputs[1].default_value = 4.0
    wn.links.new(rollz.outputs[0], top.inputs[2])
    inz = wn.nodes.new("ShaderNodeMath"); inz.operation = "LESS_THAN"
    wn.links.new(sep.outputs["Z"], inz.inputs[0]); wn.links.new(top.outputs[0], inz.inputs[1])
    mask = wn.nodes.new("ShaderNodeMath"); mask.operation = "MULTIPLY"
    wn.links.new(inx.outputs[0], mask.inputs[0]); wn.links.new(inz.outputs[0], mask.inputs[1])
    mixc = wn.nodes.new("ShaderNodeMix"); mixc.data_type = "RGBA"
    wn.links.new(mask.outputs[0], mixc.inputs["Factor"])
    mixc.inputs["A"].default_value = plaster
    mixc.inputs["B"].default_value = (*PAINT, 1)
    wn.links.new(mixc.outputs["Result"], pw.inputs["Base Color"])
    mixr = wn.nodes.new("ShaderNodeMapRange")
    wn.links.new(mask.outputs[0], mixr.inputs["Value"])
    mixr.inputs["To Min"].default_value = 0.85
    mixr.inputs["To Max"].default_value = 0.32
    wn.links.new(mixr.outputs["Result"], pw.inputs["Roughness"])
    stip = wn.nodes.new("ShaderNodeTexNoise"); stip.inputs["Scale"].default_value = 260
    wb = wn.nodes.new("ShaderNodeBump"); wb.inputs["Strength"].default_value = 0.05
    wn.links.new(stip.outputs["Fac"], wb.inputs["Height"])
    wn.links.new(wb.outputs["Normal"], pw.inputs["Normal"])

    bpy.ops.mesh.primitive_plane_add(size=1, location=(SX, 0.32, 1.1))
    wall = bpy.context.active_object
    wall.name = "V7_Wall"
    wall.scale = (3.2, 2.2, 1)
    wall.rotation_euler[0] = math.radians(90)
    bpy.ops.object.transform_apply(scale=True)
    wall.data.materials.append(m_wall)
    # wall shader object coords: x across, z up (plane rotated: local Y -> world Z). Use a coordinate empty.
    wall_tc_obj = empty("V7_WallCoords", (SX, 0.32, 0.0))
    tc.object = wall_tc_obj
    bpy.ops.mesh.primitive_plane_add(size=1, location=(SX, -1.2, 0.0005))
    floor2 = bpy.context.active_object
    floor2.name = "V7_SetFloor"
    floor2.scale = (4, 3.2, 1)
    m_oak = mat("V7_Floor", srgb("#b9b2a6"), 0.42, spec=0.4)
    floor2.data.materials.append(m_oak)
    # side return wall and plinth for an architectural read
    bpy.ops.mesh.primitive_cube_add(size=1, location=(SX - 1.55, -0.6, 1.1))
    ret = bpy.context.active_object
    ret.name = "V7_ReturnWall"
    ret.scale = (0.1, 1.8, 2.2)
    ret.data.materials.append(mat("V7_Plaster", srgb("#e8e6e0"), 0.85))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(SX + 0.85, 0.0, 0.18))
    plinth = bpy.context.active_object
    plinth.name = "V7_Plinth"
    plinth.scale = (0.5, 0.5, 0.36)
    pb = plinth.modifiers.new("Bevel", "BEVEL"); pb.width, pb.segments = 0.01, 3
    plinth.data.materials.append(mat("V7_Stone", srgb("#cfcbc2"), 0.6))

    # static copy of the closed pail on the plinth (no animation)
    for src in (body, label, lid, tab, rib, bail):
        cp = src.copy()
        cp.data = src.data
        cp.animation_data_clear()
        cp.parent = None
        sc.collection.objects.link(cp)
        cp.name = "V7_Static_" + src.name[3:]
        cp.matrix_world = src.matrix_world.copy() if src not in (lid, tab, rib) else src.matrix_world.copy()
        cp.location = cp.location + Vector((SX + 0.85, 0, 0.36))
        cp.hide_render = False
        for fm2 in [m for m in cp.modifiers if m.type == "FLUID"]:
            cp.modifiers.remove(fm2)

    # roller: sleeve + cage + handle
    m_sleeve = mat("V7_RollerSleeve", PAINT, 0.55, spec=0.4)
    sn = m_sleeve.node_tree
    fz = sn.nodes.new("ShaderNodeTexNoise"); fz.inputs["Scale"].default_value = 400
    fb = sn.nodes.new("ShaderNodeBump"); fb.inputs["Strength"].default_value = 0.6
    sn.links.new(fz.outputs["Fac"], fb.inputs["Height"]); sn.links.new(fb.outputs["Normal"], principled(m_sleeve).inputs["Normal"])
    roller = empty("V7_Roller", (SX, 0.32 - 0.04, 0.35))
    bpy.ops.mesh.primitive_cylinder_add(radius=0.038, depth=0.24, vertices=48, location=(0, 0, 0))
    sleeve = bpy.context.active_object
    sleeve.name = "V7_RollerSleeve"
    sleeve.rotation_euler[1] = math.radians(90)
    sleeve.data.materials.append(m_sleeve)
    for f in sleeve.data.polygons:
        f.use_smooth = True
    sleeve.parent = roller
    rc = bpy.data.curves.new("V7_RollerCage", "CURVE")
    rc.dimensions = "3D"; rc.bevel_depth = 0.0045
    s2 = rc.splines.new("POLY")
    cage = [(0.13, 0, 0), (0.135, -0.03, -0.05), (0.03, -0.09, -0.16), (0.0, -0.1, -0.2)]
    s2.points.add(len(cage) - 1)
    for p, c in zip(s2.points, cage):
        p.co = (*c, 1)
    cob = link(bpy.data.objects.new("V7_RollerCage", rc))
    cob.data.materials.append(m_chrome)
    cob.parent = roller
    bpy.ops.mesh.primitive_cylinder_add(radius=0.017, depth=0.26, vertices=32, location=(0.0, -0.13, -0.32))
    handle = bpy.context.active_object
    handle.name = "V7_RollerHandle"
    handle.rotation_euler[0] = math.radians(-18)
    handle.data.materials.append(mat("V7_HandleOrange", srgb("#e2601c"), 0.35, coat=0.3))
    handle.parent = roller
    key(roller, "location", 205, (SX, 0.32 - 0.04, 0.32))
    key(roller, "location", 226, (SX, 0.32 - 0.04, 1.42))
    key(roller, "location", 233, (SX + 0.04, 0.32 - 0.20, 2.6))
    # drive ROLL_Z from the roller height (wall coords origin at floor)
    drv = rollz.outputs[0].driver_add("default_value").driver
    drv.type = "SCRIPTED"
    var = drv.variables.new()
    var.name = "z"
    var.targets[0].id = roller
    var.targets[0].data_path = "location.z"
    drv.expression = "z + 0.02"
    rv = reveal.outputs[0]
    rv.default_value = 0.0
    rv.keyframe_insert("default_value", frame=226)
    rv.default_value = 1.0
    rv.keyframe_insert("default_value", frame=240)

    # ---------------- lights
    area("V7_Key", (-0.9, -1.1, 1.3), (52, 0, -38), 65, 1.4)
    area("V7_Fill", (1.2, -1.2, 0.6), (75, 0, 45), 22, 1.6)
    area("V7_Rim", (0.4, 1.0, 1.0), (-55, 0, 180), 40, 0.8)
    area("V7_Top", (0.2, -0.1, 1.7), (0, 0, 0), 18, 1.2)
    area("V7_Backdrop", (0.0, 1.4, 0.4), (-100, 0, 0), 12, 3.0, size_y=1.0)
    area("V7_SetWindow", (SX - 1.3, -1.4, 2.0), (55, 0, -55), 320, 1.2, color=(1.0, 0.95, 0.86), size_y=1.8)
    area("V7_SetFill", (SX + 1.4, -2.4, 1.2), (70, 0, 40), 70, 2.0)

    # sunlight through a window onto the painted wall (spot + mullion occluder, off camera)
    spd = bpy.data.lights.new("V7_SetSun", "SPOT")
    spd.energy, spd.spot_size, spd.shadow_soft_size, spd.color = 1300, math.radians(50), 0.02, (1.0, 0.93, 0.8)
    spot = link(bpy.data.objects.new("V7_SetSun", spd))
    spot.location = (SX - 2.6, -2.2, 3.0)
    aim(spot, empty("V7_SunTarget", (SX + 0.2, 0.32, 0.9)))
    m_frame = mat("V7_WindowFrame", (0.05, 0.05, 0.05), 0.8)
    for (cx, cz, wx, wz) in ((0, 0, 0.05, 1.6), (-0.6, 0, 0.05, 1.6), (0.6, 0, 0.05, 1.6), (0, 0.8, 1.25, 0.05), (0, -0.8, 1.25, 0.05), (0, 0.15, 1.25, 0.04)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(SX - 1.55 + cx * 0.55, -1.15 + cx * 0.55, 2.05 + cz))
        bar = bpy.context.active_object
        bar.name = "V7_WindowBar"
        bar.scale = (wx, 0.05, wz)
        bar.rotation_euler[2] = math.radians(-45)
        bar.data.materials.append(m_frame)
        bar.visible_camera = False

    # ---------------- cameras + cuts
    camA, tA = camera("V7_CamA", 50, 7.0)
    shots = [  # frame, cam loc, target, lens
        (1, (-0.50, -0.88, 0.36), (0.02, -0.08, 0.23), 50),
        (40, (0.05, -1.10, 0.32), (0.0, -0.14, 0.22), 50),
        (63, (0.12, -0.60, 0.27), (0.02, -0.16, 0.22), 66),
        (70, (0.18, -0.68, 0.50), (0.0, 0, 0.32), 55),
        (99, (0.30, -0.74, 0.82), (0.06, 0.02, 0.36), 44),
    ]
    for f, loc, tg, lens in shots:
        key(camA, "location", f, loc)
        key(tA, "location", f, tg)
        camA.data.lens = lens
        camA.data.keyframe_insert("lens", frame=f)
    camC, tC = camera("V7_CamC", 60, 5.6)
    camC.data.lens = 70
    key(camC, "location", 100, (0.28, -0.40, 0.60))
    key(tC, "location", 100, (0.02, -0.02, 0.37))
    key(camC, "location", 121, (0.10, -0.36, 0.56))
    key(tC, "location", 121, (0.0, 0.0, 0.37))
    camD, tD = camera("V7_CamD", 42, 4.0)
    key(camD, "location", 122, (0.30, -1.35, 0.44))
    key(tD, "location", 122, (0.20, 0, 0.21))
    key(camD, "location", 150, (0.46, -1.05, 0.30))
    key(tD, "location", 150, (0.38, 0, 0.13))
    key(camD, "location", 176, (0.70, -0.78, 0.22))
    key(tD, "location", 176, (0.55, 0, 0.06))
    key(camD, "location", 204, (0.88, -0.66, 0.40))
    key(tD, "location", 204, (0.66, 0, 0.02))
    camF, tF = camera("V7_CamF", 45, 4.0)
    key(camF, "location", 205, (SX + 0.42, -0.62, 0.62))
    key(tF, "location", 205, (SX, 0.3, 0.45))
    key(camF, "location", 226, (SX + 0.36, -0.80, 1.25))
    key(tF, "location", 226, (SX, 0.3, 1.2))
    key(camF, "location", 240, (SX + 0.62, -2.0, 0.92))
    key(tF, "location", 240, (SX + 0.72, 0.3, 0.66))

    for f, cam in ((1, camA), (100, camC), (122, camD), (205, camF)):
        mk = sc.timeline_markers.new(cam.name, frame=f)
        mk.camera = cam
    sc.camera = camA
    sc.frame_set(1)

    os.makedirs(os.path.join(ROOT, "scenes"), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_v7.blend"))
    print("built", SCENE)


build()
