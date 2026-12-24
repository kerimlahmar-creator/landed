"""Ray casting (Embree) for tracing the original and for baking soft shadows."""
import numpy as np
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh


class Rays:
    def __init__(self, P, F):
        self.scene = rtcs.EmbreeScene()
        self.tri = P[F].astype(np.float32)
        self.mesh = TriangleMesh(self.scene, self.tri)

    def hit(self, o, d, far=1e6):
        """Distance to the first hit along each ray, inf where nothing is hit."""
        o, d = np.asarray(o, np.float32), np.asarray(d, np.float32)
        dist = np.full(len(o), far, np.float32)
        r = self.scene.run(o, d, dists=dist, query="DISTANCE")
        r = np.asarray(r, float)
        return np.where(r >= far * 0.999, np.inf, r)

    def blocked(self, o, d, far=1e6):
        o, d = np.asarray(o, np.float32), np.asarray(d, np.float32)
        return np.asarray(self.scene.run(o, d, dists=np.full(len(o), far, np.float32), query="OCCLUDED")) != -1
