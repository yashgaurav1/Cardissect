"""
Small things on a nose that tell one car from another: blades across the intakes, slatted vents, a spine down the
bonnet, lamps set in the grille. Keys are read from a car's entry in fleet_cars.py. All of it is by eye.
"""

import numpy as np

from body_mesh import merge, mirrored, plate, tube
from body_surface import sheet


def across(patch, axis, at, near, out):
    """Points along one line over an opening, from its inner to its outer edge. axis 2: level, at a height; axis 0: seen from above, at a distance behind the nose."""
    q = patch.p[np.abs(patch.p[:, axis] - at) < near]
    if len(q) < 2:
        return None
    a, b = q[:, 1].min(), q[:, 1].max()
    a = -b if a < .02 else a
    xs = np.linspace(a + .003, b - .003, 25)
    line = np.array([q[np.argmin(np.abs(q[:, 1] - abs(x)))] for x in xs])
    line[:, 1], line[:, axis] = xs, at
    other = 2 if axis == 0 else 0
    line[1:-1, other] = (line[:-2, other] + line[1:-1, other] * 2 + line[2:, other]) / 4
    return line + np.array(out)


def noses(part, c, o, g, lift, BODY):
    pair = lambda geo: geo if abs(geo[0][:, 1].min() + geo[0][:, 1].max()) < .01 else mirrored(geo)
    for key, share, look, r in o.get("blades", ()):  # a bar right across an opening: (opening, how high up it, finish, half its thickness)
        q = g[key]
        line = across(q, 2, q.h.min() + np.ptp(q.h) * share, .014, (.012, 0, 0))
        if line is not None:
            part.put(BODY, f"Blade{key}{share}", look, pair(tube(line, r, 10)))
    for key, n, look in o.get("slats_in", ()):  # slats across an opening in the bonnet
        q, bars = g[key], []
        for d in np.linspace(q.d.min(), q.d.max(), n + 2)[1:-1]:
            line = across(q, 0, d, .012, (0, 0, -.003))
            if line is not None:
                bars += [plate([a + [-.013, 0, .002], b + [-.013, 0, .002], b + [.013, 0, -.010], a + [.013, 0, -.010]], .004) for a, b in zip(line[:-1:3], line[3::3])]
        if bars:
            part.put(BODY, f"Slats{key}", look, pair(merge(*bars)))
    if "spine" in o:  # a crease down the middle of the bonnet: (first, last, height, half width)
        d0, d1, tall, half = o["spine"]
        rows = []
        for d in np.linspace(d0, d1, 40):
            k = np.sin(np.pi * (d - d0) / (d1 - d0)) ** .7
            rows.append([(d, x, lift(d, abs(x)) + tall * max(k, 0) * np.exp(-(x / (half * .42)) ** 2) - .0015) for x in np.linspace(-half, half, 17)])
        part.put("15-50-C-bonnet", "Spine", o.get("bonnet_look", "paint"), sheet(rows))
    for x, h, w, tall in o.get("grille_lamps", ()):  # oblong lamps standing in the grille: share of half width, height, half sizes
        q = g["grille0"]
        x *= c.HW
        d = float(q.d[np.argmin(np.hypot(q.x - x, q.h - h))]) + .024
        box = lambda k, e: [(d + e, x - w * k, h - tall * k), (d + e, x + w * k, h - tall * k), (d + e, x + w * k, h + tall * k), (d + e, x - w * k, h + tall * k)]
        part.put(BODY, f"GrilleLampRim{x:.2f}", "trim", mirrored(plate(box(1.10, .004), .014)))
        part.put(BODY, f"GrilleLamp{x:.2f}", "clear", mirrored(plate(box(1, -.004), .010)))
