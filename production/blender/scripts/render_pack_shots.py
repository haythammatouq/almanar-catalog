"""Studio pack shots for the client's 2026-12-29 products, matching the catalog's older pictures: straight front
view from slightly above, soft light, transparent background. Bodies use the proportions fitted from the photos
(unwrap_pack_photos.py) and carry the photographed labels (textures/packs-2026-12-29/<id>.jpg).

blender -b --factory-startup -P render_pack_shots.py -- <out dir> <size> <samples> [ids...]
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector
args = sys.argv[sys.argv.index("--")+1:]
OUT, SIZE, SPP, ONLY = args[0], int(args[1]), int(args[2]), args[3:]
TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures", "packs-2026-12-29")
FIT = json.load(open(os.path.join(TEX, "fit.json")))
srgb = lambda h: tuple(((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16)/255/12.92 for i in (1, 3, 5))
WHITE, YELLOW, BLACK, CLEAR = "#dfdfe1", "#f8a800", "#111113", "#c4c5c4"
# profiles run from the label's top edge (z 0) upwards: (radius, height), in units of the body's top radius
LID_KM = [(1.0,0),(1.10,0),(1.115,.015),(1.125,.25),(1.12,.265),(1.095,.27),(1.095,.285),(1.13,.29),(1.142,.31),(1.135,.40),(1.115,.47),(1.09,.515),(1.05,.53),(1.0,.525),(.975,.50),(.965,.42),(.3,.42),(0,.42)]
LID_PUTTY = [(1.0,0),(1.09,0),(1.10,.012),(1.108,.25),(1.10,.262),(1.05,.265),(1.05,.33),(1.092,.335),(1.102,.35),(1.095,.44),(1.075,.45),(1.07,.56),(1.05,.585),(1.0,.585),(.975,.56),(.965,.46),(0,.46)]
LID_KM5 = [(1.0,0),(1.10,0),(1.112,.014),(1.122,.30),(1.112,.315),(1.06,.32),(1.06,.375),(1.105,.38),(1.115,.395),(1.108,.50),(1.09,.512),(1.08,.625),(1.06,.65),(1.01,.65),(.985,.625),(.975,.52),(0,.52)]
LID_GLUE4 = [(1.0,0),(1.09,0),(1.10,.012),(1.108,.25),(1.10,.265),(1.06,.27),(1.06,.32),(1.09,.325),(1.10,.34),(1.098,.44),(1.085,.45),(1.088,.545),(1.07,.565),(1.03,.565),(1.01,.54),(1.0,.44),(0,.44)]
LID_GLUE1 = [(1.0,0),(1.09,0),(1.10,.012),(1.112,.19),(1.122,.20),(1.122,.225),(1.10,.24),(1.10,.31),(1.075,.325),(1.07,.42),(1.05,.44),(1.02,.44),(1.0,.42),(.99,.34),(0,.34)]
LID_DECO4 = [(1.0,0),(1.10,0),(1.11,.012),(1.117,.20),(1.10,.215),(1.09,.225),(1.09,.25),(1.075,.26),(1.07,.40),(1.055,.425),(1.02,.425),(1.0,.405),(.985,.33),(0,.33)]
LID_DECO1 = [(1.0,0),(1.10,0),(1.11,.012),(1.12,.32),(1.11,.335),(1.095,.345),(1.10,.36),(1.10,.40),(1.085,.41),(1.075,.54),(1.055,.56),(1.02,.56),(1.0,.54),(.985,.46),(0,.46)]
LID_SDECO = [(1.0,0),(1.10,0),(1.11,.012),(1.125,.30),(1.11,.315),(1.09,.32),(1.09,.345),(1.08,.355),(1.08,.43),(1.065,.44),(1.06,.53),(1.045,.55),(1.015,.55),(.995,.53),(.98,.45),(0,.45)]
RING = [(1.0,0),(1.10,0),(1.108,.012),(1.12,.32),(1.11,.335),(1.05,.34)]
CAP = [(1.04,.33),(1.08,.335),(1.085,.36),(1.085,.41),(1.072,.42),(1.07,.51),(1.05,.535),(1.015,.535),(.995,.51),(.98,.43),(0,.43)]
P = {
 "km-eggshell": dict(lid=[(LID_KM, WHITE)], base=(WHITE,.05), rb=.93, handle=True),
 # the 5 kg KM pails (prep_km_5kg_labels.mjs): a small white pail with a chunkier lid, a pull tab and a plastic handle
 **{k: dict(lid=[(LID_KM5, WHITE)], base=(WHITE,.055), rb=.93, H=1.72, handle="plastic", ears=True, tab=True, tex="packs-2026-12-30") for k in ("km-matt-5kg", "km-silk-5kg", "km-eggshell-5kg")},
 "sisar-putty": dict(lid=[(LID_PUTTY, WHITE)], base=(WHITE,.05), rb=.94, handle=True, ears=True, ribs=(.02,.24,WHITE)),
 "lakers-putty": dict(lid=[(LID_PUTTY, WHITE)], base=(WHITE,.05), rb=.935, handle=True, ears=True, ribs=(.02,.24,WHITE)),
 "luxses-glue-4kg": dict(lid=[(LID_GLUE4, YELLOW)], base=(YELLOW,.03)),
 "luxses-glue-1kg": dict(lid=[(LID_GLUE1, YELLOW)], base=(YELLOW,.03)),
 "luxses-decorative-4kg": dict(lid=[(LID_DECO4, BLACK)], base=(BLACK,.025)),
 "luxses-decorative-1kg": dict(lid=[(LID_DECO1, BLACK)], base=(BLACK,.025), ),
 "sisar-decorative": dict(lid=[(LID_SDECO, BLACK)], base=(BLACK,.03)),
 "sisar-fabiano": dict(lid=[(RING, CLEAR), (CAP, BLACK)], base=(CLEAR,.04), ribs=(.03,.30,CLEAR)),
 "luxses-fabiano": dict(lid=[(RING, CLEAR), (CAP, BLACK)], base=(CLEAR,.04), ribs=(.03,.30,CLEAR)),
}

def mat(name, color=None, image=None, rough=.32, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if color: b.inputs["Base Color"].default_value = (*srgb(color), 1)
    if image:
        t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(image); t.extension = "EXTEND"; t.interpolation = "Cubic"
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Specular IOR Level"].default_value = .35
    return m

def lathe(name, prof, material, n=256, uv=None):
    bm = bmesh.new(); layer = bm.loops.layers.uv.new("uv"); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((r*math.sin(a), -r*math.cos(a), z)) for a in [(-math.pi + 2*math.pi*i/n) for i in range(n)]] if r > 1e-6 else [bm.verts.new((0,0,z))]*n)
    zs = [z for _, z in prof]; z0, z1 = min(zs), max(zs)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i+1) % n; q = [a[i], a[j], b[j], b[i]]; vs = [v for k, v in enumerate(q) if v not in q[:k]]
            f = bm.faces.new(vs); f.smooth = True
            for lp in f.loops:
                k = i if lp.vert in (a[i], b[i]) else i+1
                lp[layer].uv = ((-180 + 360*k/n)/180 + .5, (lp.vert.co.z - z0)/(z1 - z0 + 1e-9))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(material)
    return o

def rounded(o, w=.008):
    b = o.modifiers.new("b", "BEVEL"); b.width = w; b.segments = 3; b.limit_method = "ANGLE"; b.angle_limit = math.radians(28)
    return o

def box(loc, size, material, rot=0, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, rot)); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material); b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3
    return o

def light(loc, target, size, power, sy=None):
    d = bpy.data.lights.new("a", "AREA"); d.energy = power; d.size = size
    if sy: d.shape = "RECTANGLE"; d.size_y = sy
    o = bpy.data.objects.new("a", d); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)

for pid in (ONLY or P):
    c = P[pid]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    H, rb = c.get("H") or FIT[pid]["H"], c.get("rb") or FIT[pid]["rb"]
    label = mat("label", image=os.path.join(TEX, "..", c.get("tex", "packs-2026-12-29"), f"{pid}.jpg"), rough=.34)
    lathe("body", [(rb, -H), (1, 0)], label)
    bc, bh = c["base"]
    rounded(lathe("base", [(0,-H-bh),(rb*.95,-H-bh),(rb*.985,-H-bh*.6),(rb*.998,-H)], mat("base", bc)), .006)
    top = 0
    for i, (prof, col) in enumerate(c["lid"]):
        rounded(lathe(f"lid{i}", prof, mat(f"lid{i}", col, rough=.30 if col != BLACK else .42))); top = max(top, max(z for _, z in prof))
    if "ribs" in c:
        z0, z1, col = c["ribs"]; m = mat("rib", col)
        for k in range(-8, 9):
            a = math.radians(k*19 + 6); r = 1.106
            box((r*math.sin(a), -r*math.cos(a), (z0+z1)/2), (.012, .02, z1-z0), m, a, .004)
    if c.get("ears"):
        for sx in (-1, 1): box((sx*1.13, 0, .135), (.12, .30, .26), mat("ear", WHITE), 0, .02)
    if c.get("tab"): box((0, -1.115, .20), (.50, .045, .23), mat("tab", WHITE), 0, .022)
    if c.get("handle"):
        cu = bpy.data.curves.new("h", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = .030 if c["handle"] == "plastic" else .017; cu.bevel_resolution = 6
        sp = cu.splines.new("NURBS"); pts = [(-1.13,0,.10),(-1.20,0,.10),(-1.225,.02,.02),(-1.20,.10,-.12),(-1.10,.35,-.30),(-.8,.85,-.50),(0,1.25,-.62)]
        pts = pts + [(-x, y, z) for x, y, z in pts[-2::-1]]
        sp.points.add(len(pts)-1)
        for q, p in zip(sp.points, pts): q.co = (*p, 1)
        sp.use_endpoint_u = True; sp.order_u = 4; cu.resolution_u = 24
        o = bpy.data.objects.new("h", cu); bpy.context.collection.objects.link(o); cu.materials.append(mat("plastic", WHITE) if c["handle"] == "plastic" else mat("steel", "#b9babd", rough=.28, metal=1))
    # light: a bright room, a big soft key in front, two tall strips for the edges
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (1, 1, 1, 1)
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = .40
    light((-2.5, -8, 5), (0, 0, -.8), 4, 560)
    light((3.5, -7, 1.5), (0, 0, -.8), 3, 70)
    light((-6, -2.2, 0), (0, 0, -.8), .8, 120, 6); light((6, -2.2, 0), (0, 0, -.8), .8, 120, 6)
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); bpy.context.collection.objects.link(co); s.camera = co
    mid = (top - H - bh) / 2; d = 11; el = math.radians(6)
    co.location = (0, -d*math.cos(el), mid + d*math.sin(el)); co.rotation_euler = (Vector((0, 0, mid)) - co.location).to_track_quat("-Z", "Y").to_euler()
    half = max((top + H + bh)/2 + .16, 1.32 if c.get("handle") else 1.2)
    cam.sensor_width = 36; cam.lens = 18*d/half*.985
    r = s.render; r.engine = "CYCLES"; r.resolution_x = r.resolution_y = SIZE; r.film_transparent = True
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; s.view_settings.view_transform = "Standard"
    cy = s.cycles; cy.samples = SPP; cy.use_denoising = True; cy.max_bounces = 5; cy.pixel_filter_type = "BLACKMAN_HARRIS"; cy.filter_width = 1.1
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences
        for t in ("OPTIX", "CUDA"):
            try: pr.compute_device_type = t; break
            except TypeError: pass
        pr.get_devices()
        for dv in pr.devices: dv.use = dv.type != "CPU"
        cy.device = "GPU"
    except Exception as e: print("CPU", e)
    r.filepath = os.path.join(OUT, f"{pid}.png"); bpy.ops.render.render(write_still=True); print("DONE", pid)
