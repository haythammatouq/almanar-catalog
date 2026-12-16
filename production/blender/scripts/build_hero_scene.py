"""Al Manar International - hero cinematic scene builder.

Builds a NEUTRAL, UNBRANDED paint pail (geometry loosely referenced from the
client-supplied, unverified reference image) plus studio lighting, camera rig,
lid-opening, tilt, artistic paint pour and painted-surface ending.

Re-runnable: deletes and rebuilds the scene "AM_Hero". Run inside Blender
(MCP or `blender -b -P build_hero_scene.py`).

Timeline (24 fps, frames 1-240) maps to the website storyboard; see
CINEMATIC_STORYBOARD.md.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Vector

ROOT = r"D:/Al Manar/production/blender"
SCENE_NAME = "AM_Hero"
FRAMES = 240
LABEL_SLOT_PATH = os.path.join(ROOT, "textures", "label_slot_neutral.png")

# Provisional palette (see al-manar-web/src/styles/tokens.css)
INK = (0.012, 0.022, 0.032)
PAINT = (0.74, 0.69, 0.58)          # ivory silk paint (visualisation only)
PLASTIC_WHITE = (0.78, 0.78, 0.76)
SLEEVE = (0.62, 0.60, 0.56)          # limestone sleeve
COBALT = (0.035, 0.09, 0.32)


# ----------------------------------------------------------------- helpers
def lin(c):
    return (*c, 1.0)


def new_scene():
    old = bpy.data.scenes.get(SCENE_NAME)
    if old:
        for ob in list(old.objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.scenes.remove(old)
    sc = bpy.data.scenes.new(SCENE_NAME)
    bpy.context.window.scene = sc
    return sc


def link(ob, sc):
    sc.collection.objects.link(ob)
    return ob


def principled(mat):
    return next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def set_in(node, names, value):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return


def make_mat(name, color, rough, metal=0.0, coat=0.0, spec=0.5, sss=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    p = principled(mat)
    set_in(p, ["Base Color"], lin(color))
    set_in(p, ["Roughness"], rough)
    set_in(p, ["Metallic"], metal)
    set_in(p, ["Coat Weight", "Coat"], coat)
    set_in(p, ["Coat Roughness"], 0.05)
    set_in(p, ["Specular IOR Level", "Specular"], spec)
    set_in(p, ["Subsurface Weight", "Subsurface"], sss)
    return mat


def profile_mesh(name, pts, steps=128):
    """Lathe profile (r, z) around Z using a screw modifier (applied)."""
    me = bpy.data.meshes.new(name)
    verts = [(r, 0.0, z) for r, z in pts]
    edges = [(i, i + 1) for i in range(len(verts) - 1)]
    me.from_pydata(verts, edges, [])
    ob = bpy.data.objects.new(name, me)
    return ob


def add_screw(ob, steps=128):
    m = ob.modifiers.new("Lathe", "SCREW")
    m.steps = steps
    m.render_steps = steps
    m.use_merge_vertices = True
    m.use_normal_calculate = True
    m.use_smooth_shade = True
    return m


def smooth_mods(ob, thick=None, subd=1):
    if thick:
        s = ob.modifiers.new("Wall", "SOLIDIFY")
        s.thickness = thick
        s.offset = -1
        s.use_even_offset = True
    if subd:
        m = ob.modifiers.new("Subd", "SUBSURF")
        m.levels = subd
        m.render_levels = subd


def make_label_texture():
    """Neutral sleeve texture: limestone field, cobalt pinstripes, a blank
    front panel reserved for future approved artwork. NO text, NO marks."""
    w, h = 2048, 512
    img = np.zeros((h, w, 4), dtype=np.float32)
    img[..., 0], img[..., 1], img[..., 2], img[..., 3] = (*SLEEVE, 1.0)
    rng = np.random.default_rng(1995)
    grain = rng.normal(0, 0.012, (h, w)).astype(np.float32)
    for c in range(3):
        img[..., c] += grain
    # front panel (u 0.62-0.88 faces camera after rotation) slightly lighter
    x0, x1 = int(w * 0.18), int(w * 0.32)
    img[40:h - 40, x0:x1, :3] += 0.05
    for y in (24, 28, h - 29, h - 25):
        img[y:y + 2, :, 0] = COBALT[0]
        img[y:y + 2, :, 1] = COBALT[1]
        img[y:y + 2, :, 2] = COBALT[2]
    img = np.clip(img, 0, 1)
    os.makedirs(os.path.dirname(LABEL_SLOT_PATH), exist_ok=True)
    im = bpy.data.images.get("LABEL_SLOT") or bpy.data.images.new("LABEL_SLOT", w, h, alpha=True)
    im.scale(w, h)
    im.pixels.foreach_set(img.ravel())
    im.filepath_raw = LABEL_SLOT_PATH
    im.file_format = "PNG"
    im.save()
    return im


def label_material(img):
    mat = bpy.data.materials.get("AM_LabelSlot") or bpy.data.materials.new("AM_LabelSlot")
    mat.use_nodes = True
    nt = mat.node_tree
    p = principled(mat)
    tex = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None) or nt.nodes.new("ShaderNodeTexImage")
    tex.name = "LABEL_SLOT"  # replace this image with approved artwork later
    tex.label = "LABEL_SLOT (replace with approved artwork)"
    tex.image = img
    nt.links.new(tex.outputs["Color"], p.inputs["Base Color"])
    set_in(p, ["Roughness"], 0.38)
    set_in(p, ["Coat Weight", "Coat"], 0.35)
    set_in(p, ["Coat Roughness"], 0.12)
    return mat


def key(ob, path, frame, value, index=-1):
    if index >= 0:
        getattr(ob, path)[index] = value
        ob.keyframe_insert(path, index=index, frame=frame)
    else:
        setattr(ob, path, value)
        ob.keyframe_insert(path, frame=frame)


def ease_all(ob):
    ad = ob.animation_data
    if not ad or not ad.action:
        return
    try:
        curves = ad.action.fcurves
    except AttributeError:  # Blender 5 layered actions
        curves = [fc for layer in ad.action.layers for strip in layer.strips
                  for bag in strip.channelbags for fc in bag.fcurves]
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.easing = "AUTO"
            kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"


# ----------------------------------------------------------------- build
def build():
    sc = new_scene()
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.fps = 24
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.resolution_percentage = 100
    sc.unit_settings.system = "METRIC"

    # Render engine: EEVEE (read valid ids instead of hardcoding)
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    for cand in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        if cand in engines:
            try:
                sc.render.engine = cand
                break
            except TypeError:
                pass
    ee = sc.eevee
    for attr, val in (("taa_render_samples", 64), ("use_raytracing", True),
                      ("use_shadows", True), ("use_gtao", True)):
        if hasattr(ee, attr):
            try:
                setattr(ee, attr, val)
            except Exception:
                pass
    vs = sc.view_settings
    vs.exposure = -0.35
    try:
        vs.view_transform = "AgX"
        vs.look = "AgX - Medium High Contrast"
    except TypeError:
        pass

    # World: controlled studio darkness
    world = bpy.data.worlds.get("AM_Studio") or bpy.data.worlds.new("AM_Studio")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.006, 0.010, 0.016, 1)
    bg.inputs[1].default_value = 1.0
    sc.world = world

    # Materials
    m_plastic = make_mat("AM_PailPlastic", PLASTIC_WHITE, 0.24, coat=0.2, sss=0.03)
    m_lid = make_mat("AM_LidPlastic", (0.84, 0.84, 0.82), 0.2, coat=0.25, sss=0.03)
    m_metal = make_mat("AM_HandleSteel", (0.72, 0.72, 0.74), 0.22, metal=1.0)
    m_paint = make_mat("AM_PaintIvory", PAINT, 0.07, coat=0.6, spec=0.6, sss=0.08)
    m_floor = make_mat("AM_FloorLacquer", (0.008, 0.012, 0.018), 0.5, coat=0.0, spec=0.3)
    m_label = label_material(make_label_texture())

    # Rig: pivot at front-bottom (+X) edge so the tilt pours toward +X
    rig = link(bpy.data.objects.new("AM_BucketRig", None), sc)
    rig.empty_display_size = 0.05
    rig.location = (0.137, 0, 0)
    spin = link(bpy.data.objects.new("AM_BucketSpin", None), sc)
    spin.parent = rig
    spin.location = (-0.137, 0, 0)

    def child(ob):
        link(ob, sc)
        ob.parent = spin
        return ob

    # Pail body (outer profile, lathed, solidified inward)
    body_pts = [(0.0, 0.004), (0.124, 0.004), (0.131, 0.0), (0.136, 0.006), (0.137, 0.016),
                (0.149, 0.262), (0.153, 0.265), (0.153, 0.274), (0.150, 0.277), (0.151, 0.288),
                (0.155, 0.291), (0.155, 0.300), (0.152, 0.303), (0.153, 0.316), (0.158, 0.319),
                (0.158, 0.325), (0.151, 0.327)]
    body = child(profile_mesh("AM_PailBody", body_pts))
    add_screw(body)
    smooth_mods(body, thick=0.0028, subd=1)
    body.data.materials.append(m_plastic)

    # Label sleeve slot (UV-mapped tapered cylinder just outside the wall)
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=1, depth=1, end_fill_type="NOTHING")
    sl = bpy.context.active_object
    bpy.context.collection.objects.unlink(sl)
    sl.name = "AM_LabelSleeve"
    z0, z1 = 0.030, 0.252
    r0 = 0.137 + (0.149 - 0.137) * (z0 - 0.016) / (0.262 - 0.016) + 0.0009
    r1 = 0.137 + (0.149 - 0.137) * (z1 - 0.016) / (0.262 - 0.016) + 0.0009
    for v in sl.data.vertices:
        top = v.co.z > 0
        r = r1 if top else r0
        ang = math.atan2(v.co.y, v.co.x)
        v.co = Vector((r * math.cos(ang), r * math.sin(ang), z1 if top else z0))
    for poly in sl.data.polygons:
        poly.use_smooth = True
    child(sl)
    sl.data.materials.append(m_label)
    sl.rotation_euler[2] = math.radians(-60)  # front panel faces camera

    # Interior paint surface (meniscus disk)
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=0.1475, fill_type="NGON")
    pin = bpy.context.active_object
    bpy.context.collection.objects.unlink(pin)
    pin.name = "AM_PaintInside"
    pin.location.z = 0.284
    child(pin)
    pin.data.materials.append(m_paint)

    # Handle ears + wire handle (resting swung back)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.011, depth=0.012)
        ear = bpy.context.active_object
        bpy.context.collection.objects.unlink(ear)
        ear.name = f"AM_HandleEar_{'L' if sx < 0 else 'R'}"
        ear.rotation_euler[1] = math.radians(90)
        ear.location = (sx * 0.158, 0, 0.283)
        child(ear)
        ear.data.materials.append(m_plastic)
        bev = ear.modifiers.new("Bevel", "BEVEL")
        bev.width, bev.segments = 0.002, 3
    cu = bpy.data.curves.new("AM_HandleWire", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0026
    cu.bevel_resolution = 6
    sp = cu.splines.new("POLY")
    n = 48
    sp.points.add(n - 1)
    for i in range(n):
        a = math.pi * i / (n - 1)
        x = -0.166 * math.cos(a)
        lift = 0.19 * math.sin(a)
        sp.points[i].co = (x, 0, lift, 1)
    handle = child(bpy.data.objects.new("AM_Handle", cu))
    handle.location = (0, 0, 0.283)
    handle.rotation_euler[0] = math.radians(-112)  # swung back, resting on the wall
    handle.data.materials.append(m_metal)

    # Lid (separate object for opening/exploded view)
    lid_pts = [(0.0, 0.338), (0.110, 0.338), (0.116, 0.341), (0.121, 0.346), (0.136, 0.346),
               (0.140, 0.341), (0.148, 0.339), (0.161, 0.337), (0.165, 0.332), (0.165, 0.306),
               (0.162, 0.302), (0.158, 0.303)]
    lid = link(profile_mesh("AM_Lid", lid_pts), sc)
    add_screw(lid)
    smooth_mods(lid, thick=0.0025, subd=1)
    lid.data.materials.append(m_lid)
    lid.parent = spin
    # pull tab
    bpy.ops.mesh.primitive_cube_add(size=1)
    tab = bpy.context.active_object
    bpy.context.collection.objects.unlink(tab)
    tab.name = "AM_LidTab"
    tab.scale = (0.012, 0.034, 0.016)
    tab.location = (0.170, 0, 0.322)
    link(tab, sc)
    tab.parent = lid
    tab.data.materials.append(m_lid)
    b = tab.modifiers.new("Bevel", "BEVEL")
    b.width, b.segments = 0.004, 4

    # Floor / painted surface stage
    bpy.ops.mesh.primitive_plane_add(size=12)
    floor = bpy.context.active_object
    bpy.context.collection.objects.unlink(floor)
    floor.name = "AM_Floor"
    link(floor, sc)
    floor.data.materials.append(m_floor)

    # Pour stream (artistic authored liquid; see BLENDER_PRODUCTION_GUIDE.md)
    scu = bpy.data.curves.new("AM_PourStream", "CURVE")
    scu.dimensions = "3D"
    scu.bevel_depth = 0.010
    scu.bevel_resolution = 8
    scu.resolution_u = 24
    sps = scu.splines.new("BEZIER")
    sps.bezier_points.add(2)
    stream = link(bpy.data.objects.new("AM_PourStream", scu), sc)
    stream.data.materials.append(m_paint)
    # taper: fuller at the lip, thinning while it falls, flaring at contact
    tcu = bpy.data.curves.new("AM_StreamTaper", "CURVE")
    tsp = tcu.splines.new("BEZIER")
    tsp.bezier_points.add(3)
    for i, (x, y) in enumerate([(0, 1.25), (0.35, 0.85), (0.85, 0.7), (1.0, 1.4)]):
        bp = tsp.bezier_points[i]
        bp.co = (x, y, 0)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    taper = link(bpy.data.objects.new("AM_StreamTaper", tcu), sc)
    taper.hide_render = taper.hide_viewport = True
    scu.taper_object = taper
    wob = bpy.data.textures.get("AM_LiquidNoise") or bpy.data.textures.new("AM_LiquidNoise", "CLOUDS")
    wob.noise_scale = 0.06
    d = stream.modifiers.new("Wobble", "DISPLACE")
    if d:  # curves may not accept displace in this Blender version
        d.texture = wob
        d.strength = 0.0025
        d.texture_coords = "GLOBAL"

    # Pool on the surface
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1)
    pool = bpy.context.active_object
    bpy.context.collection.objects.unlink(pool)
    pool.name = "AM_PaintPool"
    link(pool, sc)
    pool.data.materials.append(m_paint)
    pm = pool.modifiers.new("Subd", "SUBSURF")
    pm.levels = pm.render_levels = 1
    for poly in pool.data.polygons:
        poly.use_smooth = True

    # Lights
    def area(name, loc, rot, power, size, color=(1, 0.97, 0.93)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = power, size, color
        ld.shape = "RECTANGLE"
        ld.size_y = size * 0.45
        ob = link(bpy.data.objects.new(name, ld), sc)
        ob.location = loc
        ob.rotation_euler = [math.radians(a) for a in rot]
        return ob

    key_l = area("AM_Key", (-0.9, -0.9, 1.1), (55, 0, -45), 110, 1.0)
    rim_l = area("AM_RimR", (0.75, 0.55, 0.55), (75, 0, 125), 70, 0.5, (0.85, 0.9, 1.0))
    rim2 = area("AM_RimL", (-0.75, 0.6, 0.5), (75, 0, -125), 45, 0.5, (0.85, 0.9, 1.0))
    top_l = area("AM_TopSoft", (0.3, 0, 1.6), (0, 0, 0), 35, 1.2)

    # Camera
    cam_data = bpy.data.cameras.new("AM_Camera")
    cam = link(bpy.data.objects.new("AM_Camera", cam_data), sc)
    sc.camera = cam
    target = link(bpy.data.objects.new("AM_CamTarget", None), sc)
    tr = cam.constraints.new("TRACK_TO")
    tr.target = target
    tr.track_axis = "TRACK_NEGATIVE_Z"
    tr.up_axis = "UP_Y"
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = 4.0

    # ------------------------------------------------------------ animation
    # Camera path: (frame, cam location, target location, lens)
    shots = [
        (1,   (0.10, -1.30, 0.22), (0.0, 0, 0.17), 55),
        (40,  (0.05, -1.05, 0.20), (0.0, 0, 0.17), 55),
        (70,  (0.28, -0.78, 0.36), (0.0, 0, 0.24), 55),
        (100, (0.18, -0.62, 0.62), (0.0, 0, 0.34), 50),
        (122, (0.04, -0.30, 0.78), (0.0, 0, 0.27), 45),
        (140, (0.34, -1.20, 0.36), (0.30, 0, 0.15), 45),
        (175, (0.64, -0.92, 0.22), (0.48, 0, 0.09), 50),
        (205, (0.78, -0.62, 0.40), (0.55, 0, 0.0), 45),
        (240, (0.90, -0.06, 0.86), (0.90, 0, 0.0), 40),
    ]
    for f, cl, tl, lens in shots:
        cam.location = cl
        cam.keyframe_insert("location", frame=f)
        target.location = tl
        target.keyframe_insert("location", frame=f)
        cam_data.lens = lens
        cam_data.keyframe_insert("lens", frame=f)

    # Identity reveal: lights rise from silhouette
    for ob, f0, f1 in ((key_l, 1, 30), (top_l, 1, 36)):
        e = ob.data.energy
        ob.data.energy = 0.0
        ob.data.keyframe_insert("energy", frame=f0)
        ob.data.energy = e
        ob.data.keyframe_insert("energy", frame=f1)

    # Slow rotation (packaging close-up)
    for f, deg in ((1, -40), (70, 8), (130, 20)):
        spin.rotation_euler[2] = math.radians(deg)
        spin.keyframe_insert("rotation_euler", index=2, frame=f)

    # Lid: closed -> separates -> rises -> exploded -> leaves frame
    lid_keys = [(1, (0, 0, 0), 0), (72, (0, 0, 0), 0), (86, (-0.01, 0.02, 0.05), -4),
                (104, (-0.05, 0.10, 0.24), -22), (124, (-0.10, 0.18, 0.40), -30),
                (140, (-0.35, 0.40, 0.95), -40)]
    for f, loc, rx in lid_keys:
        lid.location = loc
        lid.keyframe_insert("location", frame=f)
        lid.rotation_euler[0] = math.radians(rx)
        lid.keyframe_insert("rotation_euler", index=0, frame=f)

    # Lid leaves the frame for good
    for ob in (lid, tab):
        for f, hidden in ((1, False), (139, False), (140, True)):
            ob.hide_render = hidden
            ob.keyframe_insert("hide_render", frame=f)
            ob.hide_viewport = hidden
            ob.keyframe_insert("hide_viewport", frame=f)

    # Tilt
    for f, deg in ((1, 0), (132, 0), (158, 55), (240, 58)):
        rig.rotation_euler[1] = math.radians(deg)
        rig.keyframe_insert("rotation_euler", index=1, frame=f)

    # Stream geometry: lip (after tilt) arcing down to the pool centre
    bpy.context.view_layer.update()
    sc.frame_set(158)
    lip_world = rig.matrix_world @ Vector((-0.137 + 0.158, 0, 0.326))
    sc.frame_set(1)
    lip = Vector((lip_world.x + 0.006, 0, lip_world.z - 0.004))
    pool_c = Vector((lip.x + 0.10, 0, 0.004))
    bp = sps.bezier_points
    bp[0].co = lip
    bp[0].handle_left = lip + Vector((-0.02, 0, 0.01))
    bp[0].handle_right = lip + Vector((0.05, 0, -0.01))
    mid = Vector((lip.x + 0.085, 0, lip.z * 0.45))
    bp[1].co = mid
    bp[1].handle_left = mid + Vector((-0.01, 0, 0.09))
    bp[1].handle_right = mid + Vector((0.008, 0, -0.09))
    bp[2].co = pool_c
    bp[2].handle_left = pool_c + Vector((0, 0, 0.06))
    bp[2].handle_right = pool_c + Vector((0, 0, -0.02))
    for f, v in ((1, 0.0), (157, 0.0), (170, 1.0)):
        scu.bevel_factor_end = v
        scu.keyframe_insert("bevel_factor_end", frame=f)
    for f, v in ((1, 0.0), (205, 0.0), (228, 1.0)):
        scu.bevel_factor_start = v
        scu.keyframe_insert("bevel_factor_start", frame=f)
    for f, v in ((157, 0.010), (180, 0.013), (205, 0.013)):
        scu.bevel_depth = v
        scu.keyframe_insert("bevel_depth", frame=f)

    # Pool growth -> coverage that fills the final top-down frame
    pool.location = (pool_c.x, 0, 0.0)
    for f, r in ((1, 0.0001), (166, 0.0001), (172, 0.03), (190, 0.12), (212, 0.32), (240, 1.05)):
        pool.scale = (r, r * 0.92, 0.008 if r > 0.01 else 0.0001)
        pool.keyframe_insert("scale", frame=f)

    for ob in (cam, target, lid, spin, rig, pool, key_l, top_l):
        ease_all(ob)
        if ob.data is not None and getattr(ob.data, "animation_data", None):
            ease_all(ob.data)
    ease_all(cam_data)
    sc.frame_set(1)
    return sc


if __name__ == "__main__" or True:
    scene = build()
    os.makedirs(os.path.join(ROOT, "scenes"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "renders", "seq_desktop"), exist_ok=True)
    scene.render.filepath = os.path.join(ROOT, "renders", "seq_desktop", "am_hero_")
    try:
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGB"
    except TypeError:
        pass
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_hero.blend"))
    print("built", scene.name, len(scene.objects), "objects; engine", scene.render.engine)
