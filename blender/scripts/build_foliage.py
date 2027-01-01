"""
CarDissect: the circuit's trees. Grows whole trees leaf by leaf, and photographs them on a clear ground:

  blender --background --python build_foliage.py -- <out folder> [size]

  tree-broad-1/2, tree-fir-1/2   whole trees, 10 m tall and standing on the bottom edge of a square picture 10.1 m across
"""

import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
out, size = args[0], int(args[1]) if len(args) > 1 else 768


class Green:
    """Collects twigs (thin cones) and leaves (bent diamonds) as plain arrays; far quicker than one object each."""

    def __init__(self, seed):
        self.r = random.Random(seed)
        self.v, self.f, self.m = [], [], []

    def twig(self, a, b, ra, rb, sides=5):
        way = (b - a).normalized()
        x = way.orthogonal().normalized()
        y = way.cross(x)
        n = len(self.v)
        for p, r in ((a, ra), (b, rb)):
            self.v += [p + (x * math.cos(t) + y * math.sin(t)) * r for t in (2 * math.pi * k / sides for k in range(sides))]
        self.f += [(n + k, n + (k + 1) % sides, n + sides + (k + 1) % sides, n + sides + k) for k in range(sides)]
        self.m += [0] * sides

    def leaf(self, at, way, up, long, wide):
        side = way.cross(up)
        side = side.normalized() if side.length > 1e-4 else way.orthogonal().normalized()
        up = side.cross(way).normalized()
        n = len(self.v)
        self.v += [at, at + way * long * .5 + side * wide - up * wide * .35, at + way * long - up * long * .18, at + way * long * .5 - side * wide - up * wide * .35, at + way * long * .5]
        self.f += [(n, n + 1, n + 4), (n + 1, n + 2, n + 4), (n + 2, n + 3, n + 4), (n + 3, n, n + 4)]
        self.m += [1 + self.r.randrange(3)] * 4

    def any_way(self):
        while True:
            v = Vector((self.r.uniform(-1, 1) for _ in range(3)))
            if .1 < v.length < 1:
                return v.normalized()

    def mesh(self, mats):
        m = bpy.data.meshes.new("Tree")
        m.from_pydata([tuple(p) for p in self.v], [], self.f)
        for mat in mats:
            m.materials.append(mat)
        m.polygons.foreach_set("material_index", self.m)
        o = bpy.data.objects.new("Tree", m)
        bpy.context.scene.collection.objects.link(o)
        return o


def broad(seed, height=10.0, crown=(3.3, 3.5), trunk=1.9):
    """A field tree: limbs run out to some seventy clumps that fill a rounded, uneven crown."""
    g = Green(seed)
    r = g.r
    wide, tall = crown
    mid = Vector((0, 0, height - tall - .35))
    fork = Vector((r.uniform(-.15, .15), r.uniform(-.15, .15), trunk))
    g.twig(Vector((0, 0, 0)), fork, .27, .19, 8)
    top = mid + Vector((.2, 0, tall * .55))
    g.twig(fork, top, .18, .05, 6)
    for k in range(72):
        way = g.any_way()
        out = r.uniform(.45, 1) ** .6 * (1 + .16 * math.sin(3 * math.atan2(way.y, way.x) + seed) + r.uniform(-.1, .1))
        c = mid + Vector((way.x * wide * out, way.y * wide * out, way.z * tall * out))
        c.z = max(c.z, trunk + .25 + r.uniform(0, .5))
        root = fork.lerp(top, min(.95, max(0, (c.z - trunk - 1.1) / (height - trunk))))
        knee = root.lerp(c, .5) + Vector((0, 0, -.25)) + g.any_way() * .2
        g.twig(root, knee, .055, .035, 4)
        g.twig(knee, c, .035, .012, 4)
        size = r.uniform(.65, 1.15)
        for _ in range(int(900 * size * size)):
            d = g.any_way()
            p = c + d * size * r.uniform(.35, 1) ** .5 * (1 if d.z > 0 else .75)
            g.leaf(p, (d + g.any_way() * .8 + Vector((0, 0, -.3))).normalized(), d + Vector((0, 0, .6)) + g.any_way() * .5, r.uniform(.11, .17), r.uniform(.04, .06))
    top = max(p.z for p in g.v)
    g.v = [p * height / top for p in g.v]
    return g


def fir(seed, height=10.0):
    """A spruce: whorls of drooping branches, each feathered with short needled twigs."""
    g = Green(seed)
    r = g.r
    g.twig(Vector((0, 0, 0)), Vector((0, 0, height)), .17, .012, 7)
    z = .9
    while z < height - .15:
        up = (z - .9) / (height - .9)
        reach = (2.15 * (1 - up) ** .95 + .03) * r.uniform(.82, 1.1)
        for k in range(6 if up < .8 else 5):
            a = r.uniform(0, 6.28)
            way = Vector((math.cos(a), math.sin(a), 0))
            end = Vector((0, 0, z)) + way * reach + Vector((0, 0, -reach * .30 + up * .25))
            start = Vector((0, 0, z + .10))
            g.twig(start, end, .018, .004, 3)
            for i in range(max(4, int(reach * 15))):
                f = r.uniform(.12, 1)
                p = start.lerp(end, f)
                p.z -= math.sin(f * math.pi) * .05
                side = way.cross(Vector((0, 0, 1))) * (1 if r.random() < .5 else -1)
                twig = (side * r.uniform(.5, 1) + way * .9 + Vector((0, 0, r.uniform(-.5, -.1)))).normalized()
                long = (.36 * (1 - f * .55)) * r.uniform(.7, 1.1)
                for n in range(7):
                    q = p + twig * long * (n + .5) / 7
                    g.leaf(q, (twig * .8 + g.any_way() * .75).normalized(), Vector((0, 0, 1)), .12, .020)
        z += .20 - .09 * up
    return g


def leafy(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = .55
    b.inputs["Specular IOR Level"].default_value = .25
    b.inputs["Transmission Weight"].default_value = 0
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Sky")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.9, .95, 1, 1)
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy, sun.data.angle = 2.2, .6
sun.rotation_euler = (math.radians(42), 0, math.radians(-24))
scene.collection.objects.link(sun)
cam = scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
cam.data.type = "ORTHO"
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = "GPU", 48, False
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"

bark = leafy("Bark", (.10, .075, .055))
broad_leaf = [bark] + [leafy(f"Broad{i}", c) for i, c in enumerate(((.085, .15, .030), (.115, .185, .042), (.065, .125, .028)))]
needle = [bark] + [leafy(f"Fir{i}", c) for i, c in enumerate(((.038, .085, .034), (.052, .105, .040), (.030, .070, .030)))]
os.makedirs(out, exist_ok=True)
for name, make, mats in (("tree-broad-1", lambda: broad(3), broad_leaf), ("tree-broad-2", lambda: broad(11, 10, (2.6, 3.9), 1.5), broad_leaf), ("tree-fir-1", lambda: fir(4), needle), ("tree-fir-2", lambda: fir(9, 10), needle)):
    o = make().mesh(mats)
    P = np.array([tuple(v.co) for v in o.data.vertices])
    lo, hi = P.min(0), P.max(0)
    w, h = hi[0] - lo[0], hi[2] - lo[2]
    square = 10.1
    cam.data.ortho_scale = square
    cam.location = (0, -30, square / 2)
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = os.path.join(out, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[FOLIAGE] {name}: {len(o.data.polygons)} faces, {w:.2f} x {h:.2f} m, picture {square:.2f} m across")
    bpy.data.objects.remove(o)
