"""Writes a small glTF file: whole numbers for the shapes, meshopt compression, pictures as WebP."""
import json
import struct

import meshoptimizer as mo
import numpy as np


def pack(P, N, UV, AO, F):
    """Order the triangles and points for size and speed."""
    F = F.astype(np.uint32).ravel()
    a = np.zeros_like(F)
    mo.optimize_vertex_cache(a, F, len(F), len(P))
    _, first = np.unique(a, return_index=True)
    order = a[np.sort(first)]
    new = np.zeros(len(P), np.uint32)
    new[order] = np.arange(len(order))
    return P[order], N[order], UV[order], AO[order], new[a]


def oct_normals(N, bits=10):
    """Directions as two numbers each (the standard octahedral packing that every loader can undo)."""
    n = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-9)
    s = np.where(n >= 0, 1.0, -1.0)
    u = np.where(n[:, 2] >= 0, n[:, 0], (1 - np.abs(n[:, 1])) * s[:, 0])
    v = np.where(n[:, 2] >= 0, n[:, 1], (1 - np.abs(n[:, 0])) * s[:, 1])
    k = 2 ** (bits - 1) - 1
    return np.stack([np.round(u * k), np.round(v * k), np.full(len(n), k), np.full(len(n), 32767)], 1).astype(np.int16)


class File:
    """shapes in millimetres; the file is in metres, as glTF asks."""

    def __init__(self):
        self.bin, self.raw = b"", 0
        self.views, self.acc, self.meshes, self.nodes, self.mats, self.images = [], [], [], [], [], []

    def _view(self, data, stride, count, mode, target=None, filt=None):
        enc = mo.encode_index_buffer(data) if mode == "TRIANGLES" else mo.encode_vertex_buffer(data)
        self.bin += b"\0" * (-len(self.bin) % 4)
        e = dict(buffer=0, byteOffset=len(self.bin), byteLength=len(enc), byteStride=stride, count=count, mode=mode)
        if filt:
            e["filter"] = filt
        self.raw += -self.raw % 4
        v = dict(buffer=1, byteOffset=self.raw, byteLength=stride * count, extensions=dict(EXT_meshopt_compression=e))
        if mode == "ATTRIBUTES":
            v["byteStride"] = stride
        if target:
            v["target"] = target
        self.raw += stride * count
        self.bin += enc
        self.views.append(v)
        return len(self.views) - 1

    def _accessor(self, view, ctype, n, kind, normalized=False, **more):
        a = dict(bufferView=view, componentType=ctype, count=n, type=kind, **more)
        if normalized:
            a["normalized"] = True
        self.acc.append(a)
        return len(self.acc) - 1

    def material(self, name, color, rough=0.8, metal=0.0):
        lin = [float(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) for c in color]
        self.mats.append(dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[*np.round(lin, 4).tolist(), 1], roughnessFactor=rough, metallicFactor=metal)))
        return len(self.mats) - 1

    def mesh(self, name, P, N, UV, AO, F, material):
        """UV in millimetres (stored as (mm + 200) / 1000). AO: four shares of light per point."""
        P, N, UV, AO, F = pack(P, N, UV, AO, F)
        n = len(P)
        p = np.zeros((n, 4), np.int16)
        p[:, :3] = np.round(P * 100)
        uv = np.clip(np.round((UV + 200) / 1000 * 65535), 0, 65535).astype(np.uint16)
        ao = np.clip(np.round(AO * 255), 0, 255).astype(np.uint8)
        at = dict(
            POSITION=self._accessor(self._view(p, 8, n, "ATTRIBUTES", 34962), 5122, n, "VEC3", min=p[:, :3].min(0).tolist(), max=p[:, :3].max(0).tolist()),
            NORMAL=self._accessor(self._view(oct_normals(N), 8, n, "ATTRIBUTES", 34962, "OCTAHEDRAL"), 5122, n, "VEC3", True),
            TEXCOORD_0=self._accessor(self._view(uv, 4, n, "ATTRIBUTES", 34962), 5123, n, "VEC2", True),
            _AO=self._accessor(self._view(ao, 4, n, "ATTRIBUTES", 34962), 5121, n, "VEC4", True),
        )
        small = n < 65536
        idx = self._accessor(self._view(F.astype(np.uint32), 2 if small else 4, len(F), "TRIANGLES", 34963), 5123 if small else 5125, len(F), "SCALAR")
        self.meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=idx, material=material)]))
        self.nodes.append(dict(name=name, mesh=len(self.meshes) - 1, scale=[1e-5] * 3))
        return len(self.nodes) - 1

    def picture(self, name, webp):
        self.bin += b"\0" * (-len(self.bin) % 4)
        self.views.append(dict(buffer=0, byteOffset=len(self.bin), byteLength=len(webp)))
        self.bin += webp
        self.images.append(dict(name=name, mimeType="image/webp", bufferView=len(self.views) - 1))

    def save(self, path, parts, extras, copyright_):
        """parts: name -> node numbers, in the order of the stack."""
        roots = []
        for name, kids in parts.items():
            self.nodes.append(dict(name=name, children=kids))
            roots.append(len(self.nodes) - 1)
        self.nodes.append(dict(name="shoe", children=roots, extras=extras))
        self.bin += b"\0" * (-len(self.bin) % 4)
        self.raw += -self.raw % 4
        g = dict(
            asset=dict(version="2.0", generator="make/build_shoe.py", copyright=copyright_),
            extensionsUsed=["EXT_meshopt_compression", "KHR_mesh_quantization"],
            extensionsRequired=["EXT_meshopt_compression", "KHR_mesh_quantization"],
            scene=0,
            scenes=[dict(nodes=[len(self.nodes) - 1])],
            nodes=self.nodes, meshes=self.meshes, materials=self.mats, images=self.images, accessors=self.acc, bufferViews=self.views,
            buffers=[dict(byteLength=len(self.bin)), dict(byteLength=self.raw, extensions=dict(EXT_meshopt_compression=dict(fallback=True)))],
        )
        j = json.dumps(g, separators=(",", ":")).encode()
        j += b" " * (-len(j) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(j) + 8 + len(self.bin)))
            f.write(struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(self.bin), b"BIN\0") + self.bin)
