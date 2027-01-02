"""
CarDissect: bodywork of the fleet cars, drawn from each record's dimensions.

Original geometry. Length, width, height, wheelbase, tracks and tyres come from the car's record; every surface
between them is drawn by eye from car_shape.py and fleet_cars.py. Not manufacturer CAD, and no badges.

  blender --background --python build_fleet_body.py -- <slug> [<slug> ...] [--render] [--views=01,02]

Writes blender/exports/body-<slug>.raw.glb for scripts/blender-build.ts.
"""

import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body_mesh  # noqa: E402
import body_surface  # noqa: E402
from body_aero import slab  # noqa: E402
from body_mesh import add, car_materials, drum, edge_only, halves, inside_out, material, merge, mirrored, plate, publish_parts, recess, review, setup, tube, wheel_housing  # noqa: E402
from body_surface import Patch, cap, capped, inset, solid, split  # noqa: E402
from car_cuts import cut  # noqa: E402
from car_shape import ROOT, Shape  # noqa: E402
from fleet_cars import CARS, FRONTS  # noqa: E402
from fleet_extras import extras  # noqa: E402
from fleet_forms import FORMS  # noqa: E402
from fleet_noses import noses  # noqa: E402
from fleet_livery import second_colour, tint  # noqa: E402

FOLD = .016


class Parts:
    """Objects sorted by app part id. A part this car does not list joins the body envelope."""

    def __init__(self, ids):
        self.ids, self.map = ids, {}

    def put(self, part, name, mat, geo):
        if not len(geo[2]):
            return
        part = part if part in self.ids else "15-10-C-body-envelope"
        name = f"{part}|{name}"
        add(name, mat, geo)
        self.map.setdefault(part, []).append(name)

    def sides(self, pattern, name, mat, pair):
        for s, word, geo in zip("LR", ("left", "right"), pair):
            self.put(pattern.format(s=s, word=word, low=s.lower()), name + s, mat, geo)


def flip(geo):
    p, n, t = geo
    f = np.array([1, -1, 1])
    return p * f, n * f, t[:, ::-1]


def pair(geo):
    return flip(geo), geo


def one_side(patch, depth):
    """recess() of the right-hand half only, then its mirror."""
    p, n, t = recess(patch, depth)
    right = (p, n, t[p[t].mean(1)[:, 1] > 0])
    return pair(right)


def scooped(patch, rim, depth):
    """A side intake: the floor ramps inwards from the front edge, painted, and ends in a dark mouth. rim: the same piece, level with the panel round it."""
    sideways = np.broadcast_to([0., 1., 0.], patch.p.shape)
    patch, rim = Patch(patch.p, sideways, patch.st, patch.tri), Patch(rim.p, sideways, rim.st, rim.tri)
    k = (patch.d - patch.d.min()) / max(np.ptp(patch.d), 1e-6)
    floor = Patch(patch.p - patch.n * (depth * np.clip(k / .8, 0, 1) ** 1.3)[:, None], patch.n, patch.st, patch.tri)
    face = np.cross(floor.p[floor.tri[:, 1]] - floor.p[floor.tri[:, 0]], floor.p[floor.tri[:, 2]] - floor.p[floor.tri[:, 0]])
    n = np.zeros_like(floor.p)
    for i in range(3):
        np.add.at(n, floor.tri[:, i], face)
    size = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.where(size > 1e-14, n / np.maximum(size, 1e-14), patch.n)
    n *= np.sign((n * patch.n).sum(1, keepdims=True) + 1e-9)
    ramp, mouth = split(Patch(floor.p, n, patch.st, patch.tri), k - .66)
    walls = solid(rim, depth + .11)
    full, half = len(walls[0]) // 2, len(rim.p)
    walls = (walls[0], -walls[1], walls[2][~(walls[2] % full < half).all(1)])
    right = (walls[0], walls[1], walls[2][walls[0][walls[2]].mean(1)[:, 1] > 0])
    return halves(ramp, 0), [merge(a, b) for a, b in zip(halves(mouth, 0), pair(right))]


def lining(patch):
    return merge(solid(inset(patch, .017), 0), inside_out(solid(inset(patch, .0175), 0)))


def lamp_unit(part, c, patch, name, o):
    """Clear cover over a dark bowl, with round projectors and a thin light bar."""
    if c.round_lamp:  # an older car: a bright bowl with one bulb behind fluted glass
        d, x, h, r = o["lamps"][0][1]
        look = np.array(o.get("lamp_look", (-.74, .16, .65)))
        look /= np.linalg.norm(look)
        axis = np.array([d, x, h])
        mid = patch.p[np.argmin(np.linalg.norm(np.cross(patch.p - axis, look), axis=1))]
        u = np.cross(look, [0, 1.0, 0]); u /= np.linalg.norm(u)
        v = np.cross(look, u)
        part.sides("15-60-{s}-headlamp-{word}", name + "Cover", "lens", halves(patch, .004))
        part.sides("15-60-{s}-headlamp-bezel-{word}", name + "Bowl", "dark", one_side(patch, .030))
        # The bowl follows the glass, deeper towards its middle, and its light is thrown back out along the axis
        out_ = patch.p - axis
        out_ = (out_ - (out_ @ look)[:, None] * look) / r
        k = np.clip(np.linalg.norm(out_, axis=1), 0, 1)
        bowl = patch.n - out_ * 1.1
        bowl /= np.linalg.norm(bowl, axis=1, keepdims=True)
        dish = Patch(patch.p - patch.n * (.010 + .046 * (1 - k ** 2))[:, None], bowl, patch.st, patch.tri)
        part.sides("15-60-{s}-headlamp-projector-{word}", name + "Reflector", "clear", halves(dish, 0))
        part.sides("15-60-{s}-headlamp-projector-{word}", name + "Bulb", "lamp", pair(drum(mid - np.average(patch.n, axis=0) * .052, look, r * .20, .030)))
        flutes = []  # fine upright ribs on the inside of the glass
        for q in np.linspace(-.8, .8, 9):
            run = []
            for w in np.linspace(-1, 1, 9) * math.sqrt(1 - q * q) * .94:
                near = np.linalg.norm(out_ - (v * q + u * w), axis=1)
                i = int(np.argmin(near))
                run.append(patch.p[i] - patch.n[i] * .005 + (v * q + u * w - out_[i]) * r)
            flutes.append(tube(run, .0009, 5))
        part.sides("15-60-{s}-headlamp-bezel-{word}", name + "Flutes", "chrome", pair(merge(*flutes)))
        return
    if o.get("popup_lid"):  # a closed lid in the car's colour, with slots pressed into it
        part.sides("15-60-{s}-headlamp-{word}", name + "Lid", "paint", halves(patch, .004))
        part.sides("15-60-{s}-headlamp-bezel-{word}", name + "Gap", "dark", pair(edge_only(patch, .012)))
        slots = []
        for d in np.linspace(patch.d.min(), patch.d.max(), 7)[1:-1]:
            q = patch.p[np.abs(patch.d - d) < .010]
            a, b = q[np.argmin(q[:, 1])], q[np.argmax(q[:, 1])]
            slots.append(tube([a + (b - a) * .12 + [0, 0, .002], a + (b - a) * .88 + [0, 0, .002]], .0045, 6))
        part.sides("15-60-{s}-headlamp-projector-{word}", name + "Slots", "dark", pair(merge(*slots)))
        return
    field = patch.h - np.interp(patch.x, [patch.x.min(), patch.x.max()], [patch.h[np.argmin(patch.x)], patch.h[np.argmax(patch.x)]])
    part.sides("15-60-{s}-headlamp-{word}", name + "Cover", "lens", halves(patch, .004))
    part.sides("15-60-{s}-headlamp-bezel-{word}", name + "Bowl", "dark", one_side(patch, .060))
    size = np.ptp(patch.p, axis=0)
    look = np.average(patch.n, axis=0) * [1, .5, .6] + [-.5, 0, 0]
    look /= np.linalg.norm(look)
    led = "15-60-L-headlamp-drl-left" in c.ids and o.get("drl", True)  # a recent car: a row of small lights, not round lenses
    n = 3 if led and o.get("projectors", 1) else o.get("projectors", 2 if max(size[1], size[0] * .6) > .16 else 1)
    if "eyes" in o:
        n = o["eyes"][0]
    r = o["eyes"][1] if "eyes" in o else .015 if led else float(np.clip(min(size[1] / max(n, 1), size[0], .14) * .30, .014, .045))
    drums, rings = [], []
    for k in range(n):
        f = (k + .5) / n
        x = patch.x.min() + size[1] * (.18 + .64 * f)
        near = np.abs(patch.x - x) < size[1] * .12 + .004
        q = patch.p[near].mean(0) - np.average(patch.n[near], axis=0) * (.030 + r * .4)
        drums.append(drum(q, look, r, .012))
        rings.append(drum(q - look * .004, look, r * 1.28, .010))
    if drums:
        part.sides("15-60-{s}-headlamp-projector-{word}", name + "Projector", "lamp", pair(merge(*drums)))
        part.sides("15-60-{s}-headlamp-bezel-{word}", name + "Ring", "chrome", pair(merge(*rings)))
    if o.get("drl", "15-60-L-headlamp-drl-left" in c.ids):
        # A thin lit line along the lamp's lower edge
        xs = np.linspace(patch.x.min() + size[1] * .06, patch.x.max() - size[1] * .06, 14)
        line = []
        for x in xs:
            near = np.nonzero(np.abs(patch.x - x) < size[1] * .05 + .003)[0]
            if len(near):
                k = near[np.argmax(patch.d[near])] if o.get("drl_top") else near[np.argmin(patch.h[near] + patch.d[near] * .2)]
                line.append(patch.p[k] - patch.n[k] * .012 + [.010, 0, .006])
        if len(line) > 3:
            line = np.array(line)
            line[1:-1] = (line[:-2] + line[1:-1] * 2 + line[2:]) / 4
            part.sides("15-60-{s}-headlamp-drl-{word}", name + "Light", "lamp", pair(tube(line, .0075 if led else .0045, 8)))


def mesh_wires(patch, back, step=.034):
    """Crossing wires behind an opening in the nose or tail."""
    x0, x1, h0, h1 = 0, patch.x.max(), patch.h.min(), patch.h.max()
    wires = []
    for s in (-1, 1):
        for k in np.arange(-x1 - (h1 - h0), x1 + (h1 - h0), step):
            run = []
            for h in np.linspace(h0, h1, 9):
                x = k + s * (h - h0)
                near = np.hypot(patch.x - abs(x), patch.h - h)
                i = int(np.argmin(near))
                if near[i] < .016:
                    run.append((patch.d[i] + back, x, h))
            if len(run) > 1:
                wires.append(tube([run[0], run[-1]], .0016, 4))
    return merge(*wires) if wires else None


def rim_of(patch):
    """The opening's outer edge from the centre line round and back to it, as points in order."""
    key = [tuple(k) for k in np.round(patch.p, 4)]
    edges, seam = {}, patch.st[:, 0] < 1e-6  # the nose closes on a line halfway up, which is no edge
    for t in patch.tri:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            k = tuple(sorted((key[a], key[b])))
            if k[0] != k[1] and not (seam[a] and seam[b]):
                edges[k] = edges.get(k, 0) + 1
    links = {}
    for (a, b), n in edges.items():
        if n == 1 and max(a[1], b[1]) > .004:
            links.setdefault(a, []).append(b)
            links.setdefault(b, []).append(a)
    ends = [k for k, v in links.items() if len(v) == 1]
    run = [min(ends, key=lambda k: k[2]) if ends else min(links, key=lambda k: k[1])]
    seen = set(run)
    gap = lambda k: np.linalg.norm(np.subtract(k, run[-1]))
    while more := [k for k in links[run[-1]] if k not in seen] or sorted((k for k in ends if k not in seen and gap(k) < .05), key=gap):
        run.append(more[0])
        seen.add(more[0])
    run = np.array(run)
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(run, axis=0), axis=1))])
    return np.stack([np.interp(np.linspace(0, way[-1], 90), way, run[:, i]) for i in range(3)], 1)


def build(slug):
    o = {**CARS.get(slug, {}), **FORMS.get(slug, {}), **FRONTS.get(slug, {})}
    c = Shape(slug, o)
    setup(c.nose)
    car_materials()
    if "second" in o:
        body_mesh.MAT["second"] = material("BodySecond", tint(o["second"]), 0.0, 0.30, 1.0)
    g = cut(c)
    two = second_colour(c, o.get("livery"))  # None, or a field that is negative where the second colour goes
    part, ids, HW, L = Parts(c.ids), c.ids, c.HW, c.L
    BODY = "15-10-C-body-envelope"
    c.dark_tail = o.get("dark_tail", c.type == "mid" and o.get("diffuser", (0, 0))[1] >= .26)
    carbon = "trim" if o.get("dark_lower", c.type == "mid") else "paint"

    # ── Panels
    def coats(key, mat="paint"):
        """The piece in its one or two colours."""
        if mat != "paint" or two is None:
            return [("", mat, g[key])]
        both = split(g[key], two(g[key]))
        return [(tag, m, q) for tag, m, q in (("Second", "second", both[0]), ("", "paint", both[1])) if len(q.tri) > 12]
    def panel(pid, name, key, mat="paint"):
        if key in g and len(g[key].tri):
            for tag, m, q in coats(key, mat):
                part.put(pid, name + tag, m, solid(q, FOLD))
            part.put(pid, name + "Under", "dark", lining(g[key]))
    def simple(pid, name, key, mat="paint"):
        if key in g and len(g[key].tri):
            for tag, m, q in coats(key, mat):
                part.put(pid, name + tag, m, solid(q, 0))
            part.put(BODY, name + "Edge", "dark", merge(edge_only(g[key], FOLD), lining(g[key])))
    simple(BODY, "Shell", "shell")
    simple("15-52-C-roof-panel", "Roof", "roof", o.get("roof_look", "paint"))
    panel("15-50-C-bonnet", "Bonnet", "bonnet", o.get("bonnet_look", "paint"))
    panel("15-54-C-decklid", "Decklid", "decklid", o.get("lid_look", "paint"))
    simple("15-14-C-rear-valance", "Valance", "valance", "trim" if c.dark_tail else "paint")
    simple("65-30-C-front-splitter", "Lip", "lip", carbon)
    for key, word in (("door", "15-40-{s}-door-{word}"), ("rear_door", "15-42-R{s}-rear-door-{word}")):
        if key in g:
            for tag, m, q in coats(key):
                part.sides(word, key + tag, m, halves(q, FOLD))
            inner = [merge(a, inside_out(b)) for a, b in zip(halves(inset(g[key], .017), 0), halves(inset(g[key], .0175), 0))]
            part.sides(word, key + "Inner", "dark", inner)
    part.sides("15-66-{s}-side-skirt-{word}", "Skirt", carbon, halves(g["skirt"], FOLD))
    part.put(BODY, "Underside", "trim", solid(g["underside"], 0))
    for key, word in (("arch_f", "15-68-F{s}-front-arch-trim"), ("arch_r", "15-69-R{s}-rear-arch-trim")):
        if key in g:
            part.sides(word, key, "trim", halves(g[key], FOLD))
    if "stripe" in g:
        part.put(BODY, "Waist", "trim", solid(inset(g["stripe"], .003), 0))
    for k in (k for k in g if k.startswith("side_trim")):
        part.sides("15-80-{s}-side-curve-{word}", k, o.get("side_trim_look", "chrome"), halves(g[k], .004))
    for k in (k for k in g if k.startswith("band")):
        part.put(BODY, k, o.get("band_look", "trim"), solid(g[k], 0))
    if "flap_top" in g:
        left = halves(g["flap_top"], FOLD)[0]  # on the left of the bonnet, as on the car
        part.put("15-73-R-fuel-filler-flap", "Flap", "paint", left)
        part.put("15-50-C-bonnet", "FlapTwin", "paint", halves(g["flap_top"], 0)[1])
    if "flap" in g:
        p, n, t = solid(g["flap"], FOLD, mirror=False)
        skin_ = "second" if two is not None and two(g["flap"]).mean() < 0 else "paint"
        part.put("15-73-R-charging-port-flap" if "15-73-R-charging-port-flap" in ids else "15-73-R-fuel-filler-flap", "Flap", skin_, (p, n, t))
        part.put(BODY, "FlapTwin", skin_, flip((p, n, t[(t < len(g["flap"].p)).all(1)])))
    for key, word in (("handle", "15-70-{s}-door-handle-{word}"), ("handle_rear", "15-71-R{s}-rear-door-handle-{word}")):
        if key in g:
            part.sides(word, key, o.get("handle_look", "trim"), halves(g[key], .006))

    # ── Glass
    frame = o.get("frame_look", "trim")
    part.put("15-20-C-windscreen", "Windscreen", "glass", solid(g["windscreen"], .005))
    part.put("15-20-C-windscreen", "WindscreenFrame", "trim", solid(g["windscreen_frame"], .005))
    for key in ("door_window", "rear_window_side", "quarter_window"):
        if key in g and len(g[key].tri):
            for s, word, a, b in zip("LR", ("15-22-L-side-windows-left", "15-24-R-side-windows-right"), halves(g[key], .004), halves(g[key + "_frame"], .005)):
                part.put(word, key + s, "glass", a)
                part.put(word, key + "Frame" + s, frame, b)
    if "screen" in g and len(g["screen"].tri):
        part.put("15-26-C-rear-window", "RearScreen", o.get("cover_look", "glass"), solid(g["screen"], .005))
        if "screen_frame" in g:
            part.put("15-26-C-rear-window", "RearScreenFrame", "trim", solid(g["screen_frame"], .005))

    # ── Lamps
    c.round_lamp = bool(c.lamp_names) and o.get("lamps", [("", None)])[0][0] == "round"
    for name in c.lamp_names:
        if t_ := len(g[name].tri):
            lamp_unit(part, c, g[name], name, o)
    for k in (k for k in g if k.startswith("lamp_red")):
        pid = "15-62-{s}-tail-lamp-{word}"
        part.put(BODY, k + "Seat", "dark", recess(g[k], .022))
        glass = inset(g[k], .005)
        if o.get("amber_ends"):  # indicators at the outer ends of the lamp band
            ends, glass = split(glass, o["amber_ends"] * HW - glass.x)
            part.sides(pid, k + "Amber", "amber", halves(ends, .012))
        part.sides(pid, k, "tail", halves(glass, .012))
    back = np.concatenate([q.p[(q.n[:, 0] > .35) & (q.d > L - .5)] for k, q in g.items() if k != "underside" and len(q.tri)])

    def face(x, y, r):
        """Distance of the tail's surface behind the nose, around a point seen from behind."""
        near = np.hypot(back[:, 1] - abs(x), back[:, 2] - y) < r
        return float(np.percentile(back[near, 0], 80)) if near.any() else L - .02

    for i, (x, y, r) in enumerate(c.rounds):
        d = face(x * HW, y, r * 1.2) + .008
        pid = "15-62-{s}-tail-lamp-{word}" if i == 0 else "15-63-{s}-tail-lamp-{word}-inner"
        look = np.array([1.0, 0, 0])
        part.sides(pid, f"Round{i}", "tail", pair(drum((d - .05, x * HW, y), look, r, .050)))
        part.sides(pid, f"RoundCentre{i}", "tail" if o.get("round_plain") else "clear", pair(drum((d, x * HW, y), look, r * .42, .006)))
        part.sides(pid, f"RoundRing{i}", "chrome", pair(drum((d - .05, x * HW, y), look, r * 1.07, .044)))

    if "reflector" in g and len(g["reflector"].tri):
        part.put(BODY, "Reflectors", "tail", solid(g["reflector"], .004))
    if "plate" in g and len(g["plate"].tri) and len(g["plate_blank"].tri):
        part.put(BODY, "PlatePocket", "dark", recess(g["plate"], .020))
        q = g["plate_blank"]  # a flat plate across the pocket
        d, x1, y0, y1 = float(q.d.max()) + .004, float(q.x.max()), float(q.h.min()), float(q.h.max())
        part.put(BODY, "PlateBlank", "numberplate", plate([(d, -x1, y0), (d, x1, y0), (d, x1, y1), (d, -x1, y1)], .005))

    # ── Openings
    for k in (k for k in g if k.startswith(("well", "pipe_well")) and len(g[k].tri)):
        part.put(BODY, k, "dark", recess(g[k], .03 if k[0] == "w" else .12))
    for k in (k for k in g if k.startswith("grille")):
        part.put("15-12-C-front-grille", k, "dark", recess(g[k], o.get("grille_deep", .075)))
        if o.get("grille_mesh", True):
            w = mesh_wires(g[k], .022)
            if w is not None:
                part.put("15-12-C-front-grille", k + "Mesh", o.get("mesh_look", "trim") if k == "grille0" else "trim", w)
    if "grille0" in g and o.get("grille_frame"):  # a polished surround, standing a little proud
        edge = rim_of(g["grille0"])
        edge[1:-1] = (edge[:-2] + edge[1:-1] * 2 + edge[2:]) / 4
        part.put("15-12-C-front-grille", "GrilleFrame", o.get("frame_metal", "chrome"), mirrored(tube(edge, o["grille_frame"], 10)))
    if "grille0" in g and o.get("grille_vanes"):  # level bars right across
        q, vanes = g["grille0"], []
        for y in np.linspace(q.h.min(), q.h.max(), o["grille_vanes"] + 2)[1:-1]:
            level = q.p[np.abs(q.h - y) < .012]
            wide = level[:, 1].max() - .004
            vanes.append(tube([(level[np.argmin(np.abs(level[:, 1] - abs(x))), 0] + .008, x, y) for x in np.linspace(-wide, wide, 25)], .0065, 8))
        part.put("15-12-C-front-grille", "GrilleVanes", o.get("frame_metal", "chrome"), merge(*vanes))
    bars = o.get("grille_bars")
    if bars and "grille0" in g:  # upright polished bars, as on the big saloons
        gp, rods = g["grille0"], []
        for x in np.linspace(-gp.x.max() * .95, gp.x.max() * .95, bars):
            near = np.abs(gp.x - abs(x)) < .014
            if near.any():
                q = gp.p[near]
                a, b = q[np.argmin(q[:, 2])], q[np.argmax(q[:, 2])]
                rods.append(tube([(a[0] + .010, x, a[2]), (b[0] + .010, x, b[2])], .0055, 8))
        part.put("15-12-C-front-grille", "GrilleBars", "chrome", merge(*rods))
    for k in (k for k in g if k.startswith("corner")):
        part.sides("15-13-{s}-front-corner-intake-{word}", k, "dark", one_side(g[k], .065))
        if o.get("corner_mesh") and (w := mesh_wires(g[k], .024)) is not None:
            part.put(BODY, k + "Mesh", "trim", w)
    for k in (k for k in g if k.startswith("marker") and len(g[k].tri)):
        part.put(BODY, k + "Seat", "dark", recess(g[k], .016))
        part.put(BODY, k, "amber", solid(inset(g[k], .003), 0))
    for k in (k for k in g if k.startswith("side_slot") and len(g[k].tri)):
        part.put(BODY, k, "dark", merge(*one_side(g[k], .035)))
    for k in (k for k in g if k.startswith("vent")):
        part.sides("15-51-{s}-bonnet-vent-duct-{low}", k, "dark", one_side(g[k], .040))
    for k in (k for k in g if k.startswith("intake") and not k.endswith("floor") and len(g[k].tri)):
        painted, dark = scooped(g[k + "_floor"], g[k], .085)
        part.sides("15-80-{s}-side-intake-{word}", k + "Ramp", o.get("intake_look", "paint"), painted)
        part.sides("15-80-{s}-side-intake-{word}", k, "dark", dark)
    for k in (k for k in g if k.startswith(("tail_panel", "tail_vent"))):
        part.put("15-16-C-rear-lamp-panel" if "panel" in k else BODY, k, "dark", recess(g[k], .050))
        w = mesh_wires(g[k], -.025)
        if w is not None:
            part.put("15-16-C-rear-lamp-panel" if "panel" in k else BODY, k + "Mesh", "trim", w)
    if o.get("splitter", c.type == "mid" and c.dark_tail) and "65-30-C-front-splitter" in ids:
        xs, lip = np.linspace(0, HW * .90, 12), []
        edge = [(float(c.bow(0, x)) * .96 - .022, x) for x in xs]
        for (d0, x0), (d1, x1) in zip(edge[:-1], edge[1:]):
            lip.append(plate([(d0, x0, c.gc + .018), (d0 + .16, x0, c.gc + .018), (d1 + .16, x1, c.gc + .018), (d1, x1, c.gc + .018)], .010))
        part.put("65-30-C-front-splitter", "SplitterBlade", "dark", mirrored(merge(*lip)))
        for s, k in (("L", -1), ("R", 1)):
            d, x = edge[-1]
            part.put(f"65-32-{s}-splitter-endplate-{'left' if k < 0 else 'right'}", f"SplitterEnd{s}", "trim", plate([(d, k * x, c.gc + .012), (d + .20, k * x, c.gc + .012), (d + .20, k * x, c.gc + .070), (d + .05, k * x, c.gc + .060)], .008))
            d, x = edge[5]
            part.put(f"65-34-{s}-splitter-tie-rod-{'left' if k < 0 else 'right'}", f"SplitterRod{s}", "steel", tube([(d + .012, k * x, c.gc + .020), (d + .060, k * x * .96, c.gc + .125)], .005, 10))
    for s, k in (("L", -1), ("R", 1)):  # small fins on the bumper corners
        if f"65-36-{s}-front-canard-{'left' if k < 0 else 'right'}" in ids and o.get("canards"):
            d, y = o["canards"]
            x = float(c.X(d))
            d += float(c.bow(d, x))
            part.put(f"65-36-{s}-front-canard-{'left' if k < 0 else 'right'}", f"Canard{s}", "trim", plate([(d - .10, k * (x - .09), y - .03), (d + .14, k * (x - .03), y + .03), (d + .14, k * (x + .035), y + .035), (d - .04, k * (x + .01), y - .012)], .007))
    under = g["diffuser"]
    part.put("65-20-C-diffuser", "Diffuser", "trim", merge(solid(inset(under, .045), 0), edge_only(under, .045)))
    w, rise = o.get("diffuser", (.66, .20) if c.type == "mid" else (.50, .13))
    for i, x in enumerate(o.get("strakes", (-.45, -.16, .16, .45) if c.type == "mid" else ())):
        fin = slab([(L - .40, c.gc + .035), (L - .06, c.gc + .05), (L - .035, c.gc + rise * .85), (L - .10, c.gc + rise * .9), (L - .36, c.gc + .07)], x * HW, .010, merge)
        fin[0][:, 2] += c.lo(fin[0][:, 0]) - c.gc - .01
        part.put(f"65-22-{'L' if x < 0 else 'R'}-diffuser-strake-{i + 1}", f"Strake{i}", "trim", fin)

    # ── Exhaust tips: share of half width, height, radius
    for i, (x, y, r) in enumerate(o.get("pipes", [] if "15-73-R-charging-port-flap" in ids and c.type != "mid" else [(.30, c.gc + .17, .042)])):
        a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        out = min(face(x * HW, y, r * 1.3) + .022, L) - L
        for s in ((-1, 1) if x else (1,)):
            loop = lambda d, k: [(d + out, s * x * HW + (r + k) * math.cos(q), y + (r + k) * math.sin(q)) for q in a]
            p, n, t = body_surface.sheet([loop(L - .006, -.002), loop(L - .010, -.004), loop(L - .11, -.004)], True)
            hole = cap(np.array(loop(L - .10, -.003)), [1, 0, 0])
            part.put(BODY, f"Pipe{i}{s}", "steel", merge(body_surface.sheet([loop(L - .13, 0), loop(L - .008, 0), loop(L - .006, -.002)], True), (p, -n, t)))
            part.put(BODY, f"PipeHole{i}{s}", "dark", hole)

    # ── Wheel housings, and the wall between the nose and the cabin
    inset_ = max(0, o.get("flare", .012) - .012) * 1.2  # the flank between flared arches lies further in
    part.put(BODY, "Housings", "dark", mirrored(merge(
        wheel_housing(c.axF, c.front["h"], c.archF, max(.56 * HW, c.front["x"] - c.front["w"] / 2 - .03), .45, float(c.X(c.axF)) - .03),
        wheel_housing(c.axR, c.rear["h"], c.archR, max(.56 * HW, c.rear["x"] - c.rear["w"] / 2 - .03), .45, float(c.X(c.axR)) - .03))))
    inner = c.front["x"] - c.front["w"] / 2 - .03 if c.base + .06 < c.axF + c.archF else 9
    wall = [(min(x * .975 - inset_ * 1.4, inner), h - .02) for x, h in c.rows(c.base + .06)]
    loop = np.array([(c.base + .06, x, h) for x, h in wall] + [(c.base + .06, -x, h) for x, h in wall[::-1]])
    part.put(BODY, "Bulkhead", "bulkhead", cap(loop, [-1, 0, 0]))

    if "flare" in o and o["flare"] >= .04:  # the skin closes on a line across the tail: a strip behind it hides the joint
        y, xs = float(c.rows(L, .024)[0][1] + c.rows(L, .024)[-1][1]) / 2, np.linspace(.34 * HW, .655 * HW, 21)
        at = lambda x: L - .0035 + float(c.bow(L, x))
        part.put(BODY, "TailSeam", "paint", mirrored(body_surface.sheet([[(at(x), x, y + e) for x in xs] for e in (.016, -.016)])))

    # ── Mirrors and wipers
    surface = np.concatenate([g[k].p for k in g if k not in ("underside",) and len(g[k].tri)])

    over = lambda d, x: float(c.C(d)) - .006 - .55 * abs(x) ** 2.4 * .25  # the cover's own curve, before its opening was cut

    def lift(d, x):
        """Height of the upper surface, averaged over its nearest points so that parts sit on it smoothly."""
        far = (surface[:, 0] - d) ** 2 + (surface[:, 1] - abs(x)) ** 2
        k = np.argpartition(far, 40)[:40]
        k = k[surface[k, 2] > surface[k, 2].max() - .06]
        w = 1 / (far[k] + 2e-5)
        return float((surface[k, 2] * w).sum() / w.sum())

    md, mh, mx, mw = o.get("mirror") or (lambda m: (m, float(c.K(m)) + .075, float(c.X(m)) + .015, .092))(max(c.base + .36, c.door[0] + .16))
    rows = []
    for dd, w, hh in ((-.085, .030, .016), (-.068, .060, .034), (-.030, .084, .050), (.022, .092, .056), (.050, .090, .055), (.056, .086, .051)):
        t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
        u, v = (np.sign(a) * np.abs(a) ** (2 / 3) for a in (np.cos(t), np.sin(t)))
        k = mw / .092
        rows.append(np.stack([np.full(40, md + dd * k), mx + u * w * k, mh + v * hh * k], 1))
    part.sides("15-64-{s}-exterior-mirror-{word}", "Mirror", "paint", pair(capped(rows, merge)))
    part.sides("15-64-{s}-mirror-glass-{word}", "MirrorGlass", "chrome", pair(cap(np.array([(md + .0575 * mw / .092, y, mh + (z - mh) * .9) for _, y, z in rows[-1]]), [1, 0, 0])))
    foot = mx - mw * 1.4
    part.sides("15-65-{s}-mirror-stalk-{word}", "MirrorArm", "trim", pair(tube([(md - .02, foot, lift(md - .02, foot) - .01), (md - .012, mx - mw * .75, mh - .035), (md, mx - mw * .3, mh - .020)], .011, 12)))
    ws = g["windscreen"].p
    on_glass = lambda d, x: ws[np.argmin((ws[:, 0] - d) ** 2 + (ws[:, 1] - abs(x)) ** 2)] * [1, math.copysign(1, x), 1] + [0, 0, .008]
    for s, x0, x1 in o.get("wipers", (("L", -.02, -.56), ("R", .50, .04))):
        arm = [on_glass(c.base + .03 + k * .07 + .20 * (abs(x) / .7) ** 2.2, x) for k, x in zip(np.linspace(0, 1, 7), np.linspace(x0, x1, 7))]
        part.put(f"15-76-{s}-windscreen-wiper-{'left' if s == 'L' else 'right'}", f"Wiper{s}", "trim", tube(arm, .0055, 8))

    if "louvre" in o:  # slats across an opening in the engine cover: (first, last, count, half width)
        d0, d1, n, w = o["louvre"]
        slats = []
        for d in np.linspace(d0, d1, n):
            for a, b in zip(np.linspace(-w, w, 13)[:-1], np.linspace(-w, w, 13)[1:]):
                slats.append(plate([(d - .009, a, over(d, a) + .001), (d - .009, b, over(d, b) + .001), (d + .010, b, over(d, b) - .010), (d + .010, a, over(d, a) - .010)], .0035))
        part.put("15-54-C-decklid", "Louvre", "trim", merge(*slats))
    extras(part, c, o, lift)
    noses(part, c, o, g, lift, BODY)
    return c, part


VIEWS = next((a[8:].split(",") for a in sys.argv if a.startswith("--views=")), None)
body_surface.SHARED_FOLDS = True
body_mesh.SIZE = (800, 450)
for slug in [a for a in sys.argv[sys.argv.index("--") + 1:] if not a.startswith("--")]:
    c, part = build(slug)
    if "--render" in sys.argv:
        rubber, rim = material("Tyre", (.012, .012, .012), 0, .8), material("Rim", (.30, .30, .29), .9, .35)
        rig = []
        for s in (-1, 1):
            for cd, w in ((c.axF, c.front), (c.axR, c.rear)):
                for radius, width, mat in ((w["r"], w["w"], rubber), (w["r"] - .095, w["w"] + .004, rim)):
                    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=radius, depth=width, location=(s * w["x"], c.nose - cd, w["h"]), rotation=(0, math.pi / 2, 0))
                    bpy.context.active_object.data.materials.append(mat)
                    rig.append(bpy.context.active_object)
        folder = os.path.join(ROOT, "blender", "renders", "fleet", slug)
        os.makedirs(folder, exist_ok=True)
        keep = set(bpy.data.objects)
        k = c.L / 4.4
        bpy.context.scene.eevee.taa_render_samples = 24
        review(folder, (("01_front_34", (-4.0 * k, 6.2 * k, 1.75), (0, .10, .48), 52), ("02_side", (9.5 * k, 0, .95), (0, .03, .52), 62), ("03_rear_34", (-3.9 * k, -5.9 * k, 1.75), (0, -.1, .52), 52)), VIEWS)
        for obj in rig + [x for x in bpy.data.objects if x not in keep]:
            bpy.data.objects.remove(obj)
    publish_parts(os.path.join(ROOT, "blender", "exports", f"body-{slug}.raw.glb"), part.map)
    print(f"[DONE] {slug}")
