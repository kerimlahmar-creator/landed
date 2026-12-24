"""Eyelets, laces, tongue and webbing. The lace is rebuilt as one length that runs through all eight eyelets."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import Delaunay

from mesh import edges, grid, join, loop, loop_flat, rims
from parts import inside, unit
from rays import Rays

HOLE = 2.6  # radius of an eyelet's hole


def eyelet_axes(pieces, skin):
    """Centre and outward direction of each eyelet, moved onto the skin. Named (side, how far from the ankle)."""
    R = Rays(*skin)
    out = []
    for p in pieces:
        c = p.mean(0)
        n = np.linalg.svd(p - c)[2][2]
        n = n if n[2] * c[2] > 0 else -n
        out.append((c + n * (20 - R.hit([c + n * 20], [-n])[0]), n))
    named = {}
    for side in (-1, 1):
        row = sorted((e for e in out if e[0][2] * side > 0), key=lambda e: e[0][0])
        named.update({(side, i): e for i, e in enumerate(row)})
    return named


def frame(n):
    a = unit(np.cross(n, [0.0, 1.0, 0.0]))
    return a, np.cross(n, a)


def punch(P, F, K, eyes, r=HOLE, reach=7.0, turn=20):
    """Cut a round hole through an open surface at each eyelet and mesh around it."""
    for c, n in eyes.values():
        a, b = frame(n)
        d = P - c
        q, h = np.stack([d @ a, d @ b], 1), d @ n
        near = (np.hypot(*q.T) < reach) & (np.abs(h) < 6)
        facing = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) @ n > 0
        pick = near[F].all(1) & facing
        f, k = F[pick], K[pick]
        if not len(f):
            continue
        ring = max(rims(f), key=len)
        at = {v: uv for t, kk in zip(f, k) for v, uv in zip(t, kk)}
        used = np.array(sorted(at))
        # heights and flat coordinates inside the patch come from the old triangles
        tri = q[f]
        e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
        det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]

        def look(p):
            w = p - tri[:, 0]
            s, t = (w[:, 0] * e2[:, 1] - w[:, 1] * e2[:, 0]) / det, (e1[:, 0] * w[:, 1] - e1[:, 1] * w[:, 0]) / det
            i = np.argmax(np.minimum(np.minimum(s, t), 1 - s - t))
            w = np.array([1 - s[i] - t[i], s[i], t[i]])
            return w @ P[f[i]], w @ k[i]

        ang = np.linspace(0, 2 * np.pi, turn, endpoint=False)
        new = [np.stack([(r + g) * np.cos(ang + o), (r + g) * np.sin(ang + o)], 1) for g, o in ((0, 0), (1.1, np.pi / turn))]
        new = np.concatenate(new)
        got = [look(p) for p in new]
        flat = np.concatenate([q[ring], new])
        T = Delaunay(flat).simplices
        m = flat[T].mean(1)
        T = T[inside(q[ring], m) & (np.hypot(*m.T) > r * np.cos(np.pi / turn) - 0.02)]
        A = flat[T]
        turned = (A[:, 1, 0] - A[:, 0, 0]) * (A[:, 2, 1] - A[:, 0, 1]) - (A[:, 1, 1] - A[:, 0, 1]) * (A[:, 2, 0] - A[:, 0, 0])
        T = np.where((turned > 0)[:, None], T, T[:, ::-1])
        ids = np.r_[ring, np.arange(len(P), len(P) + len(new))]
        uv = np.concatenate([[at[v] for v in ring], [g[1] for g in got]])
        P = np.concatenate([P, [g[0] for g in got]])
        F, K = np.concatenate([F[~pick], ids[T]]), np.concatenate([K[~pick], uv[T]])
    keep, F = np.unique(F, return_inverse=True)
    return P[keep], F.reshape(-1, 3), K


def eyelets(eyes, r0=HOLE - 0.35, r1=5.0, h=0.75, turn=32):
    """A thin pressed ring with a short barrel through the hole."""
    prof = [(r0 + 0.1, -2.4), (r0, -2.0), (r0, h - 0.45), (r0 + 0.14, h - 0.14), (r0 + 0.45, h), (r1 - 1.1, h), (r1 - 0.45, h - 0.12), (r1 - 0.1, h - 0.4), (r1, h - 0.8), (r1 - 0.1, -0.5)]
    ang = np.linspace(0, 2 * np.pi, turn, endpoint=False)
    out = []
    for c, n in eyes.values():
        a, b = frame(n)
        rows = np.stack([c + n * y + r * (np.cos(ang)[:, None] * a + np.sin(ang)[:, None] * b) for r, y in prof])
        u = np.tile(np.linspace(0, 2 * np.pi * 4, turn + 1), (len(prof), 1))
        g = grid(rows, u, np.tile(np.arange(len(prof))[:, None] * 0.7, (1, turn + 1)))
        N = np.cross(g[0][g[1][:, 1]] - g[0][g[1][:, 0]], g[0][g[1][:, 2]] - g[0][g[1][:, 0]])
        top = np.abs(((g[0][g[1]].mean(1) - c) @ n) - h) < 0.05
        out.append(g if (N[top] @ n).sum() > 0 else (g[0], g[1][:, ::-1], g[2][:, ::-1]))
    return join(*out)


def rings_of(P, F):
    """An open tube's cross-sections in order: middles and the direction of the wide side."""
    r = rims(F)[0]
    lev = np.full(len(P), -1)
    lev[r] = 0
    E = edges(F)[0]
    L = 0
    while (lev < 0).any():
        for i, j in ((0, 1), (1, 0)):
            t = (lev[E[:, i]] == L) & (lev[E[:, j]] < 0)
            lev[E[t, j]] = L + 1
        L += 1
    C = np.array([P[lev == i].mean(0) for i in range(L + 1)])
    W = np.array([np.linalg.svd(P[lev == i] - C[i])[2][0] for i in range(L + 1)])
    return C, W


def resample(X, gap, extra):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    u = np.linspace(0, d[-1], int(round(d[-1] / gap)) + 1)
    at = lambda Y: np.stack([np.interp(u, d, Y[:, k]) for k in range(Y.shape[1])], 1)
    return at(X), at(extra), u


def ribbon(C, W, wide, thick, turn=16, power=2.6, ends=True, taper=None):
    """Sweep a flat oval along C. W is the direction of its wide side."""
    T = unit(np.gradient(C, axis=0))
    W = unit(W - (W * T).sum(1)[:, None] * T)
    N = np.cross(T, W)
    a = np.linspace(0, 2 * np.pi, turn, endpoint=False)
    # evenly spread around the oval
    f = np.linspace(0, 2 * np.pi, 721)
    x, y = np.sign(np.cos(f)) * np.abs(np.cos(f)) ** (2 / power) * wide / 2, np.sign(np.sin(f)) * np.abs(np.sin(f)) ** (2 / power) * thick / 2
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    k = np.linspace(0, s[-1], turn + 1)[:-1]
    x, y = np.interp(k, s, x), np.interp(k, s, y)
    k_ = np.ones((len(C), 2)) if taper is None else taper
    rows = C[:, None] + W[:, None] * (x[None] * k_[:, :1])[..., None] + N[:, None] * (y[None] * k_[:, 1:])[..., None]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    g = grid(rows, np.tile(np.linspace(0, s[-1], turn + 1), (len(C), 1)), np.tile(d[:, None], (1, turn + 1)))
    parts = [g]
    if ends:
        for i, j in ((0, 1), (-1, -2)):
            m = C[i] + unit(C[i] - C[j]) * thick * 0.12
            P = np.vstack([rows[i], m])
            F = np.stack([np.arange(turn), (np.arange(turn) + 1) % turn, np.full(turn, turn)], 1)
            parts.append((P, F, np.zeros((turn, 3, 2))))
    P, F, K = join(*parts)
    # face outward
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    mid = P[F].mean(1)
    from scipy.spatial import cKDTree

    away = mid - C[cKDTree(C).query(mid)[1]]
    L = len(g[1])
    for lo, hi in ((0, L), (L, L + turn), (L + turn, L + 2 * turn)):
        if hi <= len(F) and (n[lo:hi] * away[lo:hi]).sum() < 0:
            F[lo:hi], K[lo:hi] = F[lo:hi, ::-1].copy(), K[lo:hi, ::-1].copy()
    return P, F, K


def lace(arcs, eyes, lining_mesh, skin, wide=6.6, thick=2.5):
    """arcs: the seven bars of the original, as (middles, wide side). Walking from eyelet to eyelet joins them into
    one lace: a bar that ends on the outside dives through the hole, one that ends underneath comes up through it."""
    ends = {}
    for i, (C, W) in enumerate(arcs):
        for end in (0, -1):
            e = min(eyes, key=lambda e: np.linalg.norm(eyes[e][0] - C[end]))
            ends.setdefault(e, []).append((i, end, np.linalg.norm(eyes[e][0] - C[end]) < 4.5))
    X, W, last = [], [], None

    def put(p, w):
        nonlocal last
        w = w if last is None or w @ last >= 0 else -w
        last = w
        X.append(p)
        W.append(w)

    inside, outside_of = Rays(*lining_mesh), Rays(*skin)
    TAIL = 44.0  # length of a loose end

    def tail(e):
        """A loose end tucked away between the lining and the upper: it shows once the laces lift off."""
        c, side = eyes[e][0], e[0]
        t = np.linspace(0, 1, 13)
        x, y = c[0] + 1 + 30 * t**1.2, c[1] - 6 - 31 * t
        o, d = np.stack([x, y, 0 * x], 1), np.tile([0, 0, side], (13, 1))
        z0, z1 = inside.hit(o, d), outside_of.hit(o, d)
        assert np.isfinite(z0).all() and np.isfinite(z1).all() and (z1 - z0).min() > 2.0, "no room between lining and upper"
        z = gaussian_filter1d((z0 + z1) / 2, 1.2, mode="nearest")
        return np.stack([x, y, side * z], 1)

    e, walked = (-1, 0), []
    i, end, _ = ends[e][0]
    c, n = eyes[e]
    w0 = arcs[i][1][end]
    for p in [*tail(e)[::-1], c - n * 3.4, c - n * 1.8, c + n * 0.9]:
        put(p, w0)
    while True:
        C, w = arcs[i]
        if end == -1:
            C, w = C[::-1], w[::-1]
        other = -1 if end == 0 else 0
        f = next(k for k, v in ends.items() if any(q[0] == i and q[1] == other for q in v))
        keep = (np.linalg.norm(C - eyes[e][0], axis=1) > 5.0) & (np.linalg.norm(C - eyes[f][0], axis=1) > 5.0)
        for p, q in zip(C[keep], w[keep]):
            put(p, q)
        walked.append(i)
        outside = next(q[2] for q in ends[f] if q[0] == i and q[1] == other)
        c, n = eyes[f]
        on = [q for q in ends[f] if q[0] != i]
        deep = 5.0 if on else 3.4
        through = [c + n * 0.9, c - n * deep * 0.45, c - n * deep]
        for p in through if outside else through[::-1]:
            put(p, w[-1])
        e = f
        if not on:
            break
        i, end, _ = on[0]
    assert len(walked) == len(arcs) and e == (1, 0), "the lace does not reach the last eyelet"
    for p in tail(e):
        put(p, last)
    X, W = np.array(X), np.array(W)
    X, W, _ = resample(X, 0.8, W)
    X, W = gaussian_filter1d(X, 2.0, axis=0, mode="nearest"), gaussian_filter1d(W, 5.0, axis=0, mode="nearest")
    X, W, u = resample(X, 1.9, W)
    tip = 12.0
    L = u[-1]
    mid = (u >= tip) & (u <= L - tip)
    # the woven part narrows just before the tip
    g = np.clip(np.minimum(u[mid] - tip, L - tip - u[mid]) / 5, 0, 1)
    g = g * g * (3 - 2 * g)
    # and it bunches up where it goes through a hole
    d = np.min([np.linalg.norm(X[mid] - c, axis=1) for c, _ in eyes.values()], 0)
    h = np.clip((d - 1.5) / 6.5, 0, 1)
    h = gaussian_filter1d(h * h * (3 - 2 * h), 1.0, mode="nearest")
    # a loose end is pressed flat
    flat = np.clip((TAIL - np.minimum(u[mid], L - u[mid])) / 9, 0, 1)
    flat = 1 - 0.34 * flat * flat * (3 - 2 * flat)
    cord = ribbon(X[mid], W[mid], wide, thick, taper=np.stack([(0.38 + 0.62 * g) * (0.56 + 0.44 * h), (1.02 - 0.02 * g) * (1.42 - 0.42 * h) * flat], 1))
    tips = join(*[ribbon(X[m], W[m], 2.1, 2.1, turn=12, power=2.0) for m in (u <= tip + 2.6, u >= L - tip - 2.6)])
    return cord, tips, X


def tongue(P, F, K, face):
    """The original's padded tongue, smoothed, with its open end closed. face: triangles of the outer side, which are
    laid flat again because the original's layout is stretched there."""
    from mesh import flatten
    from parts import close_end

    K = K - K.reshape(-1, 2).mean(0)
    used, G = np.unique(F[face], return_inverse=True)
    k = flatten(P[used], G.reshape(-1, 3), lambda q: np.zeros(len(q), bool))
    p, q = P[F[face]].reshape(-1, 3), k.reshape(-1, 2)
    a, b = q[np.argmin(np.linalg.norm(p - p[np.argmin(p[:, 0])], axis=1))], q[np.argmax(p[:, 0])]
    c, s = unit(b - a)
    K[face] = (q @ np.array([[c, -s], [s, c]])).reshape(-1, 3, 2)
    K = loop_flat(F, K)
    P, F, _ = loop(P, F, None, 1)
    face = np.tile(face, 4)
    return (P, F[face], K[face]), join((P, F[~face], K[~face]), close_end(P, F, K))


def strap(C, wide=12.0, thick=1.7):
    """A length of webbing along the path C, with its wide side across the shoe."""
    C = np.asarray(C, float)
    C, _, _ = resample(C, 0.6, C)
    C = gaussian_filter1d(C, 3.6, axis=0, mode="nearest")
    C, _, _ = resample(C, 1.3, C)
    return ribbon(C, np.tile([0.0, 0, 1], (len(C), 1)), wide, thick, turn=18, power=4.5)


def keeper(P, F, face):
    """The strap of the tongue: a pull loop at the top, then down the middle, with a bridge that keeps the lace in place."""
    C, _ = rings_of(P, F)
    top = np.argmax(C[:, 1])
    R = Rays(*face)
    y = R.hit(C + [0, 40, 0], np.tile([0, -1.0, 0], (len(C), 1)))
    lie = 40 - y  # how high the tongue is under each point, seen from above, relative to it
    C = C.copy()
    on = (np.arange(len(C)) > top + 9) & np.isfinite(lie)  # on the tongue it never sinks in
    C[on, 1] += np.maximum(lie[on] + 0.35, 0)
    C[:, 2] = gaussian_filter1d(C[:, 2], 6, mode="nearest")
    return strap(C)


def heel_loop(P, F, skin):
    """The pull loop at the back. Its outer end comes down over the tape and is sewn to it."""
    C, _ = rings_of(P, F)
    C = C if C[len(C) // 3, 0] > C[-len(C) // 3, 0] else C[::-1]  # from the inside over the top to the outside
    z = C[:, 2].mean()
    R = Rays(*skin)
    y = np.array([98.5, 97, 95, 93, 91, 89.0])
    x = R.hit(np.stack([0 * y - 40, y, 0 * y + z], 1), np.tile([1.0, 0, 0], (len(y), 1))) - 40
    t = unit(np.stack([np.gradient(x), np.gradient(y)], 1))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    n = n * np.where(n[:, :1] > 0, -1, 1)
    skin_ = np.stack([x, y], 1)
    outer, inner = skin_ + n * 1.9, (skin_ - n * 2.9)[2::-1]  # over the tape, and behind the skin
    keep = C[(C[:, 1] > 109) | (C[:, 0] > 31.5) & (C[:, 1] > 102) & (np.arange(len(C)) < len(C) / 2)][:, :2]
    path = np.concatenate([inner, [[36.6, 99.4]], keep, [[27.2, 107.2], [29.3, 103.9], [30.4, 101.2]], outer])
    return strap(np.c_[path, np.full(len(path), z)])


def back_tape(skin, foot, wide=13.0):
    """A strip of webbing over the back seam, from the collar down into the sole."""
    P, F = skin
    R = Rays(P, F)
    middle = lambda y: np.interp(y, [43.8, 57.9, 79, 98.1], [-5, -4.8, -4.6, -3.9])
    top = 104.0  # as high as the skin reaches everywhere under the strip
    while not (R.hit(np.stack([np.full(9, -40.0), np.full(9, top), middle(top) + np.linspace(-0.5, 0.5, 9) * wide], 1), np.tile([1.0, 0, 0], (9, 1))) < 85).all():
        top -= 0.2
    y = np.linspace(foot - 6, top - 0.6, 46)
    zc = middle(y)
    s = np.array([-1.0, -0.97, -0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88, 0.97, 1.0])
    out = np.array([-0.5, 0.35, 0.8, 0.9, 0.9, 0.9, 0.9, 0.9, 0.8, 0.35, -0.5])
    Y, S = np.meshgrid(y, s, indexing="ij")
    Z = zc[:, None] + S * wide / 2
    o = np.stack([np.full(Y.size, -40.0), Y.ravel(), Z.ravel()], 1)
    x = (R.hit(o, np.tile([1.0, 0, 0], (len(o), 1))) - 40).reshape(Y.shape)
    for j in range(x.shape[1]):  # below the skin's edge, carry on straight
        ok = np.isfinite(x[:, j])
        x[~ok, j] = np.interp(y[~ok], y[ok], x[ok, j])
    m = gaussian_filter1d(gaussian_filter1d(np.minimum(x, x[:, [5]] + 9), 2.0, axis=0, mode="nearest"), 1.2, axis=1, mode="nearest")
    x = np.minimum(m, x + 0.1) - out[None]
    rows = np.stack([x, Y, Z], 2)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows[:, 5], axis=0), axis=1))]
    g = grid(rows, np.tile(s * wide / 2, (len(y), 1)), np.tile(d[:, None], (1, len(s))), close=False)
    n = np.cross(g[0][g[1][:, 1]] - g[0][g[1][:, 0]], g[0][g[1][:, 2]] - g[0][g[1][:, 0]])
    return g if n[:, 0].sum() < 0 else (g[0], g[1][:, ::-1], g[2][:, ::-1])
