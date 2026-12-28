"""Evens out the unwrapped labels (unwrap_pack_photos.py): white balance from the label's own white, the uneven
warehouse light removed, the artwork centred, the unseen edges continued. The print itself stays the photo's.

python.exe clean_pack_labels.py <raw dir> [ids...]     (Blender's own Python)
Out: <raw dir>/<id>.lab  (raw RGB, same size as <id>.tex, spanning -90..90 degrees around the front)
"""
import json, os, sys
import numpy as np

D = sys.argv[1]
fit = json.load(open(f"{D}/fit.json"))
# white: a patch holding white print, and what it should be. ok: the part of the photo that is the pack
# (left, right). swap: beyond the left/right edge, rows v0..v1 continue as the plain row vs does. mid: the artwork's centre. slope: how the art runs at the left/right edge (down per unit).
C = {
 "km-eggshell": dict(white=(.38,.60,.06,.25), ok=(.135,.795), mid=.485, swap=[("R",.20,1.01,.58),("L",.55,1.01,.5)]),
 "sisar-putty": dict(white=(.21,.45,.26,.45), ok=(.115,.80), mid=.46, slope=(0,-.5), light=("yellow",), swap=[("L",.48,.64,.44)]),
 "lakers-putty": dict(white=(.17,.46,.12,.36), ok=(.135,.999), mid=.478, light=("yellow",), swap=[("L",.41,.86,.60)]),
 "luxses-glue-4kg": dict(white=(.2,.5,.78,.95), to=(226,222,212), ok=(.105,.80), mid=.48, slope=(0,-.45)),
 "luxses-glue-1kg": dict(white=(.25,.55,.74,.92), to=(226,222,212), ok=(.135,.86), mid=.53, slope=(0,-.45)),
 "luxses-decorative-4kg": dict(white=(.37,.66,.77,.87), ok=(.178,.812), mid=.508, light=("red",), swap=[("L",.38,.66,.34),("R",.38,.66,.34),("L",.94,1.01,.93)]),
 "luxses-decorative-1kg": dict(white=(.31,.66,.77,.88), ok=(.15,.838), mid=.49, gamma=.86, light=("red",), swap=[("L",.38,.66,.34),("R",.38,.66,.34)]),
 "sisar-fabiano": dict(white=(.18,.22,.28,.6), to=(214,213,211), ok=(.135,.85), mid=.495),
 "luxses-fabiano": dict(white=(.22,.77,.03,.2), ok=(.13,.88), mid=.495, plain=.80),
 "sisar-decorative": dict(white=(.29,.69,.38,.53), ok=(.125,.885), mid=.492, slope=(0,-.25)),
}
LAV, CREAM, ORANGE, HEX, BACK = (190,184,196), (250,214,144), (246,158,26), (250,246,235), (253,240,205)
# the glue label is four flat colours: its areas, corner by corner
FLAT = {
 "luxses-glue-4kg": dict(areas=[
   (LAV, [(.145,-.1),(.95,-.1),(.95,.13),(.82,.205),(.65,.285),(.5,.36),(.4,.415),(.28,.48),(.28,.625),(.145,.585)]),
   (CREAM, [(.28,.48),(.4,.415),(.5,.36),(.65,.285),(.82,.205),(.95,.13),(.95,.38),(.82,.44),(.7,.485),(.55,.53),(.41,.56),(.41,.685),(.28,.625)]),
   (ORANGE, [(.41,.56),(.55,.53),(.7,.485),(.82,.44),(.95,.38),(.95,1.1),(.55,1.1),(.555,1),(.575,.745),(.41,.685)]),
   (HEX, [(.145,.585),(.28,.625),(.41,.685),(.575,.745),(.555,1),(.55,1.1),(.145,1.1)]),
   (BACK, [(-.1,-.1),(.145,-.1),(.145,1.1),(-.1,1.1)])],
   bare=(CREAM, BACK), heal=[(.195,.215,.17,.22),(.61,.68,.665,.73),(0,1,.975,1),(0,.305,-1,.05),(.40,1,-1,.05)]),
 "luxses-glue-1kg": dict(areas=[
   (LAV, [(.213,-.1),(.95,-.1),(.95,.27),(.88,.33),(.75,.40),(.6,.465),(.45,.52),(.33,.555),(.33,.67),(.22,.63)]),
   (CREAM, [(.33,.555),(.45,.52),(.6,.465),(.75,.40),(.88,.33),(.95,.27),(.95,.5),(.88,.525),(.7,.575),(.55,.60),(.46,.615),(.465,.71),(.33,.67)]),
   (ORANGE, [(.46,.615),(.55,.60),(.7,.575),(.88,.525),(.95,.5),(.95,1.1),(.60,1.1),(.605,1),(.63,.757),(.465,.71)]),
   (HEX, [(.22,.63),(.33,.67),(.465,.71),(.63,.757),(.605,1),(.60,1.1),(.235,1.1),(.228,.95)]),
   (BACK, [(-.1,-.1),(.199,-.1),(.213,.6),(.221,1.1),(-.1,1.1)])],
   bare=(CREAM,), print_from=((.592,.862,.60,.735),(.532,.80,.535,.68)), heal=[(0,1,.955,1),(0,.325,-1,.05),(.44,1,-1,.06)]),
}

lin = lambda a: np.power(np.clip(a, 0, 255) / 255, 2.2)
srgb = lambda a: np.power(np.clip(a, 0, 1), 1 / 2.2) * 255

def box(a, r):
    for ax in (0, 1):
        n = a.shape[ax]
        p = np.concatenate([np.zeros_like(np.take(a, [0], ax)), np.cumsum(a, ax, dtype=np.float64)], ax)
        hi = np.minimum(np.arange(n) + r + 1, n); lo = np.maximum(np.arange(n) - r, 0)
        a = (np.take(p, hi, ax) - np.take(p, lo, ax))
    return a

def inside(poly, U, V):
    m = np.zeros(U.shape, bool)
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if y0 == y1: continue
        m ^= ((y0 > V) != (y1 > V)) & (U < (x1 - x0) * (V - y0) / (y1 - y0) + x0)
    return m

def up(a, h, w):
    H, W = a.shape[:2]
    y = np.clip((np.arange(h) + .5) * H / h - .5, 0, H - 1.001); x = np.clip((np.arange(w) + .5) * W / w - .5, 0, W - 1.001)
    y0, x0 = y.astype(int), x.astype(int); fy = (y - y0)[:, None, None]; fx = (x - x0)[None, :, None]
    r = a[y0] * (1 - fy) + a[y0 + 1] * fy
    return r[:, x0] * (1 - fx) + r[:, x0 + 1] * fx

def flatten(t, cfg, ok):
    h, w = t.shape[:2]; q = 6
    s = t[: h // q * q, : w // q * q].reshape(h // q, q, w // q, q, 3).mean((1, 3))
    U, V = np.meshgrid((np.arange(w // q) + .5) / (w // q), (np.arange(h // q) + .5) / (h // q))
    grounds = []
    for col, poly in cfg["areas"]:
        m = inside(poly, U, V).astype(np.float64)
        core = (box(m, 3) > 48.5) & (U > ok[0]) & (U < ok[1])                           # away from the border
        ref = np.median(s[core], 0)
        T = 22; gh, gw = s.shape[0] // T + 1, s.shape[1] // T + 1   # local medians: the light falls off across the pack
        cells = np.zeros((gh, gw, 3)); cn = np.zeros((gh, gw))
        for a in range(gh):
            for b in range(gw):
                z = s[a*T:(a+1)*T, b*T:(b+1)*T][core[a*T:(a+1)*T, b*T:(b+1)*T]]
                if len(z) > 60:
                    lum = z.sum(1); cells[a, b] = np.median(z[lum >= np.median(lum)] if col[2] > 170 else z[lum <= np.median(lum) + 30], 0); cn[a, b] = 1
        for _ in range(40):                                 # spread to the cells without a reading
            n = box(cn, 1); f = box(cells * cn[..., None], 1) / np.maximum(n, 1)[..., None]
            cells = np.where(cn[..., None] > 0, cells, f); cn = np.maximum(cn, (n > 0) * 1.0)
        g = up(cells, *s.shape[:2])
        for r in (12,):
            k = core & (np.abs(s - g).max(-1) < 30)
            kw = box(k * 1.0, r)[..., None]
            n = box(s * k[..., None], r) / np.maximum(kw, 1e-6)
            trust = np.clip(kw / (0.12 * (2 * r + 1) ** 2), 0, 1)
            g = n * trust + g * (1 - trust)
        grounds.append((np.array(col, float), up(g, h, w), poly))
    U, V = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    owner = np.full((h, w), -1)
    for i, (_, _, poly) in enumerate(grounds): owner[inside(poly, U, V)] = i
    # near a border the photo decides which side a pixel is on; the border is then smoothed into a clean curve
    n = len(grounds); score = []
    small = np.stack([(owner == i)[::q, ::q] * 1.0 for i in range(n)], -1)
    reach = up(box(small, 3), h, w)
    best = np.full((h, w), 1e9); reg = np.maximum(owner, 0)
    for i, (col, g, _) in enumerate(grounds):
        d = np.where(reach[..., i] > 48.9, -1, np.where(reach[..., i] > .5, np.abs(t - g).max(-1), 1e8))
        reg = np.where(d < best, i, reg); best = np.minimum(best, d)
    seen = (U > ok[0]) & (U < ok[1]); reg = np.where(seen | (owner < 0), reg, owner)
    soft = np.stack([box(box((reg == i) * 1.0, 11), 7) for i in range(n)], -1); soft /= soft.sum(-1, keepdims=True)
    wt = np.clip((soft - .5) * 5 + .5, 0, 1); wt /= np.maximum(wt.sum(-1, keepdims=True), 1e-6)
    main = soft.argmax(-1); inner = np.clip((soft.max(-1) - .9) / .1, 0, 1)
    out = sum(wt[..., i:i+1] * grounds[i][0] for i in range(n))
    for i, (col, g, _) in enumerate(grounds):
        c = tuple(col)
        if c in cfg.get("bare", ()): continue
        dist = np.abs(t - g).max(-1); rel = np.clip(t / np.maximum(g, 1), 0, 1.6)
        lo, hi = (5, 14) if c in (HEX, BACK) else (12, 44) if c == ORANGE else (13, 34)   # the pattern on white is faint
        a = np.clip((dist - lo) / (hi - lo), 0, 1)
        for u0, u1, v0, v1 in cfg["heal"]: a = np.where((U > u0) & (U < u1) & (V > v0) & (V < v1), 0, a)
        if c == ORANGE:
            a = np.where(t[..., 2] > g[..., 2] + 6, a, 0); ink = np.full(t.shape, 252.)          # its print is white
            if "print_from" in cfg:
                f = np.load(f"{D}/orange-print.npy"); (a0, a1, b0, b1), (s0, s1, r0, r1) = cfg["print_from"]
                m = (U > a0) & (U < a1) & (V > b0) & (V < b1)
                yy = ((r0 + (V - b0) / (b1 - b0) * (r1 - r0)) * f.shape[0]).clip(0, f.shape[0]-1).astype(int)
                xx = ((s0 + (U - a0) / (a1 - a0) * (s1 - s0)) * f.shape[1]).clip(0, f.shape[1]-1).astype(int)
                a = np.where(m, f[yy, xx], 0)
            else: np.save(f"{D}/orange-print.npy", np.where((main == i) & seen, a * inner, 0).astype(np.float32))
        elif c in (HEX, BACK):
            ink = col * np.clip(rel, 0, 1.02) ** 1.5
            if c == HEX and "print_from" in cfg:                 # the pattern, worn off on this tub, from the other size
                f = np.load(f"{D}/hex-print.npy")
                yy = ((.585 + (V - .63) * 1.1) * f.shape[0]).clip(0, f.shape[0]-1).astype(int); xx = ((.145 + (U - .22) * 1.05) * f.shape[1]).clip(0, f.shape[1]-1).astype(int)
                ink = col * f[yy, xx]; a = np.where(U < .60, 1., 0)
            elif c == HEX: np.save(f"{D}/hex-print.npy", (1 + (np.clip(rel, 0, 1.02) ** 1.5 - 1) * (a * inner * (main == i))[..., None]).astype(np.float32))
        else:
            red = np.clip((rel[..., 0] - rel[..., 2] - .4) / .25, 0, 1)[..., None]
            ink = col * rel.mean(-1, keepdims=True) * (1 - red) + t * (col.sum() / np.maximum(g.sum(-1, keepdims=True), 1)) * red
        a = (a * inner * (main == i) * seen)[..., None]
        out = out * (1 - a) + ink * a
    raw = (owner < 0) & seen
    out = np.where(raw[..., None], t * 1.1, out)
    return np.clip(out, 0, 255)

def finish_lakers(t):
    """The photo shows this pail turned, so the right end of its label is out of sight. It is completed from the
    company's own print: the black panel from the older Lakers pack shot (same artwork), the last "y" of Putty from
    the "y" of Acrylic, the corner of the Paints tag from its other corner."""
    h, w = t.shape[:2]
    old = np.fromfile(f"{D}/lakers-old.rgb", np.uint8).reshape(1254, 1254, 3).astype(np.float32)
    U, V = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
    orange = np.median(t[int(.55*h):int(.56*h), int(.62*w):int(.645*w)].reshape(-1, 3), 0)
    o = t.copy()
    def pick(img, u, v):
        return img[np.clip(v * img.shape[0], 0, img.shape[0]-1).astype(int), np.clip(u * img.shape[1], 0, img.shape[1]-1).astype(int)]
    # orange ground, then the grey sweep running up to the right
    r = (U > .772) & (V > .37); base = t[:, int(.760*w):int(.772*w)].mean(1)
    vv = np.clip(V + 1.2 * (U - .772), 0, .999)
    sweep = base[(vv * h).astype(int)]
    warm = np.clip((sweep[..., 0] - sweep[..., 2] - 70) / 50, 0, 1)[..., None]
    o[r] = np.where((V > .60)[..., None], sweep * (1 - warm) + orange * warm, orange)[r]
    # second t is in the photo; the y comes from "Acrylic"
    k_ = (U > .725) & (U < .7875) & (V > .452) & (V < .60) & ((V < .55) | (U < .772))
    a = (np.clip((150 - box(t.max(-1), 1) / 9) / 70, 0, 1) * k_)[..., None]
    on = (np.clip((U - .725) / .03, 0, 1) * k_)[..., None]
    o = o * (1 - on) + (orange * (1 - a) + np.array([22., 18, 18]) * a) * on
    keep = (U > .771) & (U < .7795) & (V > .36) & (V < .432); o[keep] = t[keep]
    o[(U < .16) & (V < .378)] = (24, 20, 21)
    y = pick(t, U - .789 + .2905, V)
    a = np.clip((190 - y.max(-1)) / 110, 0, 1)[..., None]
    r = (U > .789) & (U < .8325) & (V > .458) & (V < .592)
    o[r] = (o * (1 - a) + np.array([22., 18, 18]) * a)[r]
    # the tag's right corner
    r = (U > .7795) & (V > .36) & (V < .432); o[r] = pick(t, 1.462 - U, V)[r]
    r = (U > .84) & (V > .36) & (V < .432); o[r] = t[(V * h).astype(int), int(.622 * w)][r]
    r = (U > .772) & (U < .782) & (V >= .432) & (V < .448); o[r] = t[(V * h).astype(int), int(.765 * w)][r]
    # the black panel
    phi = np.clip((U + .022 - .5) * np.pi, -1.5, 1.5); yy = 283 + V / .00117
    x = 627 + (437 - (yy - 300) * .041) * np.sin(phi)
    dark = np.array([24., 20, 21])
    p = old[np.clip(yy, 0, 1253).astype(int), np.clip(x, 0, 1253).astype(int)]
    p = np.where((U > .878)[..., None], dark, p)
    r = ((V < .105) & (U > .696)) | ((V >= .105) & (V < .205) & (U > .768)) | ((V >= .205) & (V < .362) & (U > .736))
    o[r] = p[r]
    r = (U > .775) & (V >= .362) & (V < .381); o[r] = dark
    return o

for k in (sys.argv[2:] or C):
    c = C[k]; W, H = fit[k]["W"], fit[k]["TH"]
    t = np.fromfile(f"{D}/{k}.tex", np.uint8).reshape(H, W, 3).astype(np.float32)
    a, b, y0, y1 = c["white"]
    p = t[int(y0*H):int(y1*H), int(a*W):int(b*W)].reshape(-1, 3)
    m = p.min(1); p = p[(m >= np.percentile(m, 88)) & (m <= np.percentile(m, 99.5))]
    ref = np.median(p, 0)
    gain = lin(np.array(c.get("to", (249, 249, 249)), float)) / lin(ref)
    x = lin(t) * gain
    x = np.where(x > .8, .8 + .2 * (1 - np.exp(-(x - .8) / .2)), x)      # soft shoulder
    t = srgb(x).astype(np.float32)
    o0, o1 = c["ok"]
    body = t[:, int(o0*W):int(o1*W)]
    black = 0 if k in FLAT else np.percentile(body.max(-1), .7)
    t = np.clip((t - black * .85) * (255 / (255 - black * .85)), 0, 255)
    if "light" in c:                                                    # light across the pack, read from its main colour
        r, g, bl = t[..., 0], t[..., 1], t[..., 2]
        mk = {"yellow": (r > 110) & (g > r * .3) & (g < r * .95) & (bl < r * .4), "red": (r > 45) & (g < r * .45) & (bl < r * .45)}[c["light"][0]]
        n = 160; med = np.full(n, np.nan)
        for i in range(int(o0*n), int(np.ceil(o1*n))):
            z = r[:, i*W//n:(i+1)*W//n][mk[:, i*W//n:(i+1)*W//n]]
            if z.size > 900: med[i] = np.median(z)
        good = ~np.isnan(med); med = np.interp(np.arange(n), np.nonzero(good)[0], med[good])
        ker = np.hanning(9); med = np.convolve(np.pad(med, 4, "edge"), ker / ker.sum(), "valid")
        G = np.clip(np.percentile(med, 70) / med, .7, 2.3)
        G = np.interp((np.arange(W) + .5) / W * n - .5, np.arange(n), G)
        G = np.stack([G] * 3, -1)
        if c["light"][0] == "yellow":                                   # the bounce off the orange drums turns yellow to orange
            q = np.full(n, np.nan)
            for i in range(int(o0*n), int(np.ceil(min(o1, .80)*n))):
                m = mk[:, i*W//n:(i+1)*W//n]; z = t[:, i*W//n:(i+1)*W//n][m]
                if len(z) > 900: q[i] = np.median(z[:, 1] / z[:, 0])
            good = ~np.isnan(q); q = np.interp(np.arange(n), np.nonzero(good)[0], q[good])
            q = np.convolve(np.pad(q, 6, "edge"), np.hanning(13) / np.hanning(13).sum(), "valid")
            q = np.interp((np.arange(W) + .5) / W * n - .5, np.arange(n), np.clip(np.percentile(q, 75) / q, 1, 1.5))
            hue = np.clip((r - bl) / np.maximum(r, 1) * 2.2 - .7, 0, 1) * (g > r * .3) * np.clip((r - 110) / 60, 0, 1)      # only on the yellow itself
            t[..., 1] *= 1 + (q[None] - 1) * hue
        x = lin(t) * (G ** 1.9)[None]
        t = srgb(np.where(x > .8, .8 + .2 * (1 - np.exp(-(x - .8) / .2)), x))
    if k in FLAT: t = flatten(t, FLAT[k], c["ok"])
    if k in FLAT: o0, o1 = .02, .94
    if "gamma" in c: t = 255 * (t / 255) ** c["gamma"]
    if k == "lakers-putty": t = finish_lakers(t)
    if "plain" in c:                                                    # bare white plastic beside the label
        u0 = int(c["plain"] * W); z = t[:, u0:]; grey = z.mean(-1, keepdims=True); t[:, u0:] = grey + (z - grey) * .2
    # centre, then continue what the camera could not see from the last clean column, along the artwork's slope
    u = (np.arange(W) + .5) / W + (c["mid"] - .5); v = (np.arange(H) + .5) / H
    U, V = np.meshgrid(u, v)
    sl = c.get("slope", (0, 0))
    over = np.where(U < o0, U - o0, np.where(U > o1, U - o1, 0))
    V2 = np.clip(V - over * np.where(U < o0, sl[0], sl[1]) * (np.clip((V-.3)/.2, 0, 1)), 0, .999)
    for side, v0, v1, vs in c.get("swap", []):
        out_ = (U < o0) if side == "L" else (U > o1)
        V2 = np.where(out_ & (V > v0) & (V < v1), vs, V2)
    xi = np.clip(np.clip(U, o0, o1) * W, 0, W-1).astype(int); yi = np.clip(V2 * H, 0, H-1).astype(int)
    o = t[yi, xi]
    out_ = (U < o0) | (U > o1); r = 7                                    # the continued part stays soft, never streaky
    cs = np.cumsum(np.pad(o, ((r + 1, r), (0, 0), (0, 0)), "edge"), 0, dtype=np.float64)
    o = np.where(out_[..., None], (cs[2*r+1:] - cs[:-2*r-1]) / (2*r+1), o)
    # a little more colour, as in the older pack shots
    y = o @ np.array([.3, .59, .11]); o = y[..., None] + (o - y[..., None]) * 1.08
    np.clip(o, 0, 255).astype(np.uint8).tofile(f"{D}/{k}.lab")
    print(k, "white", ref.round(), "black", round(float(black)))
