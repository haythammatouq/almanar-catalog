"""Hero still: dedicated camera that places the neutral pail in the left third,
leaving negative space for RTL headline text (the web mirrors it for LTR).
Run in Blender after build_hero_scene.py (MCP or -b scenes/am_hero.blend -P)."""
import os
import bpy

ROOT = r"D:/Al Manar/production/blender"
sc = bpy.data.scenes["AM_Hero"]
bpy.context.window.scene = sc if bpy.context.window else sc

cam_data = bpy.data.cameras.get("AM_HeroCam") or bpy.data.cameras.new("AM_HeroCam")
cam = bpy.data.objects.get("AM_HeroCam") or bpy.data.objects.new("AM_HeroCam", cam_data)
if cam.name not in sc.collection.objects:
    sc.collection.objects.link(cam)
tgt = bpy.data.objects.get("AM_HeroTarget") or bpy.data.objects.new("AM_HeroTarget", None)
if tgt.name not in sc.collection.objects:
    sc.collection.objects.link(tgt)
cam.location = (0.36, -1.75, 0.36)
tgt.location = (0.33, 0.0, 0.15)
if not cam.constraints:
    tr = cam.constraints.new("TRACK_TO")
    tr.target, tr.track_axis, tr.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"
cam_data.lens = 50
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = 1.25
cam_data.dof.aperture_fstop = 5.6

# Hero-only look: no top softbox, rims without floor specular, glossier lacquer floor
O = bpy.data.objects
saved = {"top": O["AM_TopSoft"].hide_render,
         "rims": [(O[n].data.energy, O[n].data.specular_factor, tuple(O[n].rotation_euler), O[n].location.z) for n in ("AM_RimR", "AM_RimL")]}
floor = next(n for n in bpy.data.materials["AM_FloorLacquer"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
saved["floor"] = (floor.inputs["Specular IOR Level"].default_value, floor.inputs["Roughness"].default_value)
import math
O["AM_TopSoft"].hide_render = True
for n, e in (("AM_RimR", 16), ("AM_RimL", 10)):
    O[n].data.energy, O[n].data.specular_factor = e, 0.0
    O[n].rotation_euler[0] = math.radians(92)
    O[n].location.z = 0.32
floor.inputs["Specular IOR Level"].default_value = 0.12
floor.inputs["Roughness"].default_value = 0.3

prev_cam, prev_frame = sc.camera, sc.frame_current
prev_res = (sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath)
sc.camera = cam
sc.frame_set(44)
sc.render.resolution_x, sc.render.resolution_y = 2560, 1440
sc.eevee.taa_render_samples = 128
out = os.path.join(ROOT, "renders", "hero_still_2560.png")
sc.render.filepath = out
bpy.ops.render.render(write_still=True, scene=sc.name)
sc.camera = prev_cam
sc.frame_set(prev_frame)
sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath = prev_res
sc.eevee.taa_render_samples = 64
O["AM_TopSoft"].hide_render = saved["top"]
for n, (e, sf, rot, z) in zip(("AM_RimR", "AM_RimL"), saved["rims"]):
    O[n].data.energy, O[n].data.specular_factor, O[n].rotation_euler, O[n].location.z = e, sf, rot, z
floor.inputs["Specular IOR Level"].default_value, floor.inputs["Roughness"].default_value = saved["floor"]
print("hero still:", out)
