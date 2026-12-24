"""Small mesh tools for build_shoe.py. A mesh is (P, F): points in millimetres and triangles.
Texture coordinates are kept per triangle corner, shape (len(F), 3, 2), in millimetres of flat material."""
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spl
from scipy.spatial import cKDTree, Delaunay


def weld(P, F, UV=None, tol=3):
    _, first, inv = np.unique(np.round(P, tol), axis=0, return_index=True, return_inverse=True)
    G = inv.ravel()[F]
    keep = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])
    G, corner = G[keep], None if UV is None else UV[F][keep]
    used, G2 = np.unique(G, return_inverse=True)
    return P[first][used], G2.reshape(-1, 3), corner


def normals(P, F):
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    n = np.zeros_like(P)
    for k in range(3):
        np.add.at(n, F[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def edges(F):
    """Unique edges, the edge number of each triangle side (side k is opposite corner k), and how many triangles use it."""
    E = np.sort(np.concatenate([F[:, [1, 2]], F[:, [2, 0]], F[:, [0, 1]]]), axis=1)
    u, inv, cnt = np.unique(E, axis=0, return_inverse=True, return_counts=True)
    return u, inv.ravel().reshape(3, -1).T, cnt


def loop(P, F, corner=None, times=1):
    """Loop subdivision. Open edges stay open and are smoothed along themselves only."""
    for _ in range(times):
        n = len(P)
        E, FE, cnt = edges(F)
        opp = np.zeros_like(P[:1].repeat(len(E), 0))
        for k in range(3):
            np.add.at(opp, FE[:, k], P[F[:, k]])
        mid = (P[E[:, 0]] + P[E[:, 1]]) / 2
        inner = cnt == 2
        newE = np.where(inner[:, None], 0.75 * mid + 0.125 * opp, mid)
        A = sp.coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
        deg = np.asarray(A.sum(1)).ravel()
        beta = np.where(deg == 3, 3 / 16, 3 / (8 * np.maximum(deg, 1)))
        newP = (1 - deg * beta)[:, None] * P + beta[:, None] * (A @ P)
        B = E[~inner]
        Ab = sp.coo_matrix((np.ones(2 * len(B)), (np.r_[B[:, 0], B[:, 1]], np.r_[B[:, 1], B[:, 0]])), (n, n)).tocsr()
        onb = np.asarray(Ab.sum(1)).ravel()
        b = onb == 2
        newP[b] = 0.75 * P[b] + 0.125 * (Ab @ P)[b]
        newP[(onb > 0) & ~b] = P[(onb > 0) & ~b]
        a, c, d = F.T
        ea, eb, ec = (FE + n).T
        F = np.concatenate([np.stack(t, 1) for t in ((a, ec, eb), (c, ea, ec), (d, eb, ea), (ea, eb, ec))])
        P = np.concatenate([newP, newE])
        if corner is not None:
            A0, B0, C0 = corner[:, 0], corner[:, 1], corner[:, 2]
            ma, mb, mc = (B0 + C0) / 2, (C0 + A0) / 2, (A0 + B0) / 2
            corner = np.concatenate([np.stack(t, 1) for t in ((A0, mc, mb), (B0, ma, mc), (C0, mb, ma), (ma, mb, mc))])
    return P, F, corner


def loop_flat(F, K, times=1):
    """Subdivide a flat layout the same way as the surface, so that a straight line on it stays smooth on the shoe."""
    for _ in range(times):
        key = np.concatenate([F.reshape(-1, 1), np.round(K.reshape(-1, 2) * 1e4)], 1)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        G = inv.ravel().reshape(-1, 3)
        U = np.c_[K.reshape(-1, 2)[first], np.zeros(len(first))]
        U, G2, _ = loop(U, G)
        K = U[G2][:, :, :2]
        F = loop(np.zeros((F.max() + 1, 3)), F)[1]
    return K


def corner_normals(P, F, crease=48.0):
    """A direction for every triangle corner: smooth across gentle bends, split along sharp edges."""
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    area = np.linalg.norm(f, axis=1)
    u = f / np.maximum(area, 1e-12)[:, None]
    v = F.ravel()
    order = np.argsort(v, kind="stable")
    start = np.searchsorted(v[order], np.arange(len(P)))
    count = np.bincount(v, minlength=len(P))
    c = count[v]
    a = np.repeat(np.arange(len(v)), c)
    b = order[np.repeat(start[v], c) + np.arange(len(a)) - np.repeat(np.r_[0, np.cumsum(c)[:-1]], c)]
    fa, fb = a // 3, b // 3
    ok = (u[fa] * u[fb]).sum(1) > np.cos(np.radians(crease))
    n = np.zeros((len(v), 3))
    np.add.at(n, a[ok], f[fb[ok]])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return n.reshape(-1, 3, 3)


def rims(F):
    """Open edges as ordered loops of point numbers, with the triangles on the left."""
    nxt = {}
    seen = {}
    for t in F:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            seen[(a, b)] = 1
    for a, b in seen:
        if (b, a) not in seen:
            nxt.setdefault(a, []).append(b)
    out = []
    while nxt:
        s = next(iter(nxt))
        ring, x = [], s
        while x in nxt:
            ring.append(x)
            y = nxt[x].pop()
            if not nxt[x]:
                del nxt[x]
            x = y
            if x == s:
                break
        out.append(np.array(ring))
    return sorted(out, key=len, reverse=True)


def smooth_field(F, n, X, times=10, w=0.5, fix=None):
    E, _, _ = edges(F)
    A = sp.coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
    d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    X = X.copy()
    for _ in range(times):
        Y = (A @ X) / (d[:, None] if X.ndim == 2 else d)
        Y = X + w * (Y - X)
        if fix is not None:
            Y[fix] = X[fix]
        X = Y
    return X


def flatten(P, F, keep_apart, rounds=60):
    """Lay a curved piece flat with as little stretch as possible (as-rigid-as-possible).
    keep_apart(edge middles) says which edges are cut. Gives flat corners in millimetres."""
    E, FE, cnt = edges(F)
    cut = keep_apart((P[E[:, 0]] + P[E[:, 1]]) / 2) & (cnt == 2)
    par = np.arange(3 * len(F))

    def find(x):
        while par[x] != x:
            par[x] = par[par[x]]
            x = par[x]
        return x

    side = {}
    for f in range(len(F)):
        for k in range(3):
            e = FE[f, k]
            if cut[e]:
                continue
            a, b = 3 * f + (k + 1) % 3, 3 * f + (k + 2) % 3
            if e in side:
                for x in side[e]:
                    for y in (a, b):
                        if F.ravel()[x] == F.ravel()[y]:
                            par[find(x)] = find(y)
            else:
                side[e] = (a, b)
    root = np.array([find(i) for i in range(3 * len(F))])
    _, G = np.unique(root, return_inverse=True)
    G = G.reshape(-1, 3)
    m = G.max() + 1
    p = P[F]
    e1, e2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    x = e1 / np.linalg.norm(e1, axis=1, keepdims=True)
    nn = np.cross(e1, e2)
    area = np.linalg.norm(nn, axis=1) / 2
    y = np.cross(nn / np.maximum(2 * area, 1e-9)[:, None], x)
    L = np.zeros((len(F), 3, 2))
    L[:, 1, 0] = (e1 * x).sum(1)
    L[:, 2] = np.stack([(e2 * x).sum(1), (e2 * y).sum(1)], 1)
    # first guess: least squares conformal map
    z = L[..., 0] + 1j * L[..., 1]
    W = np.stack([z[:, 2] - z[:, 1], z[:, 0] - z[:, 2], z[:, 1] - z[:, 0]], 1) / np.sqrt(2 * area)[:, None]
    M = sp.coo_matrix((W.ravel(), (np.repeat(np.arange(len(F)), 3), G.ravel())), (len(F), m)).tocsc()
    far = np.zeros(m, complex)
    pos = np.zeros((m, 3))
    pos[G.ravel()] = P[F.ravel()]
    i0, i1 = np.argmin(pos[:, 0] + 0.1 * pos[:, 2]), np.argmax(pos[:, 0])
    free = np.setdiff1d(np.arange(m), [i0, i1])
    far[i1] = np.linalg.norm(pos[i1] - pos[i0])
    A = sp.bmat([[M.real, -M.imag], [M.imag, M.real]]).tocsc()
    rhs = -A @ np.r_[far.real, far.imag]
    cols = np.r_[free, free + m]
    s = spl.spsolve((A[:, cols].T @ A[:, cols]).tocsc(), A[:, cols].T @ rhs)
    U = np.stack([far.real, far.imag], 1)
    U[free] = np.stack([s[: len(free)], s[len(free):]], 1)
    # then: keep every triangle as close to its true shape as possible
    cot = np.zeros((len(F), 3))
    for k in range(3):
        a, b = L[:, (k + 1) % 3] - L[:, k], L[:, (k + 2) % 3] - L[:, k]
        cot[:, k] = (a * b).sum(1) / np.maximum(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]), 1e-6)
    cot = np.clip(cot, 0.05, 20)
    I, J, V = [], [], []
    for k in range(3):
        i, j = G[:, (k + 1) % 3], G[:, (k + 2) % 3]
        I += [i, j, i, j]
        J += [j, i, i, j]
        V += [-cot[:, k], -cot[:, k], cot[:, k], cot[:, k]]
    K = sp.coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), (m, m)).tocsc() + 1e-8 * sp.eye(m)
    solve = spl.factorized(K.tocsc())
    for _ in range(rounds):
        S = np.zeros((len(F), 2, 2))
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            S += cot[:, k, None, None] * (L[:, i] - L[:, j])[:, :, None] * (U[G[:, i]] - U[G[:, j]])[:, None, :]
        u, _, vt = np.linalg.svd(S)
        R = np.swapaxes(vt, 1, 2) @ np.swapaxes(u, 1, 2)
        bad = np.linalg.det(R) < 0
        vt[bad, 1] *= -1
        R = np.swapaxes(vt, 1, 2) @ np.swapaxes(u, 1, 2)
        b = np.zeros((m, 2))
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            t = cot[:, k, None] * np.einsum("nij,nj->ni", R, L[:, i] - L[:, j])
            np.add.at(b, G[:, i], t)
            np.add.at(b, G[:, j], -t)
        U = np.stack([solve(b[:, 0]), solve(b[:, 1])], 1)
    return U[G]


def shell(P, F, corner, depth, turns=4, N=None, skip=None):
    """Give an open surface a real thickness: an inner wall `depth` mm behind it (a number or one per point)
    and rounded edges between them. Returns the front (first len(F) triangles stay as they were) and the rest."""
    N = normals(P, F) if N is None else N
    depth = np.broadcast_to(np.asarray(depth, float), (len(P),))
    Q = P - N * depth[:, None]
    P2, F2, C2 = [P, Q], [F, F[:, ::-1] + len(P)], [corner, corner[:, ::-1]]
    n = 2 * len(P)
    for ring in rims(F):
        if skip is not None and skip(P[ring]):
            continue
        nx = np.roll(ring, -1)
        along = P[nx] - P[np.roll(ring, 1)]
        along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9)
        out = np.cross(along, N[ring])
        rows = [ring]
        for t in range(1, turns):
            a = np.pi * t / turns
            c = (P[ring] + Q[ring]) / 2
            r = depth[ring][:, None] / 2
            P2.append(c + r * (np.cos(a) * N[ring] + np.sin(a) * out))
            rows.append(np.arange(n, n + len(ring)))
            n += len(ring)
        rows.append(ring + len(P))
        # flat corners along the rim: length and turn
        s = np.r_[0, np.cumsum(np.linalg.norm(P[nx] - P[ring], axis=1))]
        for t in range(turns):
            a, b = rows[t], rows[t + 1]
            a1, b1 = np.roll(a, -1), np.roll(b, -1)
            h = np.pi * depth[ring].mean() / 2 / turns
            u0, u1 = s[:-1], s[1:]
            F2 += [np.stack([a, b, a1], 1), np.stack([a1, b, b1], 1)]
            uv = lambda u, k: np.stack([u, np.full(len(u), k * h)], 1)
            C2 += [np.stack([uv(u0, t), uv(u0, t + 1), uv(u1, t)], 1), np.stack([uv(u1, t), uv(u0, t + 1), uv(u1, t + 1)], 1)]
    return np.concatenate(P2), np.concatenate(F2), np.concatenate(C2)


def grid(rows, corner_u, corner_v, close=True, flip=False):
    """rows: (R, S, 3) points, R rings of S points. corner_u (R, S+1) and corner_v (R, S+1) in millimetres."""
    R, S = rows.shape[:2]
    r, s = np.meshgrid(np.arange(R - 1), np.arange(S if close else S - 1), indexing="ij")
    r, s = r.ravel(), s.ravel()
    s1 = (s + 1) % S
    a, b, c, d = r * S + s, r * S + s1, (r + 1) * S + s, (r + 1) * S + s1
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])
    uv = lambda i, j: np.stack([corner_u[i, j], corner_v[i, j]], 1)
    A, B, C, D = uv(r, s), uv(r, s + 1), uv(r + 1, s), uv(r + 1, s + 1)
    K = np.concatenate([np.stack([A, B, C], 1), np.stack([B, D, C], 1)])
    if flip:
        F, K = F[:, ::-1], K[:, ::-1]
    return rows.reshape(-1, 3), F, K


def join(*parts):
    P, F, K, n = [], [], [], 0
    for p, f, k in parts:
        P.append(p)
        F.append(f + n)
        K.append(k)
        n += len(p)
    return np.concatenate(P), np.concatenate(F), np.concatenate(K)
