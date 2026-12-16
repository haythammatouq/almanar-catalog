"""Render the V7 product film headless, from the baked scene.

  blender -b scenes/am_v7_bake.blend -P scripts/render_v7_film.py -- keys   [frame ...]
  blender -b scenes/am_v7_bake.blend -P scripts/render_v7_film.py -- full
  blender -b scenes/am_v7_bake.blend -P scripts/render_v7_film.py -- walls

keys : half-resolution preview frames -> renders/v7_keys/k_####.png
full : 1600x900 sequence -> renders/v7_seq/v7_####.png (resumable: existing frames are skipped)
walls: raw and painted wall from the final camera -> renders/v7_stills/wall_{raw,painted}.png
"""
import os
import sys

import bpy

ROOT = r"D:/Al Manar/production/blender"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["keys"]
mode = args[0]
sc = bpy.data.scenes["AM_V7"]
bpy.context.window_manager  # noqa: B018 (headless sanity)
r = sc.render

# The liquid domain renders only while the simulation cache exists (frame 146+);
# before that it would render as its bounding cube.
dom = sc.objects["AM_FluidDomain"]
start = dom.modifiers["Fluid"].domain_settings.cache_frame_start
dom.hide_render = True
dom.keyframe_insert("hide_render", frame=start)
dom.hide_render = False
dom.keyframe_insert("hide_render", frame=start + 1)

r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
r.use_overwrite = False
r.use_placeholder = True

if mode == "keys":
    frames = [int(a) for a in args[1:]] or [40, 90, 110, 140, 156, 170, 185, 200, 220, 240]
    r.resolution_percentage = 50
    sc.eevee.taa_render_samples = 32
    out = os.path.join(ROOT, "renders", "v7_keys")
    os.makedirs(out, exist_ok=True)
    r.use_overwrite = True
    for f in frames:
        sc.frame_set(f)
        r.filepath = os.path.join(out, f"k_{f:04d}.png")
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print("key", f, flush=True)

elif mode == "full":
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1600, 900, 100
    sc.eevee.taa_render_samples = 32
    r.filepath = os.path.join(ROOT, "renders", "v7_seq", "v7_")
    sc.frame_start, sc.frame_end = 1, 240
    bpy.ops.render.render(animation=True, scene=sc.name)

elif mode == "walls":
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1600, 900, 100
    sc.eevee.taa_render_samples = 64
    r.use_overwrite = True
    out = os.path.join(ROOT, "renders", "v7_stills")
    os.makedirs(out, exist_ok=True)
    sc.frame_set(240)
    r.filepath = os.path.join(out, "wall_painted.png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    nt = next(m for m in bpy.data.materials if m.name.startswith("V7_WallReveal")).node_tree
    nt.animation_data_clear()  # drops the REVEAL keys and the ROLL_Z driver for this render only
    nt.nodes["REVEAL"].outputs[0].default_value = 0.0
    nt.nodes["ROLL_Z"].outputs[0].default_value = -10.0
    sc.frame_set(240)
    r.filepath = os.path.join(out, "wall_raw.png")
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("walls done", flush=True)
