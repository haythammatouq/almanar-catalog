"""The four clear KM Decorative Paint tubs (client photos, 2026-12-29): cut out of the photo along a traced
outline, squared up, white balanced on the painter's white cap. What shows through the tub is the real paint, so
the photo itself is kept; only the small KM oval is replaced by the same logo from the sharper KM Vinyl Silk shot.

python.exe finish_km_tubs.py <raw dir>    (Blender's Python; raw files are the photos at 4x, RGB)
Out: <raw dir>/<id>.rgba (1254 x 1254)
"""
import sys
import numpy as np
D = sys.argv[1]; N = 1254
# origin and zoom of the tracing view; outline, square (body corners), oval (x0,x1,y0,y1), cap - all in that view
T = {
 "km-antika-green": ((260,520), 2.903, [(62,88),(110,68),(240,53),(600,50),(960,55),(1100,69),(1141,83),(1145,121),(1159,128),(1165,150),(1162,232),(1138,249),(1103,263),(1097,330),(1085,500),(1062,740),(1045,788),(1000,829),(930,847),(600,856),(290,855),(222,840),(172,800),(148,740),(130,500),(108,268),(46,235),(43,150),(48,130),(60,122)],
   [(107,283),(1103,283),(1053,856),(157,858)], (441,722,309,470), (400,485)),
 "km-polo-tshento": ((220,505), 2.5, [(59,85),(110,68),(200,55),(450,40),(900,38),(1080,56),(1124,72),(1127,98),(1142,106),(1147,140),(1146,213),(1130,232),(1090,257),(1086,310),(1078,420),(1060,700),(1045,758),(1010,813),(950,841),(600,850),(280,849),(218,825),(178,770),(161,700),(129,430),(112,294),(78,284),(44,240),(40,160),(43,130),(57,122)],
   [(113,297),(1089,284),(1050,842),(178,853)], (440,722,312,469), (405,488)),
 "km-antika-red": ((290,540), 2.727, [(63,99),(140,76),(300,56),(600,44),(880,43),(1000,60),(1090,83),(1106,96),(1109,112),(1122,120),(1126,146),(1120,243),(1088,267),(1084,286),(1067,293),(1050,560),(1031,740),(1014,789),(970,827),(900,844),(600,856),(300,861),(236,851),(191,819),(159,770),(146,700),(121,480),(104,303),(98,290),(43,249),(42,175),(46,147),(58,138)],
   [(103,320),(1067,288),(1021,836),(159,866)], (450,723,331,485), (410,500)),
 "km-antika-blue": ((235,505), 2.5, [(56,100),(180,73),(450,48),(780,41),(970,43),(1080,63),(1106,77),(1109,95),(1120,111),(1127,120),(1125,214),(1117,243),(1067,264),(1054,500),(1034,740),(1014,789),(960,824),(850,837),(400,856),(280,854),(216,834),(181,790),(163,740),(131,480),(106,306),(95,289),(44,244),(41,170),(43,151),(53,144)],
   [(103,318),(1070,281),(1024,830),(179,861)], (440,716,298,450), (400,465)),
}
def homography(src, dst):
    A = []; b = []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]; b += [u, v]
    return np.append(np.linalg.solve(np.array(A, float), np.array(b, float)), 1).reshape(3, 3)
def apply(M, P): q = np.c_[P, np.ones(len(P))] @ M.T; return q[:, :2] / q[:, 2:]
def smooth(P, k=10):
    P = np.array(P, float); n = len(P); out = []
    for i in range(n):                                   # centripetal-ish Catmull-Rom, softened at sharp corners
        a, b, c, d = P[i-1], P[i], P[(i+1) % n], P[(i+2) % n]; L = np.linalg.norm(c-b)
        m0 = (c-a) / max(np.linalg.norm(c-a), 1) * L * .8; m1 = (d-b) / max(np.linalg.norm(d-b), 1) * L * .8
        for t in np.arange(k) / k:
            out.append((2*t**3-3*t**2+1)*b + (t**3-2*t**2+t)*m0 + (-2*t**3+3*t**2)*c + (t**3-t**2)*m1)
    return np.array(out)
def raster(P, n, ss=4):
    a = np.zeros((n, n)); xs = np.arange(n*ss) / ss
    for j in range(n*ss):
        y = (j + .5) / ss; p, q = P, np.roll(P, -1, 0); m = (p[:, 1] > y) != (q[:, 1] > y)
        x = np.sort(p[m, 0] + (y - p[m, 1]) / (q[m, 1] - p[m, 1]) * (q[m, 0] - p[m, 0]))
        for x0, x1 in zip(x[::2], x[1::2]): a[j // ss] += np.clip(np.minimum(np.arange(n)+1, x1) - np.maximum(np.arange(n), x0), 0, 1) / ss
    return a
def sample(img, x, y):
    h, w = img.shape[:2]; x = np.clip(x, 0, w-1.01); y = np.clip(y, 0, h-1.01); i, j = x.astype(int), y.astype(int); f, g = (x-i)[..., None], (y-j)[..., None]
    return (img[j, i]*(1-f) + img[j, i+1]*f)*(1-g) + (img[j+1, i]*(1-f) + img[j+1, i+1]*f)*g
lin = lambda a: (np.clip(a, 0, 255)/255)**2.2
enc = lambda a: np.clip(a, 0, 1)**(1/2.2)*255
old = np.fromfile(f"{D}/km-old.rgb", np.uint8).reshape(1254, 1254, 3).astype(np.float32)
for k, (org, z, outline, quad, oval, cap) in T.items():
    src = np.fromfile(f"{D}/{k}.rgb", np.uint8).reshape(5120, 3840, 3).astype(np.float32)
    P = smooth(outline)
    M = homography(quad, [(0, 0), (1000, 0), (955, 580), (45, 580)])
    Q = apply(M, P); s = 1130 / np.ptp(Q[:, 0])
    A = np.array([[s, 0, N/2 - s*(Q[:, 0].min()+Q[:, 0].max())/2], [0, s, N*.955 - s*Q[:, 1].max()], [0, 0, 1]]) @ M
    Q = apply(A, P); c = Q.mean(0)
    alpha = raster(Q + (c - Q) * .008, N)
    X, Y = np.meshgrid(np.arange(N)+.5, np.arange(N)+.5)
    V = apply(np.linalg.inv(A), np.c_[X.ravel(), Y.ravel()])
    img = sample(src, ((V[:, 0]/z + org[0])*4).reshape(N, N), ((V[:, 1]/z + org[1])*4).reshape(N, N))
    cx, cy = int((cap[0]/z+org[0])*4), int((cap[1]/z+org[1])*4)
    p = src[cy-14:cy+14, cx-14:cx+14].reshape(-1, 3); ref = np.median(p[p.min(1) >= np.percentile(p.min(1), 50)], 0)
    gain = lin(np.array([232., 232, 232])) / lin(ref); gain = gain.mean()**.15 * gain**.85
    x = lin(img)*gain; x = np.where(x > .82, .82 + .18*(1-np.exp(-(x-.82)/.18)), x); img = enc(x)
    img = np.clip((img - 14) * 255/241, 0, 255); g = img.mean(-1, keepdims=True); img = np.clip(g + (img-g)*1.06, 0, 255)
    # the clear lid picks up the room's colour: mostly neutral, and its shine held back; the rim too
    lidy = apply(A, np.array([quad[0], quad[1]], float)).mean(0)[1]
    w = np.clip((lidy - Y)/10 + .5, 0, 1)
    ex = np.clip((np.abs(X - N/2) - (np.ptp(Q[:, 0])/2*.93 - (Y - lidy)*.045/.58*.55 - 20))/40, 0, 1) * (1 - w)
    g = img.mean(-1, keepdims=True); keep = 1 - np.maximum(w*.62, ex*.6)[..., None]
    img = g + (img - g)*keep; img = img*(1 - w[..., None]) + (255*(img/255)**1.35*.97)*w[..., None]
    # the logo oval, from the sharper shot (which wraps round a pail: undo the wrap)
    x0, x1, y0, y1 = oval; B = apply(A, np.array([(x0,(y0+y1)/2),(x1,(y0+y1)/2),((x0+x1)/2,y0),((x0+x1)/2,y1)], float))
    o = (B[0]+B[1])/2; rx, ry = np.linalg.norm(B[1]-B[0])/2, abs(B[3,1]-B[2,1])/2; o[1] = (B[2,1]+B[3,1])/2
    dx, dy = (X-o[0])/rx, (Y-o[1])/ry; ph = np.arcsin(232/415)
    logo = sample(old, 632 + 415*np.sin(np.clip(dx, -1.2, 1.2)*ph), 501 + 141*dy)
    m = np.clip((1 - np.sqrt(dx**2+dy**2))*rx*.8 + .5, 0, 1)[..., None] * np.clip(Y - lidy + 2, 0, 1)[..., None]
    img = img*(1-m) + logo*m
    np.dstack([np.clip(img, 0, 255), alpha*255]).round().astype(np.uint8).tofile(f"{D}/{k}.rgba"); print(k, ref, s)
