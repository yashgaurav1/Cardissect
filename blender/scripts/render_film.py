"""
CarDissect: the homepage's opening film. Our F40 comes apart while the camera rises, one ray-traced picture per step.

  blender --background --python render_film.py -- <folder from scripts/studio-scenes.ts> <out folder> [--frames N] [--only a,b,c] [--samples N] [--width N] [--part i/n]

Reads blender/exports/{body,mechanics}-ferrari-f40.raw.glb for the parts, and the tyres from the app's own scene.
"""

import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bench_kit import camera, shoot  # noqa: E402
from studio_kit import studio  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
source, out = args[:2]


def option(name, default):
    return args[args.index(name) + 1] if name in args else default


FRAMES, SAMPLES, WIDTH = int(option("--frames", 72)), int(option("--samples", 56)), int(option("--width", 1600))
lane, lanes = (int(v) for v in option("--part", "0/1").split("/"))
only = [int(v) for v in option("--only", "").split(",") if v]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CAR = "ferrari-f40"
ENGINE = Vector((0, -.8, .42))

# Where each panel goes, in metres, and when it leaves and lands (shares of the film)
PANELS = [
    ("15-52", (0, 0, 1.62), .06, .40), ("15-20", (0, .42, 1.30), .09, .42), ("15-26", (0, -.30, 1.30), .09, .42),
    ("65-", (0, -.75, 1.52), .05, .38), ("15-54", (0, -.62, 1.02), .11, .46), ("15-50", (0, .62, 1.00), .10, .45), ("15-76", (0, .55, 1.45), .09, .42),
    ("15-61", (0, .70, 1.25), .10, .45), ("15-4", (1.15, 0, .12), .14, .48), ("15-22", (1.05, 0, .42), .14, .48), ("15-24", (1.05, 0, .42), .14, .48),
    ("15-64", (1.45, .1, .22), .14, .48), ("15-65", (1.40, .1, .20), .14, .48), ("15-66", (.85, 0, -.02), .17, .50), ("15-80", (.95, -.2, .05), .17, .50),
    ("shell-nose", (0, 1.25, .02), .13, .47), ("shell-tail", (0, -1.00, .02), .15, .50), ("shell-", (.95, 0, .02), .16, .50),
    ("15-60", (.10, 1.05, .10), .16, .50), ("15-12", (0, 1.15, .02), .16, .50), ("15-14", (0, -1.05, .02), .16, .50), ("15-62", (.06, -1.15, .1), .16, .50), ("15-63", (.06, -1.15, .1), .16, .50),
    ("75-40", (.05, .85, .08), .18, .52), ("75-42", (.03, -.95, .1), .18, .52),
    ("55-30", (1.30, 0, 0), .34, .72), ("55-2", (1.02, 0, 0), .32, .70), ("tyre", (1.02, 0, 0), .32, .70), ("50-10", (.66, 0, 0), .36, .74), ("50-2", (.72, .05, .12), .36, .74),
    ("40-12", (.50, 0, 0), .38, .76), ("40-10", (.36, 0, 0), .38, .76), ("40-2", (.17, 0, 0), .40, .78), ("40-3", (.30, 0, .42), .40, .78), ("40-40", (0, .1, -.02), .40, .78),
    ("45-2", (.25, .2, 0), .42, .80), ("45-10", (0, .25, .02), .42, .80), ("60-1", (0, .62, .05), .36, .74), ("60-14", (.48, 0, .55), .40, .78), ("60-20", (0, .42, .05), .36, .74),
    ("70-1", (.58, .1, .05), .40, .78), ("70-20", (.40, 0, 0), .40, .78),
    ("35-4", (0, -1.10, .02), .36, .74), ("35-2", (0, -.95, .02), .36, .74), ("35-", (.20, -.72, .05), .38, .76),
    ("30-4", (.10, -.42, .02), .42, .80), ("30-10", (0, -.48, -.02), .42, .82), ("30-12", (0, -.18, .05), .42, .82), ("30-", (0, -.48, .42), .44, .86),
    ("10-70", (0, .55, 0), .34, .72), ("10-72", (0, -.42, 0), .34, .72), ("75-10", (-.25, .1, .35), .42, .80), ("50-30", (-.05, .1, .35), .42, .80),
]


def smooth(a, b, x):
    k = min(1, max(0, (x - a) / (b - a)))
    return k * k * k * (k * (6 * k - 15) + 10)


bpy.ops.wm.read_factory_settings(use_empty=True)
for kind in ("body", "mechanics"):
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", f"{kind}-{CAR}.raw.glb"))

# The tyres are drawn by the app, not by Blender
at, raw = 0, np.memmap(os.path.join(source, f"{CAR}.bin"), np.float32, "r").reshape(-1, 9)
rubber = bpy.data.materials.new("Rubber")
rubber.use_nodes = True
rubber.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.013, .0127, .0125, 1)
rubber.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .66
for run in json.load(open(os.path.join(source, f"{CAR}.json"))):
    a = raw[at:at + run["count"]]
    at += run["count"]
    if run["mat"] or max(run["color"]) > .012 or run["rough"] < .9:
        continue
    P = np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1).astype(float)
    for sx in (-1, 1):
        for sy in (-1, 1):
            pick = ((np.sign(P[:, 0]) == sx) & (np.sign(P[:, 1]) == sy)).reshape(-1, 3).all(1).repeat(3)
            if not pick.any():
                continue
            v, back = np.unique(P[pick].round(5), axis=0, return_inverse=True)
            mesh = bpy.data.meshes.new("tyre")
            mesh.from_pydata(v.tolist(), [], back.reshape(-1, 3).tolist())
            mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), bool))
            mesh.materials.append(rubber)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(f"tyre{sx}{sy}", mesh))

for m in bpy.data.materials:
    b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
    if not b:
        continue
    if m.name.startswith("BodyPaint"):
        b.inputs["Base Color"].default_value = (.30, .004, .002, 1)
        b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = .35, .34
        b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = 1, .02
    if m.name.startswith("BodyLampWhite"):
        b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (.95, .97, 1, 1), 1.6

# What is left of the shell once the panels are off goes the way it faces: nose forwards, tail back, flanks out
shell = next(o for o in bpy.data.objects if "envelope" in o.name and o.parent is None)
for o in [m for m in [shell, *shell.children_recursive] if m.type == "MESH"]:
    world = o.matrix_world.copy()
    A = np.array(world)
    v = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
    faces = np.array([p.center[:] for p in o.data.polygons]) @ A[:3, :3].T + A[:3, 3]
    kind = np.where(faces[:, 1] > .95, 0, np.where(faces[:, 1] < -.62, 1, np.where(faces[:, 0] > 0, 2, 3)))
    for k, name in enumerate(("shell-nose", "shell-tail", "shell-right", "shell-left")):
        gone = np.nonzero(kind != k)[0]
        if len(gone) == len(kind):
            continue
        mesh = o.data.copy()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in gone], context="FACES")
        bm.to_mesh(mesh)
        bm.free()
        piece = bpy.data.objects.new(name, mesh)
        piece.matrix_world = world
        bpy.context.scene.collection.objects.link(piece)

parts = []
for o in [o for o in bpy.data.objects if o.parent is None]:
    meshes = [m for m in [o, *o.children_recursive] if m.type == "MESH"]
    if not meshes:
        continue
    if "envelope" in o.name or "harness" in o.name or o.name.startswith("10-30"):
        for m in meshes:
            m.hide_render = True
        continue
    P = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
    c = sum(P, Vector()) / len(P)
    parts.append((o.name, c, [(m, m.matrix_world.copy()) for m in meshes]))
for _, _, meshes in parts:
    for m, world in meshes:
        m.parent = None
        m.matrix_world = world


def place_of(name, c, t):
    side = 0 if abs(c.x) < .02 else math.copysign(1, c.x)
    if name.startswith("20-") or name.startswith("70-4"):  # the engine rises and opens outwards from its crankshaft
        d = c - ENGINE
        late = smooth(.50, .95, t)
        return Vector((d.x * 1.9 * late, d.y * .35 * late, .62 * smooth(.40, .80, t) + d.z * 2.1 * late))
    if name.startswith(("10-20", "70-30")):  # drawn a little proud of the skin: kept inside it until the doors are off
        return Vector((side * (-.10 + (.40 if name[0] == "1" else .66) * smooth(.22, .74, t)), 0, 0))
    for key, go, a, b in PANELS:
        if name.startswith(key):
            k = smooth(a, b, t)
            return Vector((go[0] * (side if go[0] > 0 else -1) * k, go[1] * k, go[2] * k))
    return Vector()


studio("front")
bpy.context.scene.render.use_persistent_data = True
frames = only or [i for i in range(FRAMES) if i % lanes == lane]
for i in frames:
    t = i / (FRAMES - 1)
    for name, c, meshes in parts:
        move = Matrix.Translation(place_of(name, c, t))
        for m, world in meshes:
            m.matrix_world = move @ world
    for o in [o for o in bpy.data.objects if o.type == "CAMERA"]:
        bpy.data.objects.remove(o)
    k = smooth(0, 1, t)
    turn, far = math.radians(37 + 21 * k), 15
    close = smooth(.72, 1, t)  # the last stretch moves in on the engine
    aim = (0, .02 - .05 * k - .55 * close, .92 + .18 * k + .12 * close)
    place = (far * math.sin(turn), far * math.cos(turn), 1.35 + 3.6 * k)
    camera(place, aim, 36 * far / (5.05 + 3.1 * smooth(.04, .66, t) - 3.0 * close))
    path = os.path.join(out, f"{i:03d}.png")
    if not only and os.path.exists(path):
        continue
    shoot(path, (WIDTH, round(WIDTH * 9 / 16)), SAMPLES)
    print("[FILM]", i, flush=True)
