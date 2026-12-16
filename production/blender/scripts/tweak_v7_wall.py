"""Apply the V7 wall-contrast fix to an existing (already baked) scene without rebuilding it,
so the fluid cache stays valid. Mirrors the WALL / V7_SetSun values in build_v7_scene.py.
  blender -b scenes/am_v7_bake.blend -P scripts/tweak_v7_wall.py
"""
import bpy

def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

OLD, NEW = srgb("#8f8b84"), srgb("#776e63")
n = 0
for m in bpy.data.materials:
    if not m.name.startswith("V7_WallReveal") or not m.node_tree:
        continue
    for node in m.node_tree.nodes:
        for sock in node.inputs:
            dv = getattr(sock, "default_value", None)
            try:
                vals = list(dv)[:3]
            except TypeError:
                continue
            if len(vals) == 3 and all(abs(a - b) < 1e-3 for a, b in zip(vals, OLD)):
                sock.default_value = (*NEW, 1.0) if len(list(dv)) == 4 else NEW
                n += 1
for ob in bpy.data.objects:
    if ob.type == "LIGHT" and ob.name.startswith("V7_SetSun"):
        ob.data.energy = 1300
        print("sun", ob.name)
print("wall colour sockets updated:", n)
bpy.ops.wm.save_mainfile()
