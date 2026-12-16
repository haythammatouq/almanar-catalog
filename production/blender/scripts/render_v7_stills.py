"""Render transparent cut-out stills of the closed pack from am_v7.blend (scene AM_V7).

Outputs (production/blender/renders/v7_stills/):
  pack_hero.png         1400x1700, front three-quarter, for the website hero
  pack_front.png, pack_left.png, pack_right.png   1000x1150, catalog gallery angles
Studio and set geometry are hidden so the website can compose colour fields and shadows.
Run inside Blender (MCP) or: blender -b scenes/am_v7.blend -P render_v7_stills.py
"""
import math
import os

import bpy

ROOT = r"D:/Al Manar/production/blender"
OUT = os.path.join(ROOT, "renders", "v7_stills")
os.makedirs(OUT, exist_ok=True)
sc = bpy.data.scenes["AM_V7"]
O = bpy.data.objects
spin = O["V7_PailSpin"]
pail = {"V7_PailBody", "V7_Label", "V7_Lid", "V7_LidTab", "V7_LidRibs", "V7_Bail", "V7_EarL", "V7_EarR", "V7_PaintSurface"}

saved = {
    "res": (sc.render.resolution_x, sc.render.resolution_y), "cam": sc.camera, "frame": sc.frame_current,
    "transp": sc.render.film_transparent, "samples": sc.eevee.taa_render_samples, "path": sc.render.filepath,
    "action": spin.animation_data.action if spin.animation_data else None,
    "hidden": {o.name: o.hide_render for o in sc.objects},
    "markers": [(m, m.camera) for m in sc.timeline_markers],
}
for m, _ in saved["markers"]:
    m.camera = None
if spin.animation_data:
    spin.animation_data.action = None
for o in sc.objects:
    if o.type == "MESH" and o.name not in pail:
        o.hide_render = True
sc.render.film_transparent = True
sc.render.image_settings.color_mode = "RGBA"
sc.eevee.taa_render_samples = 96
sc.frame_set(50)   # lid closed, pail upright

cd = bpy.data.cameras.new("V7_StillCam")
cd.lens = 55
cam = bpy.data.objects.new("V7_StillCam", cd)
sc.collection.objects.link(cam)
tgt = bpy.data.objects.new("V7_StillTarget", None)
sc.collection.objects.link(tgt)
c = cam.constraints.new("TRACK_TO")
c.target, c.track_axis, c.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"
sc.camera = cam

shots = [
    ("pack_hero", 1400, 1700, (0.16, -1.30, 0.46), (0.0, 0.0, 0.215), -10),
    ("pack_front", 1000, 1150, (0.0, -1.35, 0.40), (0.0, 0.0, 0.215), 0),
    ("pack_left", 1000, 1150, (0.0, -1.35, 0.40), (0.0, 0.0, 0.215), 32),
    ("pack_right", 1000, 1150, (0.0, -1.35, 0.40), (0.0, 0.0, 0.215), -32),
]
for name, w, h, cl, tl, rot in shots:
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cam.location, tgt.location = cl, tl
    spin.rotation_euler = (0, 0, math.radians(rot))
    sc.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("still", name)

# restore
bpy.data.objects.remove(cam)
bpy.data.objects.remove(tgt)
bpy.data.cameras.remove(cd)
sc.camera = saved["cam"]
for m, camobj in saved["markers"]:
    m.camera = camobj
if saved["action"] is not None:
    spin.animation_data.action = saved["action"]
for n, hr in saved["hidden"].items():
    if n in O:
        O[n].hide_render = hr
sc.render.film_transparent = saved["transp"]
sc.render.image_settings.color_mode = "RGB"
sc.eevee.taa_render_samples = saved["samples"]
sc.render.resolution_x, sc.render.resolution_y = saved["res"]
sc.render.filepath = saved["path"]
sc.frame_set(saved["frame"])
