"""The Porsche 959 ahead of its engine: gearbox with the rear differential inside, the drive to the front wheels, and the exhaust.

Gear ratios and final drive come from the car's record. Motorsport.com places the wet multi-plate clutch that shares the drive up by
the front differential. The order of the gears, the number of plates and every casting are drawn by eye, not Porsche CAD.
"""

import math

from f40_chassis import tube
from mechanics_kit import PARTS, SIDES, SPEC, along, asm, lathe, ring_of, side
from mesh_kit import TAU, bolt, box, gear, join, loft, move, pipe, prism, ring, rod, rrect, spin

INPUT = PARTS["30-14-C-gearbox-input-shaft"]["pos"][1]
PINION = PARTS["30-16-C-pinion-shaft"]["pos"][1]
REAR = PARTS["30-40-RL-rear-differential"]["pos"]
FRONT = PARTS["30-40-FL-front-differential"]["pos"]
BELL = PARTS["20-22-C-flywheel"]["pos"][2] + .010
NOSE = .480  # front end of the gearbox
PSK = PARTS["30-36-C-psk-clutch-casing"]["pos"]
FINAL = (8, 33)  # whole teeth nearest the record's final drive


def meshed(t1, t2, top, bottom, z, width, bores, helix=.35):
    """Two gears on shafts along the car, one above the other, turned so the teeth interlock."""
    d = top - bottom
    r1 = d * t1 / (t1 + t2)
    put = lambda shape, y: ([(q, y - p, z + a) for p, q, a in shape[0]], shape[1])
    return put(gear(t1, r1, width, bores[0], helix=helix, web=False), top), put(gear(t2, d - r1, width, bores[1], helix=-helix, phase=0 if t2 % 2 else .5), bottom)


def teeth_for(ratio, total):
    t1 = round(total / (1 + ratio))
    return t1, round(t1 * ratio)


def bevel(c, towards, big, small):
    """Ring gear round c and the pinion that drives it from ahead (-1) or behind (1): bodies, then teeth."""
    x, y, z = c
    ring_ = lathe([(-small - .026, big * .64), (-small - .026, big * 1.01), (-small - .008, big * 1.06), (-small + .001, big * 1.02), (-small * .66, big * .68), (-small * .66, big * .64)], c, "x", 72)
    lean = math.degrees(math.atan2(small, big))
    teeth = ring_of(FINAL[1], big * .86, spin(box((-small * .82, 0, 0), (.0075, big * .34, big * .062), .0010), "z", -lean), "x", c)
    pz = lambda t: z + towards * t
    prof = [(pz(big * 1.06), .012), (pz(big * 1.06), small * .96), (pz(big), small * .90), (pz(big * .70), small * .62), (pz(big * .70), 0)]
    head = lathe(prof if towards < 0 else prof[::-1], (x, y, 0), segs=36)
    cut = ring_of(FINAL[0], small * .86, spin(box((0, 0, 0), (small * .30, small * .30, big * .33), .0012), "y", towards * lean), c=(x, y, pz(big * .87)))
    return ring_, teeth, head, cut


def build_case():
    rows = []
    for z, w, h, r, y in ((NOSE, .090, .090, .044, PINION), (NOSE + .010, .100, .105, .046, PINION + .003), (NOSE + .018, .160, .205, .045, .322), (NOSE + .030, .172, .222, .050, .325), (.985, .190, .240, .052, .325),
                          (1.015, .226, .262, .070, .320), (1.050, .242, .276, .078, .318), (1.215, .246, .280, .084, .320), (1.258, .284, .290, .138, .354), (1.292, .304, .304, .151, INPUT), (BELL, .304, .304, .151, INPUT)):
        rows.append([(a, y + b, z) for a, b in rrect(w, h, r, n=8)])
    hoop = lambda z, w, h, r, y, t: move(prism(rrect(w, h, r, n=6), "z", -t, t, .0015), 0, y, z)
    ribs = [hoop(z, .180 + .012 * k, .230 + .008 * k, .05, .325, .003) for k, z in ((.1, .56), (.3, .68), (.5, .80), (.7, .92))]
    joint = [hoop(1.000, .222, .264, .066, .324, .006), hoop(NOSE + .034, .186, .236, .054, .325, .005), hoop(BELL - .005, .322, .322, .160, INPUT, .005)]
    collars = [ring(d * .136 - .018, d * .136 + .018, .046, .074, REAR, "x", 44, .002) for d in (-1, 1)]
    fins = [side(box((.123, REAR[1] + q, REAR[2] + e), (.014, .005, .050), .0015), s) for s in (-1, 1) for q in (-.085, -.060, .085, .060) for e in (-.062, .062)]
    turret = [loft([[(a, y, .640 + b) for a, b in rrect(w, d, .012, n=4)][::-1] for y, w, d in ((.428, .090, .150), (.452, .084, .140), (.460, .070, .120))])]
    studs = [bolt((d * .154, REAR[1] + .064 * math.cos(a), REAR[2] + .064 * math.sin(a)), "x", .0046, .006, d) for d in (-1, 1) for a in [TAU * i / 8 for i in range(8)]]
    studs += [bolt((u * .104, .324 + v, .994), "z", .0046, .007, -1) for u in (-1, 1) for v in (-.095, -.045, .045, .095)] + [bolt((u * .086, .325 + v, NOSE + .029), "z", .0044, .006, -1) for u in (-1, 1) for v in (-.080, 0, .080)]
    studs += [bolt((.153 * math.cos(a), INPUT + .153 * math.sin(a), BELL - .010), "z", .0050, .007, -1) for a in [TAU * (i + .5) / 10 for i in range(10)]]
    plugs = [rod((.097, .300, .76), "x", -.006, .010, .012, 6), rod((.03, .206, .76), "y", -.008, .006, .012, 6)]
    asm("30-10-C-manual-gearbox", (loft(rows), "Magnesium"), (join(*ribs, *joint, *collars, *fins, *turret), "Magnesium"), (join(*studs, *plugs, rod((0, .460, .600), "y", -.002, .022, .011, 24), box((.018, .484, .600), (.054, .008, .016), .003)), "Steel"))


def build_gears():
    c = PARTS["30-12-C-clutch-pack"]["pos"]
    cover = lathe([(-.030, .044), (-.030, .096), (-.018, .1100), (.018, .1100), (.018, .1140), (.022, .1140), (.022, .1060), (-.014, .1050), (-.024, .092), (-.024, .044)], c, segs=56)
    fingers = ring_of(18, .058, box((0, 0, -.0275), (.050, .007, .0024), .001), c=c)
    asm("30-12-C-clutch-pack", (cover, "Iron"), (ring(.002, .0095, .066, .104, c, segs=56), "Heat"), (join(ring(-.012, .0005, .068, .1035, c, segs=56), fingers, ring(-.046, -.026, .0155, .030, c, segs=32), ring_of(9, .109, bolt((0, 0, -.018), "z", .0040, .005, -1), c=c)), "Steel"))

    bearing = lambda y, z, r0, r1: ring(z - .008, z + .008, r0, r1, (0, y, 0), segs=36)
    spline = move(gear(20, .0142, .045, .0085, web=False), 0, INPUT, c[2])
    asm("30-14-C-gearbox-input-shaft", (rod((0, INPUT, 0), "z", .600, c[2] + .040, .0128, 30), "Bright"), (join(spline, bearing(INPUT, .992, .0128, .030), bearing(INPUT, .612, .0128, .028), bearing(INPUT, 1.232, .0128, .030)), "Steel"))
    big = .098
    ring_, teeth, head, cut = bevel(REAR, -1, big, big * FINAL[0] / FINAL[1])
    front = REAR[2] - big
    asm("30-16-C-pinion-shaft", (join(rod((0, PINION, 0), "z", NOSE - .006, front - .004, .0140, 30), head, bearing(PINION, .996, .0140, .034), bearing(PINION, .612, .0140, .030)), "Steel"), (cut, "Bright"))
    for g, ratio in enumerate(SPEC["gearRatios"], 1):
        z = PARTS[f"30-20-C-gear-pair-{g}"]["pos"][2]
        t1, t2 = teeth_for(ratio, 50)
        top, low = meshed(t1, t2, INPUT, PINION, z, .0175, (.0118 if g > 1 else .0100, .0138))
        d = -1 if g % 2 else 1  # each pair shares a sliding sleeve with its neighbour: 1-2, 3-4, 5-6
        y = PINION if g < 3 else INPUT
        span = lambda a, b: tuple(sorted((z + d * a, z + d * b)))
        cone = [ring(*span(.0092, .0140), .0142, .0262, (0, y, 0), segs=36, bevel=.0005), ring_of(30, .0258, box((0, 0, 0), (.0030, .0030, .0040), .0006), c=(0, y, z + d * .0158))]
        hub = [ring(*span(.0180, .0296), .0142, .0320, (0, y, 0), segs=44, bevel=.0010)] if g % 2 else []
        asm(f"30-20-C-gear-pair-{g}", (join(top, low, *hub), "Bright"), (join(*cone), "Brass"))
    _, ry, rz = PARTS["30-18-C-shift-forks-and-rails"]["pos"]
    rails = [rod((x, ry, 0), "z", .600, .990, .0055, 18) for x in (-.032, 0, .032)]
    forks = []
    for x, z, y in ((-.032, .925, PINION), (0, .805, INPUT), (.032, .685, INPUT)):
        arc = [(.0355 * math.cos(t), y + .0355 * math.sin(t), z) for t in [math.radians(4 + 172 * i / 14) for i in range(15)]]
        forks += [pipe(arc, .0044, 12, 28), ring(z - .012, z + .012, .0055, .0108, (x, ry, 0), segs=24), tube((x, ry, z), (x * .6, y + .0345, z), .0052)]
    link = [rod((.018, .484, 0), "z", .105, .600, .0060, 16), rod((.018, .484, .110), "x", -.020, .010, .0080, 16)]
    asm("30-18-C-shift-forks-and-rails", (join(*rails, *link), "Bright"), (join(*forks), "Brass"))

    d = REAR
    shell = lathe([(-.118, .020), (-.118, .032), (-.062, .034), (-.058, .0740), (-.0505, .0740), (-.046, .056), (.030, .056), (.036, .053), (.036, .044), (.030, .020)], d, "x", 48)
    windows = [box((d[0] - .006, d[1] + v * .050, d[2]), (.040, .040, .046), .010) for v in (-1, 1)]
    spider = [move(spin(lathe([(0, .007), (0, .021), (.012, .012), (.012, .007)], axis="y", segs=28), "x", 0 if v < 0 else 180), d[0] - .006, d[1] + v * .037, d[2]) for v in (-1, 1)]
    asm("30-40-RL-rear-differential", (shell, "Steel", {"cut": windows}), (join(rod((d[0] - .006, d[1], d[2]), "y", -.050, .050, .0075, 20), *spider), "Bright"))
    asm("30-42-C-differential-ring-gear", (ring_, "Steel"), (teeth, "Bright"), (ring_of(10, .0680, bolt((-.0580, 0, 0), "x", .0042, .006, -1), "x", d), "Coat"))
    l = PARTS["30-44-C-rear-differential-lock-plates"]["pos"]
    asm("30-44-C-rear-differential-lock-plates", (join(*[ring(q, q + .0024, .024, .050, l, "x", 44, .0004) for q in (-.018, -.010, -.002, .006)]), "Heat"), (join(*[ring(q, q + .0024, .021, .046, l, "x", 44, .0004) for q in (-.014, -.006, .002)], ring(.010, .026, .024, .051, l, "x", 44), ring(-.018, .050, .018, .0215, l, "x", 36)), "Steel"))


def drive_shaft(pid, a, b, stub, s):
    """Shaft from the differential to the hub, with a joint and a rubber boot at either end and a stub into the differential."""
    L = math.dist(a, b)
    boot = lambda q, k: lathe([(q, .038), (q + k * .010, .041), (q + k * .018, .033), (q + k * .026, .036), (q + k * .034, .027), (q + k * .042, .029), (q + k * .050, .020), (q + k * .056, .0155)][::k], axis="y", segs=36)
    cv = lambda q, k: join(lathe([(q - k * .034, .012), (q - k * .034, .043), (q - k * .030, .047), (q, .047), (q + k * .002, .041), (q + k * .002, .014)][::k], axis="y", segs=44), ring_of(6, .036, bolt((0, 0, 0), "y", .0042, .006, k), "y", (0, q + k * .002, 0)))
    put = lambda sh: side(along(sh, a, b), s)
    asm(pid, (put(join(rod((0, 0, 0), "y", 0, L, .0125, 28), cv(.034, 1), cv(L - .034, -1))), "Steel"), (side(rod((0, a[1], a[2]), "x", stub, a[0] + .006, .0175, 28), s), "Steel"), (put(join(boot(.036, 1), boot(L - .036, -1))), "Rubber"))


def build_drive_shafts():
    for tag, word, s in SIDES:
        for end, centre, x0 in (("F", FRONT, .118), ("R", REAR, .156)):
            where = "front" if end == "F" else "rear"
            hub = PARTS[f"40-10-{end}{tag}-upright-{where}-{word}"]["pos"]
            drive_shaft(f"30-45-{end}{tag}-{where}-drive-shaft-{word}", (x0, centre[1], centre[2]), (abs(hub[0]) + .030, hub[1], hub[2]), .020 if end == "F" or s < 0 else .110, s)


def build_front_drive():
    x, y, z = FRONT
    rows = [[(a, y + b, q) for a, b in rrect(w, h, r, n=8)] for q, w, h, r in ((z - .104, .090, .100, .030), (z - .096, .150, .170, .050), (z - .074, .190, .204, .066), (z + .052, .196, .210, .070), (z + .096, .180, .180, .088), (z + .122, .176, .176, .087), (z + .126, .176, .176, .087))]
    collars = [ring(d * .098 - .016, d * .098 + .016, .040, .066, FRONT, "x", 44, .002) for d in (-1, 1)]
    ribs = [move(prism(rrect(.204, .218, .074, n=6), "z", -.003, .003, .001), x, y, z + q) for q in (-.040, 0, .040)]
    flange = ring(z + .117, z + .127, .070, .098, (x, y, 0), segs=56)
    lid = [bolt((.098 * math.cos(a) * .94, y + .098 * math.sin(a) * .94, z + .117), "z", .0044, .006, -1) for a in [TAU * (i + .5) / 10 for i in range(10)]]
    lid += [bolt((d * .114, y + .055 * math.cos(a), z + .055 * math.sin(a)), "x", .0042, .006, d) for d in (-1, 1) for a in [TAU * i / 6 for i in range(6)]]
    ears = [side(box((.098, y + .060, z + q), (.050, .020, .034), .005), s) for s in (-1, 1) for q in (-.062, .062)]
    asm("30-41-C-front-differential-casing", (loft(rows), "Magnesium"), (join(*collars, *ribs, flange, *ears), "Magnesium"), (join(*lid, rod((.03, y - .104, z), "y", -.008, .004, .011, 6)), "Steel"))

    shell = lathe([(-.098, .020), (-.098, .030), (-.056, .032), (-.052, .0620), (-.045, .0620), (-.041, .050), (.040, .050), (.046, .032), (.098, .030), (.098, .020)], FRONT, "x", 48)
    windows = [box((x, y + v * .045, z), (.040, .036, .042), .010) for v in (-1, 1)]
    spider = [move(spin(lathe([(0, .006), (0, .018), (.011, .010), (.011, .006)], axis="y", segs=28), "x", 0 if v < 0 else 180), x, y + v * .033, z) for v in (-1, 1)]
    asm("30-40-FL-front-differential", (shell, "Steel", {"cut": windows}), (join(rod(FRONT, "y", -.045, .045, .0065, 20), *spider), "Bright"))
    big = .082
    ring_, teeth, head, cut = bevel(FRONT, 1, big, big * FINAL[0] / FINAL[1])
    shaft = rod((x, y, 0), "z", z + big + .002, PSK[2] - .006, .0130, 28)
    asm("30-43-C-front-ring-gear-and-pinion", (join(ring_, head, shaft, ring(z + big + .010, z + big + .026, .0130, .032, (x, y, 0), segs=36)), "Steel"), (join(teeth, cut), "Bright"))

    # The clutch that shares the drive: one set of plates turns with the propeller shaft, the other with the front pinion
    cy, cz = PSK[1], PSK[2]
    drum = join(lathe([(.046, .018), (.046, .070), (.049, .0770), (.053, .0770), (.053, .018)], PSK, segs=56), ring(-.050, -.044, .0700, .0775, PSK, segs=56), ring_of(9, .0752, box((0, 0, 0), (.0035, .014, .094), .0010), c=PSK))  # a basket, open between its fingers
    asm("30-37-C-psk-clutch-plates", (join(*[ring(q, q + .0030, .036, .0725, PSK, segs=52, bevel=.0004) for q in [-.040 + .0095 * i for i in range(8)]]), "Heat"), (join(*[ring(q, q + .0030, .030, .0680, PSK, segs=52, bevel=.0004) for q in [-.0353 + .0095 * i for i in range(8)]], drum, ring(-.046, .040, .0135, .0300, PSK, segs=40)), "Steel"), (ring(.037, .0445, .032, .066, PSK, segs=48), "Alu"))
    body = lathe([(-.070, .060), (-.070, .0880), (.052, .0880), (.064, .080), (.080, .044), (.086, .042), (.086, .020), (.076, .024), (.060, .070), (.050, .0815), (-.066, .0815), (-.066, .060)], PSK, segs=56)
    block = [box((.078, cy + .050, cz), (.050, .060, .090), .006), *[rod((.103, cy + .050 + q, cz + e), "x", -.004, .030, .012, 20) for q, e in ((0, -.026), (0, .026))]]
    lines = [pipe([(.108, cy + .050, cz + e), (.140, cy + .046, cz + e), (.150, cy + .010, cz + e + .02), (.150, cy - .060, cz + .16)], .0038, 10, 16) for e in (-.026, .026)]
    asm("30-36-C-psk-clutch-casing", (body, "Magnesium"), (join(ring_of(12, .0870, box((0, 0, -.008), (.006, .005, .112), .0015), c=PSK), block[0], ring(-.0715, -.062, .080, .098, PSK, segs=56)), "Magnesium"), (join(*block[1:], *lines), "Steel"), (ring_of(10, .092, bolt((0, 0, -.062), "z", .0044, .006), c=PSK, start=18), "Steel"))

    a, b = (0, PINION, NOSE - .004), (0, cy, cz + .088)
    inner = lambda t: tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
    L = math.dist(a, b)
    asm("30-32-C-front-propeller-shaft", (along(rod((0, 0, 0), "y", .002, L + .040, .0110, 24), a, b), "Bright"), (along(join(rod((0, 0, 0), "y", 0, .050, .0165, 24), rod((0, 0, 0), "y", L - .050, L - .002, .0165, 24), *[ring(L * t - .006, L * t + .006, .0108, .0300, axis="y", segs=32) for t in (.34, .67)]), a, b), "Steel"))
    asm("30-33-C-propeller-shaft-tube", (along(ring(.004, L - .004, .0305, .0345, axis="y", segs=44), a, b), "Alu"), (along(join(*[ring(q - .006, q + .006, .0300, .0490, axis="y", segs=44) for q in (.010, L - .010)], *[ring(L * t - .009, L * t + .009, .0340, .0375, axis="y", segs=44) for t in (.34, .67)]), a, b), "Alu"),
        (join(*[along(ring_of(6, .0420, bolt((0, .016 if q < 1 else -.016, 0), "y", .0036, .005, 1 if q < 1 else -1), "y"), inner(0) if q < 1 else b, b if q < 1 else tuple(2 * b[i] - a[i] for i in range(3))) for q in (0, 1)]), "Steel"))


def build_exhaust():
    c = PARTS["35-20-C-rear-silencer"]["pos"]
    w, h, d = (PARTS["35-20-C-rear-silencer"]["shape"][k] for k in "whd")
    sect = lambda x, k=1.0, grow=0.0: [(x, c[1] + v, c[2] + q) for v, q in rrect((h + grow) * k, (d + grow) * k, .056 * k, n=8)]
    can = loft([sect(x, k) for x, k in ((-w / 2, .84), (-w / 2 + .008, .95), (-w / 2 + .020, 1), (w / 2 - .020, 1), (w / 2 - .008, .95), (w / 2, .84))])
    band = lambda x, t, g: loft([sect(x + e, 1, g) for e in (-t, t)])
    swage = [band(x, .006, .006) for x in (-.27, -.18, -.09, 0, .09, .18, .27)]
    hang = [box((s * .24, c[1] + h / 2 + .018, c[2]), (.022, .050, .030), .004) for s in (-1, 1)]
    asm("35-20-C-rear-silencer", (can, "Heat"), (join(*swage), "Heat"), (join(*[band(s * (w / 2 - .020), .004, .007) for s in (-1, 1)], *[band(s * .225, .010, .007) for s in (-1, 1)], *hang), "Steel"))
    for tag, word, s in SIDES:
        t = PARTS[f"20-95-{tag}-turbocharger-{1 if s < 0 else 2}"]["pos"]
        x, y, z = abs(t[0]), t[1], t[2] + .099
        face = c[2] - d / 2 + .006
        run = pipe([(x, y, z), (x - .002, y + .002, z + .060), (x - .035, c[1], z + .140), (x - .085, c[1], face - .030), (x - .092, c[1], face)], [.030, .032, .032, .031, .031], 28, 30)
        asm(f"35-30-{tag}-exhaust-pipe-{word}", (side(run, s), "Heat"), (side(join(ring(z - .005, z + .003, .0300, .0415, (x, y, 0), segs=40), ring(face - .022, face - .014, .0310, .0420, (x - .091, c[1], 0), segs=36)), s), "Steel"))
        pid = f"35-40-{tag}-tailpipe-{word}"
        p, q = PARTS[pid]["pos"], PARTS[pid]["shape"]
        n = q["len"] / 2
        px = abs(p[0])
        asm(pid, (side(ring(-n + .03, n, q["r"] - .0030, q["r"], (px, p[1], p[2]), segs=48, bevel=.0012), s), "Bright"), (side(pipe([(w / 2 - .010, c[1] - .012, c[2] - .022), (w / 2 + .060, c[1] - .022, c[2] - .058), (px - .026, p[1] + .004, c[2] - .064), (px - .002, p[1], p[2] - n - .004), (px, p[1], p[2] - n + .036)], .0245, 24, 20), s), "Heat"))


def build_gearbox():
    for step in (build_case, build_gears, build_drive_shafts, build_front_drive, build_exhaust):
        step()
