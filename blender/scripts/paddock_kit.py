"""Materials and plain shapes that the paddock is put together from. Importing this clears the open Blender scene."""

import math

import bmesh
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def mat(name, colour, rough=.7, metal=0.0, glow=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    b.inputs["Alpha"].default_value = alpha
    if glow:
        b.inputs["Emission Color"].default_value = (1, .90, .76, 1)
        b.inputs["Emission Strength"].default_value = glow
    return m


M = {
    "concrete": mat("Concrete", (.34, .32, .29), .88), "pale": mat("Pale", (.56, .54, .50), .7), "steel": mat("Steel", (.36, .37, .38), .42, .85), "dark": mat("Dark", (.030, .029, .028), .55, .2),
    "glass": mat("Glass", (.02, .025, .03), .05, 0, 0, .38), "lit": mat("Lit", (1, 1, 1), .5, 0, 5), "seat": mat("Seat", (.10, .105, .11), .5), "line": mat("Line", (.72, .71, .67), .6), "person": mat("Person", (1, 1, 1), .85),
    # Only seen through the baked light
    "floor": mat("Floor", (.22, .22, .215), .35), "panel": mat("Panel", (.62, .60, .56), .6), "tool": mat("Tool", (.07, .068, .065), .35, .3), "tyre": mat("Tyre", (.018, .018, .018), .9), "rim": mat("Rim", (.45, .44, .42), .3, .9),
    "cloth": mat("Cloth", (.30, .29, .275), .9), "screen": mat("Screen", (.05, .06, .07), .2, 0, .35), "wood": mat("Wood", (.20, .13, .08), .5), "strip": mat("Strip", (1, 1, 1), .5, 0, 15),
}


class Piece:
    def __init__(self, name):
        self.name, self.v, self.f, self.m, self.n = name, [], [], [], 0

    def add(self, look, V, F):
        self.v.append(np.asarray(V, float))
        self.f += [tuple(i + self.n for i in q) for q in F]
        self.m += [look] * len(F)
        self.n += len(V)
        return self

    def box(self, look, w, h, d, x, y, z, turn=0.0, cut=0.0):
        """Centre at (x, y, z); `turn` tips it about z; `cut` takes its edges off."""
        a = np.array((w, h, d)) / 2
        if not cut:
            V = np.array([(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]) * a
            F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        else:
            V, F, at = [], [], {}
            for i in (-1, 1):
                for j in (-1, 1):
                    for k in (-1, 1):
                        for axis in range(3):
                            p = np.array((i, j, k)) * (a - cut)
                            p[axis] = (i, j, k)[axis] * a[axis]
                            at[i, j, k, axis] = len(V); V.append(p)
            V = np.array(V)
            for axis in range(3):
                b, c = (axis + 1) % 3, (axis + 2) % 3
                for s in (-1, 1):
                    ring = []
                    for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        key = [0, 0, 0]; key[axis], key[b], key[c] = s, p, q
                        ring.append(at[(*key, axis)])
                    F.append(tuple(ring if s > 0 else ring[::-1]))
                for p in (-1, 1):  # edge strips along this axis
                    for q in (-1, 1):
                        lo, hi = [0, 0, 0], [0, 0, 0]
                        lo[axis], hi[axis] = -1, 1
                        lo[b] = hi[b] = p; lo[c] = hi[c] = q
                        ring = [at[(*lo, b)], at[(*hi, b)], at[(*hi, c)], at[(*lo, c)]]
                        F.append(tuple(ring if p * q < 0 else ring[::-1]))
            for i in (-1, 1):
                for j in (-1, 1):
                    for k in (-1, 1):
                        ring = [at[i, j, k, n] for n in range(3)]
                        F.append(tuple(ring if i * j * k > 0 else ring[::-1]))
        if turn:
            c, s = math.cos(turn), math.sin(turn)
            V = V @ np.array(((c, s, 0), (-s, c, 0), (0, 0, 1)))
        return self.add(look, V + (x, y, z), F)

    def rod(self, look, a, b, r, sides=8, r2=None):
        a, b = np.array(a, float), np.array(b, float)
        way = (b - a) / np.linalg.norm(b - a)
        x = np.cross(way, (0, 0, 1.0) if abs(way[2]) < .9 else (0, 1.0, 0)); x /= np.linalg.norm(x)
        y = np.cross(way, x)
        ring = [x * math.cos(2 * math.pi * k / sides) + y * math.sin(2 * math.pi * k / sides) for k in range(sides)]
        V = [a + q * r for q in ring] + [b + q * (r2 or r) for q in ring]
        F = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)] + [tuple(range(sides))[::-1], tuple(range(sides, 2 * sides))]
        return self.add(look, V, F)

    def wheel(self, x, y, z, flat=True, r=.35, w=.32):
        """A tyre on its rim, lying down or standing with its axle along x."""
        way = np.array((0, 1, 0) if flat else (1, 0, 0), float)
        c = np.array((x, y, z))
        rows = [(r * .60, -.5), (r * .80, -.5), (r * .97, -.36), (r, -.2), (r, .2), (r * .97, .36), (r * .80, .5), (r * .60, .5)]
        side = np.array((0, 0, 1.0)); up = np.cross(way, side)
        n = 20
        V = [c + (side * math.cos(t) + up * math.sin(t)) * q + way * w * k for q, k in rows for t in (2 * math.pi * i / n for i in range(n))]
        F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(7) for i in range(n)]
        self.add("tyre", V, F)
        V = [c + (side * math.cos(t) + up * math.sin(t)) * r * .60 + way * w * k for k in (-.36, .36) for t in (2 * math.pi * i / n for i in range(n))]
        return self.add("rim", V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))])

    def done(self, at=(0, 0, 0)):
        me = bpy.data.meshes.new(self.name)
        V = np.concatenate(self.v)
        me.from_pydata([(x, -z, y) for x, y, z in V], [], self.f)
        looks = list(dict.fromkeys(self.m))
        for k in looks:
            me.materials.append(M[k])
        me.polygons.foreach_set("material_index", [looks.index(k) for k in self.m])
        o = bpy.data.objects.new(self.name, me)
        o.location = at
        scene.collection.objects.link(o)
        bm = bmesh.new(); bm.from_mesh(me)
        if not self.name.startswith(("Bay", "Lounge")):
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        bm.to_mesh(me); bm.free()
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        me.set_sharp_from_angle(angle=math.radians(35))
        return o
