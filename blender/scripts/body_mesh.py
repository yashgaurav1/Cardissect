"""
Blender side of the car bodies: materials, and mesh building from (d, x, h) surfaces.

d is metres behind the nose, x half width, h height. setup() says where the nose sits in the scene.
"""

import math
import os

import bpy
import numpy as np
from mathutils import Vector

import body_surface
from body_surface import cap, inset, sheet, solid

scene = None
MAT = {}
NOSE_Y = 0.0
SIZE = (1280, 720)


def setup(nose_y):
    """Empty scene; nose_y is the nose's position along Blender's forward axis."""
    global scene, NOSE_Y
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene, NOSE_Y = bpy.context.scene, nose_y


def material(name, colour, metallic=0.0, roughness=0.5, coat=0.0, alpha=1.0, emission=0.0, sheen=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    b.inputs["Specular IOR Level"].default_value = sheen
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.04
    b.inputs["Alpha"].default_value = alpha
    if emission:
        b.inputs["Emission Color"].default_value = (*colour, 1)
        b.inputs["Emission Strength"].default_value = emission
    return mat


def to_world(p):
    """(d, x, h) to Blender (x right, y forward, z up), with the axles at the app's positions."""
    return np.stack([p[:, 1], NOSE_Y - p[:, 0], p[:, 2]], 1)


def add(name, mat, geo):
    p, n, tri = geo
    tri = np.asarray(tri, int)
    wp = to_world(p)
    wn = np.stack([n[:, 1], -n[:, 0], n[:, 2]], 1)
    # Order each triangle so its face agrees with the surface normal.
    face = np.cross(wp[tri[:, 1]] - wp[tri[:, 0]], wp[tri[:, 2]] - wp[tri[:, 0]])
    flip = np.einsum("ij,ij->i", face, wn[tri].mean(1)) < 0
    tri = np.where(flip[:, None], tri[:, ::-1], tri)
    tri = tri[np.linalg.norm(face, axis=1) > 1e-12]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(wp.tolist(), [], tri.tolist())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(wn.tolist())
    mesh.materials.append(MAT[mat])
    if mat == "carbon":  # 1 unit = 20 m, the scale the app's weave texture expects
        loops = np.array([l.vertex_index for l in mesh.loops])
        uv = np.stack([wp[:, 0], wp[:, 2] - wp[:, 1]], 1)[loops] * 0.05
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.ravel())
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def merge(*geos):
    P, N, T, base = [], [], [], 0
    for p, n, t in geos:
        P.append(p), N.append(n), T.append(t + base)
        base += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(T)


def inside_out(geo):
    p, n, t = geo
    return p, -n, t[:, ::-1]


def halves(patch, depth):
    """Left and right copies as separate meshes (left is -x)."""
    p, n, t = solid(patch, depth, mirror=False)
    f = np.array([1, -1, 1])
    return (p * f, n * f, t[:, ::-1]), (p, n, t)


def tube(points, radius, segs=12, closed=False):
    """Round bar through (d, x, h) points."""
    pts = np.asarray(points, float)
    tang = np.gradient(pts, axis=0)
    if closed:
        tang = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True)
    P, N, T = [], [], []
    for q, g in zip(pts, tang):
        ref = np.array([0, 0, 1.0]) if abs(g[2]) < 0.9 else np.array([1.0, 0, 0])
        u = np.cross(g, ref)
        u /= np.linalg.norm(u)
        v = np.cross(u, g)
        for k in range(segs):
            a = 2 * math.pi * k / segs
            nn = u * math.cos(a) + v * math.sin(a)
            P.append(q + nn * radius), N.append(nn)
    m = len(pts)
    for i in range(m if closed else m - 1):
        for k in range(segs):
            a, b = i * segs + k, i * segs + (k + 1) % segs
            c, e = ((i + 1) % m) * segs + k, ((i + 1) % m) * segs + (k + 1) % segs
            T += [[a, b, e], [a, e, c]]
    return np.array(P), np.array(N), np.array(T)


def plate(corners, thickness):
    """Thin slab from 4 (d, x, h) corners."""
    c = np.asarray(corners, float)
    nn = np.cross(c[1] - c[0], c[3] - c[0])
    nn /= np.linalg.norm(nn)
    top, bot = c + nn * thickness / 2, c - nn * thickness / 2
    P, N, T = [], [], []

    def quad(q, normal):
        b = len(P)
        P.extend(q), N.extend([normal] * 4), T.extend([[b, b + 1, b + 2], [b, b + 2, b + 3]])

    quad(top, nn), quad(bot[::-1], -nn)
    for i in range(4):
        j = (i + 1) % 4
        q = [top[i], bot[i], bot[j], top[j]]
        e = np.cross(q[1] - q[0], q[3] - q[0])
        quad(q, e / max(np.linalg.norm(e), 1e-9))
    return np.array(P), np.array(N), np.array(T)


def mirrored(geo):
    p, n, t = geo
    f = np.array([1, -1, 1])
    return merge(geo, (p * f, n * f, t[:, ::-1]))


def edge_only(patch, depth):
    """The folded edge of a panel without its outer face, both sides."""
    p, n, t = solid(patch, depth, mirror=False)
    wall = t[(t >= len(patch.p)).all(1)]
    return mirrored((p, n, wall))


def recess(patch, depth):
    """Dark floor and walls behind an opening."""
    p, n, t = solid(inset(patch, depth), 0)
    wall = solid(patch, depth)
    half = len(patch.p)
    # Drop the outer face: keep only the folded walls.
    tri = wall[2]
    full = len(wall[0]) // 2
    face = (tri % full < half).all(1)
    return merge((p, n, t), (wall[0], -wall[1], tri[~face]))


def wheel_housing(cd, ch, r, x0, low, x1=.925):
    """Dark inner arch around a wheel, one side."""
    a = np.linspace(-low, math.pi + low, 49)
    ring = np.stack([cd - np.cos(a) * (r + .004), ch + np.sin(a) * (r + .004)], 1)
    P = np.array([(q[0], x, q[1]) for x in (x0, x1) for q in ring])
    N = np.array([(math.cos(k), 0, -math.sin(k)) for _ in (0, 1) for k in a])
    m = len(a)
    T = np.array([t for i in range(m - 1) for t in ((i, i + 1, m + i + 1), (i, m + i + 1, m + i))])
    fan = np.array([(cd, x0, ch)] + [(q[0], x0, q[1]) for q in ring])
    return merge((P, N, T), (fan, np.repeat([[0, 1.0, 0]], len(fan), 0), np.array([(0, i + 1, i + 2) for i in range(m - 1)])))


def review(folder, views, only=None, hide=lambda view, obj: False):
    """Studio renders for checking the shape by eye."""
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -0.005))
    bpy.context.active_object.data.materials.append(material("Floor", (0.10, 0.10, 0.11), 0, 0.5))
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.16, 0.165, 0.18, 1)
    for loc, size, power in (((0, 0, 4.2), (5.5, 2.2), 420), ((-4.5, 2, 2.4), (4, 1.2), 260), ((4.5, -1, 2.4), (4, 1.2), 200), ((0, 6, 2.0), (3, 1), 160), ((0, -6, 2.2), (3, 1), 160)):
        light = bpy.data.lights.new("Softbox", "AREA")
        light.shape, light.size, light.size_y, light.energy = "RECTANGLE", size[0], size[1], power
        o = bpy.data.objects.new("Softbox", light)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.5)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    for name, loc, target, lens in views:
        if only and name[:2] not in only:
            continue
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(folder, name + ".png")
        for o in bpy.data.objects:
            o.hide_render = hide(name, o)
        bpy.ops.render.render(write_still=True)


def car_materials():
    """The finishes every fleet body shares. The app swaps in its own paint and glass by name."""
    MAT.update({
        "paint": material("BodyPaint", (0.235, 0.012, 0.010), 0.0, 0.30, 1.0),
        "glass": material("BodyGlass", (0.012, 0.014, 0.016), 0.0, 0.03, 1.0, 0.45),
        "screen": material("BodyScreen", (0.30, 0.31, 0.32), 0.0, 0.06, 1.0, 0.24),
        "dark": material("BodyDark", (0.006, 0.006, 0.007), 0.0, 0.85),
        "trim": material("BodyTrim", (0.012, 0.012, 0.0125), 0.0, 0.55),
        "lens": material("BodyLens", (0.06, 0.065, 0.07), 0.0, 0.02, 1.0, 0.16),
        "lamp": material("BodyLampWhite", (0.95, 0.97, 1.0), 0.0, 0.2, 0.0, 1.0, 0.25),
        "tail": material("BodyLampRed", (0.42, 0.004, 0.004), 0.0, 0.25, 0.5, 1.0, 0.3),
        "amber": material("BodyLampAmber", (0.62, 0.17, 0.012), 0.0, 0.22, 0.6),
        "clear": material("BodyLampClear", (0.62, 0.61, 0.56), 0.0, 0.25, 0.6),
        "numberplate": material("BodyPlate", (0.50, 0.49, 0.45), 0.0, 0.5),
        "chrome": material("BodyReflector", (0.62, 0.63, 0.65), 0.95, 0.16),
        "carbon": material("BodyCarbon", (0.018, 0.018, 0.019), 0.0, 0.42, 0.6),
        "bulkhead": material("BodyBulkhead", (0.020, 0.019, 0.018), 0.0, 0.9),
        "steel": material("BodySteel", (0.36, 0.35, 0.33), 0.95, 0.30),
    })


def drum(c, look, r, length, squash=1.0, segs=40, lip=.004):
    """Short round lamp or pipe: a wall, a small rounded edge and a flat face. look points out of it."""
    look = np.asarray(look, float) / np.linalg.norm(look)
    u = np.cross(look, [0, 0, 1.0]); u /= np.linalg.norm(u)
    v = np.cross(u, look)
    a = np.linspace(0, 2 * math.pi, segs, endpoint=False)
    loop = lambda k, rr: np.asarray(c) + look * k + np.outer(np.cos(a), u) * rr * squash + np.outer(np.sin(a), v) * rr
    return merge(sheet([loop(0, r), loop(length - lip, r), loop(length - lip * .3, r - lip * .3), loop(length, r - lip)], True), cap(loop(length, r - lip), look))


def publish_parts(path, mapping):
    """
    Groups the built objects under the app's part ids and writes the GLB: one node per part, one mesh per material.
    mapping: part id -> object names; "Name:L" or "Name:R" takes only that side of an object.
    """
    groups, used = {}, set()
    for part, names in mapping.items():
        for name in names:
            name, _, side = name.partition(":")
            src = bpy.data.objects.get(name)
            if src is None:
                raise KeyError(f"{part}: no object called {name}")
            used.add(name)
            me = src.data
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
            tri = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", tri); tri = tri.reshape(-1, 3)
            no = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get("vector", no)
            nv = np.zeros_like(co); nv[tri.ravel()] = no.reshape(-1, 3)
            if side:
                tri = tri[(co[tri].mean(1)[:, 0] * (-1 if side == "L" else 1)) > 0]
            keep = np.unique(tri)
            back = np.zeros(len(co), int); back[keep] = np.arange(len(keep))
            groups.setdefault(part, {}).setdefault(me.materials[0], []).append((co[keep], nv[keep], back[tri]))
    left = [o.name for o in scene.objects if o.type == "MESH" and o.name not in used]
    if left:
        raise ValueError(f"not in any part: {left}")
    for o in list(scene.objects):
        bpy.data.objects.remove(o)
    for part, mats in groups.items():
        node = bpy.data.objects.new(part, None)
        scene.collection.objects.link(node)
        for i, (mat, geos) in enumerate(mats.items()):
            p, n, t = merge(*geos)
            mesh = bpy.data.meshes.new(f"{part}__{i}")
            mesh.from_pydata(p.tolist(), [], t.tolist())
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
            mesh.normals_split_custom_set_from_vertices(n.tolist())
            mesh.materials.append(mat)
            obj = bpy.data.objects.new(mesh.name, mesh)
            obj.parent = node
            scene.collection.objects.link(obj)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=True, export_normals=True)
    print(f"[BODY] {len(groups)} parts, {sum(len(o.data.polygons) for o in scene.objects if o.type == 'MESH')} faces")
