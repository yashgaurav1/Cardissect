"""Wheels, radiators and tanks that more than one car uses. Sizes come from the car's own part list."""

import math

from f40_chassis import core
from mechanics_kit import PARTS, asm, lathe, placed, ring_of
from mesh_kit import TAU, box, circle, join, loft, move, prism, ring, rod, spin


def clip(v, r):
    """Keeps a spoke's corners inside the rim."""
    q = math.hypot(v[1], v[2])
    return v if q <= r else (v[0], v[1] * r / q, v[2] * r / q)


def build_wheel(tag, word, S, root=.0300, waist=.0085, flare=.0300, hollow=.0045):
    """One-piece cast magnesium wheel: five broad spokes that widen into the rim, held by a single nut. A negative hollow rounds the spokes outwards."""
    pid = f"55-20-{tag}-wheel-rim-{word}"
    x, y, z = PARTS[pid]["pos"]
    x, r, w = abs(x), PARTS[pid]["shape"]["r"], PARTS[pid]["shape"]["w"]
    h = w / 2
    face = h - .030 if tag[0] == "F" else h - .056
    barrel = [(-h, r + .003), (-h, r + .012), (-h + .008, r + .012), (-h + .013, r - .001), (-h + .045, r - .007), (-h + .070, r - .022), (h - .060, r - .022), (h - .040, r - .006), (h - .013, r - .001), (h - .008, r + .012), (h, r + .012), (h, r + .003),
              (h - .008, r - .007), (h - .030, r - .012), (h - .050, r - .028), (-h + .066, r - .028), (-h + .042, r - .013), (-h + .010, r - .008)]
    rim = loft([[(a, q * math.cos(TAU * i / 96), q * math.sin(TAU * i / 96)) for i in range(96)] for a, q in barrel], closed=True)
    rb = r - .024
    spokes = []
    for i in range(5):
        prof = []
        for t in range(13):
            k = t / 12
            q = .034 + (rb - .0005 - .034) * k
            half = root - waist * math.sin(math.pi * min(1, k * 1.35)) + flare * max(0, (k - .55) / .45) ** 1.8
            out = face - .014 * (1 - k) ** 1.6 - .004 * k
            deep, dish, edge = .034 - .012 * k, hollow * math.sin(math.pi * k), .006
            prof.append([(out - edge, q, half), (out - edge * .3, q, half - edge * .4), (out, q, half - edge * 1.4), (out - dish, q, half * .34), (out - dish, q, -half * .34), (out, q, -half + edge * 1.4), (out - edge * .3, q, -half + edge * .4), (out - edge, q, -half), (out - deep, q, -half * .74), (out - deep, q, half * .74)])
        prof = [[clip(v, rb - .0005) for v in row] for row in prof]
        spokes.append(spin(loft(prof), "x", 72 * i))
    hub = lathe([(face - .066, .030), (face - .066, .058), (face - .040, .060), (face - .020, .052), (face - .015, .040), (face - .015, .030)], axis="x", segs=56)
    valve = spin(move(rod((0, 0, 0), "x", -.016, .012, .0034, 12), h - .052, 0, r - .036), "x", 36)
    put = lambda sh: S(move(sh, x, y, z))
    asm(pid, (put(rim), "Alu", {"sharp": 30}), (put(join(*spokes, hub)), "Alu", {"sharp": 30}), (put(ring_of(5, .046, rod((0, 0, 0), "x", face - .018, face - .011, .0060, 16), "x", start=36)), "Steel"), (put(valve), "Coat"))
    flats = prism(circle(.0290, 6), "x", face - .014, face + .016, .003)
    asm(f"55-30-{tag}-centre-lock-nut-{word}", (put(join(lathe([(face - .020, .012), (face - .020, .036), (face - .014, .038), (face - .010, .033), (face - .010, .012)], axis="x", segs=44), flats)), "Coat"),
        (put(join(lathe([(face + .014, 0), (face + .014, .0165), (face + .021, .0145), (face + .022, 0)], axis="x", segs=30), rod((0, 0, 0), "x", face + .010, face + .026, .004, 12))), "Bright"))


def radiator_and_fan(tag, word, s):
    pid = f"60-10-{tag}-radiator-{word}"
    P = lambda sh: placed(pid, sh)
    w, h, d = (PARTS[pid]["shape"][k] for k in "whd")
    tubes, fins = core(w - .070, h - .030, d - .008, 22, 56)
    tanks = [lathe([(-h / 2, 0), (-h / 2, .016), (-h / 2 + .008, .024), (h / 2 - .008, .024), (h / 2, .016), (h / 2, 0)], (e * (w / 2 - .024), 0, 0), "y", 24) for e in (-1, 1)]
    frame = [box((0, v * (h / 2 - .008), 0), (w - .050, .010, d), .002) for v in (-1, 1)]
    necks = [rod((-s * (w / 2 - .024), v * h * .32, .010), "z", 0, .044, .0155, 24) for v in (-1, 1)]
    asm(pid, (P(tubes), "Core"), (P(fins), "Alu"), (P(join(*tanks, *frame, *necks)), "Alu"))

    pid = f"60-20-{tag}-cooling-fan-{word}"
    F = lambda sh: placed(pid, sh)
    shroud = [ring(-.016, .016, .126, .132, segs=64), rod((0, 0, 0), "z", -.004, .026, .034, 32, .003), *[spin(box((.080, 0, .012), (.098, .009, .006), .002), "z", 30 + 120 * i) for i in range(3)]]
    blades = []
    for i in range(8):
        rows = [[(q, v * .5 * math.cos(tw), -v * .5 * math.sin(tw) + u) for v, u in ((-c, -.001), (0, -.0045), (c, -.001), (0, .0005))] for q, c, tw in ((.032, .030, .8), (.074, .038, .62), (.120, .044, .45))]
        blades.append(spin(loft(rows), "z", 45 * i))
    asm(pid, (F(join(*shroud)), "Polymer"), (F(join(*blades)), "Coat"))


def expansion_tank():
    e = PARTS["60-40-C-expansion-tank"]["pos"]
    asm("60-40-C-expansion-tank", (lathe([(-.090, 0), (-.090, .038), (-.074, .052), (.074, .052), (.090, .038), (.090, 0)], e, "z", 40), "Alu"), (join(lathe([(.046, 0), (.046, .020), (.052, .026), (.068, .026), (.070, .020), (.070, 0)], e, "y", 28), rod((e[0], e[1] - .050, e[2]), "y", -.030, .004, .011, 20)), "Coat"))
