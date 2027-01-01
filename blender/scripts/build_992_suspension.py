"""
CarDissect: 911 GT3 RS suspension (40). Double wishbones in front, multi-link rear, coil-over dampers.

An original illustration on the published 2,457 mm wheelbase, not Porsche CAD. The inner pivots match the
brackets in build_992_services.py, the tie-rod ear matches its steering, and the hubs match the wheels.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

from mesh_kit import TAU, beam, bolt, box, circle, coil, export, join, lathe, loft, mirrored_copy, move, part, pipe, prism, render, reset, ring, rod, spin  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FZ, FY, RZ, RY = -1.437, .330, 1.020, .340


def both(left, obj):
    return mirrored_copy(obj, left)


def teardrop(chord, thick, n=12):
    """Aerofoil section, blunt edge first: the front arms are shaped to make downforce."""
    top = []
    for i in range(n + 1):
        u = (1 - math.cos(math.pi * i / n)) / 2
        t = thick * 2.6 * (.2969 * math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1015 * u ** 4) / .52 + thick * .05
        top.append((chord * (.42 - u), t / 1.9))
    return top + [(x, -y) for x, y in reversed(top)]


def eye(c, axis, r=.016, half=.016, bore=.0065):
    """Rubber-lined pivot: sleeve, bush and bolt."""
    return join(ring(-half, half, r * .70, r, c, axis, 32), ring(-half * 1.12, half * 1.12, bore, r * .68, c, axis, 26), rod(c, axis, -half * 1.45, half * 1.45, bore * .98, 18), bolt(tuple(c[i] + (half * 1.35 if "xyz"[i] == axis else 0) for i in range(3)), axis, .0085, .006))


def ball_joint(c, up=1):
    """Ball joint housing with its boot and stud; the stud points up or down."""
    prof = [(-.012, 0), (-.012, .014), (-.009, .018), (.006, .018), (.010, .016), (.016, .0135), (.020, .010), (.024, .0075), (.034, .0065), (.034, 0)]
    shape = lathe(prof, (0, 0, 0), "y", 32)
    return move(shape if up > 0 else spin(shape, "x", 180), *c)


def link(a, b, r=.0105):
    """Forged adjustable link with a spherical joint at each end."""
    at = lambda t: tuple(a[k] + (b[k] - a[k]) * t for k in range(3))
    L = math.dist(a, b)
    e = .017 / L
    out = [pipe([at(e), at(.18), at(.5), at(.82), at(1 - e)], [r * .72, r, r * 1.12, r, r * .72], 20, 24)]
    out += [pipe([at(.15), at(.18), at(.21)], r * 1.35, 6, 4), pipe([at(.79), at(.82), at(.85)], r * 1.35, 6, 4)]
    for c in (a, b):
        out += [ring(-.009, .009, .0125, .0185, c, "z", 32), lathe([(-.013, 0), (-.013, .0085), (-.008, .0118), (0, .0128), (.008, .0118), (.013, .0085), (.013, 0)], c, "z", 28), rod(c, "z", -.021, .021, .0055, 16), bolt((c[0], c[1], c[2] + .019), "z", .008, .005)]
    return join(*out)


def hub(c):
    """Centre-lock hub: bearing, flange with drive pegs, and the threaded spindle. Turns about the axle."""
    prof = [(-.050, 0), (-.050, .030), (-.046, .034), (-.020, .034), (-.018, .040), (-.014, .066), (-.011, .068), (-.005, .068), (-.002, .066), (.000, .046), (.006, .044), (.010, .034), (.014, .0325)]
    for i in range(6):
        prof += [(.0155 + i * .0045, .0325), (.0177 + i * .0045, .0305)]
    prof += [(.0430, .0320), (.0440, .0300), (.0440, .0220), (.0300, .0200), (.0300, 0)]
    pegs = [rod((0, .054 * math.cos(a), .054 * math.sin(a)), "x", -.006, .010, .0055, 18) for a in [TAU * i / 5 for i in range(5)]]
    lugs = [rod((0, .052 * math.cos(a), .052 * math.sin(a)), "x", -.022, -.010, .0065, 6) for a in [TAU * (i + .5) / 5 for i in range(5)]]
    return move(join(lathe(prof, (0, 0, 0), "x", 56), *pegs, *lugs), *c)


def coilover(low, high, spring_r, wire, turns, s_from, s_to):
    """Damper and spring along the same leaning axis. Returns (damper, spring) in car space."""
    L = math.dist(low, high)
    lean = -math.degrees(math.atan2(high[0] - low[0], high[1] - low[1]))
    put = lambda shape: move(spin(shape, "z", lean), *low)
    threads = []
    for i in range(26):
        y = s_from - .070 + i * .0036
        threads += [(y, .0285), (y + .0016, .0268)]
    top = threads[-1][0] + .002
    body = [(.016, 0), (.016, .020), (.022, .0255), (s_from - .074, .0255), (s_from - .071, .0285), *threads, (top, .0285), (top + .004, .0265), (top + .030, .0265), (top + .034, .0240), (top + .038, .0180), (top + .038, 0)]
    out = [lathe(body, (0, 0, 0), "y", 48), eye((0, 0, 0), "z", .019, .017)]
    out += [lathe([(s_from - .030, .0290), (s_from - .030, .0400), (s_from - .027, .0420), (s_from - .019, .0420), (s_from - .016, .0400), (s_from - .016, .0290)], (0, 0, 0), "y", 48)]
    out += [lathe([(s_from - .014, .0290), (s_from - .014, .0450), (s_from - .010, spring_r + wire + .002), (s_from - .003, spring_r + wire + .002), (s_from, spring_r + wire - .001), (s_from, .0290)], (0, 0, 0), "y", 56)]
    out += [box((.0415 * math.cos(a), s_from - .023, .0415 * math.sin(a)), (.006, .008, .006), .001) for a in [TAU * i / 8 for i in range(8)]]
    out += [rod((0, 0, 0), "y", top + .030, L - .030, .0125, 32, .0005)]
    bump = [(s_to - .058, .0125)]
    for i in range(4):
        bump += [(s_to - .056 + i * .013, .0205), (s_to - .049 + i * .013, .0235), (s_to - .045 + i * .013, .0190)]
    out += [lathe(bump + [(s_to - .002, .0190), (s_to - .002, .0125)], (0, 0, 0), "y", 36)]
    out += [lathe([(s_to, .0125), (s_to, spring_r + wire - .001), (s_to + .003, spring_r + wire + .002), (s_to + .008, spring_r + wire + .002), (s_to + .012, .0400), (L - .030, .0340), (L - .014, .0340), (L - .012, .0120), (L + .008, .0110), (L + .010, .0090), (L + .010, 0)], (0, 0, 0), "y", 56)]
    out += [move(prism(circle(.0125, 6), "y", -.004, .004, .001), 0, L + .001, 0)]
    # Valve block of the adaptive damping, on the lower body
    out += [box((0, .070, .034), (.030, .060, .022), .006), rod((0, .070, .046), "z", -.002, .020, .0125, 26, .002), pipe([(0, .070, .064), (0, .084, .078), (.006, .120, .078), (.010, .160, .066)], .0036, 12, 18)]
    spring = coil((0, 0, 0), "y", s_from + wire, s_to - wire, spring_r, wire, turns, 26, 12)
    c = tuple(low[k] + (high[k] - low[k]) * (s_from + s_to) / 2 / L for k in range(3))
    return put(join(*out)), put(spring), c


def front():
    low, high = (.700, .205, FZ), (.690, .470, FZ)
    inner = [(.362, .212, -1.655), (.362, .212, -1.245)]
    arms = [beam([p, (.50, .206, p[2] + (FZ - p[2]) * .30), (.62, .203, p[2] + (FZ - p[2]) * .72), (.676, .204, p[2] + (FZ - p[2]) * .93)], [.034, .062, .060, .040], [.020, .019, .020, .024], count=26, across=(0, 0, 1), section=teardrop) for p in inner]
    web = join(beam([(.572, .204, -1.512), (.572, .204, -1.368)], .034, .013, .005, across=(1, 0, 0)), *[box((.585, .222, -1.457 + d), (.034, .050, .006), .002) for d in (-.0215, .0215)], rod((.585, .234, -1.457), "z", -.028, .028, .006, 18), bolt((.585, .234, -1.429), "z", .0095, .006))
    lower = join(*arms, web, *[eye(p, "z") for p in inner], ball_joint(low))
    both("40-10-FL-aero-double-wishbone-lower", part("40-10-FR-aero-double-wishbone-lower", lower, "Alu", (.53, .206, FZ)))

    inner = [(.425, .462, -1.610), (.425, .462, -1.285)]
    arms = [beam([p, (.52, .466, p[2] + (FZ - p[2]) * .34), (.61, .466, p[2] + (FZ - p[2]) * .74), (.668, .466, p[2] + (FZ - p[2]) * .94)], [.024, .030, .030, .026], [.016, .015, .016, .020], .0065, 22, across=(0, 0, 1)) for p in inner]
    both("40-12-FL-wishbone-upper", part("40-12-FR-wishbone-upper", join(*arms, *[eye(p, "z", .0145, .0155) for p in inner], ball_joint((.690, .470, FZ), -1)), "Alu", (.56, .466, FZ)))

    upright("40-14-FL-wheel-upright-knuckle", "40-14-FR-wheel-upright-knuckle", (.695, FY, FZ), .238, .452, ear=(.676, .400, -1.384), caliper=1)
    both("40-16-FL-wheel-bearing-hub", part("40-16-FR-wheel-bearing-hub", hub((.765, FY, FZ)), "Alu", (.765, FY, FZ)))

    damper, spring, c = coilover((.585, .234, -1.457), (.525, .715, -1.457), .050, .0062, 6.5, .190, .418)
    both("40-18-FL-coilover-damper-pasm", part("40-18-FR-coilover-damper-pasm", damper, "Steel", c))
    both("40-19-FL-spring-helper-set", part("40-19-FR-spring-helper-set", spring, "Steel", c))

    bar = pipe([(-.560, .262, -1.338), (-.556, .276, -1.290), (-.535, .286, -1.205), (-.490, .288, -1.170), (-.40, .288, -1.165), (0, .288, -1.165), (.40, .288, -1.165), (.490, .288, -1.170), (.535, .286, -1.205), (.556, .276, -1.290), (.560, .262, -1.338)], .0115, 20, 90)
    extra = []
    for s in (-1, 1):
        extra += [box((s * .290, .288, -1.165), (.034, .040, .040), .009), box((s * .290, .268, -1.165), (.040, .006, .074), .002), *[bolt((s * .290, .271, -1.165 + d), "y", .006, .006) for d in (-.029, .029)]]
        extra += [ring(-.010, .010, .0065, .0150, (s * .560, .258, -1.345), "x", 28), rod((s * .576, .258, -1.345), "x", -.018, .018, .006, 16), pipe([(s * .580, .256, -1.345), (s * .580, .238, -1.348), (s * .580, .218, -1.352)], .0070, 16, 8), box((s * .580, .258, -1.345), (.016, .022, .022), .006)]
    part("40-22-C-front-anti-roll-bar", join(bar, *extra), "Steel", (0, .285, -1.20))


def upright(left, right, c, y0, y1, ear, caliper):
    """Cast carrier: a hollow bearing ring joined to both ball joints by ribbed arms."""
    x, y, z = c
    bearing = loft([[(x + a, y + r * math.cos(TAU * i / 60), z + r * math.sin(TAU * i / 60)) for i in range(60)] for a, r in ((-.034, .0515), (-.034, .060), (-.030, .0635), (.014, .0635), (.018, .060), (.018, .0515))], closed=True)
    out = [bearing]
    for target, sign in ((y1, 1), (y0, -1)):
        for d in (-1, 1):
            out.append(beam([(x - .006, y + sign * .038, z + d * .044), (x - .004, y + sign * .070, z + d * .034), (x - .003, target - sign * .020, z + d * .016), (x - .003, target, z + d * .006)], [.030, .026, .022, .020], [.018, .015, .013, .013], .004, 18))
        out.append(box((x - .003, target, z), (.030, .020, .038), .007))
        out.append(box((x - .012, (target - sign * .010 + y + sign * .060) / 2, z), (.005, abs(target - y) - .066, .050), .002))
    ex, ey, ez = ear
    back = 1 if ez > z else -1
    out += [beam([(x - .004, y + (ey - y) * .55, z + back * .046), (ex + .004, ey - .002, ez)], [.022, .018], [.030, .018], .006, across=(1, 0, 0)), ring(-.009, .009, .0060, .0145, ear, "y", 28)]
    middle = math.atan2(.145, caliper * .054)
    for d in (-.56, .56):  # caliper mounts, either side of where the caliper sits
        u, v = math.sin(middle + d), math.cos(middle + d)
        out += [beam([(x - .004, y + .054 * u, z + .054 * v), (x - .004, y + .114 * u, z + .114 * v)], [.022, .020], [.028, .022], .006, across=(1, 0, 0)), ring(-.013, .013, .0055, .0125, (x - .002, y + .118 * u, z + .118 * v), "x", 24)]
    out += [bolt((x - .034, y + .0565 * math.cos(a), z + .0565 * math.sin(a)), "x", .0055, .005, -1) for a in [TAU * (i + .5) / 6 for i in range(6)]]
    both(left, part(right, join(*out), "Cast", c))


def rear():
    carrier = []
    for s in (-1, 1):
        carrier += [beam([(s * .395, .250, .722), (s * .400, .232, .780), (s * .392, .216, .90), (s * .380, .208, 1.02), (s * .366, .212, 1.135)], [.030, .040, .044, .042, .034], [.040, .044, .040, .040, .036], .010, 30),
                    ring(-.019, .019, .0075, .0205, (s * .395, .250, .720), "z", 30), ring(-.018, .018, .0075, .0190, (s * .350, .222, 1.135), "z", 30),
                    beam([(s * .394, .218, .880), (s * .376, .262, .900), (s * .366, .290, .940)], .014, .040, .004, 14),
                    *[bolt((s * .396, .252, z), "y", .007, .006) for z in (.800, .860)]]
    carrier += [pipe([(-.390, .215, .775), (-.25, .200, .768), (0, .197, .766), (.25, .200, .768), (.390, .215, .775)], .0175, 22, 40), beam([(-.370, .205, 1.095), (-.20, .196, 1.100), (0, .194, 1.102), (.20, .196, 1.100), (.370, .205, 1.095)], .036, .020, .006, 30, across=(0, 0, 1))]
    part("40-20-C-rear-multilink-suspension", join(*carrier), "Cast", (0, .22, .94))

    both("40-24-RL-camber-link-upper", part("40-24-RR-camber-link-upper", link((.348, .420, .885), (.668, .426, .960), .0115), "Alu", (.51, .42, .92)))
    both("40-26-RL-track-control-arm", part("40-26-RR-track-control-arm", link((.352, .222, 1.135), (.668, .222, 1.080), .0125), "Alu", (.51, .222, 1.11)))
    both("40-28-RL-trailing-arm-link", part("40-28-RR-trailing-arm-link", link((.398, .250, .722), (.666, .240, .955), .0130), "Alu", (.53, .245, .84)))
    upright("40-30-RL-wheel-upright-cast", "40-30-RR-wheel-upright-cast", (.671, RY, RZ), .222, .470, ear=(.655, .300, .945), caliper=-1)
    both("40-32-RL-wheel-bearing-hub", part("40-32-RR-wheel-bearing-hub", hub((.741, RY, RZ)), "Alu", (.741, RY, RZ)))
    damper, spring, c = coilover((.552, .262, 1.080), (.478, .735, 1.080), .052, .0068, 6.2, .185, .408)
    yoke = [beam([(.560, .252, 1.080), (.610, .238, 1.070), (.655, .234, 1.050)], [.030, .028, .026], [.022, .020, .020], .006, 14, across=(0, 0, 1))]
    both("40-34-RL-coilover-damper-pasm", part("40-34-RR-coilover-damper-pasm", join(damper, *yoke), "Steel", c))
    both("40-36-RL-progressive-spring", part("40-36-RR-progressive-spring", spring, "Steel", c))

    bar = pipe([(-.530, .216, .905), (-.524, .210, .860), (-.500, .206, .818), (-.450, .204, .805), (0, .204, .803), (.450, .204, .805), (.500, .206, .818), (.524, .210, .860), (.530, .216, .905)], .0105, 20, 80)
    extra = []
    for s in (-1, 1):
        extra += [box((s * .300, .204, .803), (.032, .036, .036), .008), ring(-.009, .009, .006, .014, (s * .530, .216, .912), "x", 26), rod((s * .544, .216, .912), "x", -.016, .014, .0055, 16), pipe([(s * .552, .216, .912), (s * .600, .221, .940), (s * .650, .228, .972)], .0065, 16, 12), ring(-.009, .009, .005, .012, (s * .650, .228, .974), "z", 24)]
    part("40-38-C-rear-anti-roll-bar", join(bar, *extra), "Steel", (0, .206, .83))

    a = (.380, .300, .945)
    act = [lathe([(-.120, 0), (-.120, .024), (-.116, .028), (-.030, .028), (-.026, .033), (.010, .033), (.014, .028), (.072, .026), (.076, .020), (.080, 0)], a, "x", 44), rod(a, "x", .074, .190, .0095, 24), rod(a, "x", .180, .262, .0075, 20)]
    boot = [(.074, .020)]
    for i in range(6):
        boot += [(.080 + i * .009, .0155), (.0845 + i * .009, .0215)]
    act += [lathe(boot + [(.136, .0105), (.136, .0095)], a, "x", 32), box((a[0] - .060, a[1] + .030, a[2]), (.062, .018, .040), .005), box((a[0] - .060, a[1] + .034, a[2] - .028), (.026, .016, .022), .003)]
    act += [lathe([(-.014, 0), (-.014, .011), (-.008, .0145), (.006, .0145), (.012, .010), (.014, 0)], (.648, .300, .945), "y", 26), *[join(box((a[0] + x, a[1] - .030, a[2]), (.018, .016, .030), .004)) for x in (-.085, .030)]]
    both("40-40-L-active-rear-axle-steer-actuator", part("40-40-R-active-rear-axle-steer-actuator", join(*act), "Cast", a))


reset()
front()
rear()
export("40", os.path.join(ROOT, "blender", "exports", "40.raw.glb"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "sources", "992_suspension.blend"))

if "--render" in sys.argv:
    render(os.path.join(ROOT, "blender", "renders", "assembly2_suspension"), (
        ("01_front_wishbone_fl", (1.45, .95, -2.35), (.52, .40, -1.42), 48, lambda n: "FR" in n or "-C-front" in n),
        ("02_rear_multilink_rl", (1.45, .95, 1.95), (.48, .40, .98), 48, lambda n: "-RR-" in n or "-R-" in n or "-C-rear" in n),
        ("03_full_4corner_overview", (2.6, 1.9, -3.0), (0, .35, -.25), 42, lambda n: True),
    ), (((1.6, 1.8, -2.2), 1.5, 60), ((1.6, 1.8, 1.8), 1.5, 60), ((-1.6, 1.6, 0), 1.8, 60)), (0, .4, -.2))
