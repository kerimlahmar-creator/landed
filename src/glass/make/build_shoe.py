# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "pillow==13.0.0", "embreex==4.4.0.post1", "meshoptimizer==0.2.30a0"]
# ///
"""Makes shoe.glb, the sneaker that cast.py casts in glass. It is built from parts that come apart.

    uv run src/glass/make/build_shoe.py

It starts from "Materials Variants Shoe" (Khronos glTF Sample Assets, © 2021 Shopify, CC BY 4.0), which is one hollow
mesh with a brand's marks in its pictures. This script keeps only the shape and makes seven solid parts out of it:

  1. every picture of the original is left out, and with them the raised word on the sole and the mark on the heel;
     the slanted bars on the sides and the heel patch are left out as well
  2. the sole is traced and rebuilt as a rubber outsole (5 mm) and a foam midsole, plus a second outsole whose edge
     climbs 9.5 mm over the upper
  3. the outer skin becomes a 1.9 mm upper with real eyelet holes, the inner one a padded lining; a 5 mm insole is cut
     to fit its floor
  4. the seven loose lace bars are joined into one lace that runs through all eight eyelets
  5. knit, leather, mesh, braid and foam are small height pictures made by cloth.py
  6. soft shadows are worked out by ray casting for the shoe in one piece, with the high rubber, and apart

The original is downloaded once (7.8 MB) and checked against its fingerprint.
"""
import ctypes as ct
import hashlib
import io
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import meshoptimizer as mo
import numpy as np
from PIL import Image

from meshoptimizer import _loader

import cloth
import glb
from bake import Floor, light, scene
from mesh import corner_normals, edges, loop, rims, shell, weld
from panels import HI, LO, panel_map, stitches
from parts import Trace, insole, lining, midsole, outsole, read_source, upper
from trim import back_tape, eyelet_axes, eyelets, heel_loop, keeper, lace, punch, rings_of, tongue

SOURCE = "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb"
SHA256 = "e1d7cb190382111e5a5b37b51e9a7f007f7eb2ab1b6185e0188e8d0a0d1265a7"
HERE = Path(__file__).resolve().parent
# how far each part rises when the shoe is fully apart, in millimetres
LIFT = dict(outsole=0, midsole=42, insole=82, lining=120, upper=185, tongue=232, laces=292)
RAYS = 160
# how far a thinned-out surface may stray, in millimetres
ERROR = dict(backing=0.14, mesh=0.075, rubber=0.065, foam=0.06, webbing=0.045, lace=0.06, eyelets=0.07, thread=0.08)

# the Python package forgets to say what this function takes
_loader.lib.meshopt_simplifyWithAttributes.restype = ct.c_size_t
_loader.lib.meshopt_simplifyWithAttributes.argtypes = [ct.c_void_p, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_float, ct.c_uint, ct.c_void_p]

began = time.time()
say = lambda *a: print(f"{time.time() - began:6.1f}s", *a, flush=True)


def original():
    keep = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / "MaterialsVariantsShoe.glb"
    if not keep.exists():
        say("downloading the original")
        urllib.request.urlretrieve(SOURCE, keep)
    assert hashlib.sha256(keep.read_bytes()).hexdigest() == SHA256, "the original has changed, check it before going on"
    return keep


def shapes(path):
    """Every solid as (points, triangles, flat corners, [(material, first triangle, last triangle)])."""
    P, UV, F, lab, knit = read_source(path)
    piece = lambda pick: weld(P, F[pick], UV)
    sole, skin0, inner = piece(lab == 2), piece((lab == 0) & knit), piece((lab == 0) & ~knit)
    tr = Trace(loop(sole[0], sole[1], None, 2)[:2], loop(skin0[0], skin0[1], None, 1)[:2])
    skin, whole = upper(*skin0[:2], tr)
    eyes = eyelet_axes([piece(lab == k)[0] for k in (12, 13, 14, 15, 18, 19, 20, 21)], skin[:2])
    say("upper laid flat")
    ring = max(rims(skin[1]), key=lambda r: skin[0][r, 1].mean())
    corner = {v: uv for t, k in zip(skin[1], skin[2]) for v, uv in zip(t, k)}
    collar = np.array([corner[v] for v in ring])
    p, f, k = punch(*whole, eyes)
    up = shell(p, f, k, 1.9)
    lin, floor, boot = lining(*inner, tr, lambda *m: punch(*m, eyes, reach=9.0))
    ins = insole(tr, boot)
    cord, tips, _ = lace([rings_of(*piece(lab == i)[:2]) for i in (5, 10, 11, 16, 17, 22, 23)], eyes, lin[:2], skin[:2])
    # which triangles of the tongue are its outer face
    _, inv = np.unique(np.round(P, 3), axis=0, return_inverse=True)
    G = inv.ravel()[F[lab == 3]]
    sound = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])
    face, pad = tongue(*piece(lab == 3), knit[lab == 3][sound])
    foot = tr.rim[tr.C[:, 0] < 12].mean()
    say("all parts cut")
    out = dict(
        laces=[("lace", *cord), ("tip", *tips)],
        tongue=[("face", *face), ("mesh", *pad), ("webbing", *keeper(*piece(lab == 1)[:2], face[:2]))],
        upper=[("skin", up[0], up[1][: len(f)], up[2][: len(f)]), ("backing", up[0], up[1][len(f) :], up[2][len(f) :]), ("eyelets", *eyelets(eyes)), ("webbing", *back_tape(skin[:2], foot)), ("webbing", *heel_loop(*piece(lab == 4)[:2], skin[:2])), ("thread", *stitches(skin))],
        lining=[("mesh", *lin)],
        insole=[("sheet", *ins["foam"]), ("cover", *ins["cloth"])],
        midsole=[("foam", *midsole(tr))],
        outsole=[("rubber", *m) for m in outsole(tr, False).values()],
        band=[("rubber", *m) for m in outsole(tr, True).values()],
    )
    return out, collar


def finish(items):
    """Join the pieces of a part, give every corner its direction, and split points where direction or layout breaks."""
    P, F, K, mat, n = [], [], [], [], 0
    for m, p, f, k in items:
        P.append(p)
        F.append(f + n)
        K.append(k)
        mat += [m] * len(f)
        n += len(p)
    P, F, K, mat = np.concatenate(P), np.concatenate(F), np.concatenate(K), np.array(mat)
    _, first, inv = np.unique(np.round(P, 3), axis=0, return_index=True, return_inverse=True)
    G = inv.ravel()[F]
    ok = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])
    G, K, mat, P = G[ok], K[ok], mat[ok], P[first]
    N = corner_normals(P, G)
    rows = {}
    for m in dict.fromkeys(mat):
        t = mat == m
        key = np.concatenate([G[t].reshape(-1, 1), np.round(N[t].reshape(-1, 3) * 60), np.round(K[t].reshape(-1, 2) * 50)], 1)
        _, a, b = np.unique(key, axis=0, return_index=True, return_inverse=True)
        rows[m] = dict(P=P[G[t].ravel()[a]], N=N[t].reshape(-1, 3)[a], UV=K[t].reshape(-1, 2)[a], F=b.ravel().reshape(-1, 3), id=G[t].ravel()[a])
    return dict(P=P, F=G, rows=rows, solid=G[mat != "thread"])  # only the leather shows the thread, so it casts no baked shadow


def soften(F, n, ids, X, times=3):
    """Average the ray noise away between neighbours."""
    import scipy.sparse as sp

    s = np.zeros((n, X.shape[1]))
    c = np.bincount(ids, minlength=n)
    np.add.at(s, ids, X)
    E = edges(F)[0]
    A = sp.coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
    m = s / np.maximum(c, 1)[:, None]
    y = m
    d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    for _ in range(times):
        y = 0.5 * y + 0.5 * (A @ y) / d
    return np.clip(X * 0 + y[ids] + (X - m[ids]) * 0.35, 0, 1)


def thin(r, error, lock):
    """Fewer triangles where the shape is nearly flat."""
    P, F = r["P"].astype(np.float32).copy(), r["F"].astype(np.uint32).ravel().copy()
    at = np.concatenate([r["N"], r["AO"][:, :3], r["UV"]], 1).astype(np.float32).copy()
    w = np.array([0.35] * 3 + [0.7] * 3 + [0.12] * 2, np.float32)
    dst = np.zeros_like(F)
    n = mo.simplify_with_attributes(dst, F, P, at, w, target_index_count=0, target_error=error, options=mo.SIMPLIFY_ERROR_ABSOLUTE | (mo.SIMPLIFY_LOCK_BORDER if lock else 0))
    return dst[:n].reshape(-1, 3).astype(int)


def main():
    solids, collar = shapes(original())
    done = {k: finish(v) for k, v in solids.items()}
    say("triangles", sum(len(v["F"]) for v in done.values()))
    body = [k for k in done if k not in ("outsole", "band")]
    stack = lambda sole, t: [(done[k]["P"] + [0, LIFT[k] * t, 0], done[k]["solid"]) for k in body] + [(done[sole]["P"], done[sole]["solid"])]
    states = dict(whole=("outsole", 0), band=("band", 0), apart=("outsole", 1), band_apart=("band", 1))
    lit = {}
    for s, (sole, t) in states.items():
        rays = scene(stack(sole, t))
        lit[s] = (rays, Floor(rays), t)
    say("floor shadows")
    for k, part in done.items():
        use = ("band", "band", "band_apart") if k == "band" else ("whole", "whole", "apart") if k == "outsole" else ("whole", "band", "apart")
        for m, r in part["rows"].items():
            AO = {}
            for s in dict.fromkeys(use):
                rays, floor, t = lit[s]
                up_ = [0, LIFT.get(k, 0) * t, 0]
                AO[s] = light(r["P"] + up_, r["N"], rays, floor, RAYS)
            X = np.stack([AO[s] for s in use] + [np.ones(len(r["P"]))], 1)
            r["AO"] = soften(part["F"], len(part["P"]), r["id"], X)
    say("part shadows")
    out = glb.File()
    paint = dict(lace=(0.93, 0.92, 0.88), tip=(0.25, 0.28, 0.29), face=(0.21, 0.37, 0.36), mesh=(0.80, 0.79, 0.75), webbing=(0.80, 0.60, 0.22), skin=(0.21, 0.37, 0.36), backing=(0.21, 0.37, 0.36), eyelets=(0.25, 0.28, 0.29), thread=(0.93, 0.90, 0.82), sheet=(0.88, 0.87, 0.82), cover=(0.80, 0.60, 0.22), foam=(0.94, 0.94, 0.92), rubber=(0.66, 0.44, 0.24))
    number = {m: out.material(m, c) for m, c in paint.items()}
    parts, total = {}, 0
    for k in ("laces", "tongue", "upper", "lining", "insole", "midsole", "outsole", "band"):
        kids = []
        for m, r in done[k]["rows"].items():
            seam = m in ("skin", "backing", "face") or (k, m) == ("tongue", "mesh")
            F = thin(r, ERROR.get(m, 0.05), seam)
            total += len(F)
            say(f"{k:8} {m:8} {len(r['F']):6} -> {len(F):6}")
            used, G = np.unique(F, return_inverse=True)
            kids.append(out.mesh(f"{k} {m}", r["P"][used], r["N"][used], r["UV"][used], r["AO"][used], G.reshape(-1, 3), number[m]))
        parts[k] = kids
    size = {}
    for name, make in cloth.ALL.items():
        z, tone, mm, depth = make()
        size[name] = dict(mm=[round(float(v), 4) for v in mm], depth=round(depth, 4))
        for what, a in (("height", z), ("tone", tone)):
            b = io.BytesIO()
            Image.fromarray(np.round(a * 255).astype(np.uint8)).save(b, "WEBP", quality=74, method=6)
            out.picture(f"{name} {what}", b.getvalue())
    b = io.BytesIO()
    Image.fromarray(panel_map(collar)).save(b, "WEBP", lossless=True, method=6)
    out.picture("panels", b.getvalue())
    for s, (_, floor, _) in lit.items():
        b = io.BytesIO()
        Image.fromarray(np.round(np.clip(floor.map, 0, 1) * 255).astype(np.uint8)).save(b, "WEBP", quality=92, method=6)
        out.picture(f"floor {s}", b.getvalue())
    extras = dict(lift=LIFT, cloth=size, panels=dict(lo=LO.tolist(), hi=HI.tolist()), floor=dict(x=[float(Floor.X[0]) - 2, float(Floor.X[-1]) + 2], z=[float(Floor.Z[0]) - 2, float(Floor.Z[-1]) + 2]))
    credit = 'Based on "Materials Variants Shoe" (c) 2021 Shopify, CC BY 4.0, changed'
    path = HERE / "shoe.glb"
    out.save(path, parts, extras, credit)
    say(f"{path.name}: {path.stat().st_size / 1e6:.2f} MB, {total} triangles")


main()
