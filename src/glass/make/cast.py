# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "meshoptimizer==0.2.30a0"]
# ///
"""Casts the sneaker in glass: shoe.glb becomes ../shoe.bin.

    uv run src/glass/make/cast.py

A graphics card can only bend light through a shape if it can ask every point "how far is the surface?". So this turns
the triangles of the shoe into two grids of distances, 1.25 mm apart:

  glass   to the outside of the shoe, closed at the top, with thicker laces and an outside as smooth as a bottle's
  liquid  to the space for the liquid, 6.5 mm inside the glass, with a floor 11 mm above the table

It also writes how much liquid fits below each height, how far the shoe reaches at each turn, and how much of the sky
each point of the table sees, which makes the soft shadow.
"""
import gzip
import json
import struct
import time
from pathlib import Path

import meshoptimizer as mo
import numpy as np
from scipy.ndimage import binary_closing, binary_erosion, binary_fill_holes, distance_transform_edt as edt, gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
LO, H, N = np.array([-14.0, -8.0, -70.0]), 1.0, np.array([330, 172, 144])  # the working grid in mm: x to the toe, y up, z to the outer side
X, Y, Z = (LO[i] + H * np.arange(N[i]) for i in range(3))
YY = Y[None, :, None]
BODY = ["upper skin", "upper backing", "lining mesh", "insole sheet", "insole cover", "midsole foam", "outsole rubber"]
TONGUE = ["tongue face", "tongue mesh"]
LACES = ["laces lace", "laces tip"]
start = time.time()


def say(*what):
    print(f"{time.time() - start:5.1f} s ", *what, flush=True)


def triangles(names):
    """Corners in mm. The file holds hundredths of a mm as whole numbers, see glb.py."""
    raw = (HERE / "shoe.glb").read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    g, data = json.loads(raw[20 : 20 + size]), raw[28 + size :]

    def view(i):
        e = g["bufferViews"][g["accessors"][i]["bufferView"]]["extensions"]["EXT_meshopt_compression"]
        return e, data[e["byteOffset"] : e["byteOffset"] + e["byteLength"]]

    out = []
    for m in g["meshes"]:
        if m["name"] in names:
            p = m["primitives"][0]
            e, b = view(p["attributes"]["POSITION"])
            at = np.frombuffer(np.asarray(mo.decode_vertex_buffer(e["count"], e["byteStride"], b)).tobytes(), "<i2").reshape(-1, 4)[:, :3]
            e, b = view(p["indices"])
            f = np.asarray(mo.decode_index_buffer(e["count"], 4, b)).view(np.uint32).ravel()
            out.append((at[f] / 100).reshape(-1, 3, 3))
    return np.concatenate(out)


def samples(t, s=0.5):
    """Points on the triangles, at most half a millimetre apart, and which triangle each is on."""
    a, b, c = t[:, 0], t[:, 1], t[:, 2]
    e = np.maximum(np.linalg.norm(b - a, axis=1), np.maximum(np.linalg.norm(c - a, axis=1), np.linalg.norm(c - b, axis=1)))
    n = np.maximum(1, np.ceil(e / s)).astype(int)
    P, I = [], []
    for k in np.unique(n):
        ix = np.where(n == k)[0]
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing="ij")
        m = i + j <= k
        u, v = i[m] / k, j[m] / k
        p = a[ix][:, None] * (1 - u - v)[None, :, None] + b[ix][:, None] * u[None, :, None] + c[ix][:, None] * v[None, :, None]
        P.append(p.reshape(-1, 3).astype(np.float32))
        I.append(np.repeat(ix, m.sum()))
    return np.concatenate(P), np.concatenate(I)


def to_triangle(p, t):
    """Distance from each point to its triangle (Ericson, Real-Time Collision Detection, 5.1.5)."""
    a, b, c = t[:, 0], t[:, 1], t[:, 2]
    dot = lambda x, y: np.einsum("ij,ij->i", x, y)
    ab, ac, ap, bp, cp = b - a, c - a, p - a, p - b, p - c
    d1, d2, d3, d4, d5, d6 = dot(ab, ap), dot(ac, ap), dot(ab, bp), dot(ac, bp), dot(ab, cp), dot(ac, cp)
    vc, vb, va = d1 * d4 - d3 * d2, d5 * d2 - d1 * d6, d3 * d6 - d5 * d4
    with np.errstate(all="ignore"):
        den = 1 / (va + vb + vc)
        q = a + ab * (vb * den)[:, None] + ac * (vc * den)[:, None]

        def put(mask, value):
            q[mask] = value[mask]

        put((va <= 0) & (d4 - d3 >= 0) & (d5 - d6 >= 0), b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6)))[:, None])
        put((vb <= 0) & (d2 >= 0) & (d6 <= 0), a + ac * (d2 / (d2 - d6))[:, None])
        put((vc <= 0) & (d1 >= 0) & (d3 <= 0), a + ab * (d1 / (d1 - d3))[:, None])
        put((d6 >= 0) & (d5 <= d6), c)
        put((d3 >= 0) & (d4 <= d3), b)
        put((d1 <= 0) & (d2 <= 0), a)
    r = np.linalg.norm(p - q, axis=1)
    bad = ~np.isfinite(r)
    r[bad] = np.linalg.norm(p[bad] - a[bad], axis=1)
    return r


def distance(names, band=6.0):
    """Distance from every cell to the triangles, exact near them."""
    t = triangles(names)
    P, I = samples(t)
    tree = cKDTree(P, compact_nodes=False, balanced_tree=False)
    hit = np.zeros(N, bool)
    g = np.round((P - LO) / H).astype(int)
    g = g[np.all((g >= 0) & (g < N), axis=1)]
    hit[g[:, 0], g[:, 1], g[:, 2]] = True
    d = edt(~hit) * H
    ix = np.argwhere(d < band + 1.5)
    q = LO + ix * H
    r, k = tree.query(q, k=6, distance_upper_bound=band + 3, workers=-1)
    best = np.full(len(q), 1e9)
    for j in range(6):
        ok = np.isfinite(r[:, j])
        best[ok] = np.minimum(best[ok], to_triangle(q[ok], t[I[k[ok, j]]]))
    ok = best < 1e8
    d[ix[ok, 0], ix[ok, 1], ix[ok, 2]] = best[ok]
    say(f"{names[0]} and {len(names) - 1} more: {len(t):,} triangles")
    return d.astype(np.float32)


def smooth_distance(full, blur, reach=16.0):
    """From how full each cell is (0 to 1) to the distance to a softened surface, below 0 inside."""
    s = 0.5 - gaussian_filter(full.astype(np.float32), blur)
    G = np.gradient(s)
    m = np.sqrt(sum(a * a for a in G))
    p = np.argwhere((m > 0.01) & (np.abs(s) < 0.95 * m)).astype(np.float64)  # the cells next to the surface walk onto it
    at = lambda a, p: map_coordinates(a, p.T, order=1, mode="nearest")
    for _ in range(4):
        q = np.stack([at(a, p) for a in G], 1)
        go = at(s, p)[:, None] * q / np.maximum((q * q).sum(1, keepdims=True), 1e-5)
        p -= go * np.minimum(1, 1.5 / np.maximum(np.linalg.norm(go, axis=1, keepdims=True), 1e-6))
    p = p[np.abs(at(s, p)) < 0.004]
    far = np.where(s < 0, edt(s < 0), edt(s >= 0))
    near = far < reach
    q = np.argwhere(near)
    r, k = cKDTree(p).query(q, workers=-1)
    n = np.stack([at(a, p[k]) for a in G], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    along, w = np.abs(((q - p[k]) * n).sum(1)), np.clip(r - 1.0, 0, 1)  # right at the surface, measure across it
    out = (far * H).astype(np.float32)
    out[near] = (along * (1 - w) + r * w) * H
    return np.where(s < 0, -out, out).astype(np.float32)


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def join(a, b, soft):
    t = np.clip(0.5 + 0.5 * (b - a) / soft, 0, 1)
    return b + (a - b) * t - soft * t * (1 - t)


def cut(a, b, soft):
    return -join(-a, -b, soft)


def cast():
    """The two shapes: the glass, and the space for the liquid."""
    lace = distance(LACES)
    d = np.minimum(distance(BODY), distance(TONGUE))
    wall = 1.4  # the skin is made this much thicker, which closes every seam
    free = d > wall
    inside = np.zeros(N, bool)
    for j in range(N[1]):
        part, _ = label(free[:, j, :])
        inside[:, j, :] = part != part[0, 0]
    area = inside.sum((0, 2))
    top = max(j for j in range(N[1]) if area[j] > 9000 and Y[j] > 60)
    full = np.where((~inside) | (edt(inside) <= wall + 0.3), np.clip(0.5 - (d - wall) / (2 * wall), 0, 1), 1.0)
    # the space for the foot
    foot, collar = free & inside, inside[:, top - 1, :] & free[:, top - 1, :]
    for j in range(top + 1, top + 14):
        foot[:, j, :] = free[:, j, :] & collar
    part, _ = label(foot)
    foot = part == part[tuple(np.round((np.array([80, 60, 0]) - LO) / H).astype(int))]
    room = np.where(foot, np.clip(0.5 + (d - wall) / (2 * wall), 0, 1), 0.0)
    room = np.where((~foot) & (edt(~foot) <= wall + 0.3), np.clip(0.5 + (d - wall) / (2 * wall), 0, 0.5), room)
    # the body as smooth as a bottle, the sole keeps its edge, collar, tongue and the ground under the laces stay fine
    fine, wide, sole = (smooth_distance(full, blur) for blur in (1.7, 4.2, 2.7))
    body = sole + (wide - sole) * ease(26, 40, YY)
    glass = (body + (fine - body) * np.maximum(ease(64, 78, YY), ease(16, 5, lace) * 0.6)).astype(np.float32)
    say("the outside")
    low = cut(cut(glass + 6.5, 11.0 - YY, 6.0), YY - 33.0, 8.0)
    liquid = join(low, smooth_distance(room, 3.2) - 1.0, 9.0).astype(np.float32)
    say("the space for the liquid")
    glass = join(glass, smooth_distance(np.clip(0.5 - (lace - 1.1) / 2.2, 0, 1), 0.75, 8.0), 2.0).astype(np.float32)
    say("the laces")
    return glass, liquid


def packed(a):
    """x runs fastest, as a texture wants it. Each number is stored as its difference to a guess from the two before it."""
    a = a.transpose(2, 1, 0).astype(np.int32)
    r = a.copy()
    r[..., 1] = a[..., 1] - a[..., 0]
    r[..., 2:] = a[..., 2:] - 2 * a[..., 1:-1] + a[..., :-2]
    b = r.reshape(-1).astype(np.int16).view(np.uint8).reshape(-1, 2)
    return b[:, 0].tobytes() + b[:, 1].tobytes()


def main():
    A, C = cast()
    UP = 1.35  # the glass is a little thicker than the shoe, so it is lifted to stand on the table
    S, lo, n = 1.25, np.array([-7.0, -5.0, -62.0]), np.array([252, 118, 108])  # the grid for the page
    g = np.meshgrid(*[(lo[i] + S * np.arange(n[i]) - LO[i]) / H for i in range(3)], indexing="ij")
    grids = [np.clip(np.round(np.clip(map_coordinates(f, g, order=3, mode="nearest"), -11.9, 11.9) * 64), -762, 762).astype(np.int16) for f in (A, C)]

    # the brim: the lowest level that runs out
    glass = np.maximum(A, -C)

    def runs_out(y):
        j = (y - LO[1]) / H
        k = int(np.floor(j))
        part, _ = label(glass[:, k] * (1 - j + k) + glass[:, k + 1] * (j - k) > 0)
        return part[int(80 - LO[0]), int(-LO[2])] == part[0, 0]

    brim = next(y for y in np.arange(70, 100, 0.1) if runs_out(y))
    # how much fits below every height
    ys = np.arange(LO[1], 100, 1.0)
    area = np.array([np.clip(0.5 - C[:, j], 0, 1).sum() for j in range(len(ys))])
    fine = np.arange(0, 98.01, 0.5)
    a = np.interp(fine, ys, area)
    a[fine > brim + 0.01] = np.interp(brim, ys, area)
    below = np.concatenate([[0], np.cumsum((a[1:] + a[:-1]) / 2 * 0.5)]) / 1000
    say(f"holds {np.interp(brim, fine, below):.1f} ml, runs over at {brim + UP:.1f} mm")
    # how far the glass and the liquid reach, every 2 mm of height and 5 degrees of turn
    reach = []
    for f in (A, np.maximum(C, A)):
        rows = []
        for y in np.arange(2, 100, 2.0):
            ix = np.argwhere(f[:, int(y - UP - LO[1])] < 0)
            x, z = LO[0] + ix[:, 0], LO[2] + ix[:, 1]
            rows.append([round(float((x * np.cos(t) + z * np.sin(t)).max()), 1) if len(ix) else 0 for t in np.arange(72) * np.pi / 36])
        reach.append(rows)
    # how much of the sky the table sees, in 3 mm cells, worked out in cells of half that size from 200 directions
    solid = (glass < 0) | ((C < 0) & (YY < brim))
    p = np.argwhere(solid & ~binary_erosion(solid)) * H + LO
    p = p[p[:, 1] > 0]
    gx, gz, M = np.arange(-120, 420, 3.0), np.arange(-190, 190, 3.0), 200
    dark = np.zeros((len(gz) * 2, len(gx) * 2))
    for i in range(M):
        u = (i + 0.5) / M
        r, turn, down = np.sqrt(u), i * 2.399963, np.sqrt(1 - u)
        cx = np.floor((p[:, 0] - r * np.cos(turn) / down * p[:, 1] - gx[0] + 1.5) / 1.5).astype(int)
        cz = np.floor((p[:, 2] - r * np.sin(turn) / down * p[:, 1] - gz[0] + 1.5) / 1.5).astype(int)
        ok = (cx >= 0) & (cx < dark.shape[1]) & (cz >= 0) & (cz < dark.shape[0])
        m = np.zeros(dark.shape, bool)
        m[cz[ok], cx[ok]] = True
        dark += binary_fill_holes(binary_closing(m, iterations=1))
    dark = gaussian_filter(dark, 1.3).reshape(len(gz), 2, len(gx), 2).mean((1, 3))
    sky = np.clip(255 * (1 - dark / M), 0, 255).astype(np.uint8)

    facts = dict(
        n=n.tolist(), lo=(lo + [0, UP, 0]).tolist(), step=S, brim=round(float(brim + UP), 2), floor=round(11 + UP, 2),
        full=round(float(np.interp(brim, fine, below)), 2), vol=[round(float(v), 3) for v in np.interp(fine - UP, fine, below, left=0)], volStep=0.5,
        glass=reach[0], liquid=reach[1], sky=dict(w=len(gx), h=len(gz), x=float(gx[0]), z=float(gz[0]), cell=3),
    )
    j = json.dumps(facts, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    out = gzip.compress(struct.pack("<I", len(j)) + j + packed(grids[0]) + packed(grids[1]) + sky.tobytes(), 9, mtime=0)
    (HERE.parent / "shoe.bin").write_bytes(out)
    say(f"shoe.bin: {len(out) / 1e6:.2f} MB")


main()
