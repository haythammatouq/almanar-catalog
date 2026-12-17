"""
The site's cursor: a small luxury paint brush, rendered top-down on a transparent background.

Outputs (production/blender/renders/cursor/):
  brush.png       the brush, its bristle tip dipped in near-white paint (the site tints it)
  brush-mask.png  the paint area only (white on transparent), used as a CSS mask for the live colour
  hotspot.txt     pixel position of the bristle tip in both images (the cursor's hot spot)

Run: blender -b -P production/blender/scripts/make_cursor_brush.py
Everything is built by this script; nothing is downloaded.
"""
import math
import os

import bpy
import bmesh
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "renders", "cursor"))
os.makedirs(ROOT, exist_ok=True)
RES = 512
ANGLE = math.radians(-42)  # the handle points up and to the right, the tip at the lower left

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def mat(name, color, rough=0.4, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    for key in ("Coat Weight", "Clearcoat"):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = coat
            break
    return m


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


lacquer = mat("lacquer", srgb("#121010"), rough=0.18, coat=1.0)
gold = mat("gold", srgb("#E9A23B"), rough=0.22, metal=1.0)
steel = mat("steel", srgb("#C9CDD2"), rough=0.28, metal=1.0)
paint = mat("paint", srgb("#F4F1EA"), rough=0.12, coat=0.6)

# bristles: natural hair with fine streaks along the length
bristle = bpy.data.materials.new("bristle")
bristle.use_nodes = True
nt = bristle.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
wave = nt.nodes.new("ShaderNodeTexWave")
wave.wave_type = "BANDS"
wave.bands_direction = "X"
wave.inputs["Scale"].default_value = 140
wave.inputs["Distortion"].default_value = 3
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (*srgb("#6b5236"), 1)
ramp.color_ramp.elements[1].color = (*srgb("#c9a274"), 1)
nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.55


def box(name, size, loc, m, bevel=0.0, taper=None):
    """A box along Y; taper=(sx, sz) shrinks the y-min end (the tip side)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if taper:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        ymin = min(v.co.y for v in bm.verts)
        for v in bm.verts:
            if abs(v.co.y - ymin) < 1e-6:
                v.co.x *= taper[0]
                v.co.z *= taper[1]
        bm.to_mesh(o.data)
        bm.free()
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = 4
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def cyl(name, r, length, y0, m, flat=0.82, depth_scale=1.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=length, location=(0, y0 + length / 2, 0), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object
    o.name = name
    o.scale = (1, flat * depth_scale, 1)
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    b = o.modifiers.new("bevel", "BEVEL")
    b.width = 0.02
    b.segments = 3
    return o


parts = []
# bristle tip at y = 0
parts.append(box("bristles", (0.46, 0.62, 0.13), (0, 0.31, 0), bristle, bevel=0.02, taper=(0.92, 0.35)))
paint_obj = box("paint", (0.475, 0.30, 0.142), (0, 0.15, 0), paint, bevel=0.03, taper=(0.94, 0.4))
parts.append(paint_obj)
# paint creeping up the bristles in uneven tongues
paint_parts = [paint_obj]
for x, length in ((-0.15, 0.16), (-0.02, 0.09), (0.11, 0.2), (0.19, 0.07)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.06, location=(x, 0.3, 0), segments=32, ring_count=16)
    d = bpy.context.object
    d.scale = (1, length / 0.06, 0.135 / 0.06 * 0.5)
    d.data.materials.append(paint)
    bpy.ops.object.shade_smooth()
    parts.append(d)
    paint_parts.append(d)
parts.append(box("ferrule", (0.5, 0.46, 0.17), (0, 0.84, 0), steel, bevel=0.075))
parts.append(cyl("band", 0.105, 0.06, 1.07, gold))
parts.append(cyl("handle", 0.1, 1.25, 1.13, lacquer))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.1, location=(0, 2.38, 0), segments=48, ring_count=24)
end = bpy.context.object
end.scale = (1, 1.4, 0.82)
end.data.materials.append(lacquer)
bpy.ops.object.shade_smooth()
parts.append(end)
parts.append(cyl("cap", 0.104, 0.05, 2.18, gold))

pivot = bpy.data.objects.new("brush", None)
scene.collection.objects.link(pivot)
for o in parts:
    o.parent = pivot
pivot.rotation_euler = (math.radians(-18), 0, ANGLE)  # a little tilt so the handle catches light
tip = pivot.matrix_world @ Vector((0, 0, 0))

# camera straight down, framing the brush
bpy.context.view_layer.update()
cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 2.35
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
cam.location = (0.78, 1.0, 6)
scene.camera = cam

# soft studio light
for name, loc, energy, size in (("key", (-2.5, 3, 5), 600, 3), ("rim", (3, -1, 3), 250, 2), ("fill", (0, 0, 6), 120, 4)):
    l = bpy.data.lights.new(name, "AREA")
    l.energy = energy
    l.size = size
    o = bpy.data.objects.new(name, l)
    o.location = loc
    o.rotation_euler = (Vector((0.5, 1, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
world = bpy.data.worlds.new("w")
world.use_nodes = True
next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs["Strength"].default_value = 0.4
scene.world = world

scene.render.resolution_x = scene.render.resolution_y = RES
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "CUDA"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = "GPU"
    except Exception:
        scene.cycles.device = "CPU"
except TypeError as e:
    print("engine:", e)
try:
    scene.view_settings.view_transform = "AgX"
except TypeError:
    pass

scene.render.filepath = os.path.join(ROOT, "brush.png")
bpy.ops.render.render(write_still=True)

# the paint mask: only the paint, flat white; everything else hides it (holdout)
white = bpy.data.materials.new("white")
white.use_nodes = True
wn = white.node_tree
for n in list(wn.nodes):
    wn.nodes.remove(n)
em = wn.nodes.new("ShaderNodeEmission")
em.inputs["Strength"].default_value = 1
out = wn.nodes.new("ShaderNodeOutputMaterial")
wn.links.new(em.outputs[0], out.inputs[0])
hold = bpy.data.materials.new("hold")
hold.use_nodes = True
hn = hold.node_tree
for n in list(hn.nodes):
    hn.nodes.remove(n)
ho = hn.nodes.new("ShaderNodeHoldout")
hout = hn.nodes.new("ShaderNodeOutputMaterial")
hn.links.new(ho.outputs[0], hout.inputs[0])
for o in parts:
    if o.type == "MESH":
        o.data.materials.clear()
        o.data.materials.append(white if o in paint_parts else hold)
scene.cycles.samples = 16
scene.view_settings.view_transform = "Standard"
scene.render.filepath = os.path.join(ROOT, "brush-mask.png")
bpy.ops.render.render(write_still=True)

uv = world_to_camera_view(scene, cam, tip)
hx, hy = round(uv.x * RES), round((1 - uv.y) * RES)
with open(os.path.join(ROOT, "hotspot.txt"), "w") as f:
    f.write(f"{hx} {hy} {RES}\n")
print("hotspot", hx, hy)
