"""V10 light wall: a furnished living room whose back wall is the visitor's canvas.

Renders two images for the web (al-manar-web/src/components/v10/LightWall.tsx):
  renders/v10/room_beauty.png  the room, feature wall painted a neutral warm white
  renders/v10/room_mask.png    white where the feature wall is visible, black elsewhere
The page multiplies the chosen paint colour onto the wall through the mask, so the room's
real light, shadow and plaster texture stay on top of any colour.
Everything is procedural. Saves scenes/am_v10_room.blend.
Run: blender -b -P build_room_v10.py [-- --preview]
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from v10_common import (RENDERS, ROOT, box, bsdf, branch, setp, camera, cyl, cycles, emit, fresh_scene, image_mat, lathe,
                        light, mask_pass, mat, render, sphere, tube, wood, world)

PREVIEW = "--preview" in sys.argv
sc = fresh_scene("AM_V10_Room")
W, H = (960, 540) if PREVIEW else (2400, 1350)
cycles(sc, W, H, 48 if PREVIEW else 320)
sc.view_settings.exposure = -0.2
world(sc, "#c9d2d8", 0.25)

# ------------------------------------------------------------ materials
m_wall = mat("Wall_Feature", "#e9e4dc", rough=0.92, spec=0.3, bump=0.25, bump_scale=90)  # warm white limewash
m_side = mat("Wall_Side", "#d9d1c4", rough=0.9, spec=0.3, bump=0.2, bump_scale=90)
m_ceil = mat("Ceiling", "#efebe4", rough=0.95)
m_floor = wood("Oak", base="#b58c63", dark="#8c6542")
m_skirt = mat("Skirting", "#ece7df", rough=0.5)
m_fabric = mat("Boucle", "#e3dcd0", rough=0.95, sheen=0.6, bump=0.6, bump_scale=420)
m_fabric2 = mat("Linen_Cushion", "#c9b79c", rough=0.95, sheen=0.5, bump=0.5, bump_scale=380)
m_rug = mat("Wool_Rug", "#cfc4b2", rough=1.0, sheen=0.4, bump=0.9, bump_scale=250)
m_trav = mat("Travertine", "#d8cbb5", rough=0.55, bump=0.35, bump_scale=35)
m_brass = mat("Brass", "#b8925a", rough=0.28, metal=1.0)
m_ceramic = mat("Ceramic", "#3b3a36", rough=0.35, coat=0.5)
m_ceramic2 = mat("Ceramic_Sand", "#c4ab8a", rough=0.6)
m_stem = mat("Stem", "#4c4232", rough=0.7)
m_leaf = mat("Olive_Leaf", "#6f7556", rough=0.6, sheen=0.3)
m_shade = emit("Shade_Glow", "#ffe2b5", 6.0)
m_frame = mat("Frame_Oak", "#7d5a3c", rough=0.45)
m_book1 = mat("Book_A", "#2f3a3a", rough=0.7)
m_book2 = mat("Book_B", "#b49a74", rough=0.7)
m_glass = mat("Window_Frame", "#2b2a28", rough=0.4, metal=0.6)

# abstract canvas: soft shapes in muted earth tones (no text, no marks)
img = bpy.data.images.new("AbstractArt", 1024, 720)
y, x = np.mgrid[0:720, 0:1024] / np.array([720.0, 1024.0]).reshape(2, 1, 1)
base = np.array([0.93, 0.90, 0.85])
pix = np.ones((720, 1024, 3)) * base
for cx, cy, r, col in ((0.36, 0.55, 0.26, (0.71, 0.40, 0.29)), (0.64, 0.42, 0.2, (0.42, 0.44, 0.33)), (0.52, 0.72, 0.12, (0.78, 0.62, 0.40))):
    d = np.sqrt(((x - cx) * 1.42) ** 2 + (y - cy) ** 2)
    a = np.clip((r - d) / 0.012, 0, 1)[..., None] * 0.92
    pix = pix * (1 - a) + np.array(col) * a
pix = np.concatenate([pix, np.ones((720, 1024, 1))], axis=2)[::-1]
img.pixels = pix.astype(np.float32).ravel()
img.pack()
m_art = image_mat("Art", img, rough=0.85)

# ------------------------------------------------------------ architecture
BACK_Y, LEFT_X, RIGHT_X, CEIL = 3.2, -3.0, 3.0, 3.0
box("Floor", (6.4, 6.2, 0.04), (0, 0.1, -0.02), m_floor)
feature = box("FeatureWall", (6.2, 0.1, CEIL), (0, BACK_Y + 0.05, CEIL / 2), m_wall)
box("Ceiling", (6.4, 6.2, 0.06), (0, 0.1, CEIL + 0.03), m_ceil)
box("RightWall", (0.1, 6.2, CEIL), (RIGHT_X + 0.05, 0.1, CEIL / 2), m_side)
# left wall with a tall window: four pieces around the opening (y 0.4..2.4, z 0.35..2.7)
box("LeftWall_A", (0.1, 2.8, CEIL), (LEFT_X - 0.05, -1.0, CEIL / 2), m_side)
box("LeftWall_B", (0.1, 0.8, CEIL), (LEFT_X - 0.05, 2.8, CEIL / 2), m_side)
box("LeftWall_C", (0.1, 2.0, 0.35), (LEFT_X - 0.05, 1.4, 0.175), m_side)
box("LeftWall_D", (0.1, 2.0, 0.3), (LEFT_X - 0.05, 1.4, 2.85), m_side)
for yy in (0.42, 1.4, 2.38):
    box(f"Mullion_{yy}", (0.06, 0.04, 2.35), (LEFT_X - 0.03, yy, 1.525), m_glass)
box("Transom", (0.06, 2.0, 0.04), (LEFT_X - 0.03, 1.4, 1.95), m_glass)
box("Skirting_Back", (6.0, 0.018, 0.09), (0, BACK_Y - 0.009, 0.045), m_skirt)
# a shadow-gap reveal under the ceiling adds a crisp architectural line
box("Reveal", (6.2, 0.03, 0.02), (0, BACK_Y - 0.015, CEIL - 0.06), mat("Reveal", "#2a2723", 0.8))

# ------------------------------------------------------------ furniture
SX, SY = 0.15, 2.62                     # sofa centre
box("Sofa_Plinth", (2.3, 0.86, 0.1), (SX, SY, 0.07), m_stem, bevel=0.01)
box("Sofa_Base", (2.46, 0.98, 0.26), (SX, SY, 0.25), m_fabric, bevel=0.06)
for i, dx in enumerate((-0.58, 0.58)):
    box(f"Seat_{i}", (1.12, 0.82, 0.17), (SX + dx, SY - 0.04, 0.46), m_fabric, bevel=0.07, segs=5)
    back = box(f"Back_{i}", (1.08, 0.24, 0.46), (SX + dx, SY + 0.34, 0.74), m_fabric, bevel=0.1, segs=5)
    back.rotation_euler = (math.radians(-9), 0, 0)
for i, dx in enumerate((-1.18, 1.18)):
    box(f"Arm_{i}", (0.2, 0.98, 0.56), (SX + dx, SY, 0.4), m_fabric, bevel=0.09, segs=5)
pil = box("Pillow_A", (0.48, 0.16, 0.42), (SX - 0.72, SY + 0.14, 0.72), m_fabric2, bevel=0.07, segs=5)
pil.rotation_euler = (math.radians(-14), 0, math.radians(8))
pil2 = box("Pillow_B", (0.44, 0.15, 0.38), (SX + 0.8, SY + 0.15, 0.7), mat("Linen_Rust", "#a3593d", 0.95, sheen=0.5, bump=0.5, bump_scale=380), bevel=0.07, segs=5)
pil2.rotation_euler = (math.radians(-12), 0, math.radians(-10))
box("Throw", (0.5, 0.86, 0.02), (SX + 0.95, SY - 0.05, 0.56), m_fabric2, bevel=0.008)

box("Rug", (3.6, 2.5, 0.014), (0.15, 1.85, 0.007), m_rug, bevel=0.004)

# coffee table: round travertine top on a fluted pedestal, a bowl and a stack of books
CT = (0.2, 1.35)
cyl("Coffee_Top", 0.56, 0.06, (*CT, 0.37), m_trav, bevel=0.01)
cyl("Coffee_Base", 0.26, 0.34, (*CT, 0.17), m_trav, r2=0.22)
lathe("Bowl", [(0.0, 0.0), (0.09, 0.005), (0.15, 0.05), (0.17, 0.1), (0.162, 0.1), (0.14, 0.055), (0.08, 0.014), (0.0, 0.01)], (CT[0] + 0.2, CT[1] - 0.08, 0.4), m_ceramic)
box("Book_1", (0.3, 0.22, 0.035), (CT[0] - 0.22, CT[1] + 0.05, 0.418), m_book1, bevel=0.003)
box("Book_2", (0.27, 0.2, 0.03), (CT[0] - 0.21, CT[1] + 0.06, 0.45), m_book2, bevel=0.003)

# floor lamp left of the sofa: brass arc, linen shade glowing
LX, LY = -1.55, 2.9
cyl("Lamp_Base", 0.15, 0.025, (LX, LY, 0.0125), m_brass)
tube("Lamp_Stem", [(LX, LY, 0.02), (LX, LY, 0.9), (LX + 0.02, LY - 0.05, 1.45), (LX + 0.05, LY - 0.12, 1.58)], 0.011, m_brass)
lathe("Lamp_Shade", [(0.2, 0.0), (0.16, 0.3)], (LX + 0.05, LY - 0.12, 1.42), m_shade)
light("Lamp_Bulb", "POINT", (LX + 0.05, LY - 0.12, 1.55), 45, "#ffd6a0", size=0.08)

# side table with a dark vase and olive branches, right of the sofa
TX, TY = 1.78, 2.8
cyl("Side_Table", 0.24, 0.52, (TX, TY, 0.26), m_trav, bevel=0.01)
lathe("Vase", [(0.0, 0.0), (0.07, 0.0), (0.11, 0.08), (0.1, 0.2), (0.05, 0.3), (0.045, 0.36), (0.05, 0.37), (0.0, 0.37)], (TX, TY, 0.52), m_ceramic)
for k, (lean, h) in enumerate((((-0.18, 0.05), 0.9), ((0.16, -0.04), 0.75), ((0.05, 0.1), 1.05))):
    branch(f"Olive{k}", (TX, TY, 0.85), h, lean, m_stem, m_leaf, seed=k + 3, leaves=26)

# tall floor vase with dry stems in the left corner, by the window light
lathe("Floor_Vase", [(0.0, 0.0), (0.12, 0.0), (0.16, 0.25), (0.13, 0.55), (0.08, 0.66), (0.085, 0.68), (0.0, 0.68)], (-2.45, 2.75, 0.0), m_ceramic2)
for k in range(9):
    a = k / 9 * math.tau
    tube(f"Dry_{k}", [(-2.45, 2.75, 0.6), (-2.45 + 0.08 * math.cos(a), 2.75 + 0.08 * math.sin(a), 1.2), (-2.45 + 0.25 * math.cos(a), 2.75 + 0.18 * math.sin(a), 1.75 + 0.1 * math.sin(3 * a))], 0.004, mat(f"Dry{k}", "#c9b58f", 0.8))

# framed art above the sofa (an object in front of the wall: it stays unpainted)
box("Art_Frame", (1.34, 0.04, 0.94), (SX, BACK_Y - 0.03, 1.72), m_frame, bevel=0.004)
art = box("Art_Canvas", (1.24, 0.012, 0.84), (SX, BACK_Y - 0.052, 1.72), m_art)
# planar UV on the canvas face so the image maps once
art.data.uv_layers.new(name="UV")
for poly in art.data.polygons:
    for li in poly.loop_indices:
        v = art.data.vertices[art.data.loops[li].vertex_index].co
        art.data.uv_layers["UV"].data[li].uv = (v.x + 0.5, v.z + 0.5)

# ------------------------------------------------------------ the Luxses stand (client request 2026-12-17)
# A display unit in the empty right corner, made for Luxses: royal-blue lacquer back in a brass frame, a light
# box carrying the real Luxses wordmark (cut from the pack photo), glass shelves with brass lips and warm light
# strips, a dark plinth with a gold edge. The pails are the hero pack model wearing each Luxses pack's own
# label (wrapped from the photos by make_luxses_labels.py). It stands in front of the wall, so the mask leaves
# it unpainted.
WEB = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "al-manar-web", "public", "media")
stand = bpy.data.objects.new("Luxses_Stand", None)
bpy.context.scene.collection.objects.link(stand)
stand.location = (2.4, 2.3, 0.0)
stand.rotation_euler = (0, 0, math.radians(-26))      # turned towards the camera

m_lacq_blue = mat("Luxses_Lacquer", "#13245c", rough=0.22, coat=0.8)
m_lacq_dark = mat("Plinth_Lacquer", "#15110d", rough=0.3, coat=0.6)
m_gold = mat("Stand_Brass", "#c99a4e", rough=0.22, metal=1.0)
m_glass_sh = mat("Shelf_Glass", "#dfe8ea", rough=0.05, spec=0.6)
m_led = emit("Shelf_LED", "#ffd59a", 9.0)
sign_img = bpy.data.images.load(os.path.join(RENDERS, "luxses_sign.png"))
m_sign = image_mat("Luxses_Sign", sign_img, rough=0.4)
st = bsdf(m_sign)
setp(st, "Emission Color", (1, 1, 1, 1))
m_sign.node_tree.links.new(next(n for n in m_sign.node_tree.nodes if n.type == "TEX_IMAGE").outputs["Color"], st.inputs["Emission Color"])
setp(st, "Emission Strength", 1.6)

SW, SD, SH = 0.9, 0.4, 1.86            # width, depth, height (local: x across, -y towards the room)
def part(name, size, loc, m, bevel=0.004):
    ob = box(name, size, loc, m, bevel=bevel)
    ob.parent = stand
    return ob
part("Stand_Plinth", (SW + 0.06, SD + 0.04, 0.1), (0, 0, 0.05), m_lacq_dark, bevel=0.01)
part("Stand_Plinth_Gold", (SW + 0.062, 0.006, 0.008), (0, -(SD + 0.04) / 2 - 0.002, 0.098), m_gold, bevel=0)
part("Stand_Back", (SW, 0.04, SH - 0.1), (0, SD / 2 - 0.02, 0.1 + (SH - 0.1) / 2), m_lacq_blue)
for sx in (-1, 1):
    part(f"Stand_Side_{sx}", (0.035, SD, SH - 0.1), (sx * (SW / 2 + 0.0175), 0, 0.1 + (SH - 0.1) / 2), m_lacq_blue)
    part(f"Stand_Edge_{sx}", (0.008, 0.008, SH - 0.1), (sx * (SW / 2 + 0.035), -SD / 2, 0.1 + (SH - 0.1) / 2), m_gold, bevel=0)
part("Stand_Top", (SW + 0.08, SD + 0.02, 0.04), (0, 0, SH + 0.02), m_gold, bevel=0.006)
# the light box under the top: the Luxses wordmark, lit from inside
part("Sign_Box", (SW, SD - 0.06, 0.22), (0, 0.03, SH - 0.11), m_lacq_blue)
sign = part("Sign_Face", (SW - 0.06, 0.006, (SW - 0.06) * 186 / 780), (0, -SD / 2 + 0.06 - 0.004, SH - 0.11), m_sign, bevel=0)
sign.data.uv_layers.new(name="UV")
for poly in sign.data.polygons:
    for li in poly.loop_indices:
        v = sign.data.vertices[sign.data.loops[li].vertex_index].co
        sign.data.uv_layers["UV"].data[li].uv = (v.x / (SW - 0.06) + 0.5, v.z / ((SW - 0.06) * 186 / 780) + 0.5)
SHELVES = (0.62, 1.12)
for k, z in enumerate(SHELVES):
    part(f"Shelf_{k}", (SW, SD - 0.06, 0.02), (0, 0.01, z), m_glass_sh, bevel=0.002)
    part(f"Shelf_Lip_{k}", (SW, 0.012, 0.03), (0, -SD / 2 + 0.04, z), m_gold, bevel=0.002)
    part(f"Shelf_LED_{k}", (SW - 0.04, 0.01, 0.006), (0, -SD / 2 + 0.06, z - 0.016), m_led, bevel=0)
light("Stand_Spot", "SPOT", (0, 0, 0), 60, "#ffe2b8", size=0.05, spot=math.radians(50))
bpy.data.objects["Stand_Spot"].parent = stand
bpy.data.objects["Stand_Spot"].location = (0, -0.9, SH + 0.5)
bpy.data.objects["Stand_Spot"].rotation_euler = (math.radians(35), 0, 0)

# the pails: the hero pack model, one clone per place, each wearing its own Luxses label
PAILS = [  # label, x, height it stands at, scale
    ("am-21", -0.22, 0.1, 0.78), ("am-22", 0.22, 0.1, 0.78),
    ("am-26", -0.29, SHELVES[0] + 0.01, 0.6), ("am-12", 0.0, SHELVES[0] + 0.01, 0.6), ("am-20", 0.29, SHELVES[0] + 0.01, 0.6),
    ("am-22", 0.0, SHELVES[1] + 0.01, 0.66),
]
labels = {}
for i, (lab, x, z, s) in enumerate(PAILS):
    if lab not in labels:
        labels[lab] = bpy.data.images.load(os.path.join(WEB, "v10", "lux", f"{lab}.webp"))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(WEB, "v10", "pack.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None)
    for ob in new:
        if ob.type == "MESH" and ob.name.split(".")[0] == "Label":
            mm = ob.active_material.copy()
            ob.active_material = mm
            next(n for n in mm.node_tree.nodes if n.type == "TEX_IMAGE").image = labels[lab]
    holder = bpy.data.objects.new(f"Pail_{i}", None)
    bpy.context.scene.collection.objects.link(holder)
    holder.parent = stand
    holder.location = (x, -0.02, z)
    holder.scale = (s, s, s)
    holder.rotation_euler = (0, 0, math.radians(-6 if x > 0 else 6 if x < 0 else 0))
    root.parent = holder
    root.location = (0, 0, 0)

# ------------------------------------------------------------ light
# late-afternoon sun through the left window, a soft sky fill, and a wall-wash from above
sun = light("Sun", "SUN", (0, 0, 5), 6.5, "#ffd9a6", size=0.8)
sun.rotation_euler = (math.radians(66), 0, math.radians(-52))   # low sun: a window patch lands on the feature wall
light("Window_Sky", "AREA", (LEFT_X - 0.2, 1.4, 1.5), 380, "#cfe0ee", size=2.0, size_y=2.4, rot=(0, math.radians(90), 0))
light("Fill", "AREA", (0.3, -1.6, 2.6), 90, "#fff3e6", size=2.5, target=(0.2, 2.6, 0.8))
light("Wall_Wash", "AREA", (0.15, BACK_Y - 0.35, CEIL - 0.1), 70, "#ffe9cc", size=4.6, size_y=0.15, rot=(math.radians(28), 0, 0))

camera("Cam_Room", (0.35, -2.25, 1.18), (0.15, BACK_Y, 1.28), lens=27)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_v10_room.blend"))
suffix = "_preview" if PREVIEW else ""
render(sc, os.path.join(RENDERS, f"room_beauty{suffix}.png"))
mask_pass(sc, {"FeatureWall"}, os.path.join(RENDERS, f"room_mask{suffix}.png"))
print("ROOM DONE")
