"""Unwrap the client-supplied pack design from the reference image onto a cylinder label.

The user asked (2026-12-15) to keep the ORIGINAL design of the supplied image. This script
inverse-projects the visible front of the reference photo (near-orthographic front view)
onto the label's UV space, so the 3D pail carries the original artwork unchanged.
The unseen back is filled with the label's own edge colours (vertically smoothed).
Input:  Reference_Assets/Products/Hero_Product/reference_bucket_unverified.webp (never modified)
Output: production/blender/textures/label_reference_original.png (4096 x 1024, u=0.5 faces front)
Brand relationship (KM Paints) is still unconfirmed: internal preview until the client confirms.
"""
import math
import numpy as np
import bpy

SRC = r"D:/Al Manar/Reference_Assets/Products/Hero_Product/reference_bucket_unverified.webp"
DST = r"D:/Al Manar/production/blender/textures/label_reference_original.png"
W, H = 4096, 1024
PHI_MAX = math.radians(74)      # beyond this the photo is too foreshortened
BLEND = math.radians(10)
# measured on the reference (pixels, top-left origin)
CX = 599.5
R_TOP, R_BOT = 409.0, 376.0
Y_TOP_C, Y_BOT_C = 337.0, 1158.0   # label top / bottom edge at the front centre
A_TOP, A_BOT = 22.0, 32.0          # ellipse sag of those edges (camera slightly above)

img = bpy.data.images.load(SRC, check_existing=False)
w, h = img.size
src = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]   # top-left origin
bpy.data.images.remove(img)


def sample(x, y):
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    a = src[y0, x0]; b = src[y0, x0 + 1]; c = src[y0 + 1, x0]; d = src[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


u = (np.arange(W) + 0.5) / W
t = (np.arange(H) + 0.5) / H          # 0 = top of label, 1 = bottom
phi = (u - 0.5) * 2 * math.pi
T, PHI = np.meshgrid(t, phi, indexing="ij")
PHC = np.clip(PHI, -PHI_MAX, PHI_MAX)
R = R_TOP + (R_BOT - R_TOP) * T
Y_SIDE = (Y_TOP_C - A_TOP) + ((Y_BOT_C - A_BOT) - (Y_TOP_C - A_TOP)) * T
A = A_TOP + (A_BOT - A_TOP) * T
X = CX + R * np.sin(PHC)
Y = Y_SIDE + A * np.cos(PHC)
front = sample(X, Y)

# back fill: vertically smoothed colour of each edge column, blended across the back
def edge(sign):
    col = sample(CX + R[:, 0] * math.sin(sign * PHI_MAX) * 0.97, Y_SIDE[:, 0] + A[:, 0] * math.cos(PHI_MAX))
    k = 61
    pad = np.pad(col, ((k, k), (0, 0)), mode="edge")
    ker = np.ones(2 * k + 1) / (2 * k + 1)
    return np.stack([np.convolve(pad[:, i], ker, mode="same")[k:-k] for i in range(4)], axis=1)

eL, eR = edge(-1), edge(1)
back_t = np.clip((np.abs(PHI) - PHI_MAX) / (math.pi - PHI_MAX), 0, 1)        # 0 at edge, 1 at back centre
side = np.where(PHI[..., None] < 0, eL[:, None, :], eR[:, None, :])
mid = 0.5 * (eL + eR)[:, None, :]
back = side * (1 - back_t[..., None]) + mid * back_t[..., None]
wgt = np.clip((np.abs(PHI) - (PHI_MAX - BLEND)) / BLEND, 0, 1)[..., None]
out = front * (1 - wgt) + back * wgt
out[..., 3] = 1.0

im = bpy.data.images.new("label_reference_original", W, H, alpha=False)
im.pixels[:] = out[::-1].astype(np.float32).ravel()    # Blender stores bottom row first
im.filepath_raw = DST
im.file_format = "PNG"
im.save()
bpy.data.images.remove(im)
print("wrote", DST)
