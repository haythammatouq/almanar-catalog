"""V10 pour chapter: a sunlit studio-office behind a desk, shot like a product still.

The desk top is in focus where the paint lands; the room behind falls into soft bokeh.
The live pour (bucket, stream, puddle) is drawn on top in three.js with the SAME camera, so
this script also writes the camera and the desk plane as JSON for the web.
Outputs:
  renders/v10/office.png                         the backdrop (16:10)
  al-manar-web/src/components/v10/officeCam.json  camera matrix (three.js Y-up), fov, desk height, light dir
Saves scenes/am_v10_office.blend.
Run: blender -b -P build_office_v10.py [-- --preview]
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from v10_common import (RENDERS, ROOT, box, branch, camera, cyl, cycles, emit, fresh_scene, lathe, light, mat,
                        render, sphere, srgb, tube, wood, world)

PREVIEW = "--preview" in sys.argv
sc = fresh_scene("AM_V10_Office")
W, H = (960, 600) if PREVIEW else (2400, 1500)
cycles(sc, W, H, 48 if PREVIEW else 256)
sc.view_settings.exposure = 0.0
rnd = random.Random(11)

# sky through the windows: Blender's procedural sky (no downloaded HDRI)
w = bpy.data.worlds.new("Office_World")
w.use_nodes = True
nt = w.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
try:
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sun_elevation = math.radians(28)
    sky.sun_rotation = math.radians(200)
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.18
except Exception:  # sky model unavailable: a soft daylight colour instead
    bg.inputs["Color"].default_value = (*srgb("#cfe2f2"), 1)
    bg.inputs["Strength"].default_value = 1.0
sc.world = w

# ------------------------------------------------------------ materials
m_wall = mat("Office_Wall", "#d9d2c3", rough=0.9, bump=0.15, bump_scale=80)        # warm limestone white
m_sage = mat("Office_Sage", "#8d9a86", rough=0.88, bump=0.15, bump_scale=80)       # one sage feature wall
m_floor = wood("Office_Floor", base="#9c7650", dark="#7b5638", plank_w=1.6, plank_h=0.2)
m_desk = wood("Desk_Walnut", base="#5a3a22", dark="#3b2414", plank_w=2.4, plank_h=0.35, rough=0.42, seams=False, grain_k=0.55, spec=0.32)
m_frame = mat("Steel", "#26231f", rough=0.35, metal=0.8)
m_oak = mat("Shelf_Oak", "#a77d55", rough=0.5)
m_white = mat("Paper", "#f1ede4", rough=0.85)
m_cer = mat("Cup", "#e9e3d7", rough=0.25, coat=0.6)
m_pot = mat("Pot", "#b9764f", rough=0.7)
m_leaf = mat("Leaf", "#4f6b3f", rough=0.55, sheen=0.2)
m_leaf2 = mat("Leaf2", "#6f8a52", rough=0.55, sheen=0.2)
m_stem = mat("Stem", "#4c4232", rough=0.7)
m_fabric = mat("Chair_Fabric", "#b9a88f", rough=0.95, sheen=0.5)
m_lamp = emit("Pendant_Glow", "#ffd9a8", 8.0)
book_cols = ["#2f4a55", "#b5603f", "#d9c8a9", "#4e5b3e", "#7a3b3f", "#c8922e", "#e8e1d3", "#33363b", "#8c958a"]
m_books = [mat(f"Book{i}", c, rough=0.7) for i, c in enumerate(book_cols)]

# ------------------------------------------------------------ room (desk faces the back wall)
BACK = 4.2
box("Floor", (9, 9, 0.04), (0, 1.5, -0.02), m_floor)
box("Ceiling", (9, 9, 0.05), (0, 1.5, 3.2), mat("Ceil", "#eeeae2", 0.95))
# back wall: three tall windows between piers
for x0, x1 in ((-4.5, -2.6), (-1.5, -1.2), (-0.1, 0.2), (1.3, 1.6), (2.7, 4.5)):
    box(f"Pier_{x0}", (x1 - x0, 0.2, 3.2), ((x0 + x1) / 2, BACK + 0.1, 1.6), m_wall)
for x0, x1 in ((-2.6, -1.5), (-1.2, -0.1), (0.2, 1.3), (1.6, 2.7)):
    box(f"Sill_{x0}", (x1 - x0, 0.22, 0.55), ((x0 + x1) / 2, BACK + 0.1, 0.275), m_wall)
    box(f"Head_{x0}", (x1 - x0, 0.22, 0.35), ((x0 + x1) / 2, BACK + 0.1, 3.025), m_wall)
    for xx in (x0 + 0.02, x1 - 0.02):
        box(f"Jamb_{xx}", (0.04, 0.06, 2.3), (xx, BACK, 1.7), m_frame)
    box(f"Bar_{x0}", (x1 - x0, 0.05, 0.04), ((x0 + x1) / 2, BACK, 1.95), m_frame)
box("LeftWall", (0.2, 9, 3.2), (-4.2, 1.5, 1.6), m_sage)
box("RightWall", (0.2, 9, 3.2), (4.2, 1.5, 1.6), m_wall)
# outside: a bright garden band so the windows read as daylight, not a void
box("Outside", (12, 0.2, 6), (0, BACK + 3.0, 2.0), emit("Outside_Glow", "#e9efe6", 1.5))
for k in range(26):
    sphere(f"Tree_{k}", rnd.uniform(0.5, 1.1), (rnd.uniform(-5, 5), BACK + rnd.uniform(1.5, 2.6), rnd.uniform(0.5, 2.6)),
           emit(f"TreeGlow{k}", rnd.choice(["#9fb48d", "#b9c9a4", "#8aa27c"]), 1.4))

# shelving on the left: oak boards on black uprights, books and objects
SX0, SX1, SY = -3.9, -2.3, 3.6
for x in (SX0, SX1):
    box(f"Upright_{x}", (0.03, 0.35, 2.4), (x, SY, 1.2), m_frame)
for i, z in enumerate((0.45, 0.95, 1.45, 1.95)):
    box(f"Board_{i}", (SX1 - SX0, 0.36, 0.03), ((SX0 + SX1) / 2, SY, z), m_oak)
    x = SX0 + 0.1
    while x < SX1 - 0.25:
        if rnd.random() < 0.22:
            lathe(f"Obj_{i}_{x:.2f}", [(0, 0), (0.06, 0), (0.08, 0.1), (0.04, 0.2), (0, 0.2)], (x + 0.08, SY, z + 0.015), rnd.choice([m_cer, m_pot]))
            x += 0.22
            continue
        h = rnd.uniform(0.2, 0.3)
        t = rnd.uniform(0.025, 0.045)
        box(f"Book_{i}_{x:.2f}", (t, 0.22, h), (x, SY, z + 0.015 + h / 2), rnd.choice(m_books))
        x += t + 0.004
# a big plant by the windows on the right
lathe("Planter", [(0, 0), (0.22, 0), (0.26, 0.45), (0, 0.45)], (2.2, 3.4, 0), m_pot)
for k in range(30):
    a = rnd.uniform(0, math.tau)
    r = rnd.uniform(0.05, 0.5)
    leaf = sphere(f"BigLeaf_{k}", 0.16, (2.2 + r * math.cos(a), 3.4 + r * math.sin(a), rnd.uniform(0.7, 1.8)), rnd.choice([m_leaf, m_leaf2]), scale=(0.5, 1.0, 0.08))
    leaf.rotation_euler = (rnd.uniform(-1, 1), rnd.uniform(-1, 1), a)
tube("PlantStem", [(2.2, 3.4, 0.4), (2.2, 3.4, 1.0), (2.25, 3.35, 1.7)], 0.02, m_stem)
# a second desk and chair in the mid-ground (pure silhouettes in the blur)
box("Desk2_Top", (1.6, 0.75, 0.04), (0.6, 2.6, 0.74), m_oak)
for dx in (-0.75, 0.75):
    box(f"Desk2_Leg{dx}", (0.04, 0.7, 0.72), (0.6 + dx, 2.6, 0.36), m_frame)
box("Chair_Seat", (0.5, 0.48, 0.08), (0.5, 2.05, 0.47), m_fabric, bevel=0.03)
box("Chair_Back", (0.5, 0.07, 0.45), (0.5, 1.82, 0.78), m_fabric, bevel=0.03)
box("Monitor", (0.62, 0.03, 0.38), (0.6, 2.85, 1.1), mat("Screen", "#121212", 0.2))
# pendant lamps
for x in (-1.0, 1.0):
    tube(f"Cord_{x}", [(x, 1.4, 3.2), (x, 1.4, 2.6), (x, 1.4, 2.1)], 0.004, m_frame)
    lathe(f"Pendant_{x}", [(0.02, 0.18), (0.2, 0.0)], (x, 1.4, 1.92), m_frame)
    sphere(f"Bulb_{x}", 0.05, (x, 1.4, 1.95), m_lamp)

# ------------------------------------------------------------ the hero desk (in focus)
DESK_Z = 0.75
box("Desk_Top", (2.6, 1.1, 0.045), (0.0, 0.15, DESK_Z - 0.0225), m_desk, bevel=0.004)
for dx in (-1.25, 1.25):
    box(f"Desk_Leg{dx}", (0.05, 1.0, DESK_Z - 0.045), (dx, 0.15, (DESK_Z - 0.045) / 2), m_frame)
# props at the edges, leaving the centre clear for the paint
box("Notebook", (0.21, 0.29, 0.012), (0.52, 0.02, DESK_Z + 0.006), m_white, bevel=0.002).rotation_euler = (0, 0, math.radians(-14))
tube("Pencil", [(0.4, -0.12, DESK_Z + 0.016), (0.5, -0.05, DESK_Z + 0.016), (0.6, 0.02, DESK_Z + 0.016)], 0.0035, mat("Pencil", "#c8922e", 0.5))
lathe("Cup", [(0, 0), (0.035, 0), (0.042, 0.085), (0.039, 0.085), (0.033, 0.006), (0, 0.006)], (0.72, 0.36, DESK_Z), m_cer)
lathe("Coffee", [(0, 0), (0.036, 0)], (0.72, 0.36, DESK_Z + 0.07), mat("Coffee", "#3a2416", 0.15, coat=0.5))
# fan of paint chips: small cards in five colours, the only "paint" reference in the room
for i, c in enumerate(["#b5523b", "#c8922e", "#1f6f6b", "#2b3f8f", "#6b6b3a"]):
    card = box(f"Chip_{i}", (0.05, 0.2, 0.002), (-0.5, 0.02, DESK_Z + 0.002 + i * 0.0021), mat(f"ChipM{i}", c, 0.45), bevel=0.001)
    card.rotation_euler = (0, 0, math.radians(-30 + i * 11))
    card.location.x += i * 0.012
lathe("Desk_Pot", [(0, 0), (0.05, 0), (0.055, 0.08), (0, 0.08)], (-0.8, 0.45, DESK_Z), m_pot)
for k in range(3):
    branch(f"DeskSprig{k}", (-0.8, 0.45, DESK_Z + 0.07), 0.22 + 0.05 * k, ((-1) ** k * 0.05, 0.03), m_stem, m_leaf2, seed=20 + k, leaves=10)

# ------------------------------------------------------------ light: daylight from the windows + warm key
sun = light("Sun", "SUN", (0, 0, 6), 3.2, "#ffe2b8", size=1.5)
sun.rotation_euler = (math.radians(60), 0, math.radians(160))
light("Window_Fill", "AREA", (0.0, BACK - 0.3, 1.8), 320, "#eef4ff", size=6.0, size_y=2.4, rot=(math.radians(90), 0, 0))
key = light("Key", "AREA", (-0.9, -0.6, 1.9), 140, "#fff6ec", size=1.2, target=(0.0, 0.15, DESK_Z))
light("Bounce", "AREA", (0.6, -1.6, 1.1), 40, "#fff7ee", size=2.0, target=(0, 0.3, 0.9))

LAND = (0.0, 0.18, DESK_Z)
cam = camera("Cam_Office", (0.05, -1.0, 1.2), (0.0, 0.3, 0.88), lens=32, dof_target=LAND, fstop=1.8)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "scenes", "am_v10_office.blend"))
render(sc, os.path.join(RENDERS, "office_preview.png" if PREVIEW else "office.png"))

# ------------------------------------------------------------ camera for three.js (Y up: x, z, -y)
C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
m3 = C @ cam.matrix_world
cd = cam.data
aspect = W / H
hfov = 2 * math.atan(cd.sensor_width / 2 / cd.lens)
vfov = 2 * math.atan(math.tan(hfov / 2) / aspect)
d = key.matrix_world.to_quaternion() @ Vector((0, 0, -1))
data = {
    "matrix": [m3[r][c] for c in range(4) for r in range(4)],   # column-major, for THREE.Matrix4.fromArray
    "fov": math.degrees(vfov),
    "aspect": aspect,
    "deskY": DESK_Z,
    "land": [LAND[0], LAND[2], -LAND[1]],
    "key": {"position": [key.location.x, key.location.z, -key.location.y], "dir": [d.x, d.z, -d.y]},
}
out = r"D:/Al Manar/al-manar-web/src/components/v10/officeCam.json"
if not PREVIEW:
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
print("CAM", json.dumps(data))
print("OFFICE DONE")
