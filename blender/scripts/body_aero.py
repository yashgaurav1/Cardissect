"""911 GT3 RS aero parts in (d, x, h) metres: wing, splitter, diffuser, intakes and exhaust tips.

Drawn by eye to sit on the body surface. The wing tops out at the car's published 1,322 mm height.
"""

import math

import numpy as np

from body_surface import capped, inset, polygon, sheet, smooth_path, solid, split, sweep

SIDE = np.array([0, 1.0, 0])
TOP = 1.322


def aerofoil(d0, h0, chord, thick, pitch, n=22):
    """Closed section (d, h), leading edge at d0. Lift points down: the belly faces the road."""
    s = (1 - np.cos(np.linspace(0, math.pi, n))) / 2
    t = thick * 2.6 * (0.2969 * np.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1000 * s ** 4) / 0.52
    camber = -0.055 * chord * 4 * s * (1 - s)
    up = np.stack([s * chord, camber + t / 2], 1)
    lo = np.stack([s * chord, camber - t / 2], 1)[1:-1][::-1]
    loop = np.concatenate([up, lo])
    c, e = math.cos(pitch), math.sin(pitch)
    return np.stack([d0 + loop[:, 0] * c - loop[:, 1] * e, h0 + loop[:, 0] * e + loop[:, 1] * c], 1)


def span(section, half, merge, rows=9):
    return capped([[(d, x, h) for d, h in section] for x in np.linspace(-half, half, rows)], merge)


def slab(outline, x, thickness, merge, n=72):
    """Upright plate from a (d, h) outline, with softened corners."""
    pts = np.asarray(outline, float)
    k = len(pts)
    loop = smooth_path(np.concatenate([pts[-3:], pts, pts[:4]]), (k + 6) * 12 + 1)[36:36 + k * 12]
    mid = loop.mean(0)
    rows = []
    for dx, shrink in ((-.5, .002), (-.32, 0), (.32, 0), (.5, .002)):
        r = loop - mid
        r = r * (1 - shrink / np.linalg.norm(r, axis=1, keepdims=True))
        rows.append([(mid[0] + a, x + dx * thickness, mid[1] + b) for a, b in r])
    return capped(rows, merge)


def build_aero(add, merge, tube, panels):
    # Rear wing: main blade, endplates, and the moving flap above its trailing edge
    blade = aerofoil(4.140, 1.238, 0.300, 0.030, 0.075)
    add("AeroWingBlade", "carbon", span(blade, .872, merge))
    flap = aerofoil(4.408, 1.279, 0.150, 0.015, 0.16)
    add("AeroWingFlap", "carbon", span(flap, .868, merge))
    plate2d = [(4.105, 1.150), (4.095, 1.215), (4.135, 1.285), (4.260, 1.318), (4.420, TOP), (4.550, TOP), (4.566, 1.300), (4.556, 1.190), (4.500, 1.125), (4.300, 1.118)]
    add("AeroWingEndplates", "carbon", merge(*[slab(plate2d, s * .880, 0.010, merge) for s in (-1, 1)]))

    # Swan-neck struts rise from the engine lid, pass over the leading edge and hold the blade from above
    for tag, s in (("L", -1), ("R", 1)):
        x = s * .330
        neck = [(3.900, x, .885), (3.915, x, .985), (3.950, x, 1.105), (4.020, x, 1.225), (4.110, x, 1.296), (4.205, x, 1.300), (4.270, x, 1.262)]
        add(f"AeroWingStrut{tag}", "alloy", merge(
            sweep(neck, SIDE, .0075, [.040, .034, .028, .024, .022, .022, .030], merge, 44),
            sweep([(3.835, x, .936), (3.975, x, .922)], SIDE, .022, .007, merge, 6)))
    add("AeroWingActuator", "alloy", merge(tube([(4.300, 0, 1.270), (4.400, 0, 1.290)], .010, 18), tube([(4.395, 0, 1.289), (4.448, 0, 1.296)], .005, 12)))

    # Front splitter: one flat blade that follows the nose in plan and lifts at its outer ends
    rows = []
    for x in np.linspace(-.905, .905, 73):
        a = abs(x)
        lead = .020 + .30 * (a / .95) ** 2.4 + .16 * max(0, (a - .80) / .105) ** 3
        h = .104 + .030 * max(0, (a - .62) / .285) ** 2
        rows.append([(.640, x, h - .007), (lead + .030, x, h - .007), (lead + .006, x, h - .005), (lead, x, h), (lead + .006, x, h + .005), (lead + .030, x, h + .007), (.640, x, h + .007)])
    add("AeroSplitter", "carbon", capped(rows, merge))
    for tag, s in (("L", -1), ("R", 1)):
        add(f"AeroFrontFlap{tag}", "carbon", sweep([(.690, s * .46, .100), (.690, s * .24, .100)], [1, 0, .22], .045, .004, merge, 4))

    # Rear diffuser: a rising floor with four strakes, tucked under the valance
    def ramp(d):
        return .118 + .132 * max(0.0, (d - 3.86) / .60) ** 1.4

    ds = np.linspace(3.86, 4.455, 20)
    xs = np.linspace(-.52, .52, 25)
    top, low = ([[(d, x, ramp(d) + k) for x in xs] for d in ds] for k in (.004, -.004))
    up, down = sheet(top), sheet(low)
    face = lambda g, s: (g[0], g[1] * s * np.sign(g[1][:, 2:3]), g[2])
    strakes = [slab([(4.00, ramp(4.00)), (4.22, ramp(4.22)), (4.445, ramp(4.445)), (4.452, ramp(4.452) - .03), (4.446, ramp(4.446) - .062), (4.24, ramp(4.24) - .045), (4.06, ramp(4.06) - .012)], x, .008, merge) for x in (-.43, -.16, .16, .43)]
    edge = sweep([(4.455, -.52, ramp(4.455)), (4.455, .52, ramp(4.455))], [1, 0, 0], .006, .006, merge, 4)
    # Roof fins: thin blades that follow the roof, keeping hot radiator air away from the engine intakes
    for tag, s in (("L", -1), ("R", 1)):
        z, roof = np.linspace(-.03, .41, 30), lambda q: np.interp(q, [-.05, 0, .15, .30, .41], [1.2545, 1.2560, 1.2460, 1.2285, 1.2000])
        rise = .040 * np.sin(np.clip((z + .03) / .44, 0, 1) * math.pi * .62 + .02) ** .8
        rows = [[(q + 2.495, s * .32 + w * (1 - .6 * k), roof(q) - .006 + (u + .006) * k) for w, k in ((-.0028, 0), (-.0028, .9), (-.001, 1), (.001, 1), (.0028, .9), (.0028, 0))] for q, u in zip(z, rise)]
        add(f"AeroRoofFin{tag}", "carbon", capped(rows, merge))

    add("AeroDiffuser", "carbon", merge(face(up, 1), face(down, -1), edge, *strakes))

    # Carbon frames around the intakes ahead of the rear wheels
    intake = panels["side_intake"]
    ring = polygon(intake.d, intake.h, [(2.908, .650), (2.980, .672), (3.046, .846), (2.970, .838)], 0.014)
    _, frame = split(intake, ring)
    p, n, t = solid(inset(frame, -.004), 0.030, mirror=False)
    f = np.array([1, -1, 1])
    add("AeroIntakeL", "carbon", (p * f, n * f, t[:, ::-1]))
    add("AeroIntakeR", "carbon", (p, n, t))

    # Twin tailpipes inside the valance opening
    tips = []
    for s in (-1, 1):
        c = s * .064
        ring_at = lambda d, r: [(d, c + r * math.cos(a), .345 + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
        outer = sheet([ring_at(d, r) for d, r in ((4.440, .046), (4.555, .046), (4.566, .0455), (4.570, .043))], True)
        p, n, t = sheet([ring_at(d, r) for d, r in ((4.570, .043), (4.566, .0405), (4.555, .040), (4.440, .040))], True)
        tips += [outer, (p, -np.abs(n) * np.sign(p - [0, c, .345]) * [0, 1, 1] + [1e-4, 0, 0], t)]
    add("AeroTailpipes", "titanium", merge(*tips))
    add("AeroTailpipeBores", "dark", merge(*[((np.array([(4.47, s * .064, .345)] + [(4.47, s * .064 + .0405 * math.cos(a), .345 + .0405 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)])),
                                             np.repeat([[1.0, 0, 0]], 33, 0), np.array([[0, i + 1, (i + 1) % 32 + 1] for i in range(32)])) for s in (-1, 1)]))
