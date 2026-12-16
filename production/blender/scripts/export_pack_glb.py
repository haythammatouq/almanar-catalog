"""
V10: export the paint pack from scenes/am_v7.blend as a web GLB (read-only on the .blend).

  blender -b production/blender/scenes/am_v7.blend -P production/blender/scripts/export_pack_glb.py

Output: al-manar-web/public/media/v10/pack.glb
Nodes: Pack (root, at the base centre) > Body, Label, Paint, EarL, EarR, Bail, Lid (empty at the rim centre) > LidShell, LidRibs, LidTab.
The label keeps the faithful reference artwork (internal preview only, see CLAUDE.md), downscaled to 2048 px for the web.
The pack is exported at rest: no spin, tilt or lid animation. The website animates it.
"""
import os
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "al-manar-web", "public", "media", "v10", "pack.glb")
os.makedirs(os.path.dirname(OUT), exist_ok=True)

src = bpy.context.scene
src.frame_set(1)
spin = bpy.data.objects["V7_PailSpin"]
to_spin = spin.matrix_world.inverted()
dg = bpy.context.evaluated_depsgraph_get()

out = bpy.data.scenes.new("AM_V10_Export")
coll = out.collection


def baked(name, new_name, parent):
    """Copy an object as a plain mesh (modifiers applied, curves converted), placed relative to the spin rig."""
    ob = bpy.data.objects[name]
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    me.name = new_name
    if ob.type == "CURVE" and ob.data.materials:
        me.materials.clear()
        for m in ob.data.materials:
            me.materials.append(m)
    new = bpy.data.objects.new(new_name, me)
    coll.objects.link(new)
    world = to_spin @ ob.matrix_world
    new.parent = parent
    new.matrix_world = world if parent is None else world
    return new


pack = bpy.data.objects.new("Pack", None)
coll.objects.link(pack)
for name, new_name in [("V7_PailBody", "Body"), ("V7_Label", "Label"), ("V7_PaintSurface", "Paint"),
                       ("V7_EarL", "EarL"), ("V7_EarR", "EarR"), ("V7_Bail", "Bail")]:
    o = baked(name, new_name, None)
    o.parent = pack

LID_Z = 0.39
lid = bpy.data.objects.new("Lid", None)
coll.objects.link(lid)
lid.parent = pack
lid.location = (0, 0, LID_Z)
from mathutils import Matrix
for name, new_name in [("V7_Lid", "LidShell"), ("V7_LidRibs", "LidRibs"), ("V7_LidTab", "LidTab")]:
    o = baked(name, new_name, None)
    rel = to_spin @ bpy.data.objects[name].matrix_world   # pose relative to the pack base
    o.parent = lid
    o.matrix_parent_inverse = Matrix.Identity(4)
    # the Lid empty sits at (0, 0, LID_Z), so children are expressed relative to the rim centre.
    # (Set explicitly: a new empty's matrix_world is not evaluated yet, so parent-inverse tricks double the offset.)
    o.matrix_basis = Matrix.Translation((0, 0, -LID_Z)) @ rel

# web-sized label texture (a copy; the source image file is never written)
for m in bpy.data.materials:
    if m.name.startswith("V7_LabelPrint") and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                web = n.image.copy()
                web.name = "label_web"
                if web.size[0] > 2048:
                    web.scale(2048, int(2048 * web.size[1] / web.size[0]))
                n.image = web

bpy.context.window.scene = out if bpy.context.window else out
for o in bpy.context.view_layer.objects if bpy.context.window else []:
    o.select_set(False)

props = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
kw = dict(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True)
for k, v in dict(export_image_format="WEBP", export_animations=False, export_cameras=False, export_lights=False,
                 use_active_scene=True, export_extras=False, export_materials="EXPORT").items():
    if k in props:
        kw[k] = v

with bpy.context.temp_override(scene=out, view_layer=out.view_layers[0]):
    bpy.ops.export_scene.gltf(**kw)
print("EXPORTED", OUT, os.path.getsize(OUT))
