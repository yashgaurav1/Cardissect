"""The F40 below and around its engine: gearbox, exhaust, corners, cooling, fuel, electrics and the tubular frame.

Disc, wheel and tyre sizes come from the car's record; the layout between them is drawn by eye, not Ferrari CAD.
"""

import math

from mechanics_kit import PARTS, SIDES, SPEC, asm, lathe, placed, ring_of, side
from mesh_kit import TAU, beam, bolt, box, circle, coil, gear, hull, join, loft, move, pipe, prism, ring, rod, rrect, spin

GEARS = SPEC["gearRatios"]
CORNERS = (("FL", "front-left", -1, 1), ("FR", "front-right", 1, 1), ("RL", "rear-left", -1, -1), ("RR", "rear-right", 1, -1))


def tube(a, b, r, segs=18):
    return pipe([a, [(a[i] + b[i]) / 2 for i in range(3)], b], r, segs, 2)


def build_gearbox():
    gx, gy, gz = PARTS["30-10-C-manual-gearbox"]["pos"]
    zr = PARTS["30-40-RL-rear-differential"]["pos"][2]
    dy = PARTS["30-40-RL-rear-differential"]["pos"][1]
    ey = PARTS["20-22-C-flywheel"]["pos"][1]
    rows = []
    for z, w, h, r, y in ((1.090, .345, .345, .165, ey), (1.100, .345, .345, .165, ey), (1.150, .300, .310, .130, ey), (1.170, .270, .290, .09, dy), (1.290, .270, .290, .07, dy), (1.330, .235, .270, .05, gy), (1.660, .215, .250, .045, gy), (1.690, .200, .235, .04, gy), (1.696, .190, .225, .035, gy)):
        rows.append([(x, yy + y, z) for x, yy in rrect(w, h, r, n=8)])
    ribs = [move(prism(rrect(w + .008, h + .008, .05, n=6), "z", -.004, .004, .002), 0, gy, z) for z, w, h in ((1.38, .228, .263), (1.44, .225, .260), (1.50, .222, .257), (1.56, .219, .254), (1.62, .217, .252))]
    joint = [move(prism(rrect(.255, .290, .06, n=6), "z", -.007, .007, .002), 0, gy, 1.335), ring(1.088, 1.102, .150, .178, (0, ey, 0), segs=64, bevel=.002)]
    ends = [ring(.130, .158, .050, .085, (0, dy, zr), "x", 44, .002), ring(-.158, -.130, .050, .085, (0, dy, zr), "x", 44, .002)]
    studs = [ring_of(8, .074, bolt((0, 0, 0), "x", .0048, .007, d), "x", (d * .158, dy, zr)) for d in (-1, 1)]
    studs += [bolt((x, gy + y, 1.696), "z", .0050, .007) for x, y in ((-.08, .09), (0, .10), (.08, .09), (-.085, 0), (.085, 0), (-.08, -.09), (0, -.10), (.08, -.09))]
    studs += [bolt((.170 * math.cos(a), ey + .170 * math.sin(a), 1.102), "z", .005, .007) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    plugs = [rod((.045, gy - .125, 1.50), "y", -.010, .004, .014, 6), rod((.100, gy - .02, 1.47), "x", 0, .016, .014, 6)]
    lever = join(rod((0, gy + .125, 1.60), "y", -.005, .030, .016, 24), box((.022, gy + .158, 1.60), (.070, .010, .020), .003))
    asm("30-10-C-manual-gearbox", (loft(rows), "Cast"), (join(*ribs, *joint, *ends), "Cast"), (join(*studs, *plugs, lever), "Steel"))

    c = PARTS["30-12-C-clutch-pack"]["pos"]
    plates = []
    for i, z in enumerate((-.014, 0, .014)):
        plates.append(ring(z - .0035, z + .0035, .070, .112, c, segs=56))
    cover = lathe([(-.026, .030), (-.026, .124), (-.020, .130), (.020, .130), (.030, .104), (.030, .046), (.024, .044), (.020, .100), (.014, .122), (-.020, .122), (-.020, .030)], c, segs=56)
    fingers = ring_of(18, .066, box((0, 0, .028), (.050, .007, .0025), .001), c=c)
    asm("30-12-C-clutch-pack", (cover, "Iron"), (join(*plates), "Heat"), (join(fingers, ring(-.010, .034, .017, .028, c, segs=32), ring_of(9, .124, bolt((0, 0, 0), "z", .0042, .006), c=(c[0], c[1], c[2] + .020))), "Steel"))

    # Two shafts; each gear pair shares their distance, split by its ratio
    a, b = PARTS["30-14-C-gearbox-input-shaft"]["pos"], PARTS["30-16-C-pinion-shaft"]["pos"]
    dist = b[0] - a[0]
    spline = lambda p, r, z0, z1: join(rod(p, "z", z0 - p[2], z1 - p[2], r, 30), move(gear(18, r + .0015, .030, r * .6, web=False), p[0], p[1], z0 + .030))
    asm("30-14-C-gearbox-input-shaft", (spline(a, .0130, 1.17, 1.68), "Bright"), (join(*[ring(z - .008, z + .008, .0130, .0270, (a[0], a[1], 0), segs=36) for z in (1.345, 1.675)]), "Steel"))
    bevel = lathe([(-.245, .010), (-.245, .024), (-.205, .034), (-.200, .012)], b, segs=40)
    asm("30-16-C-pinion-shaft", (join(rod(b, "z", -.235, .225, .0140, 30), bevel, *[ring(z - .009, z + .009, .0140, .0300, (b[0], b[1], 0), segs=36) for z in (1.345, 1.675)]), "Steel"),
        (ring_of(11, .0265, spin(box((0, 0, 0), (.011, .0055, .040), .001), "y", -14), c=(b[0], b[1], b[2] - .226)), "Bright"))
    for n, ratio in enumerate(GEARS, 1):
        z = PARTS[f"30-20-C-gear-pair-{n}"]["pos"][2] * .88 + .176 + .006
        r_in = dist / (1 + ratio)
        r_out = dist - r_in
        t_in = max(13, round(r_in / .0017))
        asm(f"30-20-C-gear-pair-{n}", (join(move(gear(t_in, r_in, .017, min(.0128, r_in * .6), helix=.4, web=False), a[0], a[1], z), move(gear(round(t_in * ratio), r_out, .017, .0142, helix=-.4, phase=.5), b[0], b[1], z)), "Bright"),
            (join(ring(z + .0095, z + .0165, .0142, min(r_out * .86, .030), (b[0], b[1], 0), segs=40), move(gear(30, min(r_out * .80, .027), .004, .0142, web=False), b[0], b[1], z + .0185)), "Brass"))
    f = PARTS["30-18-C-shift-forks-and-rails"]["pos"]
    rails = [rod((x, f[1] - .012, f[2]), "z", -.19, .20, .0062, 18) for x in (-.012, .030, .072)]
    forks = []
    for x, z in ((-.012, 1.352), (.030, 1.455), (.072, 1.575)):
        arc = [(b[0] + .036 * math.cos(t), b[1] + .036 * math.sin(t), z + .012) for t in [math.radians(8 + 164 * i / 14) for i in range(15)]]
        forks += [pipe(arc, .0052, 12, 28), tube((x, f[1] - .012, z + .012), (b[0] + .2 * (x - b[0]), b[1] + .034, z + .012), .0065), ring(-.012, .012, .0062, .0125, (x, f[1] - .012, z + .012), segs=24)]
    asm("30-18-C-shift-forks-and-rails", (join(*rails), "Bright"), (join(*forks), "Brass"))

    d = PARTS["30-40-RL-rear-differential"]["pos"]
    shell = lathe([(-.100, .020), (-.100, .036), (-.055, .036), (-.045, .062), (.050, .062), (.062, .040), (.100, .036), (.100, .020)], d, "x", 48)
    windows = [box((d[0], d[1] + v * .06, d[2]), (.05, .05, .055), .012) for v in (-1, 1)]
    asm("30-40-RL-rear-differential", (shell, "Steel", {"cut": windows}), (join(rod(d, "y", -.055, .055, .0085, 20), *[move(spin(lathe([(0, .007), (0, .024), (.014, .014), (.014, .007)], axis="y", segs=28), "x", 0 if v < 0 else 180), d[0], d[1] + v * .042, d[2]) for v in (-1, 1)]), "Bright"))
    r = PARTS["30-42-C-differential-ring-gear"]["pos"]
    crown = lathe([(-.016, .062), (-.016, .108), (.002, .108), (.014, .086), (.014, .062)], r, "x", 64)
    teeth = ring_of(38, .0975, spin(box((.010, 0, 0), (.011, .026, .0062), .001), "z", 30), "x", r)
    asm("30-42-C-differential-ring-gear", (crown, "Steel"), (teeth, "Bright"), (ring_of(10, .071, bolt((0, 0, 0), "x", .0045, .006, -1), "x", (r[0] - .016, r[1], r[2])), "Coat"))
    l = PARTS["30-44-C-limited-slip-clutch-plates"]["pos"]
    asm("30-44-C-limited-slip-clutch-plates", (join(*[ring(x, x + .003, .024, .054, l, "x", 44, .0004) for x in (-.020, -.010, 0, .010)]), "Heat"), (join(*[ring(x, x + .003, .022, .050, l, "x", 44, .0004) for x in (-.015, -.005, .005, .015)], ring(.018, .026, .024, .052, l, "x", 44)), "Steel"))
    for tag, word, s in SIDES:
        p = f"30-45-R{tag}-rear-drive-shaft-{word}"
        x0, x1 = .160, .610
        boot = lambda x, d_: lathe([(x, .040), (x + d_ * .010, .043), (x + d_ * .018, .035), (x + d_ * .026, .038), (x + d_ * .034, .029), (x + d_ * .042, .031), (x + d_ * .050, .021), (x + d_ * .056, .0165)][::d_], (0, dy, zr), "x", 36)
        cv = lambda x, d_: join(lathe([(x - d_ * .034, .012), (x - d_ * .034, .046), (x - d_ * .030, .050), (x, .050), (x + d_ * .002, .044), (x + d_ * .002, .014)][::d_], (0, dy, zr), "x", 44), ring_of(6, .038, bolt((0, 0, 0), "x", .0042, .006, d_), "x", (x + d_ * .002, dy, zr)))
        asm(p, (side(join(rod((0, dy, zr), "x", x0, x1, .0135, 28), cv(x0 + .034, 1), cv(x1 - .034, -1)), s), "Steel"), (side(join(boot(x0 + .036, 1), boot(x1 - .036, -1)), s), "Rubber"))


def build_exhaust():
    for tag, word, s in SIDES:
        t = PARTS[f"20-95-{tag}-turbocharger-{1 if s < 0 else 2}"]["pos"]
        x, y = abs(t[0]), t[1]
        zt = t[2] + .099
        down = pipe([(x, y, zt), (x - .004, y + .035, zt + .045), (x - .024, y + .115, 1.235), (x - .045, y + .125, 1.300)], [.031, .034, .034, .034], 28, 28)
        asm(f"35-10-{tag}-front-exhaust-pipe-{word}", (side(down, s), "Heat"), (side(join(ring(zt - .006, zt + .002, .026, .0415, (x, y, 0), segs=40)), s), "Steel"))
        q = [(x - .045, y + .125, 1.300), (x - .050, y + .115, 1.42), (x - .046, y + .06, 1.58), (x - .03, y + .012, 1.70), (x - .02, y, 1.775)]
        clamp = ring(-.014, .014, .0330, .0375, (x - .046, y + .1265, 1.305), segs=36)
        asm(f"35-30-{tag}-exhaust-pipe-{word}", (side(pipe(q, .0335, 28, 34), s), "Heat"), (side(join(clamp, box((x - .046, y + .168, 1.305), (.012, .016, .022), .002)), s), "Steel"))
        p = PARTS[f"35-40-{tag}-tailpipe-{word}"]["pos"]
        asm(f"35-40-{tag}-tailpipe-{word}", (ring(-.085, .085, .0262, .0295, p, segs=44, bevel=.0012), "Bright"))
    p = PARTS["35-40-C-tailpipe-centre"]["pos"]
    asm("35-40-C-tailpipe-centre", (ring(-.085, .085, .0305, .0340, p, segs=44, bevel=.0012), "Bright"))
    c = PARTS["35-20-C-rear-silencer"]["pos"]
    can = [[(x, c[1] + yy, c[2] + zz) for yy, zz in rrect(.176 * k, .176 * k, .080 * k, n=8)] for x, k in ((-.400, .86), (-.392, .95), (-.380, 1), (.380, 1), (.392, .95), (.400, .86))]
    bands = [[(c[0] + sx * .25 + dx, c[1] + yy, c[2] + zz) for yy, zz in rrect(.183, .183, .083, n=8)] for sx in (-1, 1) for dx in (-.014, .014)]
    seams = [[(sx * .380 + dx, c[1] + yy, c[2] + zz) for yy, zz in rrect(.182, .182, .082, n=8)] for sx in (-1, 1) for dx in (-.004, .004)]
    hang = [box((sx * .25, c[1] + .105, c[2]), (.026, .040, .020), .004) for sx in (-1, 1)]
    asm("35-20-C-rear-silencer", (loft(can), "Heat"), (join(loft(bands[:2]), loft(bands[2:]), loft(seams[:2]), loft(seams[2:]), *hang), "Steel"))


def coilover(spring, damper):
    """Spring round its damper, with the seat and threaded collar that hold it."""
    asm(spring, (placed(spring, coil((0, 0, 0), "y", -.075, .135, .046, .0062, 7.5, 20, 8)), "Coat"))
    tube_ = lathe([(-.175, 0), (-.175, .020), (-.165, .024), (.030, .024), (.034, .018), (.034, 0)], axis="y", segs=32)
    seat = lathe([(-.090, .022), (-.090, .052), (-.084, .054), (-.076, .052), (-.076, .022)], axis="y", segs=40)
    thread = join(*[ring(-.110 + i * .006, -.1068 + i * .006, .0235, .0256, axis="y", segs=18, bevel=.0004) for i in range(9)])
    cap = lathe([(.136, .009), (.136, .052), (.144, .054), (.152, .030), (.152, .009)], axis="y", segs=40)
    eye = ring(-.016, .016, .0070, .0190, (0, -.190, 0), "z", 28)
    asm(damper, (placed(damper, join(tube_, seat)), "Alu"), (placed(damper, join(rod((0, 0, 0), "y", .03, .175, .0085, 20), eye, thread)), "Bright"), (placed(damper, cap), "Coat"))


def build_corners(wheel=None, drilled=True, steer=1):
    """Brakes, uprights, arms, springs and wheels; a car without a rear anti-roll bar simply has no part for it.
    steer is -1 when the steering rack lies ahead of the front axle."""
    for tag, word, s, front in CORNERS:
        d = PARTS[f"50-10-{tag}-brake-disc-{word}"]
        x, y, z = d["pos"]
        x, r, t = abs(x), d["shape"]["r"], d["shape"]["t"]
        hole = d["shape"]["hole"]
        S = lambda sh, s=s: side(sh, s)
        drill = [rod((x, y + q * math.cos(a), z + q * math.sin(a)), "x", -.03, .03, .0032, 6, .0001) for i in range(12) for k, q in enumerate((r - .014, r - .030, r - .046, r - .062)) for a in [TAU * (i + k * .27) / 12]]
        faces = [ring(a, b, hole + .012, r, (x, y, z), "x", 72, .0008) for a, b in ((-t / 2, -t / 2 + .0085), (t / 2 - .0085, t / 2))]
        vanes = ring_of(30, (r + hole) / 2 + .005, box((0, 0, 0), (t - .014, r - hole - .020, .0045), .0005), "x", (x, y, z))
        bell = lathe([(-t / 2 + .004, hole + .018), (-t / 2 + .004, hole - .002), (.040, hole - .010), (.044, hole - .014), (.044, .032), (.039, .032), (.037, hole - .018), (-t / 2 + .010, hole - .010), (-t / 2 + .010, hole + .018)], (x, y, z), "x", 64)
        pins = ring_of(10, hole + .010, rod((0, 0, 0), "x", -t / 2 - .002, -t / 2 + .014, .0055, 14), "x", (x, y, z))
        asm(f"50-10-{tag}-brake-disc-{word}", *[(S(f), "Bright", {"cut": [S(join(*drill))]} if drilled else {}) for f in faces], (S(vanes), "Iron"), (S(bell), "Coat"), (S(pins), "Steel"))

        # Caliper behind (front axle) or ahead (rear axle) of the disc, drawn upright and turned into place
        lean = math.degrees(PARTS[f"50-20-{tag}-brake-caliper-{word}"]["rot"][0])
        R = lambda sh: S(move(spin(sh, "x", 90 * front + lean * .6), x, y, z))
        arc = lambda r0, r1, a0, a1, xa, xb, n=14: loft([[(xx, q * math.cos(a), q * math.sin(a)) for xx, q in ((xa, r0), (xb, r0), (xb, r1), (xa, r1))] for a in [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]])
        half = t / 2
        body = join(arc(r - .066, r + .012, -32, 32, half + .0125, half + .040), arc(r - .066, r + .012, -32, 32, -half - .040, -half - .0125))
        bridge = [arc(r + .006, r + .020, a, b, -half - .036, half + .036, 6) for a, b in ((-32, -18), (-5, 5), (18, 32))]
        pots = [lathe([(d_ * (half + .038), 0), (d_ * (half + .038), .0195), (d_ * (half + .045), .0185), (d_ * (half + .045), 0)][::d_], (0, (r - .027) * math.cos(a), (r - .027) * math.sin(a)), "x", 28) for d_ in (-1, 1) for a in (-.27, .27)]
        cross = [rod((0, (r + .004) * math.cos(a), (r + .004) * math.sin(a)), "x", -half - .046, half + .046, .0042, 14) for a in (-.47, -.14, .14, .47)]
        link = pipe([(half + .030, (r + .014) * math.cos(.5), (r + .014) * math.sin(.5)), (half + .020, (r + .034) * math.cos(.5), (r + .034) * math.sin(.5)), (-half - .020, (r + .034) * math.cos(.5), (r + .034) * math.sin(.5)), (-half - .030, (r + .014) * math.cos(.5), (r + .014) * math.sin(.5))], .0030, 10, 18)
        asm(f"50-20-{tag}-brake-caliper-{word}", (R(join(body, *bridge, *pots)), "Coat"), (R(join(*cross, link)), "Steel"))
        asm(f"50-22-{tag}-brake-pads-{word}", (R(join(*[arc(r - .058, r - .003, -24, 24, *sorted((d_ * (half + .0005), d_ * (half + .0085)))) for d_ in (-1, 1)])), "Iron"), (R(join(*[arc(r - .060, r + .001, -25, 25, *sorted((d_ * (half + .0085), d_ * (half + .0122)))) for d_ in (-1, 1)])), "Steel"))

        up = PARTS[f"40-10-{tag}-upright-{word}"]["pos"]
        ux = abs(up[0])
        low, high = PARTS[f"40-20-{tag}-lower-wishbone-{word}"], PARTS[f"40-22-{tag}-upper-wishbone-{word}"]
        lb = [abs(low["shape"]["pts"][1][0]), low["pos"][1], low["pos"][2]]
        hb = [abs(high["shape"]["pts"][1][0]), high["pos"][1], high["pos"][2]]
        web = hull([(0, 0, .058), (.118, 0, .020), (-.118, 0, .022), (.02, .045 * front, .03)], 40)
        plate = move(loft([[(xx, u, v) for u, v in web] for xx in (-.016, .016)]), ux + .004, y, z)
        eyes = [rod((ux, y + (lb[1] - y) * .96 if v < 0 else y + (hb[1] - y) * .96, z), "x", -.022, .022, .019, 28, .002) for v in (-1, 1)]
        lighten = [move(rod((0, 0, 0), "x", -.06, .06, rr, 24), ux, y + yy, z + zz) for yy, zz, rr in ((.080, 0, .014), (-.082, 0, .015))]
        reach = front if front < 0 else steer
        arm = tube((ux - .004, y - .02, z + .03 * reach), (ux - .004, y - .02, z + .115 * reach), .0125)
        boss = ring(-.034, .040, .034, .056, (ux, y, z), "x", 48, .002)
        asm(f"40-10-{tag}-upright-{word}", (S(plate), "Cast", {"cut": [S(rod((ux, y, z), "x", -.06, .06, .035, 36)), *[S(h) for h in lighten]]}), (S(join(boss, arm, *eyes)), "Cast"))
        hub = lathe([(-.050, .012), (-.050, .032), (.020, .032), (.022, .060), (.032, .062), (.034, .038), (.075, .034), (.075, .012)], (x, y, z), "x", 48)
        asm(f"40-12-{tag}-wheel-hub-and-bearing-{word}", (S(hub), "Steel"), (S(ring_of(5, .050, rod((0, 0, 0), "x", .028, .064, .0075, 18), "x", (x, y, z))), "Bright"))

        for pid, p, ball, rr in ((f"40-20-{tag}-lower-wishbone-{word}", low, lb, .0135), (f"40-22-{tag}-upper-wishbone-{word}", high, hb, .0115)):
            inner = [(abs(q[0]), p["pos"][1] + q[1], p["pos"][2] + q[2]) for q in (p["shape"]["pts"][0], p["shape"]["pts"][2])]
            legs = [tube(i, (ball[0] - .018, ball[1], ball[2]), rr) for i in inner]
            f0, f1 = [[i[k] + (ball[k] - i[k]) * .42 for k in range(3)] for i in inner]
            bushes = [ring(-.022, .022, .0065, .0165, i, "z", 28) for i in inner]
            sleeve = [ring(-.018, .018, .0165, .0205, i, "z", 28) for i in inner]
            joint = lathe([(-.020, 0), (-.020, .017), (.006, .019), (.010, .012), (.030, .008), (.030, 0)] if "lower" in pid else [(-.030, 0), (-.030, .008), (-.010, .012), (-.006, .018), (.016, .016), (.016, 0)], ball, "y", 28)
            asm(pid, (S(join(*legs, tube(f0, f1, rr * .8), *sleeve)), "Coat"), (S(join(*bushes)), "Rubber"), (S(joint), "Steel"))

        pid = f"40-30-{tag}-coil-spring-{word}" if f"40-30-{tag}-coil-spring-{word}" in PARTS else f"40-30-{tag}-spring-{word}"
        coilover(pid, f"40-32-{tag}-damper-{word}")
        pid = f"40-34-{tag}-strut-top-mount-{word}"
        asm(pid, (placed(pid, join(lathe([(-.008, .010), (-.008, .050), (.002, .050), (.008, .026), (.008, .010)], axis="y", segs=40))), "Alu"), (placed(pid, join(rod((0, 0, 0), "y", -.004, .022, .008, 18), ring_of(4, .038, bolt((0, .001, 0), "y", .0045, .007), "y"))), "Steel"))

        h = PARTS[f"50-24-{tag}-brake-hose-{word}"]
        pts = [(abs(h["pos"][0]) - abs(q[0]) - .010, h["pos"][1] + q[1], h["pos"][2] - q[2] * front) for q in h["shape"]["pts"]]
        asm(f"50-24-{tag}-brake-hose-{word}", (S(pipe(pts, .0045, 12, 20)), "Steel"), (S(join(*[tube([p_[k] for k in range(3)], (p_[0] - .012, p_[1] + .006, p_[2]), .0075, 6) for p_ in (pts[0], pts[-1])])), "Brass"))
        (wheel or build_wheel)(tag, word, S)
    for tag, sgn in (("FL", -1), ("RL", 1)):
        pid = next((p for p in PARTS if p.startswith(f"40-40-{tag}")), None)
        if not pid:
            continue
        y, z = PARTS[pid]["pos"][1], PARTS[pid]["pos"][2]
        low_y = PARTS[f"40-20-{tag}-lower-wishbone-{'front' if sgn < 0 else 'rear'}-left"]["pos"][1]
        zb = z + (.235 if sgn < 0 else .265)
        bar = pipe([(-.560, y + .010, z + .055), (-.545, y + .012, z + .15), (-.49, y + .008, zb - .01), (-.40, y, zb), (0, y, zb), (.40, y, zb), (.49, y + .008, zb - .01), (.545, y + .012, z + .15), (.560, y + .010, z + .055)], .0095, 18, 70)
        drops = [tube((s * .560, y + .010, z + .055), (s * .548, low_y + .015, z + .035), .0060) for s in (-1, 1)]
        asm(pid, (bar, "Coat"), (join(*drops, *[ring(-.014, .014, .0095, .0180, (s * .30, y, zb), "x", 24) for s in (-1, 1)]), "Steel"))


def build_wheel(tag, word, S):
    """Three-piece wheel: bolted rim halves round a five-spoke centre."""
    pid = f"55-20-{tag}-wheel-rim-{word}"
    p = PARTS[pid]
    x, y, z = p["pos"]
    x, r, w = abs(x), p["shape"]["r"], p["shape"]["w"]
    h = w / 2
    face = h - .052 if tag[0] == "F" else h - .088  # how far in the centre sits
    barrel = [(-h, r + .004), (-h, r + .012), (-h + .008, r + .012), (-h + .012, r - .001), (-h + .040, r - .006), (-h + .060, r - .024), (h - .060, r - .024), (h - .040, r - .006), (h - .012, r - .001), (h - .008, r + .012), (h, r + .012), (h, r + .004),
              (h - .010, r - .008), (h - .036, r - .013), (h - .058, r - .031), (-h + .058, r - .031), (-h + .036, r - .013), (-h + .010, r - .008)]
    rows = [[(a, q * math.cos(TAU * i / 96), q * math.sin(TAU * i / 96)) for i in range(96)] for a, q in barrel]
    rim = loft(rows, closed=True)
    rb = r - .027
    spokes = []
    for i in range(5):
        prof = []
        for t in range(9):
            k = t / 8
            q = .040 + (rb + .002 - .040) * k
            half = .0345 - .011 * math.sin(k * math.pi * .85) + .016 * max(0, k - .72) / .28
            out = face - .006 - .020 * (1 - k) ** 1.5
            deep = .030 - .010 * k
            edge = .007
            prof.append([(out - edge * .9, q, half), (out, q, half - edge), (out - .0035, q, 0), (out, q, -half + edge), (out - edge * .9, q, -half), (out - deep, q, -half * .82), (out - deep, q, half * .82)])
        spokes.append(spin(loft(prof), "x", 72 * i))
    hub = lathe([(face - .060, .030), (face - .060, .056), (face - .030, .062), (face - .022, .056), (face - .018, .034), (face - .018, .030)], axis="x", segs=48)
    lip = lathe([(face - .030, rb + .004), (face - .030, rb - .018), (face - .008, rb - .018), (face - .006, rb - .014), (face - .006, rb + .004)], axis="x", segs=96)
    bolts = ring_of(30, rb - .009, bolt((face - .006, 0, 0), "x", .0036, .0045), "x")
    at = lambda sh: S(move(sh, x, y, z))
    asm(pid, (at(rim), "Bright", {"sharp": 30}), (at(join(*spokes, hub, lip)), "Alu"), (at(bolts), "Steel"))
    nut = f"55-30-{tag}-centre-lock-nut-{word}"
    flats = prism(circle(.0315, 6), "x", face - .016, face + .018, .003)
    asm(nut, (at(join(lathe([(face - .022, .012), (face - .022, .040), (face - .016, .042), (face - .012, .036), (face - .012, .012)], axis="x", segs=44), flats)), "Coat"), (at(lathe([(face + .016, 0), (face + .016, .018), (face + .024, .016), (face + .025, 0)], axis="x", segs=30)), "Bright"))


def core(w, h, d, rows_, fins, c=(0, 0, 0)):
    """Tube-and-fin matrix facing z, w across and h up."""
    tubes = [box((c[0], c[1] - h / 2 + h * (i + .5) / rows_, c[2]), (w, h / rows_ * .34, d), .001) for i in range(rows_)]
    plates = [box((c[0] - w / 2 + w * (i + .5) / fins, c[1], c[2]), (.0011, h, d * .9), .0002) for i in range(fins)]
    return join(*tubes), join(*plates)


def build_cooling():
    pid = "60-10-C-radiator"
    P = lambda sh: placed(pid, sh)
    tubes, fins = core(.560, .300, .040, 20, 64)
    tanks = [lathe([(-.160, 0), (-.160, .020), (-.154, .026), (.154, .026), (.160, .020), (.160, 0)], (s * .298, 0, 0), "y", 24) for s in (-1, 1)]
    frame = [box((0, v * .156, 0), (.60, .010, .050), .002) for v in (-1, 1)]
    necks = [rod((s * .305, s * .11, .02), "z", 0, .050, .0165, 24) for s in (-1, 1)]
    asm(pid, (P(tubes), "Core"), (P(fins), "Alu"), (P(join(*tanks, *necks, *frame)), "Coat"))
    pid = "60-20-C-cooling-fans"
    F = lambda sh: placed(pid, sh)
    shroud, blades = [], []
    for s in (-1, 1):
        cx = s * .150
        shroud += [ring(-.018, .018, .128, .134, (cx, 0, 0), segs=64), rod((cx, 0, 0), "z", -.006, .030, .036, 32, .003), *[move(spin(box((.082, 0, .014), (.100, .010, .006), .002), "z", 30 + 120 * i), cx, 0, 0) for i in range(3)]]
        for i in range(8):
            rows = [[(q, v * .5 * math.cos(tw) , -v * .5 * math.sin(tw) + u) for v, u in ((-c, -.001), (0, -.0045), (c, -.001), (0, .0005))] for q, c, tw in ((.034, .030, .8), (.075, .038, .62), (.122, .044, .45))]
            blades.append(move(spin(loft(rows), "z", 45 * i), cx, 0, 0))
    asm(pid, (F(join(*shroud)), "Polymer"), (F(join(*blades)), "Coat"))
    pid = "60-12-R-oil-cooler"
    O = lambda sh: placed(pid, sh)
    tubes, fins = core(.170, .150, .045, 11, 30)
    asm(pid, (O(tubes), "Coat"), (O(fins), "Alu"), (O(join(*[box((s * .092, 0, 0), (.018, .170, .050), .004) for s in (-1, 1)], *[box((0, v * .080, 0), (.190, .008, .048), .002) for v in (-1, 1)], *[rod((.092, v * .055, .02), "z", 0, .035, .010, 6) for v in (-1, 1)])), "Alu"))
    for tag, word, s in SIDES:
        pid = f"60-14-{tag}-charge-air-intercooler-{word}"
        I = lambda sh: placed(pid, side(sh, s))
        flat = lambda sh: spin(sh, "x", 90)  # the air goes through from top to bottom
        tubes, fins = core(.220, .300, .060, 15, 56)
        caps = []
        for d in (-1, 1):
            caps.append(loft([[(u, v, d * zz) for u, v in rrect(.232 * k, .072 * k, .018, n=4)] for zz, k in ((.148, 1), (.165, 1), (.190, .72), (.198, .52))][::d]))
        bars = [box((u * .114, 0, 0), (.008, .072, .300), .002) for u in (-1, 1)]
        asm(pid, (I(flat(tubes)), "Core"), (I(flat(fins)), "Alu"), (I(join(*caps, *bars)), "Alu"))
        pid = f"60-30-{tag}-coolant-pipe-{word}"
        run = [(s * .305, .33 + s * .08, -1.80), (s * .34, .24, -1.62), (s * .22, .165, -1.25), (s * .13, .150, -.80), (s * .13, .150, 0), (s * .13, .155, .40), (s * .165, .20, .50)]
        asm(pid, (pipe(run, .0160, 18, 80), "Alu"), (join(pipe(run[:2], .0190, 18, 10), pipe(run[-2:], .0190, 18, 10)), "Rubber"))
    e = PARTS["60-40-C-expansion-tank"]["pos"]
    asm("60-40-C-expansion-tank", (lathe([(-.075, 0), (-.075, .040), (-.060, .054), (.060, .054), (.075, .040), (.075, 0)], e, "x", 40), "Alu"), (join(lathe([(.050, 0), (.050, .020), (.056, .026), (.072, .026), (.074, .020), (.074, 0)], e, "y", 28), rod((e[0], e[1] - .052, e[2]), "y", -.030, .004, .011, 20)), "Coat"))


def build_fuel():
    for tag, word, s in SIDES:
        x, y, z = PARTS[f"70-10-{tag}-fuel-tank-{word}"]["pos"]
        x = abs(x)
        cell = loft([[(x + u * k, y + v, z + q * k) for u, q in rrect(.250, .285, .05, n=6)] for v, k in ((-.190, .90), (-.182, .97), (-.165, 1), (.165, 1), (.182, .97), (.190, .90))])
        straps = [loft([[(x + u, y + v + dv, z + q) for u, q in rrect(.256, .291, .052, n=6)] for dv in (-.012, .012)]) for v in (-.10, .10)]
        asm(f"70-10-{tag}-fuel-tank-{word}", (side(cell, s), "Kevlar"), (side(join(*straps, lathe([(.188, 0), (.188, .046), (.198, .046), (.200, .040), (.200, 0)], (x, y, z), "y", 36), ring_of(8, .038, bolt((0, 0, 0), "y", .0036, .005), "y", (x, y + .198, z))), s), "Steel"))
        p = PARTS[f"70-20-{tag}-fuel-pump-{word}"]["pos"]
        asm(f"70-20-{tag}-fuel-pump-{word}", (rod(p, "z", -.060, .055, .025, 28, .003), "Alu"), (join(rod(p, "z", -.078, -.058, .008, 14), rod(p, "z", .053, .075, .008, 14), ring(-.022, -.008, .0245, .0285, p, segs=28), ring(.016, .030, .0245, .0285, p, segs=28)), "Steel"))
        rail = next(v["pos"] for k, v in PARTS.items() if k.startswith(f"70-42-{tag}-fuel-rail"))
        line = pipe([(p[0], p[1], p[2] + .075), (s * .40, .27, .74), (s * .385, .50, .62), (s * .28, .640, .58), (s * .15, .62, .60), (rail[0] * .74, rail[1] + .022, .612)], .0060, 12, 50)
        asm(f"70-40-{tag}-fuel-line-{word}", (line, "Steel"))
    pid = "70-30-R-filler-neck"
    asm(pid, (pipe([(.61, .595, .57), (.66, .66, .565), (.76, .75, .54), (.86, .80, .52)], .0230, 24, 24), "Rubber"), (join(pipe([(.845, .793, .523), (.875, .808, .517)], [.031, .031], 28, 4)), "Alu"))


def build_steering(pinion=-.15, steer=1):
    r = PARTS["45-10-C-steering-rack"]["pos"]
    asm("45-10-C-steering-rack", (join(rod(r, "x", -.285, .285, .0225, 32, .002), rod((pinion, r[1] + .012, r[2]), "y", -.045, .045, .024, 28, .002), *[box((s * .20, r[1] - .020, r[2]), (.036, .024, .066), .005) for s in (-1, 1)]), "Alu"), (rod(r, "x", -.44, .44, .0110, 24), "Bright"),
        (join(*[side(lathe([(.285, .024), (.305, .030), (.315, .022), (.328, .028), (.340, .020), (.352, .025), (.366, .016), (.385, .0125), (.385, .0112), (.285, .0112)], r, "x", 30), s) for s in (-1, 1)]), "Rubber"))
    low, mid, top = [tuple(q) for q in PARTS["45-30-C-steering-column"]["shape"]["pts"]]
    joints = [rod(q, "z", -.026, .026, .0165, 20, .003) for q in (low, mid)]
    asm("45-30-C-steering-column", (join(tube(low, mid, .0095), tube(mid, top, .0105)), "Bright"), (tube([mid[i] + (top[i] - mid[i]) * .28 for i in range(3)], [mid[i] + (top[i] - mid[i]) * .86 for i in range(3)], .0200, 24), "Coat"), (join(*joints), "Steel"))
    m = PARTS["50-30-L-master-cylinder"]["pos"]
    pots = [lathe([(y0, 0), (y0, .020), (y0 + .010, .026), (y0 + .060, .026), (y0 + .060, 0)], (m[0], m[1], m[2] + dz), "y", 28) for y0, dz in ((.018, -.055), (.018, .020))]
    lids = [lathe([(.076, 0), (.076, .029), (.092, .029), (.095, .025), (.095, 0)], (m[0], m[1], m[2] + dz), "y", 28) for dz in (-.055, .020)]
    asm("50-30-L-master-cylinder", (join(rod(m, "z", -.095, .070, .0200, 28, .003), box((m[0], m[1], m[2] + .074), (.085, .070, .012), .004)), "Cast"), (join(*pots), "Polymer"), (join(*lids), "Coat"),
        (join(rod(m, "z", .070, .135, .0060, 14), *[tube((m[0], m[1], m[2] + dz), (m[0] + .034, m[1] - .004, m[2] + dz), .0070, 6) for dz in (-.060, .015)]), "Steel"))
    for tag, word, s in SIDES:
        u = abs(PARTS[f"40-10-F{tag}-upright-front-{word}"]["pos"][0]) - .004
        a, b = (.438, r[1], r[2]), (u - .012, r[1] + .002, r[2] - .012 * steer)
        mid = [(a[i] * .35 + b[i] * .65) for i in range(3)]
        asm(f"45-20-{tag}-tie-rod-{word}", (side(tube(a, b, .0085), s), "Steel"), (side(join(rod(a, "x", -.014, .014, .0165, 24, .003), tube([mid[0] - .018, mid[1], mid[2]], [mid[0] + .018, mid[1], mid[2]], .0120, 6), rod(b, "y", -.018, .016, .0135, 20, .002)), s), "Coat"))


def build_frame():
    """Steel tube frame: a front bay, a rear bay round the engine, and hoops over the cabin."""
    zb, zc = PARTS["10-60-C-front-bulkhead-firewall" if "10-60-C-front-bulkhead-firewall" in PARTS else "10-60-C-front-bulkhead"]["pos"][2], PARTS["10-62-C-rear-bulkhead"]["pos"][2]
    R, T = .0175, .0125
    for tag, word, s in SIDES:
        low = [(.30, .190, zb), (.285, .180, -1.05), (.285, .180, -1.42), (.33, .200, -1.74)]
        top = [(.46, .560, zb), (.370, .520, -1.02), (.365, .505, -1.42), (.36, .420, -1.74)]
        bits = [pipe(low, R, 18, 24), pipe(top, R, 18, 24)]
        bits += [tube(low[i], top[i], T) for i in (1, 2, 3)] + [tube(low[1], top[2], T), tube(low[3], top[2], T), tube(low[0], top[1], T)]
        bits += [tube((.368, .515, -1.10), (.425, .665, -1.15), T), tube((.366, .508, -1.34), (.425, .665, -1.18), T)]
        asm(f"10-40-{tag}-front-rail-{word}", (side(join(*bits), s), "Coat"), (side(join(*[box((low[k][0], low[k][1], low[k][2]), (.05, .05, .05), .008) for k in (1, 2)]), s), "Steel"))
        low = [(.33, .165, zc), (.295, .160, .62), (.290, .175, 1.02), (.290, .180, 1.43), (.30, .24, 1.72)]
        top = [(.45, .600, zc), (.445, .600, .62), (.400, .520, 1.06), (.395, .500, 1.42), (.37, .46, 1.72)]
        bits = [pipe(low, R, 18, 34), pipe(top, R, 18, 34)]
        bits += [tube(low[i], top[i], T) for i in (1, 3, 4)] + [tube(low[1], (.30, .165, .62), T), tube(top[1], (.435, .160 + .02, zc), T), tube(low[3], top[4], T)]
        bits += [tube((.400, .518, 1.15), (.432, .685, 1.27), T), tube((.396, .503, 1.40), (.432, .685, 1.30), T)]
        asm(f"10-50-{tag}-rear-rail-{word}", (side(join(*bits), s), "Coat"), (side(join(*[box(low[k], (.05, .05, .05), .008) for k in (2, 3)]), s), "Steel"))
        a = PARTS[f"10-30-{tag}-a-pillar-{word}"]
        pts = [(abs(q[0]) + a["pos"][0] * s, q[1] + a["pos"][1], q[2] + a["pos"][2]) for q in a["shape"]["pts"]]
        asm(f"10-30-{tag}-a-pillar-{word}", (side(join(pipe([(p[0] - .03, p[1] - .012, p[2]) for p in pts], .019, 20, 48), *[box((p[0] - .03, p[1] - .01, p[2]), (.06, .03, .07), .006) for p in (pts[0], pts[-1])]), s), "Coat"))
        sill = PARTS[f"10-20-{tag}-sill-{word}"]
        x, y, z = sill["pos"]
        d = sill["shape"]["d"]
        x = abs(x) - .01
        sect = [(-.070, -.095), (.045, -.095), (.066, -.070), (.066, .060), (.040, .095), (-.070, .095)]
        bay = [box((x + .07, y + .005, z - d / 2 + d * (i + .5) / 5), (.030, .105, d / 5 - .05), .008) for i in range(5)]
        asm(f"10-20-{tag}-sill-{word}", (side(move(prism(sect, "z", -d / 2, d / 2, .005), x, y, z), s), "Kevlar", {"cut": [side(b, s) for b in bay]}), (side(join(*[rod((x + u, y + v, z), "z", -d / 2 - .01, d / 2 + .01, .0150, 18) for u, v in ((-.055, .080), (-.055, -.080))]), s), "Coat"))
    f = PARTS["10-10-C-floor-pan"]
    x, y, z = f["pos"]
    w, d = f["shape"]["w"], f["shape"]["d"]
    ribs = [box((u * w, y + .020, z), (.030, .030, d - .04), .008) for u in (-.36, -.14, .14, .36)] + [box((0, y + .016, z + v * d), (w - .06, .022, .030), .006) for v in (-.34, 0, .34)]
    tunnel = move(prism([(-.105, 0), (.105, 0), (.080, .125), (-.080, .125)], "z", -d / 2, d / 2, .004), 0, y + .012, z)
    asm("10-10-C-floor-pan", (box((x, y, z), (w, .024, d), .008), "Carbon"), (join(*ribs, tunnel), "Carbon"))
    for pid, hole in ((next(k for k in PARTS if k.startswith("10-60-C")), 1), ("10-62-C-rear-bulkhead", 0)):
        p = PARTS[pid]
        x, y, z = p["pos"]
        w, h = p["shape"]["w"], p["shape"]["h"]
        plate = move(prism([(-w / 2, -h / 2 + .04), (-w / 2 + .05, -h / 2), (w / 2 - .05, -h / 2), (w / 2, -h / 2 + .04), (w / 2, h / 2 - .05), (w / 2 - .06, h / 2), (-w / 2 + .06, h / 2), (-w / 2, h / 2 - .05)], "z", -.009, .009, .003), x, y, z)
        swage = [move(prism(rrect(ww, hh, .03), "z", -.014, -.004, .003), cx, y + cy, z) for cx, cy, ww, hh in ((-.5, 0, .34, .30), (.5, 0, .34, .30), (0, .03, .42, .24))]
        frame = [tube((-w / 2 + .05, y + v * (h / 2 - .01), z), (w / 2 - .05, y + v * (h / 2 - .01), z), .0165) for v in (-1, 1)]
        asm(pid, (plate, "Kevlar"), (join(*swage), "Carbon" if hole else "Bright"), (join(*frame), "Coat"))
    asm("10-70-C-front-bumper-beam", (beam([(-.56, .385, -1.93), (-.34, .385, -2.03), (0, .380, -2.06), (.34, .385, -2.03), (.56, .385, -1.93)], .030, .060, .010, 24, across=(0, 0, 1)), "Alu"), (join(*[tube((s * .33, .385, -2.02), (s * .345, .40, -1.74), .019) for s in (-1, 1)]), "Coat"))
    asm("10-72-C-rear-bumper-beam", (beam([(-.70, .485, 1.96), (-.35, .490, 2.03), (0, .490, 2.045), (.35, .490, 2.03), (.70, .485, 1.96)], .030, .055, .010, 24, across=(0, 0, 1)), "Alu"), (join(*[tube((s * .36, .490, 2.02), (s * .37, .46, 1.72), .019) for s in (-1, 1)]), "Coat"))
    hoop = lambda z_, x0, y0, x1, y1: join(tube((-x0, y0, z_), (x0, y0, z_), R), tube((-x1, y1, z_), (x1, y1, z_), R))
    asm("10-42-C-front-subframe", (join(hoop(-1.42, .285, .180, .365, .505), hoop(-1.02, .285, .180, .370, .520), hoop(-1.74, .33, .200, .36, .420), tube((-.365, .505, -1.42), (.370, .520, -1.02), T), tube((.365, .505, -1.42), (-.370, .520, -1.02), T)), "Coat"))
    asm("10-52-C-engine-bay-cross-tubes", (join(tube((-.290, .175, 1.02), (.290, .175, 1.02), R), tube((-.30, .24, 1.72), (.30, .24, 1.72), R), tube((-.37, .46, 1.72), (.37, .46, 1.72), R), tube((-.445, .600, .62), (-.27, .600, zc), T), tube((.445, .600, .62), (.27, .600, zc), T),
         pipe([(-.432, .685, 1.285), (-.36, .80, 1.285), (0, .825, 1.285), (.36, .80, 1.285), (.432, .685, 1.285)], R, 18, 34)), "Coat"))


def build_battery():
    b = PARTS["75-10-C-12-v-battery"]
    x, y, z = b["pos"]
    asm("75-10-C-12-v-battery", (box((x, y - .01, z), (.235, .150, .165), .008), "Polymer"), (box((x, y + .070, z), (.240, .020, .170), .006), "Coat"), (join(*[lathe([(.078, 0), (.078, .009), (.096, .008), (.096, 0)], (x + s * .085, y, z + .05), "y", 20) for s in (-1, 1)], box((x, y + .084, z - .01), (.022, .006, .185), .002)), "Bright"))


def build_electrics():
    build_battery()
    for tag, word, s in SIDES:
        x, y, z = PARTS[f"75-40-{tag}-headlight-{word}"]["pos"]
        x = abs(x)
        lamps = [(x - .065, .062), (x + .075, .052)]
        cup = [lathe([(.055, 0), (.050, .020), (.020, r * .82), (-.025, r), (-.030, r), (-.030, r - .003), (.016, r * .78), (.044, .018), (.048, 0)], (cx, y, z), "z", 44) for cx, r in lamps]
        asm(f"75-40-{tag}-headlight-{word}", (side(join(*cup), s), "Bright"), (side(join(*[lathe([(-.034, 0), (-.033, r * .6), (-.029, r - .002), (-.027, r - .002), (-.030, r * .6), (-.031, 0)], (cx, y, z), "z", 40) for cx, r in lamps]), s), "Glow"), (side(join(*[lathe([(-.008, 0), (-.008, .008), (.045, .010), (.075, .016), (.085, .016), (.085, 0)], (cx, y, z), "z", 20) for cx, _ in lamps], box((x, y, z + .052), (.28, .06, .012), .006)), s), "Polymer"))
        x, y, z = PARTS[f"75-42-{tag}-tail-light-{word}"]["pos"]
        x = abs(x)
        asm(f"75-42-{tag}-tail-light-{word}", (side(join(*[lathe([(-.045, 0), (-.045, .040), (.016, .066), (.020, .066), (.020, 0)], (x + d * .095, y, z), "z", 40) for d in (-1, 1)]), s), "Polymer"), (side(join(*[lathe([(.018, 0), (.018, .064), (.026, .060), (.030, 0)], (x + d * .095, y, z), "z", 40) for d in (-1, 1)]), s), "Lamp"))


def build_chassis():
    for step in (build_gearbox, build_exhaust, build_corners, build_cooling, build_fuel, build_steering, build_frame, build_electrics):
        step()
