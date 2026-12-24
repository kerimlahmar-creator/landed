"""Small repeating height pictures of each material, made from nothing but arithmetic.
Every function returns (height 0..1, tone 0..1, size in mm (across, along), depth in mm)."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

rng = np.random.default_rng(7)


def noise(n, size, octaves=((1.0, 1.0),), stretch=1.0):
    """Smooth noise that repeats. size: grain in pixels."""
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None] * stretch)
    out = 0
    for s, w in octaves:
        k = 1 / (size * s)
        a = np.fft.rfft2(rng.standard_normal((n, n))) * np.exp(-((f / k) ** 2))
        a = np.fft.irfft2(a, (n, n))
        out = out + w * a / a.std()
    return out / np.std(out)


def norm(h, lo=0.0, hi=1.0):
    return np.clip((h - h.min()) / (h.max() - h.min()) * (hi - lo) + lo, 0, 1)


def knit(n=512, wales=32, courses=40, w=2.0, h=1.6, holes=False):
    """Plain knit seen from its smooth side: every stitch is a V of plied yarn. With holes, some stitches are left out."""
    W, H = wales * w, courses * h
    y, x = np.meshgrid((np.arange(n) + 0.5) / n * H, (np.arange(n) + 0.5) / n * W, indexing="ij")
    best, tone = np.full((n, n), -1.0), np.ones((n, n))
    r = 0.30 * w
    yarn = rng.normal(0, 1, (courses, wales))
    row = rng.normal(0, 0.45, (courses, 1))  # the yarn changes a little from row to row
    yarn = np.clip(yarn * 0.75 + row, -2, 2)
    fibre = noise(n, 2.0)
    t = np.linspace(0, 1, 13)
    for j in range(courses):
        for i in range(wales):
            if holes and ((j % 4 == 0 and i % 4 == 0) or (j % 4 == 2 and i % 4 == 2)):
                continue
            cx, cy = (i + 0.5) * w, (j + 0.5) * h
            gx, gy = (x - cx + W / 2) % W - W / 2, (y - cy + H / 2) % H - H / 2
            m = (np.abs(gx) < 0.9 * w) & (np.abs(gy) < 1.35 * h)
            px, py = gx[m], gy[m]
            for s in (-1, 1):
                # a leg: from the point of the V, out and up, then in again behind the next row
                lx = s * w * (0.09 + 0.24 * np.sin(np.pi * np.clip(t * 0.62 + 0.0, 0, 1)) ** 1.1)
                ly = h * (-0.98 + 1.92 * t)
                a, b = np.stack([lx[:-1], ly[:-1]], 1), np.stack([lx[1:], ly[1:]], 1)
                d = b - a
                L = np.hypot(*d.T)
                u = ((px[:, None] - a[:, 0]) * d[:, 0] + (py[:, None] - a[:, 1]) * d[:, 1]) / L**2
                u = np.clip(u, 0, 1)
                ex, ey = px[:, None] - a[:, 0] - u * d[:, 0], py[:, None] - a[:, 1] - u * d[:, 1]
                e = np.hypot(ex, ey)
                k = np.argmin(e, 1)
                q = np.arange(len(k))
                e = e[q, k]
                along = (k + u[q, k]) / 12
                across = np.sign(ex[q, k]) * e / r
                body = np.sqrt(np.maximum(0, 1 - (e / r) ** 2)) * r
                lift = 0.55 * r * np.sin(np.pi * np.clip(along * 1.02, 0, 1)) ** 0.7
                twist = 0.055 * r * np.sin(2 * np.pi * (along * 4.2 + s * across * 0.42))
                z = np.where(e < r, body + lift + twist, -1)
                now = best[m]
                hit = z > now
                now[hit] = z[hit]
                best[m] = now
                c = tone[m]
                c[hit] = (1 + 0.095 * yarn[j, i] + 0.035 * np.sin(2 * np.pi * (along[hit] * 4.2 + s * across[hit] * 0.42)))
                tone[m] = c
    deep = best.copy()
    deep[deep < 0] = 0
    z = gaussian_filter(deep, 0.55, mode="wrap") + 0.012 * r * fibre
    around = gaussian_filter(deep, 5, mode="wrap")
    cavity = np.clip(0.80 + 0.62 * (deep - around) / r, 0.25, 1.12)
    if holes:
        cavity = np.where(best < 0, 0.12, cavity)
    tone = gaussian_filter(tone * cavity * (1 + 0.03 * fibre), 0.5, mode="wrap")
    return norm(z), np.clip(tone / 1.3, 0, 1), (W, H), float(z.max() - z.min())


def leather(n=512, size=46.0):
    """Full-grain leather: creases between small irregular cells, and pores."""
    m = int((size / 1.15) ** 2)
    pts = rng.random((m, 2)) * n
    for _ in range(3):  # even the cells out a little
        t = cKDTree(pts, boxsize=n)
        d, i = t.query(pts, k=5)
        v = ((pts[:, None] - pts[i[:, 1:]] + n / 2) % n - n / 2)
        pts = (pts + 0.12 * v.sum(1) / 2) % n
    y, x = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5, indexing="ij")
    warp = 2.6
    q = np.stack([(y + warp * noise(n, 14)).ravel() % n, (x + warp * noise(n, 14)).ravel() % n], 1)
    d, _ = cKDTree(pts, boxsize=n).query(q, k=2)
    edge = ((d[:, 1] - d[:, 0]) / 2).reshape(n, n) / (n / size)  # mm from a crease
    cells = 1 - np.exp(-((edge / 0.16) ** 1.3))
    cells = cells * (0.86 + 0.14 * norm(noise(n, 30)))
    pores = rng.random((int(size**2 * 0.5), 2)) * n
    dp = cKDTree(pores, boxsize=n).query(np.stack([y.ravel(), x.ravel()], 1))[0].reshape(n, n) / (n / size)
    z = cells - 0.35 * np.exp(-((dp / 0.11) ** 2)) + 0.05 * noise(n, 3)
    z = gaussian_filter(z, 0.8, mode="wrap")
    tone = 0.80 + 0.16 * norm(z) + 0.022 * noise(n, 60) + 0.012 * noise(n, 6)
    return norm(z), np.clip(tone, 0, 1), (size, size), 0.11


def airmesh(n=128):
    """The knitted spacer cloth inside a sneaker: rows of small six-sided holes."""
    a = 2.5
    W, H = 4 * a, 2 * a * np.sqrt(3)
    y, x = np.meshgrid((np.arange(n) + 0.5) / n * H, (np.arange(n) + 0.5) / n * W, indexing="ij")
    c = [(i * a + (j % 2) * a / 2, j * a * np.sqrt(3) / 2) for j in range(4) for i in range(4)]
    d = np.min([np.hypot((x - cx + W / 2) % W - W / 2, ((y - cy + H / 2) % H - H / 2) * 0.86) for cx, cy in c], 0)
    z = 1 / (1 + np.exp(-(d - 0.70) / 0.13))
    rib = 0.10 * np.sin(2 * np.pi * (x / (a / 4) + y / (H / 14))) * z
    tone = 0.42 + 0.52 * z + 0.05 * rib
    return norm(gaussian_filter(z + rib, 0.6, mode="wrap")), np.clip(tone, 0, 1), (W, H), 0.55


def braid(n=128):
    """Lace and webbing: strands crossing over and under each other on the slant."""
    k = 4
    y, x = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n, indexing="ij")
    p, q = k * (x + y), k * (x - y)
    over = (np.floor(p) + np.floor(q)) % 2 == 0
    fp, fq = p % 1 - 0.5, q % 1 - 0.5
    prof = lambda c, l: np.sqrt(np.maximum(0, 1 - (2 * c * 0.93) ** 2)) * (0.72 + 0.28 * np.cos(np.pi * l))
    z = np.where(over, prof(fp, fq), prof(fq, fp))
    ply = 0.06 * np.where(over, np.sin(2 * np.pi * 3 * fp), np.sin(2 * np.pi * 3 * fq))
    z = gaussian_filter(z + ply * z, 0.8, mode="wrap")
    tone = 0.52 + 0.46 * norm(z)
    return norm(z), np.clip(tone, 0, 1), (6.4, 6.4), 0.32


def foam(n=256, size=26.0):
    """The skin of moulded foam and rubber: a fine, shallow pebble."""
    z = noise(n, 4.6, ((1.0, 1.0), (0.45, 0.35)))
    z = np.tanh(z * 0.9)
    return norm(z), 0.955 + 0.02 * np.clip(z, -1, 1), (size, size), 0.055


ALL = dict(knit=lambda: knit(), airy=lambda: knit(holes=True), leather=leather, airmesh=airmesh, braid=braid, foam=foam)
