"""Unwraps the round packs in the client's phone photos (2026-12-29) into flat labels.

The photos look down at the packs from close by, so each pack is fitted as a real cone seen by a real camera
(marks read off the photo: the circle under the lid, the circle at the base, the two sides). The fit gives the
pack's true proportions and lets every label pixel be read at its own angle and height: nothing is redrawn.

Run with Blender's own Python (it has numpy):  python.exe unwrap_pack_photos.py <raw dir>
<raw dir>/<id>.rgb  is the photo as raw 8-bit RGB at 3x size (2880 x 3840), written by prep_pack_photos.mjs.
Out: <raw dir>/<id>.tex (raw RGB) and <raw dir>/fit.json
"""
import json, math, sys
import numpy as np

D = sys.argv[1]
S = 3
PX, PY = 480.0, 640.0
# marks in photo pixels (960 x 1280): top circle, base circle, sides
M = {
 "km-eggshell": ([(160,403),(458,415),(750,400)], [(458,1051),(325,1024),(601,1024)], [(180,640),(201,875),(738,640),(722,875)]),
 "sisar-putty": ([(152,343),(490,358),(843,329)], [(484,1081),(307,1032),(696,1043)], [(190,590),(219,814),(808,814),(824,590)]),
 "lakers-putty": ([(232,438),(505,448),(769,429)], [(514,1024),(328,975),(683,993)], [(268,864),(741,864)]),
 "luxses-glue-4kg": ([(194,552),(411,573),(727,552)], [(228,924),(415,997),(696,939),(290,972),(606,983)], [(208,740),(716,740)]),
 "luxses-glue-1kg": ([(222,527),(443,555),(675,533)], [(260,923),(447,970),(635,917),(303,953),(597,947)], [(240,723),(653,737)]),
 "luxses-decorative-4kg": ([(191,598),(471,640),(764,602)], [(230,1012),(480,1098),(710,999),(302,1062),(649,1065)], [(209,809),(737,809)]),
 "luxses-decorative-1kg": ([(257,545),(474,572),(697,543)], [(302,947),(490,1003),(676,939),(354,983),(618,984)], [(278,743),(687,743)]),
 "sisar-fabiano": ([(306,646),(465,654),(624,630)], [(335,952),(473,990),(603,946),(372,977),(557,980)], [(320,790),(612,790)]),
 "luxses-fabiano": ([(254,667),(414,678),(569,655)], [(284,955),(420,1010),(559,952),(325,995),(520,990)], [(270,819),(564,819)]),
 "sisar-decorative": ([(282,626),(455,639),(622,617)], [(318,935),(461,987),(603,929),(362,974),(553,974)], [(302,790),(611,790)]),
}
PHI = np.linspace(-math.pi/2, math.pi/2, 181)

def cam(p):
    pitch, roll, tx, ty, tz = p[1:6]
    cp, sp, cr, sr = math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    # object: x right, y down (axis), z towards the camera is -z; the camera looks down by `pitch`
    Rx = np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])
    Rz = np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])
    return Rz @ Rx, np.array([tx,ty,tz])

def project(p, X):
    R, t = cam(p)
    Y = X @ R.T + t
    f = math.exp(p[0])
    return np.stack([PX + f*Y[...,0]/Y[...,2], PY + f*Y[...,1]/Y[...,2]], -1)

def surf(p, phi, h):          # h: 0 top .. 1 base
    H, rb = p[6], p[7]
    r = 1 + (rb-1)*h
    return np.stack([r*np.sin(phi), h*H*np.ones_like(phi), -r*np.cos(phi)], -1)

def near(curve, pt):
    a, b = curve[:-1], curve[1:]
    d = b-a; q = np.array(pt)
    t = np.clip(((q-a)*d).sum(-1)/((d*d).sum(-1)+1e-9), 0, 1)
    v = a + d*t[:,None] - q
    return v[np.argmin((v*v).sum(-1))]

def residual(p, m):
    top, bot, sil = m
    out = []
    ct = project(p, surf(p, PHI, np.zeros_like(PHI))); cb = project(p, surf(p, PHI, np.ones_like(PHI)))
    for q in top: out += list(near(ct, q))
    for q in bot: out += list(near(cb, q))
    hs = np.linspace(0, 1, 9)
    P = project(p, surf(p, PHI[None,:]*np.ones((9,1)), hs[:,None]*np.ones((1,181))))
    L, Rr = P[...,0].min(1), P[...,0].max(1)
    yl = P[np.arange(9), P[...,0].argmin(1), 1]; yr = P[np.arange(9), P[...,0].argmax(1), 1]
    for x, y in sil:
        out.append(0.5*((np.interp(y, yl, L) if x < 480 else np.interp(y, yr, Rr)) - x))
    out.append((p[0]-math.log(1000))*12)      # a phone's main lens; weak prior
    out.append(p[2]*40)
    return np.array(out)

fits = {}
for k, m in M.items():
    w = m[0][2][0]-m[0][0][0]
    z = 1000*2/w
    best = None
    for pitch in (0.15, 0.35, 0.55):
        p = np.array([math.log(1000), pitch, 0, 0, (m[0][1][1]-640)/1000*z, z, 2.1, 0.85])
        lam = 1e-2; r = residual(p, m); c = r@r
        for _ in range(120):
            J = np.stack([(residual(p+np.eye(8)[i]*1e-5, m)-r)/1e-5 for i in range(8)], 1)
            A = J.T@J
            d = np.linalg.solve(A + lam*np.diag(np.diag(A)+1e-9), -J.T@r)
            q = p+d; r2 = residual(q, m); c2 = r2@r2
            if c2 < c:
                done = c-c2 < 1e-7; p, r, c, lam = q, r2, c2, lam*0.4
                if done: break
            else: lam *= 4
            if lam > 1e12: break
        if best is None or c < best[1]: best = (p, c)
    p, c = best
    fits[k] = p
    print(f"{k:22s} err {math.sqrt(c/16):5.2f}px f {math.exp(p[0]):6.0f} pitch {math.degrees(p[1]):5.1f} H {p[6]:.3f} rb {p[7]:.3f}")

report = {}
W = 3000
for k, p in fits.items():
    src = np.fromfile(f"{D}/{k}.rgb", np.uint8).reshape(1280*S, 960*S, 3).astype(np.float32)
    ext = -0.02 if k not in ("km-eggshell",) else -0.02
    TH = int(W * p[6] / (math.pi * (1+p[7])/2))
    phi = (np.arange(W)+.5)/W*math.pi - math.pi/2
    h = (np.arange(TH)+.5)/TH
    PH, HH = np.meshgrid(phi, h)
    q = project(p, surf(p, PH, HH))
    x = np.clip(q[...,0]*S, 0, 960*S-2); y = np.clip(q[...,1]*S, 0, 1280*S-2)
    x0, y0 = x.astype(int), y.astype(int); fx, fy = (x-x0)[...,None], (y-y0)[...,None]
    t = (src[y0,x0]*(1-fx)+src[y0,x0+1]*fx)*(1-fy)+(src[y0+1,x0]*(1-fx)+src[y0+1,x0+1]*fx)*fy
    np.clip(t,0,255).astype(np.uint8).tofile(f"{D}/{k}.tex")
    report[k] = {"W": W, "TH": TH, "H": float(p[6]), "rb": float(p[7]), "p": [float(v) for v in p]}
json.dump(report, open(f"{D}/fit.json","w"), indent=1)
