"""What the cars with their own mechanics share: the app's part list, and parts made of several materials.

blender/specs/mechanics-<car>.json is written by scripts/blender-build.ts from the car's layout in src/vehicles/fleet,
so a part's place and turn are decided once, in the app. The car's build script names it in MECHANICS_CAR.
"""

import json
import math
import os

import bpy
from mathutils import Matrix, Vector

import mesh_kit
from mesh_kit import TAU, loft, move, orient, part

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CAR = os.environ.get("MECHANICS_CAR", "ferrari-f40")
with open(os.path.join(ROOT, "blender", "specs", f"mechanics-{CAR}.json"), encoding="utf8") as f:
    SPEC = json.load(f)
ENGINE = SPEC["engine"]
PARTS = {p["id"]: p for p in SPEC["parts"]}
MADE = set()

SIDES = (("L", "left", -1), ("R", "right", 1))


def extra_materials():
    for name, colour, metal, rough in (("Bright", (.62, .61, .58), .92, .24), ("Iron", (.27, .265, .26), .75, .5), ("Rubber", (.022, .022, .021), 0, .75), ("Heat", (.33, .28, .23), .85, .42),
                                       ("Core", (.17, .17, .165), .7, .55), ("Brass", (.34, .26, .15), .85, .4), ("Kevlar", (.098, .088, .068), .05, .6), ("Glow", (.75, .73, .68), .2, .1), ("Gold", (.52, .36, .13), .95, .3), ("Magnesium", (.36, .345, .315), .55, .52)):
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
        raise RuntimeError(f"{pid} is not a part of {CAR} in the app")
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
    a = math.radians(ENGINE["bankAngle"] / 2)
    k, q, y = math.sin(a), math.cos(a), ENGINE["crankY"]
    return [(s * (k * v + q * u), y + q * v - k * u, z) for u, v, z in shape[0]], shape[1]


def side(shape, s):
    return shape if s > 0 else ([(-x, y, z) for x, y, z in shape[0]], [tuple(reversed(f)) for f in shape[1]])


def ring_of(n, r, shape, axis="z", c=(0, 0, 0), start=0.0):
    """The same shape n times round an axis."""
    from mesh_kit import join, spin
    return move(join(*[spin(move(shape, *({"z": (r, 0, 0), "x": (0, r, 0), "y": (r, 0, 0)}[axis])), axis, start + 360 * i / n) for i in range(n)]), *c)


def along(shape, a, b):
    """A shape drawn on the y axis from its origin, turned to start at a and point towards b."""
    d = (Vector(b) - Vector(a)).normalized()
    m = Matrix.Translation(Vector(a)) @ Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4()
    return [tuple(m @ Vector(v)) for v in shape[0]], shape[1]


def chain(loop, z, rows=2):
    """Roller chain round a closed path, with one or two rows of rollers."""
    from mesh_kit import join, prism, rod, rrect, spin
    half, even, odd = (.0095, (-.0076, -.0013, .0013, .0076), (-.0092, 0, .0092)) if rows == 2 else (.0048, (-.0030, .0030), (-.0045, .0045))
    n = len(loop)
    bits = []
    for i, (x, y) in enumerate(loop):
        x1, y1 = loop[(i + 1) % n]
        d, a = math.hypot(x1 - x, y1 - y), math.degrees(math.atan2(y1 - y, x1 - x))
        bits.append(rod((x, y, z), "z", -half, half, .0023, 7, .0003))
        for off in (odd if i % 2 else even):
            bits.append(move(spin(prism(rrect(d + .0052, .0058, .0024, n=2), "z", -.0005, .0005), "z", a), (x + x1) / 2, (y + y1) / 2, z + off))
    return join(*bits)


def finish(views, lights, only):
    """Exports everything built and, when asked to, draws the check pictures."""
    import sys
    for mat in [m for m in bpy.data.materials if not m.users]:
        bpy.data.materials.remove(mat)
    for o in bpy.data.objects:
        o.select_set(o.type == "MESH")
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", f"mechanics-{CAR}.raw.glb"), export_format="GLB", export_yup=True, export_apply=True, export_normals=True, use_selection=True)
    left = sorted(p["id"] for p in SPEC["parts"] if p["id"] not in MADE)
    print(f"[BUILD] {CAR} mechanics: {len(MADE)} parts, {sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)} triangles")
    print("[BUILD] still generic:", ", ".join(left))
    if "--render" in sys.argv:
        mesh_kit.render(os.path.join(ROOT, "blender", "renders", f"mechanics_{CAR}"), [v for v in views if not only or v[0] in only], lights, (0, .4, .6))
