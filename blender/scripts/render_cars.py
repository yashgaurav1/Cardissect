"""
CarDissect: every car photographed in one dark studio, ray traced, from the triangles the app itself draws.

  blender --background --python render_cars.py -- <folder from scripts/studio-scenes.ts> <out folder> <front,rear,side> [slug ...] [--samples N] [--width N]

front  three-quarter view from low down, a long lens
rear   the same from behind
side   straight from the side at one scale for all cars (SPAN metres across), cut out on a clear ground
"""

import json
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bench_kit import camera, shoot  # noqa: E402
from studio_kit import studio, too_dark  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]


def option(name, default):
    if name not in args:
        return default
    i = args.index(name)
    value = args[i + 1]
    del args[i:i + 2]
    return int(value)


SAMPLES, WIDTH = option("--samples", 96), option("--width", 1600)
source, out, views = args[:3]
slugs = args[3:] or sorted(f[:-5] for f in os.listdir(source) if f.endswith(".json"))
SPAN = 6.4  # metres across a side picture, a little more than the longest car
DRAWN = ("BodyLens", "BodyScreen")  # thin see-through parts that are really there; the rest of the faint ones are ghosts


def finish(run):
    """One Blender material for one of the app's."""
    m = bpy.data.materials.new(run["mat"] or "Part")
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes["Principled BSDF"]
    colour = np.array(run["color"] or [1, 1, 1]) * np.array(run["tint"] or [1, 1, 1])
    white = bool((colour > .98).all())
    if white and run["map"] and not run["tint"]:  # a carbon weave picture in the app
        colour, white = np.array((.016, .016, .017)), False
        b.inputs["Coat Weight"].default_value, b.inputs["Roughness"].default_value = .8, .42
        run = {**run, "rough": .42, "coat": .6}
    if white:  # the colour is carried by the corners
        c = nodes.new("ShaderNodeVertexColor")
        c.layer_name = "Col"
        links.new(c.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = run["metal"], max(run["rough"], .05)
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = run["coat"], .02
    paint = run["coat"] >= .7 and run["alpha"] == 1 and not run["mat"] and not white
    if paint:
        b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = .35, .34
    if "Lamp" in run["mat"] or run["glow"] > 1.2:
        b.inputs["Emission Color"].default_value = (*(colour if max(colour) > .1 else (.9, .9, .9)), 1)
        b.inputs["Emission Strength"].default_value = 1.6 if "White" in run["mat"] or run["glow"] > 1.2 else .5
    if run["alpha"] < .95:  # glass: you see through it face on and it mirrors the lamps at the edges
        clear, shine, both, edge = (nodes.new(n) for n in ("ShaderNodeBsdfTransparent", "ShaderNodeBsdfGlossy", "ShaderNodeMixShader", "ShaderNodeFresnel"))
        tint = .88 if run["mat"] in DRAWN else .42
        clear.inputs["Color"].default_value = (tint, tint, tint * 1.03, 1)
        shine.inputs["Roughness"].default_value = .01
        edge.inputs["IOR"].default_value = 1.5
        links.new(edge.outputs["Fac"], both.inputs["Fac"])
        links.new(clear.outputs["BSDF"], both.inputs[1])
        links.new(shine.outputs["BSDF"], both.inputs[2])
        links.new(both.outputs["Shader"], nodes["Material Output"].inputs["Surface"])
    if run["mat"] == "" and max(colour) < .012 and run["rough"] > .9:  # tyres: still black, but round
        b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (.013, .0127, .0125, 1), .66
    return m


def load(slug):
    """The car, nose towards +Y. Returns its lowest and highest corner."""
    runs = json.load(open(os.path.join(source, f"{slug}.json")))
    raw = np.memmap(os.path.join(source, f"{slug}.bin"), np.float32, "r").reshape(-1, 9)
    looks, at, lows, highs = {}, 0, [], []
    for run in runs:
        here = raw[at:at + run["count"]]
        at += run["count"]
        if run["alpha"] < .2 and run["mat"] not in DRAWN:
            continue
        key = json.dumps([run[k] for k in ("mat", "color", "tint", "metal", "rough", "coat", "alpha", "glow")])
        looks.setdefault(key, (run, []))[1].append(here)
    for run, pieces in looks.values():
        a = np.concatenate(pieces)
        n = len(a)
        turn = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
        P, N = turn(a[:, :3]), turn(a[:, 3:6])
        mesh = bpy.data.meshes.new("Part")
        mesh.vertices.add(n)
        mesh.loops.add(n)
        mesh.polygons.add(n // 3)
        mesh.vertices.foreach_set("co", P.ravel())
        mesh.loops.foreach_set("vertex_index", np.arange(n))
        mesh.polygons.foreach_set("loop_start", np.arange(0, n, 3))
        mesh.update()
        mesh.polygons.foreach_set("use_smooth", np.ones(n // 3, bool))
        length = np.linalg.norm(N, axis=1, keepdims=True)
        mesh.normals_split_custom_set((N / np.where(length < 1e-9, 1, length)).tolist())
        mesh.color_attributes.new("Col", "FLOAT_COLOR", "CORNER").data.foreach_set("color", np.hstack([a[:, 6:9], np.ones((n, 1), np.float32)]).ravel())
        mesh.materials.append(finish(run))
        bpy.context.scene.collection.objects.link(bpy.data.objects.new("Part", mesh))
        lows.append(P.min(0))
        highs.append(P.max(0))
    return np.min(lows, 0), np.max(highs, 0)


for slug in slugs:
    wanted = [v for v in views.split(",") if not os.path.exists(os.path.join(out, f"{slug}-{v}.png"))]
    if not wanted:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    low, high = load(slug)
    body = set(bpy.context.scene.objects)
    length, width, height = high[1] - low[1], high[0] - low[0], high[2]
    mid = (low + high) / 2
    for view in wanted:
        for o in [o for o in bpy.context.scene.objects if o not in body]:
            bpy.data.objects.remove(o)
        for c in list(bpy.data.collections):
            bpy.data.collections.remove(c)
        bpy.context.scene.render.film_transparent = False
        studio(view)
        if view == "side":
            far = 60
            camera((far, mid[1], SPAN * .16), (0, mid[1], SPAN * .16), 36 * far / SPAN)
            size = (WIDTH, round(WIDTH * .36))
        else:
            end = 1 if view == "front" else -1
            turn = math.radians(37 if view == "front" else 35)
            far = 15
            aim = (mid[0], mid[1], height * .40)
            place = (aim[0] + far * math.sin(turn), aim[1] + end * far * math.cos(turn), 1.55)
            seen = length * math.sin(turn) + width * math.cos(turn)
            camera(place, aim, 36 * far / (seen * 1.2))
            size = (WIDTH, round(WIDTH * 9 / 16))
        path = os.path.join(out, f"{slug}-{view}.png")
        for again in range(4):
            shoot(path, size, SAMPLES + again)
            if not too_dark(path):
                break
            print("[AGAIN]", path, flush=True)
        print("[PHOTO]", path, flush=True)
