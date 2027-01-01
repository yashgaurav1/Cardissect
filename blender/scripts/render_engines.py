"""
CarDissect: a car's own engine, opened outwards, photographed on the dark bench for the homepage.

  blender --background --python render_engines.py -- <slug> <out folder> [samples] [pixels wide]
"""

import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bench_kit import bench, camera, finishes, light, shoot  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
slug, out = args[:2]
samples, pixels = int(args[2]) if len(args) > 2 else 64, int(args[3]) if len(args) > 3 else 900
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
AWAY = ("mount", "harness", "intercooler", "charge-pipe", "oil-tank", "air-box", "airbox", "belt", "shroud", "duct", "shield", "filter", "actuator", "pipe", "starter", "oil-pump", "cooler", "hose")
SHAPE = 1.2  # height over width

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", f"mechanics-{slug}.raw.glb"))
parts = []
for o in [o for o in bpy.data.objects if o.parent is None]:
    meshes = [m for m in [o, *o.children_recursive] if m.type == "MESH"]
    if not o.name.startswith("20-") or any(w in o.name for w in AWAY):
        for m in meshes:
            m.hide_render = True
        continue
    P = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
    lo, hi = (Vector(f(p[i] for p in P) for i in range(3)) for f in (min, max))
    parts.append((o.name, meshes, (lo + hi) / 2, lo, hi))

block = next(p for p in parts if "20-10-" in p[0])
mid = block[2]
# Something bolted to the body well away from the engine would only push the camera back
far_off = [p for p in parts if abs(p[2].x - mid.x) > .62 and p[4].x - p[3].x < .12]
for p in far_off:
    parts.remove(p)
    for m in p[1]:
        m.hide_render = True
moves, gone = [], []
low, high = Vector((9, 9, 9)), Vector((-9, -9, -9))
for name, meshes, c, lo, hi in parts:
    d = c - mid
    go = Vector((d.x * .62, d.y * .12, d.z * .85))  # apart across and upwards, a little along the crankshaft
    gone.append((go, lo, hi))
    moves += [(m, Matrix.Translation(go) @ m.matrix_world) for m in meshes]
    low, high = (Vector(f(a, b) for a, b in zip(v, e + go)) for f, v, e in ((min, low, lo), (max, high, hi)))
shift = Vector((-(low.x + high.x) / 2, -(low.y + high.y) / 2, .05 - low.z))
for m, world in moves:
    m.parent = None
    m.matrix_world = Matrix.Translation(shift) @ world

finishes()
bench()
light((((-2.6, 1.6, 2.6), (1.2, 2.6), 150, (1, .93, .84)), ((1.2, 2.8, 2.4), (3, .7), 70, (1, .97, .93)), ((2.8, -2.2, 1.8), (1.6, 1.6), 38, (.9, .94, 1))))
# Stand back just far enough for every corner of every part to fit the plate
view = Vector((-.6, -1, .74)).normalized()
right = Vector((-view.y, view.x, 0)).normalized()
up = view.cross(right)
corners = [Matrix.Translation(shift) @ (Vector((x, y, z)) + go) for go, lo, hi in gone for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
us, vs = [c.dot(right) for c in corners], [c.dot(up) for c in corners]
aim = right * (min(us) + max(us)) / 2 + up * (min(vs) + max(vs)) / 2
wide = max(max(us) - min(us), (max(vs) - min(vs)) / SHAPE) * 1.1
far = 7
camera(aim + view * far, aim, 36 * far / wide)
os.makedirs(out, exist_ok=True)
shoot(os.path.join(out, f"engine-{slug}.png"), (pixels, round(pixels * SHAPE)), samples)
print(f"[ENGINE] {slug}: {len(parts)} parts, {wide:.2f} m across")
