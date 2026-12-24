"""Soft shadows, worked out once by casting rays and stored with the shoe."""
import numpy as np
from scipy.ndimage import map_coordinates

from rays import Rays


def spread(n):
    """n directions around +y, more of them near the pole (as light falls on a matte surface)."""
    i = np.arange(n) + 0.5
    r, a = np.sqrt(i / n), i * np.pi * (3 - np.sqrt(5))
    return np.stack([r * np.cos(a), np.sqrt(1 - i / n), r * np.sin(a)], 1)


class Floor:
    """How much of the sky each point of the floor sees. x from -110 to 410, z from -150 to 160, 4 mm steps."""

    X, Z = np.arange(-110, 411, 4.0), np.arange(-150, 161, 4.0)

    def __init__(self, rays, n=700):
        x, z = np.meshgrid(self.X, self.Z)
        o = np.stack([x.ravel(), np.full(x.size, 0.05), z.ravel()], 1)
        d = spread(n)
        see = np.zeros(len(o))
        for k in d:
            see += ~rays.blocked(o, np.tile(k, (len(o), 1)))
        self.map = (see / n).reshape(x.shape)

    def at(self, x, z):
        i, j = (z - self.Z[0]) / 4, (x - self.X[0]) / 4
        return map_coordinates(self.map, [i, j], order=1, mode="constant", cval=1.0)


def light(P, N, rays, floor, n=160, seed=1):
    """Share of light that reaches each point (P, N), counting light that comes back off the floor."""
    rng = np.random.default_rng(seed)
    d = spread(n)
    a = np.where(np.abs(N[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]])
    t = np.cross(N, a)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(N, t)
    turn = rng.random(len(P)) * 2 * np.pi
    c, s = np.cos(turn)[:, None], np.sin(turn)[:, None]
    t, b = c * t + s * b, c * b - s * t
    o = P + N * 0.25
    out = np.zeros(len(P))
    for k in d:
        w = t * k[0] + N * k[1] + b * k[2]
        w = w / np.linalg.norm(w, axis=1, keepdims=True)
        free = ~rays.blocked(o, w)
        down = w[:, 1] < -0.02
        val = np.ones(len(P))
        h = np.where(down, o[:, 1] / np.maximum(-w[:, 1], 0.02), 0)
        q = o + w * h[:, None]
        val[down] = np.where(o[down, 1] < 0, 0, floor.at(q[down, 0], q[down, 2]))
        out += free * val
    return out / n


def scene(meshes):
    P, F, n = [], [], 0
    for p, f in meshes:
        P.append(p)
        F.append(f + n)
        n += len(p)
    return Rays(np.concatenate(P), np.concatenate(F))
