"""What both halves of the F40's mechanics share: the app's part list, and parts made of several materials.

blender/specs/mechanics-ferrari-f40.json is written by scripts/blender-build.ts from src/vehicles/fleet/f40Mechanics.ts,
so a part's place and turn are decided once, in the app.
"""

import json
import math
import os

import bpy
from mathutils import Matrix, Vector

import mesh_kit
from mesh_kit import TAU, loft, move, orient, part

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
with open(os.path.join(ROOT, "blender", "specs", "mechanics-ferrari-f40.json"), encoding="utf8") as f:
    SPEC = json.load(f)
ENGINE = SPEC["engine"]
PARTS = {p["id"]: p for p in SPEC["parts"]}
MADE = set()

SIDES = (("L", "left", -1), ("R", "right", 1))


def extra_materials():
    for name, colour, metal, rough in (("Bright", (.62, .61, .58), .92, .24), ("Iron", (.27, .265, .26), .75, .5), ("Rubber", (.022, .022, .021), 0, .75), ("Heat", (.33, .28, .23), .85, .42),
                                       ("Core", (.17, .17, .165), .7, .55), ("Brass", (.34, .26, .15), .85, .4), ("Kevlar", (.098, .088, .068), .05, .6), ("Glow", (.75, .73, .68), .2, .1)):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        b = mat.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*colour, 1)
        b.inputs["Metallic"].default_value = metal
        b.inputs["Roughness"].default_value = rough


def lathe(profile, c=(0, 0, 0), axis="z", segs=40):
    """As in mesh_kit, but an outline that stays clear of the axis at both ends makes a hollow ring, not a capped one."""
    if min(profile[0][1], profile[-1][1]) <= 0:
        return mesh_kit.lathe(profile, c, axis, segs)
    return move(loft([orient([(r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), a) for i in range(segs)], axis) for a, r in profile], closed=True), *c)


def asm(pid, *pieces):
    """One part of the app from pieces in the car's frame: (shape, material) or (shape, material, {cut, fuse, sharp})."""
    if pid not in PARTS:
        raise RuntimeError(f"{pid} is not a part of the F40 in the app")
    if pid in MADE:
        raise RuntimeError(f"{pid} is built twice")
    MADE.add(pid)
    objs = [part("piece", p[0], p[1], **(p[2] if len(p) > 2 else {})) for p in pieces]
    for o in objs:  # modifiers would be lost in the join
        done = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = done
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs, object=objs[0]):
            bpy.ops.object.join()
    objs[0].name = objs[0].data.name = pid
    return objs[0]


def placed(pid, shape):
    """A shape drawn about the part's own origin, put where the app has the part."""
    p = PARTS[pid]
    m = Matrix.Translation(Vector(p["pos"])) @ turned(p.get("rot") or (0, 0, 0))
    return [tuple(m @ Vector(v)) for v in shape[0]], shape[1]


def turned(r):
    """three.js turns its XYZ angles in the opposite order to Blender's."""
    return (Matrix.Rotation(r[0], 4, "X") @ Matrix.Rotation(r[1], 4, "Y") @ Matrix.Rotation(r[2], 4, "Z"))


def bank(shape, s):
    """From a bank's own frame (u outboard, v up the cylinder from the crank, z) into the car; s is -1 for the left bank."""
    k = math.sqrt(.5)
    y = ENGINE["crankY"]
    return [(s * k * (v + u), y + k * (v - u), z) for u, v, z in shape[0]], shape[1]


def side(shape, s):
    return shape if s > 0 else ([(-x, y, z) for x, y, z in shape[0]], [tuple(reversed(f)) for f in shape[1]])


def ring_of(n, r, shape, axis="z", c=(0, 0, 0), start=0.0):
    """The same shape n times round an axis."""
    from mesh_kit import join, spin
    return move(join(*[spin(move(shape, *({"z": (r, 0, 0), "x": (0, r, 0), "y": (r, 0, 0)}[axis])), axis, start + 360 * i / n) for i in range(n)]), *c)
