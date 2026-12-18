"""Wrap five Luxses pack photos onto the hero pail's label, for the 3D pyramid at the top of the homepage.

The client asked (2026-12-17) for the five best Luxses pails in 3D, opening like the hero pack.
Same method as make_reference_label.py: the visible front of each original photo (a near-orthographic
front view) is inverse-projected onto the label's UV space (u = 0.5 faces the front), so the 3D pail
carries the original artwork unchanged; the unseen back takes the label's own edge colours.
Unlike the reference script, the geometry is measured from each photo's transparency:
  - the lid is the wide band at the top; the body starts where the silhouette stops narrowing;
  - the bottom starts where it begins to round off; the ellipse sag comes from the centre column;
  - the radius and centre are read row by row (the pails taper).
It also reports each pack's width-to-height ratio against the model's label (so the site can widen or
narrow the pail to the photo's proportions) and the lid colour.

Run: blender -b --factory-startup -P production/blender/scripts/make_luxses_labels.py
In:  al-manar-web/public/media/products/<file>.png (catalog masters, never modified)
Out: al-manar-web/public/media/v10/lux/<id>.png (4096 x 1024) and al-manar-web/src/data/hero-pyramid.json
"""
import json
import math
import os

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
WEB = os.path.join(ROOT, "al-manar-web")
SRC = os.path.join(WEB, "public", "media", "products")
OUT = os.path.join(WEB, "public", "media", "v10", "lux")
DATA = os.path.join(WEB, "src", "data", "hero-pyramid.json")
os.makedirs(OUT, exist_ok=True)

# the five, left to right as they stand in the pyramid (the centre is the top step)
PACKS = [
    ("am-12", "12-Luxses-Wall-Putty-Medium.png"),
    ("am-26", "26-Luxses-Eggshell-Large.png"),
    ("am-22", "22-Luxses-Vinyl-Matt-White-700-Large.png"),
    ("am-20", "20-Luxses-Vinyl-Silk-Large.png"),
    ("am-21", "21-Luxses-Polycoat-Large-Tall.png"),
]
W, H = 4096, 1024   # twice the texels of the 2048 cut: the print stays sharp up close and on 2x screens
PHI_MAX = math.radians(72)
BLEND = math.radians(10)
MODEL_H, MODEL_D = 0.316, 0.334   # the hero GLB's label band (height, diameter)


def load(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]   # top-left origin
    bpy.data.images.remove(img)
    return a


def measure(a):
    h, w = a.shape[:2]
    mask = a[..., 3] > 0.5
    rows = np.where(mask.any(axis=1))[0]
    left = np.full(h, -1.0); right = np.full(h, -1.0)
    for y in rows:
        xs = np.nonzero(mask[y])[0]
        left[y], right[y] = xs[0], xs[-1]
    width = right - left
    y0, y1 = rows[0], rows[-1]
    top = y0 + int((y1 - y0) * 0.45)
    rim = y0 + int(np.argmax(width[y0:top]))
    # body top: below the rim, the first row that is clearly narrower than the lid and stops narrowing
    body = rim
    for y in range(rim + 10, y1 - 20):
        if width[y] < 0.9 * width[rim] and width[y] - width[y + 12] < 3:
            body = y
            break
    # bottom side: from the base upwards, the first row that is no longer rounding
    side_bot = y1
    for y in range(y1, body, -1):
        if width[y] >= width[y - 16] - 3:
            side_bot = y
            break
    cx = (left[side_bot] + right[side_bot]) / 2
    col = mask[:, int(round(cx))]
    centre_bot = np.nonzero(col)[0][-1]
    sag_bot = max(4.0, centre_bot - side_bot)
    sag_top = 0.7 * sag_bot
    # the print starts right under the lid's lip; the silhouette there is widened by the lip and the
    # perspective, so the radius and centre come from a straight fit of the clean body below it
    ys = np.arange(body, side_bot)
    kr = np.polyfit(ys, (right[ys] - left[ys]) / 2, 1)
    kc = np.polyfit(ys, (right[ys] + left[ys]) / 2, 1)
    lip = rim + int(0.025 * (y1 - y0))
    return dict(left=left, right=right, body=body, lip=lip, side_bot=side_bot, sag_top=sag_top, sag_bot=sag_bot, rim=rim, y0=y0, y1=y1, kr=kr, kc=kc)


def sampler(src):
    h, w = src.shape[:2]

    def sample(x, y):
        x = np.clip(x, 0, w - 1.001)
        y = np.clip(y, 0, h - 1.001)
        x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = (x - x0)[..., None], (y - y0)[..., None]
        a = src[y0, x0]; b = src[y0, x0 + 1]; c = src[y0 + 1, x0]; d = src[y0 + 1, x0 + 1]
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
    return sample


report = []
for pid, name in PACKS:
    src = load(os.path.join(SRC, name))
    m = measure(src)
    sample = sampler(src)
    # label rows: from just under the lid (+ a margin for the lid's shadow) to the base
    ys_top, ys_bot = m["lip"], m["side_bot"]
    u = (np.arange(W) + 0.5) / W
    t = (np.arange(H) + 0.5) / H
    PHI = (u - 0.5) * 2 * math.pi
    T, PH = np.meshgrid(t, PHI, indexing="ij")
    PHC = np.clip(PH, -PHI_MAX, PHI_MAX)
    y_side = ys_top + (ys_bot - ys_top) * T                     # the label edge row at the silhouette
    CX = np.polyval(m["kc"], y_side)
    RAD = np.polyval(m["kr"], y_side) * 0.995
    A = m["sag_top"] + (m["sag_bot"] - m["sag_top"]) * T
    X = CX + RAD * np.sin(PHC)
    Y = y_side + A * np.cos(PHC)
    front = sample(X, Y)

    def edge(sign):
        c = sample(CX[:, 0] + RAD[:, 0] * math.sin(sign * PHI_MAX) * 0.97, y_side[:, 0] + A[:, 0] * math.cos(PHI_MAX))
        k = 31
        pad = np.pad(c, ((k, k), (0, 0)), mode="edge")
        ker = np.ones(2 * k + 1) / (2 * k + 1)
        return np.stack([np.convolve(pad[:, i], ker, mode="same")[k:-k] for i in range(4)], axis=1)

    eL, eR = edge(-1), edge(1)
    back_t = np.clip((np.abs(PH) - PHI_MAX) / (math.pi - PHI_MAX), 0, 1)
    side = np.where(PH[..., None] < 0, eL[:, None, :], eR[:, None, :])
    mid = 0.5 * (eL + eR)[:, None, :]
    back = side * (1 - back_t[..., None]) + mid * back_t[..., None]
    wgt = np.clip((np.abs(PH) - (PHI_MAX - BLEND)) / BLEND, 0, 1)[..., None]
    out = front * (1 - wgt) + back * wgt
    out[..., 3] = 1.0

    dst = os.path.join(OUT, f"{pid}.png")
    im = bpy.data.images.new(f"lux_{pid}", W, H, alpha=False)
    im.pixels[:] = out[::-1].astype(np.float32).ravel()
    im.filepath_raw = dst
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)

    mid_row = int((ys_top + ys_bot) / 2)
    diameter = 2 * np.polyval(m["kr"], mid_row)
    photo_ratio = diameter / (ys_bot - ys_top)                 # width over label height in the photo
    lid_y = int(m["y0"] + (m["rim"] - m["y0"]) * 0.45)
    lc = src[lid_y, int(round((m["left"][lid_y] + m["right"][lid_y]) / 2))][:3]
    report.append({
        "id": pid,
        "label": f"/media/v10/lux/{pid}.webp",
        "widen": round(float(photo_ratio / (MODEL_D / MODEL_H)), 3),
        "lid": "#%02x%02x%02x" % tuple(int(max(0, min(1, c)) * 255) for c in lc),
    })
    print(pid, "lip", m["lip"], "body", m["body"], "bottom", m["side_bot"], "sag", round(m["sag_bot"], 1), "widen", report[-1]["widen"], "lid", report[-1]["lid"])

with open(DATA, "w", encoding="utf-8") as f:
    json.dump({"source": "production/blender/scripts/make_luxses_labels.py", "packs": report}, f, indent=1)
    f.write("\n")
print("wrote", DATA)
