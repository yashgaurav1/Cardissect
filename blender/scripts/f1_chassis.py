"""The McLaren F1 around its engine: corners, steering, cooling, fuel and the carbon tub.

Disc and tyre sizes come from the car's record. The tub with its shoulder beams, the front subframe, the two nose radiators and the
missing brake servo follow McLaren's 1992 press release. The layout between them is drawn by eye, not McLaren CAD.
"""

import math

from f1_gearbox import build_gearbox
from f40_chassis import build_battery, build_corners, build_steering, core, tube
from mechanics_kit import PARTS, SIDES, asm, lathe, placed, ring_of, side
from mesh_kit import TAU, beam, bolt, box, circle, hull, join, loft, move, pipe, prism, ring, rod, rrect, spin


def clip(v, r):
    """Keeps a spoke's corners inside the rim."""
    q = math.hypot(v[1], v[2])
    return v if q <= r else (v[0], v[1] * r / q, v[2] * r / q)


def build_wheel(tag, word, S):
    """One-piece cast magnesium wheel: five broad spokes that widen into the rim, held by a single nut."""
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
            half = .0300 - .0085 * math.sin(math.pi * min(1, k * 1.35)) + .0300 * max(0, (k - .55) / .45) ** 1.8
            out = face - .014 * (1 - k) ** 1.6 - .004 * k
            deep, dish, edge = .034 - .012 * k, .0045 * math.sin(math.pi * k), .006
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


def build_suspension_frames():
    zf = PARTS["40-10-FL-upright-front-left"]["pos"][2]
    bits, bushes = [], []
    for _, word, s in SIDES:
        side_ = []
        lo = [(.276, .192, zf + d * .2) for d in (-1, 1)]
        hi = [(.356, .462, zf + d * .15) for d in (-1, 1)]
        top = PARTS[f"40-34-F{word[0].upper()}-strut-top-mount-front-{word}"]["pos"]
        peak = (abs(top[0]) - .012, top[1] - .010, top[2])
        side_ += [beam([lo[0], lo[1]], .040, .034, .008, 2), beam([hi[0], hi[1]], .034, .030, .008, 2)]
        side_ += [tube(lo[i], hi[i], .0140) for i in (0, 1)] + [tube(lo[0], hi[1], .0105), tube(hi[0], (peak[0], peak[1] - .008, peak[2] - .03), .0125), tube(hi[1], (peak[0], peak[1] - .008, peak[2] + .03), .0125)]
        side_ += [move(spin(ring(-.008, .004, .030, .060, axis="y", segs=40), "z", -17), *peak)]
        bits += [side(q, s) for q in side_]
        bushes += [side(rod((.262, .214, zf + d * .225), "y", -.030, .030, .020, 24, .002), s) for d in (-1, 1)]
    bits += [beam([(-.276, .188, zf + d * .2), (0, .176, zf + d * .2), (.276, .188, zf + d * .2)], .046, .026, .008, 14, across=(0, 0, 1)) for d in (-1, 1)]
    bits += [tube((-.276, .190, zf - .2), (.276, .190, zf + .2), .0110), tube((.276, .190, zf - .2), (-.276, .190, zf + .2), .0110)]
    asm("10-42-C-front-subframe", (join(*bits), "Alu"), (join(*bushes), "Rubber"))

    zr = PARTS["40-10-RL-upright-rear-left"]["pos"][2]
    for tag, word, s in SIDES:
        low = [(.272, .228, zr + d * .2) for d in (-1, 1)]
        up = [(.352, .498, zr + d * .15) for d in (-1, 1)]
        top = PARTS[f"40-34-R{tag}-strut-top-mount-rear-{word}"]["pos"]
        peak = (abs(top[0]) - .012, top[1] - .010, top[2])
        spread = [(peak[0] - .020, peak[1] - .008, peak[2] + d * .052) for d in (-1, 1)]
        frame = [move(spin(ring(-.008, .004, .030, .060, axis="y", segs=40), "z", -17), *peak)]
        frame += [pipe([(.120, .452, 1.540), (.140, .560, 1.535), (.215, .655, 1.500), spread[1]], .0150, 20, 24), pipe([(.120, .475, 1.390), (.130, .580, 1.385), (.215, .655, 1.385), spread[0]], .0150, 20, 24), tube((.205, .648, 1.500), (.205, .648, 1.385), .0110)]
        frame += [tube(spread[i], up[i], .0110) for i in (0, 1)] + [tube(up[0], up[1], .0120)]
        frame += [tube(low[1], (.160, .262, 1.530), .0140), tube(low[1], (.160, .225, 1.440), .0110), tube(low[0], (.105, .190, 1.190), .0140), tube(low[0], (.118, .270, 1.225), .0110)]
        feet = [box((.120, y_, z_), (.050, .016, .050), .004) for y_, z_ in ((.456, 1.540), (.478, 1.390))]
        asm(f"10-52-{tag}-rear-suspension-carrier-{word}", (side(join(*frame), s), "Magnesium"), (side(join(*feet, *[bolt((.120 + u * .017, y_ + .008, z_ + v * .017), "y", .0042, .006) for y_, z_ in ((.456, 1.540), (.478, 1.390)) for u in (-1, 1) for v in (-1, 1)]), s), "Steel"))


def build_cooling():
    for tag, word, s in SIDES:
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

        neck = placed(f"60-10-{tag}-radiator-{word}", ([(-s * (w / 2 - .024), -s * h * .32, .050)], []))[0][0]
        pump = PARTS[f"20-64-{tag}-water-pump-{word}-bank"]["pos"]
        z0 = pump[2]
        end = (pump[0] + s * .062, pump[1] - .050, z0 + .018)
        run = [neck, (neck[0] - s * .030, neck[1] - .030, neck[2] + .070), (s * .245, .255, -1.60), (s * .225, .165, -1.30), (s * .225, .196, -.95), (s * .225, .196, .20), (s * .225, .205, z0 - .30), (s * .205, .225, z0 - .10), end]
        asm(f"60-30-{tag}-coolant-pipe-{word}", (pipe(run, .0160, 18, 90), "Alu"), (join(pipe(run[:2], .0190, 18, 10), pipe(run[-2:], .0190, 18, 10)), "Rubber"))
    e = PARTS["60-40-C-expansion-tank"]["pos"]
    asm("60-40-C-expansion-tank", (lathe([(-.090, 0), (-.090, .038), (-.074, .052), (.074, .052), (.090, .038), (.090, 0)], e, "z", 40), "Alu"), (join(lathe([(.046, 0), (.046, .020), (.052, .026), (.068, .026), (.070, .020), (.070, 0)], e, "y", 28), rod((e[0], e[1] - .050, e[2]), "y", -.030, .004, .011, 20)), "Coat"))


def build_fuel():
    x, y, z = PARTS["70-10-C-fuel-tank"]["pos"]
    w, h, d = (PARTS["70-10-C-fuel-tank"]["shape"][k] for k in "whd")
    # A rubber cell shaped to the space behind the seats: wide at the shoulders, cut in below for the engine's front legs
    half = [(.215, -h / 2), (.235, -h / 2 + .020), (.245, -h / 2 + .090), (w / 2 - .020, -h / 2 + .150), (w / 2, -h / 2 + .180), (w / 2, h / 2 - .060), (w / 2 - .050, h / 2 - .010), (w / 2 - .090, h / 2)]
    cell = prism(half + [(-u, v) for u, v in half[::-1]], "z", -d / 2, d / 2, .018)
    straps = [move(loft([[(u + e, v, q) for v, q in rrect(h - .002 if abs(u) < .2 else .222, d + .006, .012, n=4)] for e in (-.013, .013)]), 0, 0 if abs(u) < .2 else .084, 0) for u in (-.30, -.12, .12, .30)]
    plate = join(lathe([(h / 2 - .002, 0), (h / 2 - .002, .066), (h / 2 + .006, .066), (h / 2 + .006, 0)], (.2, 0, 0), "y", 44), ring_of(12, .057, bolt((0, 0, 0), "y", .0034, .005), "y", (.2, h / 2 + .006, 0)))
    asm("70-10-C-fuel-tank", (move(cell, x, y, z), "Kevlar"), (move(join(*straps, plate), x, y, z), "Steel"))
    p = PARTS["70-20-C-fuel-pump"]["pos"]
    asm("70-20-C-fuel-pump", (join(*[lathe([(-.012, 0), (-.012, .022), (.046, .022), (.052, .016), (.052, 0)], (p[0] + e, p[1], p[2]), "y", 28) for e in (-.026, .026)]), "Alu"), (join(*[rod((p[0] + e, p[1], p[2]), "y", .050, .066, .0068, 6) for e in (-.026, .026)], *[ring(.006, .016, .0215, .0250, (p[0] + e, p[1], p[2]), "y", 28) for e in (-.026, .026)]), "Steel"))
    for tag, word, s in SIDES:
        rail = PARTS[f"70-42-{tag}-fuel-rail-{word}-bank"]["pos"]
        z_end = PARTS["20-24-C-crankshaft-pulley"]["pos"][2] + .075
        e = p[0] + s * .026
        asm(f"70-40-{tag}-fuel-line-{word}", (pipe([(e, p[1] + .062, p[2]), (e - .010, p[1] + .078, p[2] + .030), (rail[0] + .06, p[1] + .030, z_end - .060), (rail[0], rail[1] + .010, z_end - .030), (rail[0], rail[1], z_end - .004)], .0058, 12, 40), "Steel"))
    f = PARTS["70-30-R-filler-neck"]["pos"]
    asm("70-30-R-filler-neck", (pipe([(.335, .672, z), (.350, .722, f[2]), (.420, .756, f[2]), (.560, .768, f[2]), (.735, .786, f[2])], .0240, 24, 24), "Rubber"), (join(pipe([(.720, .7845, f[2]), (.775, .790, f[2])], [.032, .032], 28, 4), ring(-.004, .006, .024, .040, (.335, .674, z), "y", 32)), "Alu"))


def build_tub():
    """Carbon tub: floor with two deep beams, hollow sills, bulkheads, roof pillars, front legs and the two beams that hold the engine."""
    zb, zc = PARTS["10-60-C-front-bulkhead"]["pos"][2], PARTS["10-62-C-rear-bulkhead"]["pos"][2]
    f = PARTS["10-10-C-floor-pan"]
    x, y, z = f["pos"]
    w, d = f["shape"]["w"], f["shape"]["d"]
    beams = [move(prism([(-.052, 0), (.052, 0), (.036, .070), (-.036, .070)], "z", -d / 2, d / 2, .006), s * .165, y + .010, z) for s in (-1, 1)]
    ribs = [box((s * .46, y + .018, z + v * d), (.36, .022, .034), .006) for s in (-1, 1) for v in (-.34, 0, .34)]
    bolts = [bolt((s * .165, y + .080, z + v * d), "y", .0060, .007) for s in (-1, 1) for v in (-.40, -.22, .22, .40)]
    asm("10-10-C-floor-pan", (box((x, y, z), (w + .090, .026, d), .009), "Carbon"), (join(*beams, *ribs), "Carbon"), (join(*bolts), "Steel"))
    for tag, word, s in SIDES:
        p = PARTS[f"10-20-{tag}-sill-{word}"]
        sx, sy, sz = p["pos"]
        sd = p["shape"]["d"]
        sect = [(-.080, -.095), (.048, -.095), (.068, -.070), (.068, .050), (.036, .105), (-.030, .125), (-.080, .100)]
        inner = [(-.066, -.081), (.042, -.081), (.054, -.066), (.054, .044), (.029, .092), (-.029, .110), (-.066, .090)]
        cut = prism(inner, "z", -sd, sd)
        ribs = [move(prism(inner, "z", q - .004, q + .004), 0, 0, 0) for q in (-sd * .48, -sd * .2, sd * .2, sd * .48)]
        R = lambda sh: side(move(sh, abs(sx) - .010, sy, sz), s)
        asm(f"10-20-{tag}-sill-{word}", (R(prism(sect, "z", -sd / 2, sd / 2, .004)), "Carbon", {"cut": [R(cut)]}), (R(join(*ribs)), "Alu"))
        a = PARTS[f"10-30-{tag}-a-pillar-{word}"]
        pts = [(abs(q[0]) + a["pos"][0] * s - .030, q[1] + a["pos"][1] - .012, q[2] + a["pos"][2]) for q in a["shape"]["pts"]]
        oval = lambda w_, h_: [(w_ / 2 * math.cos(TAU * i / 20), h_ / 2 * math.sin(TAU * i / 20)) for i in range(20)]
        asm(f"10-30-{tag}-a-pillar-{word}", (side(join(beam(pts, [.060, .040, .044, .070], [.046, .034, .036, .050], count=48, section=oval), *[box((q[0], q[1], q[2]), (.070, .040, .090), .010) for q in (pts[0], pts[-1])],
            *[beam([(q[0], sy + .090, q[2]), (q[0], q[1], q[2])], [.085, .060], [.110, .080], .014, 2, across=(1, 0, 0)) for q in (pts[0], pts[-1])]), s), "Carbon"))
        leg = [(.330, .400, zb + .010), (.300, .395, -1.20), (.290, .385, -1.60), (.280, .380, -1.78)]
        crush = [[(.280 + u, .380 + v, q) for u, v in rrect(.074 * k, .104 * k, .016, n=4)] for q, k in ((-1.775, 1.10), (-1.785, 1.10), (-1.790, 1), (-1.860, .90), (-1.930, .76), (-1.960, .70))]
        asm(f"10-40-{tag}-front-rail-{word}", (side(beam(leg, [.100, .084, .078, .078], [.150, .126, .112, .108], .016, 24), s), "Carbon"), (side(loft(crush[::-1]), s), "Kevlar"), (side(join(box((.332, .400, zb - .002), (.130, .180, .012), .004), *[bolt((.332 + u * .052, .400 + v * .076, zb - .008), "z", .0055, .007, -1) for u in (-1, 1) for v in (-1, 1)]), s), "Alu"))
        arm = [(.470, .600, zc + .012), (.440, .650, .55), (.395, .672, .90), (.352, .662, 1.215)]
        asm(f"10-50-{tag}-rear-rail-{word}", (side(beam(arm, [.110, .070, .058, .046], [.130, .096, .080, .060], .014, 34), s), "Carbon"), (side(join(box((.470, .598, zc + .014), (.140, .170, .012), .004), *[bolt((.470 + u * .056, .598 + v * .070, zc + .020), "z", .0055, .007) for u in (-1, 1) for v in (-1, 1)], box((.352, .662, 1.222), (.050, .064, .016), .004)), s), "Alu"))
    for pid, front in (("10-60-C-front-bulkhead", 1), ("10-62-C-rear-bulkhead", 0)):
        p = PARTS[pid]
        x, y, z = p["pos"]
        w, h = p["shape"]["w"], p["shape"]["h"]
        plate = move(prism([(-w / 2, -h / 2 + .04), (-w / 2 + .05, -h / 2), (w / 2 - .05, -h / 2), (w / 2, -h / 2 + .04), (w / 2, h / 2 - .05), (w / 2 - .06, h / 2), (-w / 2 + .06, h / 2), (-w / 2, h / 2 - .05)], "z", -.011, .011, .003), x, y, z)
        panels = [move(prism(rrect(pw, ph, .030), "z", -.016, .016, .003), cx, y + cy, z) for cx, cy, pw, ph in ((-.54, 0, .28, .30), (.54, 0, .28, .30), (0, .05, .46, .26))]
        bosses = [rod((u, y + v, z), "z", -.020, .020, .014, 20, .002) for u in (-.36, .36) for v in (-.17, .17)]
        asm(pid, (plate, "Carbon"), (join(*panels), "Kevlar" if front else "Carbon"), (join(*bosses), "Alu"))
    asm("10-70-C-front-bumper-beam", (beam([(-.44, .385, -1.955), (-.28, .380, -1.985), (0, .378, -2.000), (.28, .380, -1.985), (.44, .385, -1.955)], .034, .080, .012, 24, across=(0, 0, 1)), "Carbon"), (join(*[box((s * .28, .380, -1.966), (.070, .070, .010), .003) for s in (-1, 1)]), "Alu"))
    asm("10-72-C-rear-bumper-beam", (beam([(-.62, .470, 1.975), (-.35, .462, 2.010), (0, .460, 2.020), (.35, .462, 2.010), (.62, .470, 1.975)], .026, .060, .010, 24, across=(0, 0, 1)), "Carbon"), (join(*[box((s * .25, .462, 1.995), (.050, .050, .026), .004) for s in (-1, 1)]), "Steel"))


def build_lamps():
    """The units behind the body's own lamp glass: two projectors each side in front, two round lamps each side at the back."""
    for tag, word, s in SIDES:
        x, y, z = PARTS[f"75-40-{tag}-headlight-{word}"]["pos"]
        x = abs(x)
        at = [(x + d * .0385, y, z + (d + 1) * .006) for d in (-1, 1)]
        pods = [lathe([(-.030, .034), (-.030, .0365), (-.022, .0365), (.020, .030), (.044, .016), (.060, .015), (.060, 0), (.040, 0), (.016, .026)], c, "z", 40) for c in at]
        lens = [lathe([(-.034, 0), (-.030, .020), (-.022, .0335), (-.018, .0335), (-.020, 0)], c, "z", 40) for c in at]
        asm(f"75-40-{tag}-headlight-{word}", (side(join(*pods), s), "Bright"), (side(join(*lens), s), "Glow"), (side(join(box((x, y - .002, z + .024), (.150, .044, .010), .004), box((x - .050, y - .036, z + .024), (.022, .050, .010), .003)), s), "Coat"))
        x, y, z = PARTS[f"75-42-{tag}-tail-light-{word}"]["pos"]
        x = abs(x)
        at = [(x - .088, y, z + .030), (x + .088, y, z - .008)]
        cups = [lathe([(-.050, 0), (-.050, .032), (-.030, .050), (.016, .066), (.020, .066), (.020, 0)], c, "z", 44) for c in at]
        red = [lathe([(.018, 0), (.018, .063), (.025, .060), (.030, 0)], c, "z", 44) for c in at]
        asm(f"75-42-{tag}-tail-light-{word}", (side(join(*cups, box((x, y, z - .012), (.110, .030, .010), .003)), s), "Polymer"), (side(join(*red), s), "Lamp"))


def build_chassis():
    build_gearbox()
    build_corners(build_wheel, drilled=False)
    build_steering(pinion=0)
    for step in (build_suspension_frames, build_cooling, build_fuel, build_tub, build_battery, build_lamps):
        step()
