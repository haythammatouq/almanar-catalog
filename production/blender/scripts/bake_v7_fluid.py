"""Bake the V7 Mantaflow pour headless: blender -b scenes/am_v7.blend -P bake_v7_fluid.py -- [resolution]"""
import sys
import bpy

res = int(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else 128
sc = bpy.data.scenes["AM_V7"]
dom = sc.objects["AM_FluidDomain"]
ds = dom.modifiers["Fluid"].domain_settings
ds.resolution_max = res
print("baking at", res, "->", ds.cache_directory)
with bpy.context.temp_override(scene=sc, object=dom, active_object=dom, selected_objects=[dom]):
    bpy.ops.fluid.free_all()
    bpy.ops.fluid.bake_all()
bpy.ops.wm.save_mainfile()
print("bake done")
