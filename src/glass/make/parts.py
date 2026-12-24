"""Turns the pieces of the Khronos shoe into solid parts. Everything is in millimetres:
heel at x = 0, toe near x = 298, ground at y = 0, +z is the outer side."""
import io
import json
import struct

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree, Delaunay

from mesh import edges, flatten, grid, join, loop, loop_flat, normals, rims, shell, smooth_field, weld
from rays import Rays

# Real thicknesses, docs/research/design.md section 3 (RunRepeat averages for an everyday sneaker)
OUTSOLE, INSOLE, LIP = 5.1, 4.9, 5.4  # LIP: how far the foam climbs over the upper. Under 6.35 mm, so it is no band
BAND = 9.5  # with a band, the rubber climbs this far over the upper. Over 6.35 mm

smooth = lambda a, s, axis=0: gaussian_filter1d(a, s, axis=axis, mode="wrap")
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def read_source(path):
    """The one mesh of the original, split into its 25 loose pieces. Its pictures are used only to tell knit from lining."""
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    g, data = json.loads(b[20 : 20 + n]), b[28 + n :]

    def view(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        w = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
        t = {5126: np.float32, 5125: np.uint32}[a["componentType"]]
        return np.frombuffer(data, t, a["count"] * w, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w)

    prim = g["meshes"][0]["primitives"][0]
    P = view(prim["attributes"]["POSITION"]).astype(float)
    UV = view(prim["attributes"]["TEXCOORD_0"]).astype(float)
    F = view(prim["indices"]).reshape(-1, 3).astype(int)
    m = np.array(g["nodes"][2]["matrix"]).reshape(4, 4)
    P = (P * m[0, 0] + m[3, :3]) * 1000
    P[:, 0] -= P[:, 0].min()
    v = g["bufferViews"][g["images"][1]["bufferView"]]
    pic = np.asarray(Image.open(io.BytesIO(data[v["byteOffset"] : v["byteOffset"] + v["byteLength"]])).convert("RGB")) / 255.0
    c = np.clip((UV[F].mean(1) * 2048).astype(int), 0, 2047)
    rgb = pic[c[:, 1], c[:, 0]]
    knit = rgb[:, 2] - rgb[:, 0] > 0.15
    # loose pieces, biggest first
    _, inv = np.unique(np.round(P, 3), axis=0, return_inverse=True)
    G = inv.ravel()[F]
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components

    k = G.max() + 1
    A = sp.coo_matrix((np.ones(2 * len(G)), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (k, k))
    lab = connected_components(A, directed=False)[1][G[:, 0]]
    ids, cnt = np.unique(lab, return_counts=True)
    rank = np.empty(ids.max() + 1, int)
    rank[ids[np.lexsort((ids, -cnt))]] = np.arange(len(ids))
    return P, UV / 1.875e-3, F, rank[lab], knit


# ---------------------------------------------------------------- the sole, traced and rebuilt

MID = lambda x: np.interp(x, [0, 60, 120, 200, 250, 300], [0, 0, 2, 6, 3, -1])  # a line down the middle


class Trace:
    """The outside of the original sole and upper, measured from a flat-bottomed copy.
    base(x) is how far the underside is off the ground (it rises at the toe)."""

    def __init__(self, sole, upper, n=300):
        P, F = sole
        xs = np.linspace(2, 296, 148)
        h = Rays(P, F).hit(np.stack([xs, np.full_like(xs, -60), MID(xs)], 1), np.tile([0, 1, 0], (len(xs), 1))) - 60
        ok = np.isfinite(h)
        f = PchipInterpolator(xs[ok], gaussian_filter1d(np.maximum(h[ok], 0), 2.5))
        lo, hi = xs[ok][0], xs[ok][-1]
        self.base = lambda x: np.maximum(f(np.clip(x, lo, hi)), 0)
        self.sole, self.upper = self.flat(P), self.flat(upper[0])
        self.R, self.RU = Rays(self.sole, F), Rays(self.upper, upper[1])
        t = np.linspace(0, 2 * np.pi, 400, endpoint=False)
        a = np.stack([150 + 210 * np.cos(t), np.full(400, 8.0), 2 + 130 * np.sin(t)], 1)
        s = np.clip(a[:, 0], 45, 255)
        d = unit(np.stack([s, np.full(400, 8.0), MID(s)], 1) - a)
        C = a + d * self.R.hit(a, d)[:, None]
        for _ in range(3):
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([C, C[:1]]), axis=0), axis=1))]
            u = np.linspace(0, L[-1], n, endpoint=False)
            C = smooth(np.stack([np.interp(u, L, np.r_[C[:, k], C[0, k]]) for k in range(3)], 1), 1.4)
        C[:, 1] = 0
        T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0))
        N = np.stack([T[:, 2], 0 * T[:, 0], -T[:, 0]], 1)
        self.C, self.N = C, N if ((C - C.mean(0)) * N).sum() > 0 else -N
        self.u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([C, C[:1]]), axis=0), axis=1))]
        ring = max(rims(F), key=len)
        rp = self.sole[ring]
        self.rim = smooth(rp[cKDTree(rp[:, [0, 2]]).query(C[:, [0, 2]], k=6)[1], 1].mean(1), 8)
        # the side wall: how far out it is at 24 heights
        self.f = np.linspace(0, 1, 24)
        W = np.zeros((n, 24))
        for j, f_ in enumerate(self.f):
            y = 3 + f_ * (self.rim - 4.2)
            o = C + self.N * 45
            o[:, 1] = y
            W[:, j] = 45 - self.R.hit(o, -self.N)
        for j in range(2, 24):  # a ray that slips over the rim hits the far side: carry the slope on instead
            slip = ~(W[:, j] > W[:, j - 1] - 2.5)
            W[slip, j] = (W[:, j - 1] + np.clip(W[:, j - 1] - W[:, j - 2], -0.8, 0.3))[slip]
        for j, f_ in enumerate(self.f):  # near the top the foam lies over the upper, all the way round
            y = 3 + f_ * (self.rim - 4.2)
            o = C + self.N * 60
            o[:, 1] = y
            a = 60 - self.RU.hit(o, -self.N)
            W[:, j] = np.maximum(W[:, j], np.where(np.isfinite(a) & (a > -9), a + 1.1, -99) - 9 * (1 - step(self.rim - 5, self.rim - 2, y)))
        self.W = smooth(gaussian_filter1d(W, 1.0, axis=1), 3.0)
        # the bed the foot rests on: level at the heel, following the rim in front of it
        x = np.r_[0, 100, 120, 150, 166, 200, 235, 252, 268, 285, 300]
        y = np.r_[31, 31, 31.4, 28.2, 26, 21.3, 18, 16.8, 15.5, 14.9, 14.6]
        self.bed = PchipInterpolator(x, y - LIP)

    def flat(self, P):
        Q = P.copy()
        Q[:, 1] -= self.base(Q[:, 0])
        return Q

    def lift(self, P):
        Q = P.copy()
        Q[:, 1] += self.base(Q[:, 0])
        return Q

    def wall(self, y):
        """How far out the side is at height y (one height per outline point)."""
        t = np.clip((y - 3) / (self.rim - 4.2), 0, 1) * 23
        i = np.minimum(t.astype(int), 22)
        r = np.arange(len(y))
        return self.W[r, i] * (1 - t + i) + self.W[r, i + 1] * (t - i)

    def row(self, out, y):
        P = self.C + self.N * np.broadcast_to(out, len(self.C))[:, None]
        P[:, 1] = y
        return P


def inside(poly, q):
    x, y = q[:, 0], q[:, 1]
    a, b = poly, np.roll(poly, -1, 0)
    c = np.zeros(len(q), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        hit = (y0 > y) != (y1 > y)
        c ^= hit & (x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-12) + x0)
    return c


def fill(ring, height, up=True, gap=5.0):
    """A flat-ish face inside a closed outline, evenly meshed. height(x, z) gives y; the outline keeps its own."""
    poly = ring[:, [0, 2]]
    lo, hi = poly.min(0), poly.max(0)
    gx, gz = np.meshgrid(np.arange(lo[0], hi[0], gap), np.arange(lo[1], hi[1], gap * 0.866), indexing="ij")
    gx = gx + (np.arange(gz.shape[1]) % 2) * gap / 2
    q = np.stack([gx.ravel(), gz.ravel()], 1)
    q = q[inside(poly, q)]
    q = q[cKDTree(poly).query(q)[0] > gap * 0.55]
    pts = np.vstack([poly, q])
    T = Delaunay(pts).simplices
    T = T[inside(poly, pts[T].mean(1))]
    P = np.stack([pts[:, 0], np.r_[ring[:, 1], height(q[:, 0], q[:, 1])], pts[:, 1]], 1)
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])[:, 1]
    T = np.where((n > 0)[:, None] == up, T, T[:, ::-1])
    return P, T, P[T][:, :, [0, 2]]


def loft(tr, rows):
    """Walls that follow the outline: a list of (how far out, height)."""
    pts = np.stack([tr.row(o, y) for o, y in rows])
    d = np.linalg.norm(np.diff(pts, axis=0), axis=2).mean(1)
    v = np.r_[0, np.cumsum(d)]
    n = len(tr.C)
    return grid(pts, np.tile(tr.u, (len(rows), 1)), np.tile(v[:, None], (1, n + 1)), flip=True)


def outsole(tr, band):
    """A 5 mm rubber plate. With a band, its edge climbs the side and overlaps the upper."""
    n = len(tr.C)
    one = np.ones(n)
    w = lambda y: tr.wall(y * one) + 0.35
    foot = w(5) - 4.4
    under = [(foot - 1.5, 0 * one), (foot, 0 * one)]
    under += [(foot + (w(3.4) - foot) * np.sin(a), 3.4 * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, 7)[1:]]
    if band:
        # the strip is 9.5 mm wide along the surface it covers, and never less than 6.8 mm high
        ys = np.linspace(0, BAND, 20)
        prof = np.zeros((n, 20))
        for j, y in enumerate(ys):
            o = tr.C + tr.N * 60
            o[:, 1] = tr.rim + y
            prof[:, j] = 60 - tr.RU.hit(o, -tr.N)
        prof = smooth(prof, 2.0)
        arc = np.concatenate([np.zeros((n, 1)), np.cumsum(np.hypot(np.diff(prof, axis=1), np.diff(ys)), 1)], 1)
        top = tr.rim + smooth(np.array([np.clip(np.interp(BAND, arc[i], ys), 6.8, BAND) for i in range(n)]), 5)
        # a skin over the side of the sole and the foot of the upper
        fr = np.linspace(0, 1, 22)
        S = np.zeros((n, 22))
        for j, f in enumerate(fr):
            y = 3.4 + f * (top - 3.4)
            o = tr.C + tr.N * 60
            o[:, 1] = y
            a, b = 60 - tr.RU.hit(o, -tr.N), tr.wall(np.minimum(y, tr.rim - 1.2))
            a = np.where(np.isfinite(a) & (y > tr.rim - 3), a, -99)
            S[:, j] = np.maximum(a, np.where(y < tr.rim, b, -99))
        S = smooth(S, 2.4)
        # rubber fills the hollow under the lip: the side is the outer hull of what it covers
        for i in range(n):
            hull = []
            for q in zip(fr, S[i]):
                while len(hull) > 1 and (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0]) <= (q[1] - hull[-2][1]) * (hull[-1][0] - hull[-2][0]):
                    hull.pop()
                hull.append(q)
            h = np.array(hull)
            S[i] = np.interp(fr, h[:, 0], h[:, 1])
        S = smooth(gaussian_filter1d(S, 0.8, axis=1, mode="nearest"), 1.6)
        t = 2.3 - 1.1 * step(0.45, 0.95, fr)  # thinner toward the top edge
        out = S + t
        lerp = lambda f, X: np.array([np.interp(f, fr, X[i]) for i in range(n)])
        Y = lambda f: 3.4 + f * (top - 3.4)
        at = lambda y, deep=0: (np.array([np.interp((y[i] - 3.4) / (top[i] - 3.4), fr, out[i]) for i in range(n)]) - deep, y)
        cut = lambda y: [at(y + d, deep) for d, deep in ((-0.95, 0), (-0.6, 0.2), (-0.35, 0.65), (0.35, 0.65), (0.6, 0.2), (0.95, 0))]
        between = lambda a, b, k: [at(a + (b - a) * f) for f in np.linspace(0, 1, k + 2)[1:-1]]
        # a line above the tread and a channel under the top edge, as on a cupped sole
        first, second = 7.4 * one, top - 4.4
        side = [at(Y(0.06)), *cut(first), *between(first + 0.95, second - 0.95, 9), *cut(second), *between(second + 0.95, Y(0.965), 2), at(Y(0.965))]
        t1 = np.interp(0.965, fr, t)
        o1, i1, ye = lerp(0.965, out), lerp(0.965, out) - t1, Y(0.965)
        c, r = (o1 + i1) / 2, t1 / 2
        side += [(c + r * np.cos(a), ye + r * np.sin(a)) for a in np.linspace(0, np.pi, 8)[1:]]
        inner = lambda f: lerp(f, out) - np.interp(f, fr, t)
        side += [(inner(f), Y(f)) for f in np.linspace(0.94, 0.16, 14)]
        y0 = Y(0.16)
        i0 = inner(0.16)
        side += [(i0 - 1.6 * (1 - np.cos(a)), y0 + (OUTSOLE - y0) * np.sin(a)) for a in np.linspace(0, np.pi / 2, 5)[1:]]
        edge = i0 - 1.6
        under[-1] = (lerp(0.0, out) * 0.5 + under[-1][0] * 0.5, under[-1][1])
    else:
        side = [(w(y), y * one) for y in (3.9, 4.4)]
        side += [(w(4.4) - 0.7 * (1 - np.cos(a)), 4.4 + 0.7 * np.sin(a)) for a in np.linspace(0, np.pi / 2, 4)[1:]]
        edge = w(4.4) - 0.7
    # the top is a shallow tray: a 5 mm border, then ribs on a lower floor
    tray = [(edge - 4.2, OUTSOLE * one), (edge - 4.7, (OUTSOLE - 0.25) * one), (edge - 5.0, (OUTSOLE - 1.1) * one), (edge - 5.5, (OUTSOLE - 1.4) * one)]
    bottom = fill(tr.row(*under[0]), lambda x, z: 0 * x, up=False)
    floor = fill(tr.row(*tray[-1]), lambda x, z: 0 * x + OUTSOLE - 1.4)
    skin = loft(tr, under + side + tray)
    lift = lambda m: (tr.lift(m[0]), m[1], m[2])
    return dict(rubber=lift(skin), tread=lift(bottom), ribs=lift(floor))


def midsole(tr):
    """Foam: 20 mm at the heel, 10 mm at the ball of the foot, with a low lip that holds the upper."""
    n = len(tr.C)
    one = np.ones(n)
    y0, top = OUTSOLE, tr.rim - 1.5
    bed = tr.bed(tr.C[:, 0])
    w = tr.wall
    rows = [(w(y0 * one) - 9, y0 * one), (w(y0 * one) - 1.2, y0 * one)]
    rows += [(w((y0 + 1.1) * one) - 1.1 * (1 - np.sin(a)), y0 + 1.1 * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, 4)[1:]]
    # the side, with the line the mould leaves a third of the way up
    low, line = y0 + 1.1, y0 + 1.1 + 0.34 * (top - y0 - 1.1)
    rows += [(w(y), y) for y in (low + f * (line - 0.95 - low) for f in (0.25, 0.5, 0.75, 1))]
    rows += [(w(line + d) - deep, line + d) for d, deep in ((-0.6, 0.2), (-0.35, 0.65), (0.35, 0.65), (0.6, 0.2))]
    rows += [(w(y), y) for y in (line + 0.95 + f * (top - line - 0.95) for f in np.linspace(0, 1, 11))]
    rows += [(w(top) - 1.4 * (1 - np.cos(a)), top + 1.4 * np.sin(a)) for a in np.linspace(0, np.pi / 2, 6)[1:]]
    lip = w(top) - 1.4
    rows += [(lip - 1.0 - 0.8 * np.sin(a), top + 1.4 - 0.8 * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, 4)]
    inner = lip - 1.8
    ytop, ybed = top + 0.6, bed + 2.2
    rows += [(inner - 0.4 * f, ytop + (ybed - ytop) * f) for f in np.linspace(0, 1, 6)[1:]]
    rows += [(inner - 0.4 - 2.2 * (1 - np.cos(a)), ybed - 2.2 * np.sin(a)) for a in np.linspace(0, np.pi / 2, 5)[1:]]
    skin = loft(tr, rows)
    bottom = fill(tr.row(*rows[0]), lambda x, z: 0 * x + y0, up=False, gap=9)
    top_ = fill(tr.row(*rows[-1]), lambda x, z: tr.bed(x))
    return join(*[(tr.lift(p), f, k) for p, f, k in (skin, bottom, top_)])


# ---------------------------------------------------------------- the soft parts


def upper(P, F, tr):
    """The outer skin in one piece, laid flat for the knit, then subdivided and given a turned-in foot."""
    seam = lambda y: np.interp(y, [43.8, 50.8, 57.9, 65.1, 72.1, 79, 86.2, 93.1, 98.1], [-5, -4.9, -4.8, -4.7, -4.7, -4.6, -4.4, -4.1, -3.9])
    K = flatten(P, F, lambda q: (q[:, 0] < 32) & (np.abs(q[:, 2] - seam(q[:, 1])) < 0.07))
    # turn the flat piece so that the middle of the toe runs along u
    p, k = P[F].reshape(-1, 3), K.reshape(-1, 2)
    a, b = (k[np.argmin(np.linalg.norm(p - q, axis=1))] for q in ([210, 58, 0], [285, 50, 0]))
    c, s = (b - a) / np.linalg.norm(b - a)
    K = K @ np.array([[c, -s], [s, c]])
    # the original has a deep groove up the heel: close it, first along the open edges, then in between
    gap = (P[:, 0] < 36) & (P[:, 2] > -7.6) & (P[:, 2] < -1.9)
    fixed = ~gap
    for r in rims(F):
        out = ~gap[r]
        s = np.arange(len(r))
        P[r] = np.stack([np.interp(s, s[out], P[r[out], k], period=len(r)) for k in range(3)], 1)
        fixed[r] = True
    P = smooth_field(F, len(P), P, 300, 0.9, np.where(fixed)[0])
    K = loop_flat(F, K, 2)
    P, F, _ = loop(P, F, None, 2)
    skin = (P.copy(), F.copy(), K.copy())
    ring = min(rims(F), key=lambda r: P[r, 1].mean())  # the foot
    n = len(P)
    q = tr.flat(P[ring])
    i = cKDTree(tr.C[:, [0, 2]]).query(q[:, [0, 2]])[1]
    into = -smooth(tr.N[i], 3)
    bed = tr.bed(q[:, 0])
    rows, P2, F2, K2 = [ring], [P], [F], [K]
    y0 = q[:, 1]
    for d, f in ((0.5, 0.35), (1.1, 0.68), (2.4, 0.9), (4.6, 0.99), (9.0, 1.0)):
        r = q + into * d
        r[:, 1] = y0 + (bed + 0.4 - y0) * f
        P2.append(tr.lift(r))
        rows.append(np.arange(n, n + len(ring)))
        n += len(ring)
    # carry the flat layout on past the edge
    N = normals(P, F)
    at = {}
    for t, kk in zip(F, K):
        for v, uv in zip(t, kk):
            at.setdefault(v, uv)
    ku = np.array([at[v] for v in ring])
    d = np.linalg.norm(np.roll(ku, -1, 0) - ku, axis=1)
    out = unit(ku - K.reshape(-1, 2).mean(0))
    grow = [0, 1.6, 3.2, 5.0, 7.4, 11.8]
    for t in range(len(rows) - 1):
        a_, b_ = rows[t], rows[t + 1]
        a1, b1 = np.roll(a_, -1), np.roll(b_, -1)
        ka, kb = ku + out * grow[t], ku + out * grow[t + 1]
        ka1, kb1 = np.roll(ka, -1, 0), np.roll(kb, -1, 0)
        good = (d < 12)[:, None, None]
        F2 += [np.stack([a_, b_, a1], 1), np.stack([a1, b_, b1], 1)]
        K2 += [np.where(good, np.stack([ka, kb, ka1], 1), ka[:, None]), np.where(good, np.stack([ka1, kb, kb1], 1), kb[:, None])]
    P, F, K = np.concatenate(P2), np.concatenate(F2), np.concatenate(K2)
    F, K = fix_side(P, F, K, len(skin[1]))
    return skin, (P, F, K)


def fix_side(P, F, K, known):
    """Turn added strips over if they face the other way from the triangles they join."""
    seen = {}
    for t in F[:known]:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            seen[(a, b)] = 1
    for t in F[known:]:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if (a, b) in seen:
                F, K = F.copy(), K.copy()
                F[known:], K[known:] = F[known:, ::-1], K[known:, ::-1]
                return F, K
    return F, K


def lining(P, F, K, tr, holes=None):
    """The bootie inside: padded round the ankle, thin at the toe. Its floor is lowered to make room for the insole."""
    K = loop_flat(F, K)
    P, F, _ = loop(P, F, None, 1)
    floor = lambda x: tr.bed(x) + 1.3 + INSOLE  # where the original floor lies
    q = tr.flat(P)
    q[:, 1] -= INSOLE * (1 - step(floor(q[:, 0]) + 3, floor(q[:, 0]) + 13, q[:, 1]))
    P = tr.lift(q)
    if holes:
        P, F, K = holes(P, F, K)
    N = normals(P, F)
    ring = max(rims(F), key=len)
    away = cKDTree(P[ring]).query(P)[0]
    collar = step(150, 118, P[:, 0]) * step(30, 6, away)
    t = 0.7 + 1.1 * step(0, 9, away) + 3.0 * collar * step(1, 9, away)
    t = smooth_field(F, len(P), t, 12)
    D = smooth_field(F, len(P), N, 6)
    solid = shell(P, F, K, t, turns=3, N=unit(D))
    return solid, len(F), (P, F)


def insole(tr, boot):
    """A 5 mm foam sheet under a cloth top, cut to the floor of the bootie and cupped at the heel."""
    P, F = boot
    q = tr.flat(P)
    R = Rays(q, F)
    n = 300
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    s = np.clip(150 + 210 * np.cos(t), 42, 262)
    o = np.stack([s, tr.bed(s) + 1.3 + 4.0, MID(s)], 1)
    d = unit(np.stack([150 + 210 * np.cos(t) - s, 0 * t, 2 + 130 * np.sin(t) - MID(s)], 1))
    r = R.hit(o, d)
    seam = np.abs(t - np.pi) < 0.2
    r[seam] = np.polyval(np.polyfit(t[~seam & (np.abs(t - np.pi) < 0.5)] - np.pi, r[~seam & (np.abs(t - np.pi) < 0.5)], 2), t[seam] - np.pi)
    C = o + d * (r - 0.7)[:, None]
    for _ in range(3):
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([C, C[:1]]), axis=0), axis=1))]
        u = np.linspace(0, L[-1], n, endpoint=False)
        C = smooth(np.stack([np.interp(u, L, np.r_[C[:, k], C[0, k]]) for k in range(3)], 1), 1.6)
    C[:, 1] = 0
    T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0))
    N = np.stack([T[:, 2], 0 * T[:, 0], -T[:, 0]], 1)
    N = N if ((C - C.mean(0)) * N).sum() > 0 else -N
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([C, C[:1]]), axis=0), axis=1))]
    y0 = tr.bed(C[:, 0]) + 1.4
    cup = 3.4 * step(110, 30, C[:, 0]) + 1.0 * step(200, 120, C[:, 0]) * (C[:, 2] < 0)
    row = lambda out, y: (C + N * out + np.stack([0 * y, y, 0 * y], 1))
    top = y0 + INSOLE + cup
    foam = [row(-7, y0), row(-1.4, y0), row(-0.4, y0 + 0.5), row(0, y0 + 1.4), row(0, y0 + (INSOLE + cup) * 0.5), row(0, top - 1.3)]
    cloth = [row(0, top - 1.3), row(0.05, top - 0.7), row(-0.3, top - 0.2), row(-0.9, top), row(-1.8, top - 0.05), row(-4, top - 0.35 * cup), row(-8, top - 0.75 * cup), row(-13, top - 0.95 * cup)]
    n1 = lambda rows: grid(np.stack(rows), np.tile(u, (len(rows), 1)), np.tile(np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.stack(rows), axis=0), axis=2).mean(1))][:, None], (1, n + 1)), flip=True)
    under = fill(foam[0], lambda x, z: tr.bed(x) + 1.4, up=False, gap=9)
    face = fill(cloth[-1], lambda x, z: tr.bed(x) + 1.4 + INSOLE + 0.5 * np.exp(-(((x - 118) / 30) ** 2 + ((z + 26) / 14) ** 2)))
    lift = lambda m: (tr.lift(m[0]), m[1], m[2])
    a, b = n1(foam), n1(cloth)
    # the cloth's side strip is laid flat with the face, so the weave runs on without a step
    b = (b[0], b[1], b[0][b[1]][:, :, [0, 2]])
    return dict(foam=join(lift(a), lift(under)), cloth=join(lift(b), lift(face)))


def close_end(P, F, K, length=12.0):
    """The one open end runs out into a thin flap, the part that is sewn under the front of the upper."""
    ring = max(rims(F), key=len)
    z = P[ring, 2]
    i, j = np.argmin(z), np.argmax(z)
    r = np.roll(ring, -i)
    j = (j - i) % len(r)
    a, b = r[: j + 1], np.r_[r[j:], r[0]][::-1]
    n = 40

    def at(s):
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[s], axis=0), axis=1))]
        return np.stack([np.interp(np.linspace(0, d[-1], n), d, P[s, k]) for k in range(3)], 1)

    A, B = at(a), at(b)
    out = unit(np.array([1.0, -0.78, 0.0]))
    s = np.abs(A[:, 2] + B[:, 2]) / np.abs(A[:, 2] + B[:, 2]).max()
    far = (length * (1 - 0.8 * s**3))[:, None]  # shorter at the sides, so the corners are round
    rows = []
    for f in np.linspace(0, 1, 9):
        mid, half_ = (A + B) / 2 + out * far * f, (A - B) / 2 * np.maximum(np.cos(f * np.pi / 2) ** 0.7, 0.14)
        side = np.array([1, 1, 1 - 0.1 * f * f])
        rows.append(np.concatenate([(mid + half_) * side, ((mid - half_) * side)[::-1]]))
    # the outline of the first row has to be the open end itself
    rows[0] = np.concatenate([A, B[::-1]])
    last = rows[-1].mean(0)
    rows.append(rows[-1] * 0.98 + last * 0.02 + out * 0.5)
    rows = np.stack(rows)
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([rows[0], rows[0][:1]]), axis=0), axis=1))]
    v = np.r_[np.linspace(0, length, 9), length + 0.6]
    g = grid(rows, np.tile(u, (len(rows), 1)), np.tile(v[:, None], (1, 2 * n + 1)))
    # the very end: a strip between the two long edges
    t, w = np.arange(n - 1), 2 * n - 1 - np.arange(n)
    e = rows[-1]
    G = np.concatenate([np.stack([t, t + 1, w[:-1]], 1), np.stack([t + 1, w[1:], w[:-1]], 1)])
    cap = (e, G, e[G][:, :, [2, 1]])
    done = []
    for p, f, k in (g, cap):
        q = p[f]
        m = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        away = q.mean(1) - (e.mean(0) - out * length * 0.5)
        if (m * away).sum() < 0:
            f, k = f[:, ::-1], k[:, ::-1]
        done.append((p, f, k))
    return join(*done)
