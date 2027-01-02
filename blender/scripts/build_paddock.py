"""
CarDissect: everything along the start straight: pit garages, pit wall, grandstand, and the people in them.

  blender --background --python build_paddock.py -- <out folder> [--render]

Writes paddock.glb (one node per repeating piece) and bays.png, the light baked into three garages and the lounge.
Frame of every piece: x towards the road for the pits and away from it for the stand, y up, z along the road, metres.
"""

import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paddock_kit import M, Piece, mat, scene  # noqa: E402
from paddock_people import POSES, person  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
R = np.random.default_rng(7)


# ─── Pit building, one 9 m bay wide ──────────────────────────────────────────────────────
def front():
    p = Piece("PitFront")
    p.box("concrete", .62, 4.2, .70, 6.2, 2.1, -4.5, cut=.03).box("dark", .05, 1.1, .74, 6.5, .55, -4.5)
    p.box("dark", .34, .72, 9, 6.34, 4.28, 0)  # the band the numbers hang on
    p.rod("steel", (6.05, 3.78, -4.1), (6.05, 3.78, 4.1), .17, 12)  # shutter, rolled up
    for z in (-4.13, 4.13):
        p.box("steel", .10, 3.9, .05, 6.12, 1.95, z)
    p.box("pale", 3.0, .16, 9, 7.75, 4.78, 0).box("dark", .07, .26, 9, 9.27, 4.76, 0)  # canopy
    for z in (-3, 0, 3):
        p.box("steel", 2.8, .12, .07, 7.7, 4.64, z)
    p.box("lit", .09, .03, 8.2, 8.6, 4.685, 0)
    # Lounge above: a balcony, a glass front, and the roof over it
    p.box("pale", 1.5, .22, 9, 5.75, 4.90, 0)
    for z in np.linspace(-3.0, 4.5, 6):
        p.box("dark", .09, 2.72, .06, 5.02, 6.37, z)
    p.box("dark", .12, .09, 9, 5.02, 5.05, 0).box("dark", .12, .09, 9, 5.02, 7.70, 0).box("glass", .02, 2.6, 9, 5.02, 6.37, 0)
    p.box("glass", .016, .92, 8.94, 6.42, 5.48, 0).box("steel", .06, .045, 9, 6.42, 5.98, 0)
    p.box("pale", 13.9, .34, 9, .35, 7.95, 0).box("dark", .10, .44, 9, 7.32, 7.95, 0)
    for z in np.arange(-4.5, 4.5, 1.5):
        p.rod("steel", (6.9, 8.1, z), (6.9, 9.1, z), .022, 6)
    for y in (8.45, 8.78, 9.1):
        p.rod("steel", (6.9, y, -4.5), (6.9, y, 4.5), .018 if y < 9 else .028, 6)
    p.box("steel", 2.2, .9, 1.6, -2.5, 8.57, 1.0, cut=.05).box("dark", 1.9, .05, 1.3, -2.5, 9.03, 1.0)  # air handling
    return p


def ends():
    p = Piece("PitEnd")  # one end wall; the other is the same piece turned round
    p.box("concrete", 13.0, 8.0, .35, -.05, 4.0, .18, cut=.02)
    for x in (-3.5, 0, 3.5):
        p.box("dark", .03, 7.8, .02, x, 4.0, .365)
    return p


def room(p, back=True):
    """Floor, walls and ceiling of a garage, facing inwards."""
    p.box("floor", 12.4, .06, 8.9, -.1, .0, 0).box("panel", .1, 3.95, 8.9, -6.2, 1.97, 0)
    for s in (-1, 1):
        p.box("panel", 12.2, 3.95, .1, -.1, 1.97, s * 4.35).box("dark", 12.2, .30, .03, -.1, .18, s * 4.285)
        for x in np.arange(-4.8, 6, 2.4):
            p.box("steel", .035, 3.6, .02, x, 2.1, s * 4.295)
    p.box("dark", 12.4, .08, 8.9, -.1, 3.98, 0)
    for x in np.arange(-5, 6, 2):
        p.box("steel", .12, .18, 8.7, x, 3.86, 0)
    for z in (-2.3, 2.3):
        p.box("dark", 8.6, .07, .34, -.4, 3.70, z).box("strip", 8.4, .02, .26, -.4, 3.66, z)
    return p


def chest(p, x, z, w=1.3, h=.98, back=-1):
    """A roller cabinet against a side wall, drawers to the middle."""
    d = .55
    p.box("tool", w, h, d, x, .12 + h / 2, z, cut=.015).box("wood", w + .04, .035, d + .04, x, .14 + h, z)
    for k in range(6):
        y = .20 + (h - .1) * k / 6
        p.box("dark", w - .06, (h - .16) / 6, .02, x, y + .06, z + back * (d / 2 + .005)).box("steel", w - .16, .018, .03, x, y + .11, z + back * (d / 2 + .02))


def rack(p, x, z, rows=3, n=3):
    """Tyres on a shelf, axles across the room."""
    w = n * .74 + .1
    for s in (-1, 1):
        for q in (-.25, .25):
            p.rod("steel", (x + s * w / 2, 0, z + q), (x + s * w / 2, rows * .82 + .1, z + q), .022, 6)
    for k in range(rows):
        for q in (-.2, .2):
            p.rod("steel", (x - w / 2, .14 + k * .82, z + q), (x + w / 2, .14 + k * .82, z + q), .020, 6)
        for i in range(n):
            way = Piece("w"); way.wheel(0, 0, 0, False)
            V = np.concatenate(way.v)[:, (2, 1, 0)] + (x - w / 2 + .42 + i * .74, .50 + k * .82, z)
            p.add("tyre", V, way.f[:140]); p.add("rim", V, way.f[140:])


def stack(p, x, z, n=4):
    for k in range(n):
        p.wheel(x + R.uniform(-.02, .02), .18 + k * .325, z + R.uniform(-.02, .02))


def screens(p, x, y, z, n=3, face=-1):
    for k in range(n):
        p.box("dark", .05, .40, .66, x, y, z + (k - (n - 1) / 2) * .70, cut=.01).box("screen", .012, .35, .61, x + face * .028, y, z + (k - (n - 1) / 2) * .70)


def under_cover(p, slug, length):
    """A car under its dust sheet: the car's own body, melted and smoothed until it is cloth."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", f"body-{slug}.raw.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    V, F, n = [], [], 0
    for o in new:
        if o.type != "MESH":
            continue
        co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", co)
        w = np.array(o.matrix_world)
        co = co.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]
        V.append(co); F += [tuple(i + n for i in q.vertices) for q in o.data.polygons]; n += len(co)
    for o in new:
        bpy.data.objects.remove(o)
    V = np.concatenate(V)
    # As height over a grid, cloth cannot go under anything: it hangs straight down from the widest point
    lo, hi = V.min(0), V.max(0)
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    tree = BVHTree.FromPolygons([tuple(v) for v in V], F)
    nx, ny = 44, 90
    xs, ys = np.linspace(lo[0] - .10, hi[0] + .10, nx), np.linspace(lo[1] - .10, hi[1] + .10, ny)
    H = np.zeros((ny, nx))
    for j, yy in enumerate(ys):
        for i, xx in enumerate(xs):
            hit = tree.ray_cast(Vector((xx, yy, 5)), Vector((0, 0, -1)))[0]
            H[j, i] = hit.z + .02 if hit else .04
    for _ in range(7):  # taut between the high points, never below them
        S = H.copy()
        S[1:-1, 1:-1] = (H[:-2, 1:-1] + H[2:, 1:-1] + H[1:-1, :-2] + H[1:-1, 2:]) / 4
        H = np.where(H > .1, np.maximum(H, S), np.maximum(H, S * .93))
    edge = H < .25
    H += .012 * np.sin(np.arange(nx) * 2.1)[None] * np.cos(np.arange(ny) * 1.3)[:, None] * ~edge
    mid = (lo + hi) / 2
    G = [(ys[j] - mid[1], max(.04, H[j, i]), xs[i] - mid[0]) for j in range(ny) for i in range(nx)]
    Q = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1) if max(H[j, i], H[j, i + 1], H[j + 1, i], H[j + 1, i + 1]) > .05]
    p.add("cloth", np.array(G) + (.9, 0, 0), Q)


def bays():
    a = room(Piece("Bay1"))
    under_cover(a, "porsche-918-spyder", 4.6)
    for x in (-4.9, -3.4, 3.2):
        chest(a, x, 3.9)
    chest(a, -4.6, -3.9, back=1); rack(a, 2.6, -3.95)
    screens(a, -6.08, 2.25, 0, 4, 1); stack(a, 4.7, 3.7, 3)
    b = room(Piece("Bay2"))
    for x in (-4.6, -2.0, .6):
        rack(b, x, 3.95)
    for x in (-4.9, -3.4, -1.9):
        chest(b, x, -3.9, back=1)
    b.box("wood", 1.0, .06, 2.6, -5.2, .93, 0, cut=.01)
    for z in (-1.1, 1.1):
        b.box("steel", .8, .9, .06, -5.2, .46, z)
    screens(b, -6.08, 2.0, 0, 3, 1)
    for x, z, n in ((1.4, -3.5, 4), (2.2, -3.6, 4), (3.0, -3.5, 3), (4.0, 3.2, 4), (4.8, 3.3, 2)):
        stack(b, x, z, n)
    for z in (-.85, .85):  # a pair of stands waiting for their car
        for x in (-1.4, 1.4):
            b.box("steel", .34, .05, .34, x, .05, z).rod("steel", (x, .05, z), (x, .42, z), .045, 8)
    c = room(Piece("Bay3"))
    under_cover(c, "ferrari-laferrari", 4.7)
    for x in (-4.8, 2.9):
        rack(c, x, 3.95, 3, 3)
    chest(c, -3.9, -3.9, 2.0, back=1); chest(c, -1.5, -3.9, back=1)
    for k in range(4):
        c.box("tool", .8, .42, .6, 3.6 + .9 * (k % 2), .27 + .44 * (k // 2), -3.8, cut=.02)
    screens(c, -6.08, 2.25, -1.5, 2, 1)
    d = Piece("Lounge")  # behind the glass upstairs: y from 5 to 7.7
    d.box("wood", 10.5, .06, 9, -.3, 5.03, 0).box("panel", 10.5, .06, 9, -.3, 7.72, 0).box("panel", .1, 2.7, 9, -5.5, 6.37, 0)
    for z in (-3, 0, 3):
        d.box("strip", 6, .02, .12, 0, 7.67, z)
    d.box("tool", .7, 1.1, 5.2, -4.2, 5.58, -.8, cut=.02).box("wood", .8, .05, 5.3, -4.2, 6.15, -.8)
    for x, z in ((-1.2, -3.2), (1.6, -1.4), (-1.0, 1.1), (1.9, 2.4), (-1.6, 3.6), (3.3, .3)):
        d.rod("steel", (x, 5.05, z), (x, 6.1, z), .03, 8).rod("wood", (x, 6.1, z), (x, 6.14, z), .36, 18).rod("dark", (x, 5.05, z), (x, 5.08, z), .24, 14)
    for k in range(3):
        d.box("dark", .03, .9, 1.9, -5.42, 6.6, (k - 1) * 2.6).box("screen", .02, .8, 1.8, -5.40, 6.6, (k - 1) * 2.6)
    return [a, b, c, d]


# ─── Pit wall, one 9 m length, x = 0 on its centre line ──────────────────────────────────
def wall():
    p = Piece("PitWall").box("concrete", .32, 1.08, 8.96, 0, .54, 0, cut=.03).box("line", .34, .10, 8.97, 0, 1.03, 0)
    for z in (-3, 0, 3):
        p.rod("steel", (.02, 1.08, z), (.02, 2.0, z), .028, 8)
    for y in (1.36, 1.68, 2.0):
        p.rod("steel", (.02, y, -4.5), (.02, y, 4.5), .018, 6)
    return p


def perch():
    """Where the crew sit and watch the clock, backs to their garage."""
    p = Piece("Perch")
    p.box("dark", 1.35, .34, 3.6, -1.0, .17, 0, cut=.02).box("steel", .30, .04, 3.6, -1.82, .17, 0)
    for z in (-1.75, 1.75):
        p.rod("steel", (-.34, .3, z), (-.34, 2.75, z), .032, 8).rod("steel", (-.34, 2.72, z), (-1.95, 2.86, z), .030, 8)
    p.box("dark", 1.95, .06, 3.9, -1.05, 2.84, 0, -.087, cut=.012).box("lit", .05, .02, 3.3, -.9, 2.785, 0)
    p.box("dark", .50, .05, 3.4, -.50, 1.34, 0, cut=.01).box("dark", .06, .98, 3.4, -.30, .83, 0)
    for k in range(5):
        z = (k - 2) * .66
        p.box("dark", .05, .40, .62, -.34, 1.74, z, cut=.008).box("glow", .012, .35, .57, -.372, 1.74, z)
    for z in (-1.1, 0, 1.1):
        p.rod("steel", (-1.25, .34, z), (-1.25, .92, z), .035, 8).box("dark", .38, .07, .40, -1.25, .95, z, cut=.02).box("dark", .05, .30, .38, -1.43, 1.16, z, cut=.015)
    return p


def lane_kit():
    """What stands outside an open garage: tyres ready to go, a jack, a hose boom."""
    p = Piece("LaneKit")
    for x, z in ((7.1, -3.5), (7.1, 3.45)):
        for k in range(3):
            p.wheel(x, .18 + k * .325, z)
    p.rod("steel", (6.6, 3.55, -2.4), (9.6, 3.35, -2.4), .045, 8).rod("dark", (9.4, 3.33, -2.4), (9.35, 1.3, -2.35), .022, 6).rod("steel", (9.35, 1.3, -2.35), (9.33, 1.02, -2.33), .045, 8)
    p.box("steel", 1.5, .05, .10, 7.9, .16, 2.3).rod("steel", (8.6, .16, 2.3), (9.2, 1.05, 2.3), .022, 6).rod("dark", (9.2, 1.05, 2.05), (9.2, 1.05, 2.55), .022, 6)
    for z in (2.1, 2.5):
        p.wheel(7.3, .08, z, False, .08, .05)
    return p


def lane():
    p = Piece("PitLane").box("pale", 2.9, .03, 9, 7.85, .012, 0)
    for x in (9.35, 12.3):
        p.box("line", .12, .012, 9, x, .030, 0)
    for z in (-2.9, 2.9):  # the box each car stops in
        p.box("line", 2.6, .012, .12, 10.8, .030, z)
    p.box("line", .12, .012, 1.1, 10.8, .030, -2.3)
    return p


# ─── Grandstand, one 12 m bay; the first row is at x = 0 and climbs away from the road ───
ROWS, DEPTH, RISE, FLOOR = 14, .86, .46, 1.45
SEATS = [-4.52 + .557 * k for k in range(19)]


def stand():
    p = Piece("Stand")
    for i in range(ROWS):
        top = FLOOR + i * RISE
        p.box("concrete", DEPTH + .02, .20, 12, i * DEPTH, top - .10, 0).box("concrete", .10, RISE, 12, i * DEPTH - DEPTH / 2, top - .2 - RISE / 2 + .2, 0)
        p.box("concrete", DEPTH * .5, RISE / 2, 1.05, i * DEPTH + DEPTH * .25, top + RISE / 4, -5.4).box("line", .05, .012, 1.05, i * DEPTH + .03, top + RISE / 2 + .004, -5.4).box("line", .05, .012, 1.05, i * DEPTH - DEPTH / 2 + .03, top + .006, -5.4)
        p.rod("steel", (i * DEPTH + .12, top, -4.84), (i * DEPTH + .12, top + .9, -4.84), .020, 6) if i % 3 == 1 else None
    p.rod("steel", (.98, FLOOR + RISE + .9, -4.84), (11.3, FLOOR + 13 * RISE + .9, -4.84), .022, 6)
    p.box("concrete", .22, 1.55, 12, -1.45, .78, 0).box("concrete", 1.1, .16, 12, -.95, FLOOR - .10, 0)
    for z in np.arange(-5.25, 6, 1.5):
        p.rod("steel", (-1.45, 1.5, z), (-1.45, 2.5, z), .022, 6)
    p.rod("steel", (-1.45, 2.5, -6), (-1.45, 2.5, 6), .030, 8).rod("steel", (-1.45, 2.0, -6), (-1.45, 2.0, 6), .018, 6)
    back = ROWS * DEPTH
    p.box("dark", .12, 4.2, 12, back + .1, FLOOR + ROWS * RISE + .9, 0)
    for z in np.arange(-5.5, 6, 1):
        p.box("dark", .05, 4.2, .05, back + .02, FLOOR + ROWS * RISE + .9, z)
    # One truss carries the roof from a column behind the last row
    roof = lambda x: 11.15 - .075 * (x + 1.5)  # noqa: E731
    p.rod("steel", (back + .5, 0, -6), (back + .5, roof(back) + .1, -6), .20, 12)
    p.rod("steel", (back + .5, roof(back) - .15, -6), (-1.8, roof(-1.8) - .12, -6), .075, 8).rod("steel", (back + .5, roof(back) - 1.7, -6), (-1.6, roof(-1.6) - .22, -6), .085, 8)
    ks = np.linspace(0, 1, 8)
    for k in range(7):
        up = (back + .5 - (back + 2.2) * ks[k + 1], 0)
        hi, lo = back + .5 - (back + 2.3) * ks[k + 1], back + .5 - (back + 2.1) * ks[k]
        y0 = roof(back) - 1.7 + (roof(-1.6) - .22 - roof(back) + 1.7) * ks[k]
        p.rod("steel", (lo, y0, -6), (hi, roof(hi) - .12, -6), .040, 6)
    for x in np.linspace(-1.2, back + .2, 6):
        p.box("steel", .09, .16, 12, x, roof(x) - .0, 0)
    mid = (back - 1.2) / 2
    p.box("dark", back + 2.9, .07, 12, mid, roof(mid) + .12, 0, -.075).box("pale", .10, .55, 12, -2.02, roof(-2.0) + .02, 0)
    for x in (1.5, 5.5, 9.5):
        p.box("lit", .12, .03, 10.4, x, roof(x) - .10, 0)
    return p


def seats():
    p = Piece("Seats")
    for i in range(ROWS):
        top = FLOOR + i * RISE
        for z in SEATS:
            x = i * DEPTH + .10
            p.box("seat", .40, .045, .46, x, top + .43, z, -.06).box("seat", .045, .36, .46, x + .215, top + .64, z, -.20)
        p.box("steel", .05, .05, 10.6, i * DEPTH + .16, top + .385, .49)
    return p


def stand_end():
    """The raked wall that closes the side of a stand."""
    p = Piece("StandEnd")
    back = ROWS * DEPTH
    shape = [(-1.56, 0), (back + .16, 0), (back + .16, FLOOR + ROWS * RISE + 1.0), (-.4, FLOOR + 1.0), (-1.56, FLOOR + 1.0)]
    V = [(x, y, z) for z in (0, .16) for x, y in shape]
    p.add("concrete", V, [tuple(range(5))[::-1], tuple(range(5, 10))] + [(k, (k + 1) % 5, 5 + (k + 1) % 5, 5 + k) for k in range(5)])
    return p


M["glow"] = mat("Glow", (.05, .06, .07), .2, 0, .5)
out = [f().done() for f in (front, ends, wall, perch, lane_kit, lane, stand, seats, stand_end)]

# ─── Light in the garages ────────────────────────────────────────────────────────────────
def seen(p, low, high):
    """Only what can be seen from inside these bounds."""
    V = np.concatenate(p.v)
    keep = [k for k, q in enumerate(p.f) if np.all((c := V[list(q)].mean(0)) > low) and np.all(c < high)]
    p.f, p.m = [p.f[k] for k in keep], [p.m[k] for k in keep]
    return p


rooms = [seen(b, *(((-6.16, .01, -4.31), (6.2, 3.97, 4.31)) if k < 3 else ((-5.47, 5.04, -4.6), (4.99, 7.705, 4.6)))).done((60 * (k + 1), 0, 0)) for k, b in enumerate(bays())]
image = bpy.data.images.new("Bays", 2048, 2048)
for k, o in enumerate(rooms):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015, area_weight=.2)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.empty(len(o.data.uv_layers[0].uv) * 2, np.float32)
    o.data.uv_layers[0].uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2) * .498 + .001 + np.array((k % 2, k // 2)) * .5
    o.data.uv_layers[0].uv.foreach_set("vector", uv.ravel())
for m in M.values():  # bare metal has no light of its own to bake
    m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = image
    m.node_tree.nodes.active = n
scene.world = bpy.data.worlds.new("Sky")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.62, .76, 1, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .55
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
scene.cycles.device, scene.cycles.samples = "GPU", 48 if "--quick" in args else 384
bake = scene.render.bake
bake.use_pass_glossy, bake.margin = False, 3
bpy.ops.object.select_all(action="DESELECT")
for o in rooms:
    o.select_set(True)
bpy.ops.object.bake(type="COMBINED")
image.filepath_raw, image.file_format = os.path.join(OUT, "bays.png"), "PNG"
image.save()
baked = mat("Baked", (1, 1, 1), 1)
for o in rooms:
    o.location = (0, 0, 0)
    o.data.polygons.foreach_set("material_index", np.zeros(len(o.data.polygons), np.int32))
    o.data.materials.clear(); o.data.materials.append(baked)

folk = [person(n, M["person"], share) for n in POSES for share in (1.0, .28)]
bpy.ops.object.select_all(action="DESELECT")
for o in out + rooms + folk:
    o.select_set(True)
    print(f"[PADDOCK] {o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} triangles")
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "paddock.glb"), use_selection=True, export_yup=True, export_image_format="NONE", export_vertex_color="ACTIVE", export_all_vertex_colors=False)

if "--render" in args:
    for o in out + rooms + folk:
        o.hide_render = True
    near = [o for o in folk if not o.name.endswith("Far")]
    for k, o in enumerate(near):
        o.hide_render, o.location = False, (k * .95, 0, 0)
    look = M["person"]
    n = look.node_tree.nodes.new("ShaderNodeVertexColor")
    look.node_tree.links.new(n.outputs[0], look.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 3, (.7, .2, -.5)
    scene.collection.objects.link(sun)
    cam = scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.location, cam.rotation_euler, cam.data.lens = (1.2, -8.6, 2.0), (1.45, 0, -.25), 38
    scene.collection.objects.link(cam)
    scene.render.resolution_x, scene.render.resolution_y, scene.cycles.samples = 1600, 620, 48
    scene.render.filepath = os.path.join(OUT, "people.png")
    bpy.ops.render.render(write_still=True)
