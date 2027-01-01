"""Solid-modelling helpers for the 911's mechanical systems.

Coordinates are the app's: x right, y up, z towards the rear, in metres. Every part is exported as
one node whose origin is its pivot, because the app turns parts about their own node origin.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = 2 * math.pi
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, colour, metal, rough in (("Steel", (.42, .43, .44), .9, .3), ("Cast", (.50, .48, .45), .6, .5), ("Polymer", (.03, .03, .03), 0, .55), ("Titanium", (.48, .41, .34), .9, .28),
                                       ("Alu", (.60, .60, .58), .85, .36), ("Coat", (.20, .205, .21), .45, .48), ("Carbon", (.030, .030, .032), .1, .42),
                                       ("Bottle", (.72, .69, .63), 0, .42), ("Lens", (.10, .11, .12), .2, .08), ("Lamp", (.13, .012, .010), 0, .3)):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        b = mat.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*colour, 1)
        b.inputs["Metallic"].default_value = metal
        b.inputs["Roughness"].default_value = rough


# ─── Shapes are (vertices, faces) ─────────────────────────────────────────────────────
def join(*shapes):
    V, F = [], []
    for v, f in shapes:
        base = len(V)
        V += v
        F += [tuple(i + base for i in q) for q in f]
    return V, F


def move(shape, x=0, y=0, z=0):
    return [(a + x, b + y, c + z) for a, b, c in shape[0]], shape[1]


def spin(shape, axis, deg):
    m = Matrix.Rotation(math.radians(deg), 3, axis.upper())
    return [tuple(m @ Vector(v)) for v in shape[0]], shape[1]


def mirror_x(shape):
    return [(-a, b, c) for a, b, c in shape[0]], [tuple(reversed(f)) for f in shape[1]]


def orient(points, axis):
    """Points given as (u, v, along) placed so that 'along' runs on the axis."""
    if axis == "z":
        return [(u, v, a) for u, v, a in points]
    if axis == "x":
        return [(a, v, -u) for u, v, a in points]
    return [(u, a, -v) for u, v, a in points]


def loft(rows, closed=False):
    """Skin over a stack of loops, capped unless closed."""
    k, m = len(rows[0]), len(rows)
    V = [tuple(p) for r in rows for p in r]
    F = []
    for i in range(m if closed else m - 1):
        for j in range(k):
            a, b = i * k, ((i + 1) % m) * k
            F.append((a + j, b + j, b + (j + 1) % k, a + (j + 1) % k))
    if not closed:
        F += [tuple(range(k)), tuple(range((m - 1) * k, m * k))]
    return V, F


def circle(r, segs=32, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(TAU * i / segs), cy + r * math.sin(TAU * i / segs)) for i in range(segs)]


def rrect(w, h, r, cx=0.0, cy=0.0, n=5):
    out = []
    for qx, qy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + qx * (w / 2 - r) + r * math.cos(a), cy + qy * (h / 2 - r) + r * math.sin(a)))
    return out


def offset(outline, d):
    """Move a counter-clockwise outline inwards by d."""
    out, n = [], len(outline)
    for i in range(n):
        (ax, ay), (bx, by), (cx, cy) = outline[i - 1], outline[i], outline[(i + 1) % n]
        u, v = Vector((bx - ax, by - ay)), Vector((cx - bx, cy - by))
        if u.length < 1e-9 or v.length < 1e-9:
            u = v = u if u.length > v.length else v
        u.normalize(), v.normalize()
        m = Vector((-u.y - v.y, u.x + v.x))
        m /= max(m.dot(Vector((-u.y, u.x))), .4)
        out.append((bx + m.x * d, by + m.y * d))
    return out


def prism(outline, axis, a0, a1, bevel=0.0):
    """Extrude a counter-clockwise outline along the axis, with rounded rims."""
    rows = [(a0, 0), (a1, 0)]
    if bevel:
        k = .3 * bevel
        rows = [(a0, bevel), (a0 + k, k), (a0 + bevel, 0), (a1 - bevel, 0), (a1 - k, k), (a1, bevel)]
    return loft([orient([(u, v, a) for u, v in (offset(outline, d) if d else outline)], axis) for a, d in rows])


def box(c, size, r=0.004):
    w, h, l = size
    return move(prism(rrect(w, h, min(r, w * .45, h * .45), n=3), "z", -l / 2, l / 2, min(r, l * .4) * .8), *c)


def lathe(profile, c=(0, 0, 0), axis="z", segs=40):
    """Turn (along, radius) pairs about the axis. End radii of 0 are closed by a point."""
    return move(loft([orient([(r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), a) for i in range(segs)], axis) for a, r in ((a, max(r, 1e-5)) for a, r in profile)]), *c)


def ring(a0, a1, r0, r1, c=(0, 0, 0), axis="z", segs=40, bevel=.0008):
    """Hollow cylinder."""
    b = bevel
    prof = [(a0, r0 + b), (a0, r1 - b), (a0 + b, r1), (a1 - b, r1), (a1, r1 - b), (a1, r0 + b), (a1 - b, r0), (a0 + b, r0)]
    return move(loft([orient([(r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), a) for i in range(segs)], axis) for a, r in prof], closed=True), *c)


def rod(c, axis, a0, a1, r, segs=24, bevel=.001):
    return lathe([(a0, 0), (a0, r - bevel), (a0 + bevel, r), (a1 - bevel, r), (a1, r - bevel), (a1, 0)], c, axis, segs)


def curve(points, count=24):
    """Smooth path through every point (Catmull-Rom)."""
    p = [Vector(q) for q in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for k in range(count + 1):
        t = k / count * (len(p) - 3)
        i = min(int(t), len(p) - 4)
        f = t - i
        a, b, c, d = p[i:i + 4]
        out.append(.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out


def pipe(points, r, segs=18, count=24, closed=False):
    """Round pipe along a smooth path. r may be a list, spread along the path."""
    path = [Vector(q) for q in points] if closed else curve(points, count)
    rr = r if isinstance(r, (list, tuple)) else [r, r]
    n, rows, u = len(path), [], None
    for i, q in enumerate(path):
        t = (path[(i + 1) % n] - path[i - 1]) if closed else (path[min(i + 1, n - 1)] - path[max(i - 1, 0)])
        t.normalize()
        if u is None:
            u = t.orthogonal().normalized()
        u = (u - t * u.dot(t)).normalized()
        v = t.cross(u)
        s = i / max(n - 1, 1) * (len(rr) - 1)
        j = min(int(s), len(rr) - 2)
        rad = rr[j] + (rr[j + 1] - rr[j]) * (s - j)
        rows.append([tuple(q + (u * math.cos(TAU * k / segs) + v * math.sin(TAU * k / segs)) * rad) for k in range(segs)])
    return loft(rows, closed)


def coil(c, axis, a0, a1, radius, wire, turns, per_turn=18, segs=7):
    pts = []
    n = int(turns * per_turn)
    for i in range(n + 1):
        t = i / n
        pts.append((radius * math.cos(TAU * turns * t), radius * math.sin(TAU * turns * t), a0 + wire + (a1 - a0 - 2 * wire) * t))
    return move(pipe(orient(pts, axis), wire, segs, n), *c)


def bolt(c, axis, r=.006, h=.006, sign=1):
    """Hex flange bolt head standing on the surface at c."""
    a = lathe([(0, 0), (0, r * 1.35), (h * .25, r * 1.3), (h * .3, r * .9), (h * .3, 0)], (0, 0, 0), axis, 14)
    b = prism(circle(r, 6), axis, h * .25, h, r * .12)
    s = join(a, b)
    if sign < 0:
        k = "xyz".index(axis)
        s = ([tuple(-q if i == k else q for i, q in enumerate(v)) for v in s[0]], s[1])
    return move(s, *c)


def hull(circles, segs=40):
    """Outline around a set of circles (cx, cy, r), counter-clockwise."""
    pts = sorted({(round(x, 7), round(y, 7)) for cx, cy, r in circles for x, y in circle(r, segs, cx, cy)})

    def half(seq):
        h = []
        for p in seq:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(p)
        return h[:-1]

    return half(pts) + half(pts[::-1])


def resample(outline, n):
    seg = [math.dist(outline[i], outline[(i + 1) % len(outline)]) for i in range(len(outline))]
    total, out, i, acc = sum(seg), [], 0, 0.0
    for k in range(n):
        want = total * k / n
        while acc + seg[i] < want:
            acc += seg[i]
            i += 1
        f = (want - acc) / max(seg[i], 1e-9)
        a, b = outline[i], outline[(i + 1) % len(outline)]
        out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out


def gear(teeth, radius, width, bore, axis="z", helix=0.0, phase=0.0, web=True):
    """Toothed wheel. radius is the pitch radius; helix is the twist over the width, in tooth pitches."""
    add, ded = radius / teeth * 1.9, radius / teeth * 2.2

    def outline(turn):
        pts = []
        for i in range(teeth):
            for f, r in ((-.5, -ded), (-.30, -ded), (-.22, 0), (-.11, add), (.11, add), (.22, 0), (.30, -ded)):
                a = TAU * (i + f + phase + turn) / teeth
                pts.append(((radius + r) * math.cos(a), (radius + r) * math.sin(a)))
        return pts

    n = 7 * teeth
    steps = 5 if helix else 2
    rows = [orient([(u, v, width * (k / (steps - 1) - .5)) for u, v in outline(helix * (k / (steps - 1) - .5))], axis) for k in range(steps)]

    def inner(r, a):
        return orient([(r * math.cos(TAU * (i / 7 - .5 + phase) / teeth), r * math.sin(TAU * (i / 7 - .5 + phase) / teeth), a) for i in range(n)], axis)

    rim, hub, w = radius - ded * 2.0, min(bore * 1.55, radius * .7), width / 2
    if web and rim - hub > .008:
        d = width * .28
        rows += [inner(rim, w), inner(rim - .002, w - d), inner(hub + .002, w - d), inner(hub, w), inner(bore, w), inner(bore, -w), inner(hub, -w), inner(hub + .002, d - w), inner(rim - .002, d - w), inner(rim, -w)]
    else:
        rows += [inner(bore, w), inner(bore, -w)]
    return loft(rows, closed=True)


def beam(points, w, h, r=.010, count=20, across=None, section=None):
    """Pressed section along a smooth path. w runs along `across` (sideways by default), h at right angles; either may be a list.
    section(w, h) returns the outline; a rounded rectangle unless given."""
    P = curve(points, count) if len(points) > 2 else points
    n = len(P)

    def at(v, t):
        if not isinstance(v, (list, tuple)):
            return v
        k = t * (len(v) - 1)
        i = min(int(k), len(v) - 2)
        return v[i] + (v[i + 1] - v[i]) * (k - i)

    rows = []
    for i, p in enumerate(P):
        a, b = P[max(i - 1, 0)], P[min(i + 1, n - 1)]
        d = [b[k] - a[k] for k in range(3)]
        m = math.sqrt(sum(c * c for c in d))
        d = [c / m for c in d]
        side = across or ((1, 0, 0) if abs(d[0]) < .75 else (0, 0, 1))
        dot = sum(side[k] * d[k] for k in range(3))
        u = [side[k] - dot * d[k] for k in range(3)]
        m = math.sqrt(sum(c * c for c in u))
        u = [c / m for c in u]
        v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]
        t = i / (n - 1)
        rows.append([tuple(p[k] + u[k] * q[0] + v[k] * q[1] for k in range(3)) for q in (section or (lambda a_, b_: rrect(a_, b_, r, 0, 0, 3)))(at(w, t), at(h, t))])
    return loft(rows)


# ─── Blender objects ──────────────────────────────────────────────────────────────────
def _mesh(name, shape, pivot=(0, 0, 0), solid=False):
    mesh = bpy.data.meshes.new(name)
    p = Vector(pivot)
    mesh.from_pydata([tuple(TO_BLENDER @ (Vector(v) - p)) for v in shape[0]], [], [f for f in shape[1] if len(set(f)) > 2])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if solid and bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def part(name, shape, mat="Steel", pivot=(0, 0, 0), cut=(), fuse=(), sharp=38):
    """Create one exported part. cut and fuse are solids applied with exact booleans."""
    col = bpy.context.scene.collection
    obj = bpy.data.objects.new(name, _mesh(name, shape, pivot, bool(cut or fuse)))
    col.objects.link(obj)
    for op, tools in (("UNION", fuse), ("DIFFERENCE", cut)):
        for tool in tools:
            t = bpy.data.objects.new("tool", _mesh("tool", tool, pivot, True))
            col.objects.link(t)
            m = obj.modifiers.new("bool", "BOOLEAN")
            m.operation, m.object, m.solver = op, t, "EXACT"
            before = len(obj.data.polygons)
            done = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            obj.modifiers.clear()
            if len(done.polygons) < before * .3:
                raise RuntimeError(f"{name}: {op} removed most of the part ({before} to {len(done.polygons)} faces)")
            obj.data = done
            bpy.data.objects.remove(t)
    obj.data.name = name
    obj.location = TO_BLENDER @ Vector(pivot)
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.set_sharp_from_angle(angle=math.radians(sharp))
    w = obj.modifiers.new("flat faces stay flat", "WEIGHTED_NORMAL")
    w.keep_sharp, w.weight = True, 100
    obj.data.materials.clear()
    obj.data.materials.append(bpy.data.materials[mat])
    return obj


def copy(obj, name, delta):
    """Same shape in another place; the pivot moves with it."""
    o = obj.copy()
    o.name, o.data = name, obj.data.copy()
    o.data.name = name
    o.location = obj.location + TO_BLENDER @ Vector(delta)
    bpy.context.scene.collection.objects.link(o)
    return o


def mirrored_copy(obj, name, dz=0.0):
    """The finished part on the other side of the car. Booleans run once, so both sides always match."""
    o = copy(obj, name, (0, 0, dz))
    o.location.x *= -1
    o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    o.data.flip_normals()
    return o


def render(folder, views, lights, aim, size=(1280, 800)):
    """Benchmark renders: views are (name, camera, target, lens, keep(name))."""
    import os
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.22, .22, .24, 1)
    for loc, width, power in lights:
        light = bpy.data.lights.new("Softbox", "AREA")
        light.size, light.energy = width, power
        o = bpy.data.objects.new("Softbox", light)
        o.location = TO_BLENDER @ Vector(loc)
        o.rotation_euler = (TO_BLENDER @ Vector(aim) - o.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = size
    for name, loc, target, lens, keep in views:
        for o in bpy.data.objects:
            if o.type == "MESH":
                o.hide_render = not keep(o.name)
        cam.location = TO_BLENDER @ Vector(loc)
        cam.rotation_euler = (TO_BLENDER @ Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(folder, name + ".png")
        bpy.ops.render.render(write_still=True)


def export(system, path):
    """Write every object whose name starts with the system code."""
    for o in bpy.data.objects:
        o.select_set(o.name.startswith(system))
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=True, export_normals=True, use_selection=True)
    faces = sum(len(p.vertices) - 2 for o in bpy.context.selected_objects for p in o.data.polygons)
    print(f"[BUILD] system {system}: {len(bpy.context.selected_objects)} parts, {faces} triangles")
