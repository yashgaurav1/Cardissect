"""
CarDissect: one car laid out on a bench, every part of our own model beside the next, photographed from above.

  blender --background --python render_layout.py -- <slug> <wide|tall> <out folder> [samples] [pixels wide]

Reads blender/exports/{body,mechanics}-<slug>.raw.glb (written by scripts/blender-build.ts) and writes <slug>-<shape>.png
and <slug>-<shape>.json: each part's id and its box in shares of the picture. An empty field is kept for the headline.
"""

import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bench_kit import bench, camera, finishes, light, shoot  # noqa: E402

slug, shape, out = sys.argv[sys.argv.index("--") + 1:][:3]
rest = sys.argv[sys.argv.index("--") + 4:]
samples, pixels = int(rest[0]) if rest else 64, int(rest[1]) if len(rest) > 1 else 1600
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
# Width and height in metres, and the field left empty for words: x0, y0, x1, y1 from the top left corner
W, H, VOID = {"wide": (11.8, 6.64, (.0, .0, 6.1, 3.0)), "tall": (6.2, 13.0, (.0, .0, 6.2, 3.7))}[shape]
CELL, GAP = .02, .035
# Where each system gathers: shares of the width and height
HOME = {"15": (.25, .70), "65": (.74, .62), "20": (.80, .30), "30": (.72, .62), "35": (.92, .56), "40": (.55, .90), "50": (.66, .92), "55": (.82, .88),
        "10": (.55, .20), "45": (.60, .75), "60": (.98, .10), "70": (.86, .70), "75": (.70, .05)}
SKIP = ("wiper", "harness", "plate-recess", "grille-louver", "rain-light", "cabin", "side-curve", "envelope", "badge", "glass-trim")
# The outside runs in the order it sits on the car, nose first, so the bench reads as a car at a glance
SPINE = ("15-12-C", "15-50-C", "15-20-C", "15-52-C", "15-26-C", "15-54-C", "15-14-C", "65-10-C")
SPINE_AT, SPINE_FROM = {"wide": (4.55, .2), "tall": (2.5, 3.85)}[shape]

bpy.ops.wm.read_factory_settings(use_empty=True)
for kind in ("body", "mechanics"):
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", f"{kind}-{slug}.raw.glb"))

scene = bpy.context.scene
parts = []
for o in [o for o in bpy.data.objects if o.parent is None]:
    meshes = [m for m in [o, *o.children_recursive] if m.type == "MESH"]
    if not meshes or any(w in o.name for w in SKIP):
        continue
    P = []
    for m in meshes:
        q = np.empty(len(m.data.vertices) * 3)
        m.data.vertices.foreach_get("co", q)
        A = np.array(m.matrix_world)
        P.append(q.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3])
    P = np.concatenate(P)
    parts.append([o.name, meshes, P])


def flat(name, P):
    """Rotation that lays a part on its broadest side, with its outside up, and squares it to the bench."""
    c = P.mean(0)
    if name.startswith(("15-5", "15-10", "15-2", "10-10", "65")) or "windscreen" in name or "envelope" in name:
        return np.eye(3)  # seen from above already
    Q = P - c
    turns = [np.eye(3)]
    w, v = np.linalg.eigh(Q.T @ Q)
    v = v.T[::-1]
    if np.linalg.det(v) < 0:
        v[2] *= -1
    box = lambda R: np.ptp(Q @ R.T, axis=0)
    if np.prod(box(v)) < np.prod(box(turns[0])) * .8:
        turns = [v]
    R = turns[0]
    k = int(np.argmin(box(R)))
    if k == 0:  # thin across the car: the side that faced outwards goes up
        s = 1 if c[0] >= 0 else -1
        R = np.array([[0, 1, 0], [0, 0, s], [s, 0, 0]], float) @ R
        if np.linalg.det(R) < 0:
            R[0] *= -1
    elif k == 1:
        R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float) @ R
    return R


items = []
for name, meshes, P in parts:
    R = flat(name, P)
    Q = P @ R.T
    size = np.ptp(Q, axis=0)
    if max(size[:2]) < .012:
        continue
    items.append({"name": name, "meshes": meshes, "R": R, "lo": Q.min(0), "size": size})
items.sort(key=lambda i: -(i["size"][0] + GAP) * (i["size"][1] + GAP))

nx, ny = round(W / CELL), round(H / CELL)
taken = np.zeros((ny, nx), bool)
x0, y0, x1, y1 = (round(v / CELL) for v in VOID)
taken[y0:y1, x0:x1] = True
rim = round(.12 / CELL)
taken[:rim], taken[-rim:], taken[:, :rim], taken[:, -rim:] = True, True, True, True
placed, left = [], []


def put(it, turn, cx, cy, ca, cb, a, b):
    taken[cy:cy + cb, cx:cx + ca] = True
    placed.append((it, turn, cx * CELL + ca * CELL / 2, cy * CELL + cb * CELL / 2, a, b))


run = SPINE_FROM
for key in SPINE:
    it = next((i for i in items if i["name"].startswith(key)), None)
    if not it:
        continue
    items.remove(it)
    turn = int(shape == "wide")
    a, b = it["size"][:2][::-1] if turn else it["size"][:2]
    ca, cb = math.ceil((a + GAP) / CELL), math.ceil((b + GAP) / CELL)
    cx, cy = (run, SPINE_AT - b / 2) if turn else (SPINE_AT - a / 2, run)
    put(it, turn, round(cx / CELL), round(cy / CELL), ca, cb, a, b)
    run += (a if turn else b) + .05
for it in items:
    best = None
    sw, sh = it["size"][:2]
    hx, hy = HOME.get(it["name"][:2], (.5, .5))
    # Whichever way round fits closer to its group
    for turn in (0, 1):
        a, b = (sh, sw) if turn else (sw, sh)
        ca, cb = math.ceil((a + GAP) / CELL), math.ceil((b + GAP) / CELL)
        if ca >= nx or cb >= ny:
            continue
        S = np.zeros((ny + 1, nx + 1), int)
        S[1:, 1:] = taken.cumsum(0).cumsum(1)
        free = S[cb:, ca:] - S[:-cb, ca:] - S[cb:, :-ca] + S[:-cb, :-ca] == 0
        if not free.any():
            continue
        yy, xx = np.nonzero(free)
        # Close to its group, and snug against what is already there
        pad = np.pad(taken, 1, constant_values=True)
        PS = np.zeros((ny + 3, nx + 3), int)
        PS[1:, 1:] = pad.cumsum(0).cumsum(1)
        touch = (PS[yy + cb + 2, xx + ca + 2] - PS[yy, xx + ca + 2] - PS[yy + cb + 2, xx] + PS[yy, xx]) / (2 * (ca + cb) + 4)
        cost = np.hypot((xx + ca / 2) / nx - hx, ((yy + cb / 2) / ny - hy) * H / W) - .55 * touch + turn * .01
        i = int(np.argmin(cost))
        if best is None or cost[i] < best[0]:
            best = (cost[i], turn, xx[i], yy[i], ca, cb, a, b)
    if best is None:
        left.append(it["name"])
        continue
    _, turn, cx, cy, ca, cb, a, b = best
    put(it, turn, cx, cy, ca, cb, a, b)
print(f"[LAYOUT] {len(placed)} parts on the bench, no room for {len(left)} ({left[:8]}), bench {taken.mean():.0%} full")

keep = {m.name for it, *_ in placed for m in it["meshes"]}
for o in bpy.data.objects:
    if o.type == "MESH" and o.name not in keep:
        o.hide_render = True
marks, moves = [], []
for it, turn, x, y, a, b in placed:
    R = it["R"]
    mid, size = it["lo"] + it["size"] / 2, it["size"]
    spin = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1]], float) if turn else np.eye(3)
    M = spin @ R
    c = spin @ mid
    move = np.array([x - W / 2 - c[0], H / 2 - y - c[1], .002 - it["lo"][2]])
    T = Matrix.Translation(Vector(move)) @ Matrix(M.tolist()).to_4x4()
    moves += [(m, T @ m.matrix_world) for m in it["meshes"]]
    marks.append([it["name"], *(round(float(v), 4) for v in ((x - a / 2) / W, (y - b / 2) / H, a / W, b / H))])

for m, world in moves:
    m.parent = None
    m.matrix_world = world

finishes()
bench()
light((((-7.5, 4.5, 5.5), (3.2, 7), 1500, (1, .93, .84)), ((1, 9, 6.5), (9, 1.6), 620, (1, .97, .93)), ((9, -5, 7), (4, 4), 420, (.9, .94, 1))))
camera((0, 0, 26), (0, 0, 0), 36 * 26 / W)  # a long lens from high up, so that nothing leans at the edges
os.makedirs(out, exist_ok=True)
shoot(os.path.join(out, f"{slug}-{shape}.png"), (pixels, round(pixels * H / W)), samples)
json.dump(marks, open(os.path.join(out, f"{slug}-{shape}.json"), "w"))
