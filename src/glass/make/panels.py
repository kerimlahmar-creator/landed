"""Where the upper's panels are, drawn on its flat layout (millimetres, middle of the toe along v = 0).
Knit uses them as zones, plastic as fused layers, leather as stitched pieces."""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree

from mesh import normals
from parts import inside, unit

# outer edge of the eyestay and front edge of the heel piece, for one side; the other side is the mirror image
EYESTAY = [(-40, 14), (-28, 25), (-10, 30.5), (10, 34), (32, 38.5), (54, 43), (70, 41.5), (81, 33), (87, 18), (88.5, 0)]
HEEL = [(-90, 14), (-85, 30), (-76, 48), (-68, 66), (-64, 92)]
LO, HI, PX = np.array([-150.0, -88.0]), np.array([180.0, 88.0]), 1.25  # what the map covers, and one pixel in mm


def curve(pts, gap=0.5, flat_end=False):
    p = np.array(pts, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    end = (1, (0.0, -1.0)) if flat_end else "not-a-knot"
    s = CubicSpline(d, p, bc_type=("not-a-knot", end) if flat_end else "not-a-knot")
    return s(np.linspace(0, d[-1], int(d[-1] / gap)))


def shapes():
    e, h = curve(EYESTAY, flat_end=True), curve(HEEL)
    m = [1, -1]
    eyestay = np.vstack([e, (e * m)[::-1]])
    heel = [np.vstack([h, [(-64, 140), (-240, 140), (-240, 0), (-90, 0)]]) * k for k in ([1, 1], m)]
    return eyestay, heel, e, h


def signed(poly, q):
    d = np.full(len(q), 1e9)
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        t = np.clip(((q - a) @ (b - a)) / max((b - a) @ (b - a), 1e-9), 0, 1)
        d = np.minimum(d, np.linalg.norm(q - a - t[:, None] * (b - a), axis=1))
    return np.where(inside(poly, q), d, -d)


def panel_map(collar):
    """Red: signed distance to the edge of a panel. Green: distance to the collar and throat. Blue: signed distance to
    the airy zone over the toes. Each is 128 + 8 per millimetre (green: 8 per millimetre from 0)."""
    n = np.round((HI - LO) / PX).astype(int)
    u, v = np.meshgrid(LO[0] + (np.arange(n[0]) + 0.5) * PX, LO[1] + (np.arange(n[1]) + 0.5) * PX)
    q = np.stack([u.ravel(), v.ravel()], 1)
    eyestay, heel, _, _ = shapes()
    a = np.maximum(signed(eyestay, q), np.maximum(signed(heel[0], q), signed(heel[1], q)))
    b = cKDTree(collar).query(q)[0]
    # a rounded shape over the toes that keeps clear of the eyestay
    w = 1 - (np.abs((q[:, 0] - 100) / 46) ** 2.4 + np.abs(q[:, 1] / 47) ** 2.4) ** (1 / 2.4)
    c = np.minimum(w * 40, -signed(eyestay, q) - 9)
    c = np.minimum(c, 0.5 * (q[:, 0] - 40))
    im = np.stack([128 + 8 * a, 8 * b, 128 + 8 * c], 1)
    return np.clip(np.round(im), 0, 255).astype(np.uint8).reshape(n[1], n[0], 3)


class OnSkin:
    """Finds the point on the shoe that belongs to a point of the flat layout."""

    def __init__(self, P, F, K):
        self.P, self.F, self.K, self.N = P, F, K, normals(P, F)
        self.tree = cKDTree(K.mean(1))
        self.side = np.sign(P[F].mean(1)[:, 2])

    def __call__(self, q, side=0):
        near = self.tree.query(q, k=24)[1]
        if side:
            s = near[self.side[near] == side]
            near = s if len(s) else near
        k = self.K[near]
        e1, e2, w = k[:, 1] - k[:, 0], k[:, 2] - k[:, 0], q - k[:, 0]
        det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
        s, t = (w[:, 0] * e2[:, 1] - w[:, 1] * e2[:, 0]) / det, (e1[:, 0] * w[:, 1] - e1[:, 1] * w[:, 0]) / det
        low = np.minimum(np.minimum(s, t), 1 - s - t)
        i = np.argmax(low)
        b = np.array([1 - s[i] - t[i], s[i], t[i]])
        f = self.F[near[i]]
        return b @ self.P[f], unit(b @ self.N[f]), low[i] > -0.05


def stitches(skin, rows=((1.7, 1), (4.3, 1)), pitch=3.3, length=2.7, wide=0.72, high=0.42):
    """Real raised stitches, two rows inside each panel's edge."""
    at = OnSkin(*skin)
    _, _, e, h = shapes()
    P, F = [], []
    n = 0
    a = np.linspace(0, np.pi, 5)
    sec = np.stack([np.cos(a), np.sin(a)], 1)
    xs = np.array([-0.5, -0.36, 0, 0.36, 0.5])
    hs = np.array([0.0, 0.8, 1.0, 0.8, 0.0])
    ws = np.array([0.55, 0.95, 1.0, 0.95, 0.55])
    for line, inward in ((np.vstack([e, (e * [1, -1])[::-1][1:]]), 1), (h, 1), (h * [1, -1], -1)):
        T = unit(np.gradient(line, axis=0))
        N2 = np.stack([-T[:, 1], T[:, 0]], 1)
        # which way is into the panel
        eyestay, heel, _, _ = shapes()
        test = line[len(line) // 3] + 3 * N2[len(line) // 3]
        ins = any(inside(p, test[None])[0] for p in (eyestay, *heel))
        N2 = N2 if ins else -N2
        for off, _ in rows:
            L = line + N2 * off
            d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
            for c in np.arange(pitch / 2, d[-1], pitch):
                p = np.array([np.interp([c - 0.6, c, c + 0.6], d, L[:, k]) for k in (0, 1)]).T
                side = -np.sign(p[1, 1]) if abs(p[1, 1]) > 1 else 0
                (p0, _, k0), (p1, n1, k1), (p2, _, k2) = (at(x, side) for x in p)
                if not (k0 and k1 and k2):
                    continue
                t = unit(p2 - p0)
                b = np.cross(n1, t)
                ring = [p1 + t * (x * length) + b[None] * (sec[:, :1] * wide / 2 * w) + n1[None] * (sec[:, 1:] * high * z - 0.08) for x, z, w in zip(xs, hs, ws)]
                P.append(np.concatenate(ring))
                i, j = np.meshgrid(np.arange(4), np.arange(4), indexing="ij")
                i, j = i.ravel() * 5 + j.ravel(), i.ravel() * 5 + j.ravel() + 1
                F.append(np.concatenate([np.stack([i, i + 5, j], 1), np.stack([j, i + 5, j + 5], 1)]) + n)
                n += 25
    P, F = np.concatenate(P), np.concatenate(F)
    c = P.reshape(-1, 25, 3).mean(1)
    m = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    away = P[F].mean(1) - np.repeat(c, 32, 0)
    if (m * away).sum() < 0:
        F = F[:, ::-1]
    return P, F, np.zeros((len(F), 3, 2))
