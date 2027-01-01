"""
CarDissect: 911 GT3 RS body structure (10), steering (45), cooling (60), fuel (70), electronics (75) and climate (85).

Everything here is an original illustration, not Porsche CAD. Parts are packaged around the real space
left by the body, suspension and powertrain models: the fuel tank sits ahead of the bulkhead, the single
radiator leans forward so its air leaves through the bonnet, and the pipes run inside the centre tunnel.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

from mesh_kit import TAU, beam, bolt, box, circle, curve, export, hull, join, lathe, loft, mirror_x, mirrored_copy, move, orient, part, pipe, prism, render, reset, ring, rod, rrect, spin  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORTS = os.path.join(ROOT, "blender", "exports")
LEAN = -25.8  # radiator, degrees about the x axis
RAD = (0, .440, -1.857)


def both(name, obj):
    """Name uses {} for the side. obj is the finished right-hand part."""
    return mirrored_copy(obj, name)


def connector(c, n, axis="z", sign=1):
    """Multi-pin plug with its boot."""
    w = .011 * n
    size = {"z": (w, .018, .022), "x": (.022, .018, w), "y": (w, .022, .018)}[axis]
    d = {"z": (0, 0, .011), "x": (.011, 0, 0), "y": (0, .011, 0)}[axis]
    q = tuple(c[i] + d[i] * sign for i in range(3))
    tip = tuple(c[i] + d[i] * 3.6 * sign for i in range(3))
    return join(box(q, size, .003), pipe([q, tuple((q[i] + tip[i]) / 2 for i in range(3)), tip], .0055, 10, 6))


def control_box(size, plugs, fins=True, mount=True):
    """Cast controller around the origin: plugs face +z."""
    w, h, l = size
    out = [box((0, 0, 0), size, .006), box((0, -h * .32, 0), (w + .006, .004, l + .006), .0015)]
    if fins:
        k = int(w / .011)
        out += [box(((i - (k - 1) / 2) * .011, h / 2 + .002, 0), (.0028, .009, l * .74), .001) for i in range(k)]
    out += [connector((x * w, 0, l / 2 - .004), n) for x, n in plugs]
    if mount:
        for x in (-1, 1):
            for z in (-1, 1):
                out += [box((x * (w / 2 + .007), -h * .32, z * l * .36), (.020, .004, .018), .0015), bolt((x * (w / 2 + .010), -h * .32 + .002, z * l * .36), "y", .0042, .0035)]
    return join(*out)


def heat_core(w, h, t, tubes, fins):
    """Tube-and-fin matrix standing on the x/y plane."""
    out = [box((0, (i - (tubes - 1) / 2) * h / tubes, 0), (w, h / tubes * .34, t), .0008) for i in range(tubes)]
    out += [box(((i - (fins - 1) / 2) * w / fins, 0, 0), (.0011, h, t * .86), .0002) for i in range(fins)]
    return join(*out)


def lean(shape, c=RAD):
    return move(spin(shape, "x", LEAN), *c)


# ─── 10 Body structure ────────────────────────────────────────────────────────────────
def build_structure():
    swages = [box((x, .1500, z), (w, .010, l), .004) for x, z, w, l in [(s * a, b, .050, .50) for s in (-1, 1) for a in (.24, .36, .48, .60) for b in (-.68, .02)]]
    cross = [box((s * .405, .1450, z), (.590, .020, .060), .006) for s in (-1, 1) for z in (-.34, .34)]
    kick = loft([[(x, y, z) for x in (-.70, .70)] + [(x, y - .004, z + .012) for x in (.70, -.70)] for y, z in ((.152, .440), (.170, .458), (.40, .497), (.72, .553), (.765, .575), (.775, .62))])
    kick_ribs = [beam([(x, .20, .468), (x, .44, .510), (x, .70, .556)], .045, .014, .005, 12) for x in (-.55, -.38, -.21, .21, .38, .55)]
    shelf = [box((0, .777, .84), (.90, .006, .46), .002)] + [box((x, .772, .84), (.035, .012, .42), .004) for x in (-.34, -.17, 0, .17, .34)]
    part("10-10-C-aluminum-hybrid-spaceframe", join(box((0, .1505, -.28), (1.40, .005, 1.44), .0015), *swages, *cross, kick, *kick_ribs, *shelf), "Coat", (0, .15, -.28))

    rail = beam([(.415, .30, -1.02), (.415, .46, -1.10), (.415, .545, -1.24), (.415, .548, -1.50), (.415, .545, -1.960)], [.058, .056, .052, .050, .050], [.080, .078, .074, .070, .066], .010, 30)
    plate = prism(rrect(.085, .100, .012, .415, .545), "z", -1.966, -1.958, .001)
    hang = [beam([(.392, .52, z), (.376, .40, z), (.362, .225, z)], .016, .044, .005, 14) for z in (-1.655, -1.245)]
    hang += [join(*[box((.425, .490, z + d), (.032, .062, .006), .002) for d in (-.021, .021)]) for z in (-1.610, -1.285)]
    foot = [ring(-.016, .016, .007, .018, (.362, .212, z), "z", 24) for z in (-1.655, -1.245)]
    bolts = [bolt((.415 + a * .032, .545 + b * .038, -1.966), "z", .005, .005, -1) for a in (-1, 1) for b in (-1, 1)]
    both("10-20-L-front-longitudinal-member", part("10-20-R-front-longitudinal-member", join(rail, plate, *hang, *foot, *bolts), "Coat", (.415, .54, -1.50)))

    domes = []
    for s in (-1, 1):
        x, z = s * .525, -1.457
        cup = lathe([(.690, .070), (.716, .066), (.724, .056), (.727, .030), (.722, .030), (.718, .054), (.712, .061), (.690, .065)], (x, 0, z), "y", 44)
        leg = beam([(s * .500, .700, z + .02), (s * .455, .640, z + .02), (s * .425, .570, z + .02)], .050, .012, .004, 12)
        leg2 = beam([(s * .500, .700, z - .04), (s * .455, .640, z - .04), (s * .425, .570, z - .04)], .050, .012, .004, 12)
        domes += [cup, leg, leg2, *[bolt((x + .047 * math.cos(a), .724, z + .047 * math.sin(a)), "y", .005, .005) for a in (.5, 2.6, 4.7)]]
    brace = pipe([(-.500, .735, -1.430), (-.440, .745, -1.330), (-.300, .752, -1.235), (0, .755, -1.205), (.300, .752, -1.235), (.440, .745, -1.330), (.500, .735, -1.430)], .0135, 18, 40)
    stays = [pipe([(s * .20, .753, -1.218), (s * .22, .765, -1.14), (s * .24, .775, -1.078)], .010, 14, 10) for s in (-1, 1)]
    part("10-25-C-front-crossmember-strut", join(*domes, brace, *stays), "Alu", (0, .74, -1.33))

    wall = [(-.545, .165), (.545, .165), (.545, .55), (.690, .66), (.680, .850), (.600, .885), (-.600, .885), (-.680, .850), (-.690, .66), (-.545, .55)]
    ribs = [(-.46, .68, .46, .68, .014), (-.50, .80, .50, .80, .014)] + [(x, .24, x, .60, .013) for x in (-.48, -.32, .14, .32, .48)]
    cowl = box((0, .888, -1.045), (1.20, .006, .062), .002)
    part("10-30-C-bulkhead-firewall", join(*[prism(hull([(u0, v0, w), (u1, v1, w)], 20), "z", -1.0790, -1.0645, .004) for u0, v0, u1, v1, w in ribs], cowl), "Coat", (0, .55, -1.07))
    sheet = part("sheet", prism(wall, "z", -1.0740, -1.0695, .0008), "Coat", (0, .55, -1.07), cut=[rod((-.215, .655, -1.071), "z", -.03, .03, .036, 28), rod((.18, .74, -1.071), "z", -.03, .03, .030, 28)])

    absorb(bpy.data.objects["10-30-C-bulkhead-firewall"], sheet)

    a = join(beam([(.735, .175, -.985), (.733, .50, -.985), (.722, .82, -.985), (.700, .890, -.955)], [.060, .056, .050, .044], [.090, .080, .066, .050], .010, 20),
             beam([(.700, .885, -.960), (.655, .955, -.820), (.612, 1.045, -.600), (.585, 1.115, -.420), (.560, 1.155, -.285)], .040, .036, .009, 24))
    both("10-35-L-a-pillar-structure", part("10-35-R-a-pillar-structure", a, "Coat", (.70, .85, -.95)))
    b = beam([(.735, .175, .245), (.735, .48, .250), (.722, .84, .262), (.668, .980, .285), (.590, 1.090, .315), (.540, 1.140, .330)], [.046, .046, .044, .040, .036, .034], [.120, .104, .080, .064, .054, .048], .011, 30)
    both("10-40-L-b-pillar-structure", part("10-40-R-b-pillar-structure", b, "Coat", (.72, .60, .25)))
    roof = join(beam([(.560, 1.155, -.285), (.545, 1.180, -.10), (.540, 1.178, .12), (.530, 1.140, .36), (.515, 1.060, .62), (.500, .955, .86), (.490, .840, 1.02)], .036, .032, .008, 34),
                beam([(.560, 1.152, -.285), (.40, 1.192, -.262), (.20, 1.212, -.250), (0, 1.218, -.246)], .034, .018, .005, 16))
    both("10-45-L-roof-rail-member", part("10-45-R-roof-rail-member", roof, "Coat", (.54, 1.16, .05)))

    # Extruded sill: the chambers show at both ends.
    outer = rrect(.096, .072, .010, .750, .197, 5)
    rows = [[(x, y, z) for x, y in outer] for z in (-1.010, .430)]
    cells = [prism(rrect(.026, .026, .003, x, y, 3), "z", a0, a1) for x in (.718, .750, .782) for y in (.180, .214) for a0, a1 in ((-1.02, -.93), (.35, .44))]
    both("10-50-L-side-sill-extrusion", part("10-50-R-side-sill-extrusion", loft(rows), "Alu", (.75, .197, -.29), cut=cells))

    hat = [(-.130, .156), (-.108, .156), (-.100, .222), (-.088, .231), (.088, .231), (.100, .222), (.108, .156), (.130, .156), (.130, .1525), (.1045, .1525), (.0965, .2195), (.086, .2275), (-.086, .2275), (-.0965, .2195), (-.1045, .1525), (-.130, .1525)]
    spine = loft([[(x, y, z) for x, y in hat] for z in (-1.00, -.30, .44)])
    straps = [box((0, .1525, z), (.250, .004, .045), .0015) for z in (-.72, -.10, .30)]
    beads = [box((0, .2315, z), (.150, .004, .018), .0015) for z in (-.85, -.68, -.51, -.34, -.17, 0, .17, .34)]
    part("10-55-C-transmission-tunnel-spine", join(spine, *straps, *beads), "Coat", (0, .20, -.28))

    cradle = [box((0, .348, 1.655), (.820, .024, .056), .008)]
    for s in (-1, 1):
        cradle += [beam([(s * .424, .340, 1.655), (s * .436, .48, 1.655), (s * .440, .70, 1.640)], [.024, .020, .030], [.070, .050, .060], .006, 16),
                   beam([(s * .505, .30, .505), (s * .470, .56, .570), (s * .392, .725, .700), (s * .380, .745, .90), (s * .385, .745, 1.15), (s * .440, .745, 1.45), (s * .445, .740, 1.860)], [.060, .056, .050, .048, .048, .048, .046], [.070, .066, .062, .060, .060, .060, .056], .010, 44),
                   *[box((s * x, .345, 1.655), (.008, .034, .040), .002) for x in (.10, .20, .30)], bolt((s * .30, .360, 1.655), "y", .008, .006)]
    for s in (-1, 1):  # rear damper seats
        cradle += [beam([(s * .385, .748, 1.08), (s * .478, .748, 1.08)], .090, .010, .003), ring(.740, .750, .014, .048, (s * .478, 0, 1.08), "y", 36)]
    cradle.append(beam([(-.445, .740, 1.850), (-.25, .745, 1.895), (0, .747, 1.908), (.25, .745, 1.895), (.445, .740, 1.850)], .036, .046, .008, 24))
    part("10-60-C-rear-engine-carrier-subframe", join(*cradle), "Alu", (0, .55, 1.40))

    member = [box((0, .1620, z), (.680, .028, .052), .010) for z in (.885, 1.135)] + [box((x, .1620, 1.01), (.044, .020, .230), .007) for x in (-.30, 0, .30)]
    for s in (-1, 1):
        for z in (.885, 1.135):
            member += [beam([(s * .332, .160, z), (s * .338, .30, z), (s * .336, .44, z), (s * .366, .715, z)], [.036, .026, .026, .030], [.054, .040, .040, .040], .007, 18), ring(-.014, .014, .006, .016, (s * .338, .420 if z < 1 else .222, z), "z", 22)]
    part("10-65-C-rear-suspension-crossmember", join(*member), "Alu", (0, .30, 1.01))

    rings = [beam([(.415, .545, -2.245), (.415, .545, -1.968)], .066, .078, .012)]
    crush = [loft([[(.415 + x * k, .545 + y * k, z) for x, y in rrect(.066, .078, .012, 0, 0, 3)] for z, k in ((z0 - .006, 1.0), (z0, 1.07), (z0 + .006, 1.0))]) for z0 in (-2.21, -2.16, -2.11, -2.06, -2.01)]
    bumper = beam([(.50, .545, -2.235), (.36, .545, -2.262), (.18, .545, -2.278), (0, .545, -2.283)], .034, .090, .009, 16)
    both("10-70-FL-crash-box-element", part("10-70-FR-crash-box-element", join(*rings, *crush, bumper), "Alu", (.415, .545, -2.10)))


# ─── 45 Steering ──────────────────────────────────────────────────────────────────────
def build_steering():
    y, z = .313, -1.337
    slope = lambda shape, c: move(spin(shape, "x", -45), *c)  # the column climbs at 45 degrees towards the driver
    tube = lathe([(-.300, .0), (-.300, .027), (-.296, .029), (-.282, .029), (-.278, .0235), (.278, .0235), (.282, .029), (.296, .029), (.300, .027), (.300, 0)], (0, y, z), "x", 40)
    tower = [slope(lathe([(-.085, 0), (-.085, .020), (-.080, .024), (-.030, .024), (-.026, .030), (-.012, .030), (-.010, .026), (-.002, .026), (-.002, 0)], (0, 0, 0), "z", 36), (-.220, .400, -1.320)), box((-.220, .334, -1.345), (.056, .052, .052), .012)]
    drive = [box((.172, .338, -1.343), (.060, .060, .058), .013)]
    feet = []
    for x in (-.120, .060):
        feet += [ring(x - .016, x + .016, .0235, .0300, (0, y, z), "x", 36), box((x, y - .004, z + .024), (.030, .016, .030), .004), box((x, y - .004, z - .024), (.030, .016, .030), .004), bolt((x, y + .004, z + .030), "y", .006, .006), bolt((x, y + .004, z - .030), "y", .006, .006)]
    part("45-10-C-steering-rack", join(tube, *tower, *drive, *feet), "Cast", (0, y, z))

    m = (.172, .381, -1.353)
    motor = [lathe([(.030, 0), (.030, .030), (.034, .034), (.110, .034), (.114, .031), (.116, 0)], m, "x", 44), lathe([(-.034, 0), (-.034, .024), (-.030, .028), (.028, .028), (.032, .037), (.038, .037), (.038, 0)], m, "x", 44)]
    motor += [box((m[0] + .080, m[1] + .030, m[2] - .002), (.056, .020, .050), .004), connector((m[0] + .080, m[1] + .030, m[2] - .024), 3, "z", -1)]
    motor += [bolt((m[0] + .038, m[1] + .033 * math.cos(a), m[2] + .033 * math.sin(a)), "x", .0035, .004) for a in (.6, 2.2, 3.8, 5.4)]
    part("45-20-C-electric-assist-servo-motor", join(*motor), "Cast", m)

    # Tie rod: from the rack end to the rear ear of the wheel upright
    a, b = (.318, y, z), (.676, .378, -1.384)
    at = lambda t: tuple(a[k] + (b[k] - a[k]) * t for k in range(3))
    rod_ = [pipe([at(0), at(.4), at(.80)], .0070, 18, 8), pipe([at(.66), at(.72), at(.80)], .0110, 6, 6), pipe([at(.79), at(.86), at(.94)], .0090, 18, 8)]
    joint = [lathe([(-.016, 0), (-.016, .012), (-.012, .0155), (.008, .0155), (.012, .013), (.020, .009), (.022, 0)], b, "y", 30), rod(b, "y", .018, .034, .0055, 16), prism(circle(.0095, 6, b[2], b[0]), "y", b[1] + .030, b[1] + .038, .001)]
    ball = lathe([(-.014, 0), (-.012, .007), (-.006, .0125), (0, .014), (.006, .0125), (.012, .007), (.014, 0)], a, "x", 26)
    both("45-30-L-tie-rod-inner-outer", part("45-30-R-tie-rod-inner-outer", join(*rod_, *joint, ball), "Steel", b))

    low, high = (-.220, .412, -1.308), (-.220, .712, -1.008)
    mid = tuple((low[k] + high[k]) / 2 for k in range(3))
    half = math.dist(low, high) / 2
    col = [rod((0, 0, 0), "z", -half + .030, .010, .0105, 24), rod((0, 0, 0), "z", -.030, half - .030, .0145, 28), ring(-.034, -.024, .0145, .0175, (0, 0, 0), "z", 28)]
    for s in (-1, 1):  # universal joints: two forks and a cross
        c = s * (half - .012)
        for k, axis in ((-1, "x"), (1, "y")):
            for q in (-1, 1):
                u = q * .0125
                col.append(box((u, 0, c + k * s * -.010) if axis == "x" else (0, u, c - k * s * .010), (.006, .018, .026) if axis == "x" else (.018, .006, .026), .002))
        col += [rod((0, 0, c), "x", -.0155, .0155, .0045, 14), rod((0, 0, c), "y", -.0155, .0155, .0045, 14), rod((0, 0, c), "z", s * .018 - .006, s * .018 + .006, .0140, 24)]
    part("45-40-C-steering-column-intermediate", slope(join(*col), mid), "Steel", mid)

    t = (-.220, .400 - .030, -1.320 - .030)
    sensor = slope(join(lathe([(-.016, .0245), (-.016, .034), (-.013, .037), (.013, .037), (.016, .034), (.016, .0245)], (0, 0, 0), "z", 40), box((0, .040, 0), (.034, .018, .026), .004), connector((.014, .040, 0), 2, "x")), t)
    part("45-50-C-steering-torque-sensor", sensor, "Polymer", t)

    prof = [(.276, .0300), (.286, .0310), (.290, .0295)]
    for i in range(9):
        r = .0330 - .0016 * i
        prof += [(.294 + i * .0125, r - .0060), (.300 + i * .0125, r)]
    prof += [(.407, .0125), (.418, .0125), (.418, .0085)]
    boot = lathe(prof + [(.407, .0085), (.294, .0235), (.276, .0240), (.276, .0300)], (0, y, z), "x", 40)
    both("45-60-L-rack-protective-bellows", part("45-60-R-rack-protective-bellows", boot, "Polymer", (.34, y, z)))


# ─── 60 Cooling ───────────────────────────────────────────────────────────────────────
def build_cooling():
    w, h, t = .640, .360, .036
    core = heat_core(w, h, t, 26, 96)
    tanks = [loft([[(s * (w / 2 + x), y, z) for x, z in rrect(.040 * k, .058 * k, .012 * k, .020, 0, 4)] for y, k in ((-.196, .7), (-.190, .95), (-.184, 1), (.184, 1), (.190, .95), (.196, .7))]) for s in (-1, 1)]
    frame = [box((0, s * .189, 0), (w + .02, .016, .044), .004) for s in (-1, 1)]
    tank_ribs = [box((s * (w / 2 + .041), y, 0), (.005, .006, .050), .001) for s in (-1, 1) for y in (-.14, -.07, 0, .07, .14)]
    necks = [spin(ring(-.040, .004, .0165, .0195, (0, 0, 0), "z", 28), "y", 180) for _ in (0, 1)]
    necks = [move(n, s * .340, -.150, .026) for n, s in zip(necks, (-1, 1))]
    necks += [move(ring(.060, .066, .0195, .0215, (0, 0, 0), "z", 28), s * .340, -.150, 0) for s in (-1, 1)]
    feet = [join(box((s * .250, -.204, 0), (.040, .016, .030), .004), rod((s * .250, 0, 0), "y", -.232, -.210, .010, 18)) for s in (-1, 1)]
    lugs = [box((s * .372, .150, 0), (.030, .028, .010), .003) for s in (-1, 1)]
    # Fan cowl: a flat plate with two round openings, standing just behind the core.
    cowl = prism(rrect(.640, .366, .030, 0, 0, 6), "z", .026, .032, .001)
    holes = [rod((s * .160, 0, .029), "z", -.02, .02, .1535, 64) for s in (-1, 1)]
    lips = [ring(.032, .052, .1535, .1570, (s * .160, 0, 0), "z", 64) for s in (-1, 1)]
    struts = [beam([(s * .160 + .026 * math.cos(a), .026 * math.sin(a), .060), (s * .160 + .1555 * math.cos(a + .25), .1555 * math.sin(a + .25), .047)], .009, .005, .002) for s in (-1, 1) for a in (.4, 1.66, 2.91, 4.17, 5.43)]
    motors = [rod((s * .160, 0, 0), "z", .052, .088, .030, 32, .004) for s in (-1, 1)]
    part("60-10-C-central-racing-radiator", lean(join(core, *tanks, *frame, *tank_ribs, *necks, *feet, *lugs, *lips, *struts, *motors)), "Alu", RAD, fuse=[])
    # The cowl plate is cut on its own, so the exact boolean never touches the fine core.
    plate = part("cowl", lean(cowl), "Alu", RAD, cut=[lean(c) for c in holes])
    rad = bpy.data.objects["60-10-C-central-racing-radiator"]
    absorb(rad, plate)

    for tag, s in (("L", -1), ("R", 1)):
        c = lean((([(s * .160, 0, .042)]), []))[0][0]
        blades = []
        for i in range(9):
            a0 = TAU * i / 9
            rows = []
            for k in range(7):
                r = .026 + (.143 - .026) * k / 6
                chord, pitch, sweep = .040 + .016 * k / 6, math.radians(46 - 24 * k / 6), .22 * (k / 6) ** 1.6
                loop = []
                for u, v in [(-.5, 0), (-.25, .045), (.1, .055), (.5, .008), (.5, -.008), (.1, .012), (-.25, .005)]:
                    x, z = u * chord * math.cos(pitch) - v * chord * math.sin(pitch), u * chord * math.sin(pitch) + v * chord * math.cos(pitch)
                    a = a0 + sweep + x / r
                    loop.append((r * math.cos(a), r * math.sin(a), z * .55))
                rows.append(loop)
            blades.append(loft(rows))
        hub = lathe([(-.014, 0), (-.014, .018), (-.008, .028), (.008, .029), (.008, 0)], (0, 0, 0), "z", 36)
        rim = ring(-.008, .008, .1420, .1450, (0, 0, 0), "z", 72)
        wheel = spin(join(hub, rim, *blades), "x", LEAN)
        part(f"60-30-{tag}-electric-cooling-fan", move(wheel, *c), "Polymer", c)

    # Outlet duct: from the back of the fans, curving up to the two bonnet outlets.
    phi0, phi1 = math.radians(-LEAN), math.radians(100)
    n0 = (math.sin(phi0), math.cos(phi0))
    p0 = (RAD[1] + .066 * n0[0], RAD[2] + .066 * n0[1])
    p3 = (.752, -1.472)
    p1, p2 = (p0[0] + .13 * n0[0], p0[1] + .13 * n0[1]), (p3[0] - .12 * math.sin(phi1), p3[1] - .12 * math.cos(phi1))

    def section(t, grow):
        b = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
        y, z = (sum(b[i] * p[k] for i, p in enumerate((p0, p1, p2, p3))) for k in (0, 1))
        f = phi0 + (phi1 - phi0) * (t * t * (3 - 2 * t))
        hw, hh = .322 + (.366 - .322) * t + grow, .184 + .004 * t + grow
        return [(u, y + v * math.cos(f), z - v * math.sin(f)) for u, v in rrect(2 * hw, 2 * hh, .030, 0, 0, 6)]

    T = [i / 20 for i in range(21)]
    shell = loft([section(t, .0028) for t in T] + [section(t, 0) for t in reversed(T)], closed=True)
    flange = loft([section(1, .0028), section(1, .014), section(.994, .014), section(.994, .0028)], closed=True)
    beads = [loft([section(t - .008, .0028), section(t, .0065), section(t + .008, .0028), section(t, .001)], closed=True) for t in (.22, .46, .70)]
    part("60-12-C-carbon-radiator-air-duct", join(shell, flange, *beads), "Carbon", (0, .60, -1.58))

    c = (.560, .340, -1.925)
    cooler = [heat_core(.215, .190, .046, 14, 40)]
    cooler += [loft([[(s * .1075 + x, y, z) for x, z in rrect(.034 * k, .054 * k, .010 * k, s * .014, 0, 4)] for y, k in ((-.104, .75), (-.098, 1), (.098, 1), (.104, .75))]) for s in (-1, 1)]
    cooler += [box((0, s * .099, 0), (.225, .008, .050), .002) for s in (-1, 1)]
    cooler += [move(ring(.020, .052, .0085, .0115, (0, 0, 0), "z", 22), -.122, y, 0) for y in (-.06, .06)] + [move(prism(circle(.0150, 6), "z", .034, .046, .001), -.122, y, 0) for y in (-.06, .06)]
    cooler += [box((s * .126, y, 0), (.018, .022, .006), .002) for s in (-1, 1) for y in (-.07, .07)]
    lines = [pipe([(-.122, y, .050), (-.126, y - .01, .085), (-.160, y * .5 - .02, .105), (-.205, y * .3 - .04, .100)], .0085, 14, 18) for y in (-.06, .06)]
    both("60-20-L-auxiliary-oil-cooler", part("60-20-R-auxiliary-oil-cooler", move(spin(join(*cooler, *lines), "y", -14), *c), "Alu", c))

    x0, z0 = -.300, 1.765
    sect = lambda y, k, dx=0: [(x0 + u * k + dx, y, z0 + v * k) for u, v in rrect(.155, .118, .030, 0, 0, 6)]
    jar = loft([sect(y, k) for y, k in ((.510, .70), (.514, .86), (.524, .97), (.540, 1), (.604, 1), (.607, 1.025), (.613, 1.025), (.616, 1), (.676, 1), (.694, .95), (.706, .80), (.711, .58))])
    cap = lathe([(.708, .020), (.716, .0235), (.720, .0235), (.738, .0225), (.741, .0195), (.741, 0)], (x0 + .030, 0, z0), "y", 32)
    ribs = [box((x0 + .030 + .0235 * math.cos(a), .729, z0 + .0235 * math.sin(a)), (.0025, .016, .0025), .0006) for a in [TAU * i / 18 for i in range(18)]]
    stubs = [rod((x0 - .060, .690, z0), "y", 0, .028, .0055, 16), rod((x0 + .040, .512, z0), "y", -.028, .006, .0110, 20)]
    part("60-40-C-coolant-expansion-tank", join(jar, cap, *ribs, *stubs, box((x0 - .082, .66, z0), (.028, .034, .006), .002)), "Bottle", (x0, .61, z0))

    def line(s):
        end = lean(([(s * .340, -.150, .060)], []))[0][0]
        path = [end, (s * .325, end[1] - .028, end[2] + .060), (s * .250, .190, -1.540), (s * .150, .160, -1.380), (s * .065, .160, -1.150), (s * .052, .188, -.960), (s * .052, .190, -.40), (s * .052, .190, .30), (s * .075, .178, .450), (s * .190, .215, .570), (s * .272, .400, .655), (s * .274, .560, .790), (s * .262, .625, .960), (s * .225, .628, 1.110), (s * .165, .604, 1.205)]
        tube = pipe(path, .0165, 20, 150)
        sleeves = [pipe([path[i], tuple((path[i][k] + path[i + 1][k]) / 2 for k in range(3))], .0188, 20, 6) for i in (0,)]
        clips = [ring(z - .005, z + .005, .0165, .0200, (s * .052, .190, 0), "z", 24) for z in (-.80, -.40, .0, .28)]
        neck = lathe([(-.012, .026), (-.008, .027), (-.002, .027), (.0, .019), (.016, .019)], (s * .165, .604, 1.205), "z", 28)
        return join(tube, *sleeves, *clips)
    part("60-50-L-coolant-tunnel-pipe-feed", line(-1), "Alu", (-.052, .19, -.35))
    part("60-50-R-coolant-tunnel-pipe-return", line(1), "Alu", (.052, .19, -.35))

    # Turns about its shaft, so only the round parts are drawn.
    p = (.128, .486, 1.690)
    grooves = []
    for i in range(6):
        grooves += [(.006 + i * .0032, .0400), (.0076 + i * .0032, .0380)]
    wheel = lathe([(.002, .010), (.002, .036), (.004, .0400), *grooves, (.0262, .0400), (.028, .036), (.028, .026), (.012, .022), (.012, .012), (.032, .012), (.034, .010), (.034, 0)], p, "z", 56)
    body = lathe([(-.040, .0), (-.040, .030), (-.036, .036), (-.022, .037), (-.016, .030), (-.006, .022), (.002, .020), (.002, 0)], p, "z", 48)
    part("60-60-C-water-pump-mechanical", join(wheel, body, *[bolt((p[0] + .018 * math.cos(a), p[1] + .018 * math.sin(a), p[2] + .012), "z", .004, .004) for a in (0, TAU / 3, 2 * TAU / 3)]), "Alu", p)


def absorb(target, extra):
    """Join two finished meshes, keeping the target's pivot and name."""
    for o in bpy.data.objects:
        o.select_set(o in (target, extra))
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()


# ─── 70 Fuel ──────────────────────────────────────────────────────────────────────────
def build_fuel():
    c = (0, .530, -1.192)
    sect = lambda y, k, lx=0: [(u * (k + lx), y, c[2] + v * k) for u, v in rrect(.740, .196, .045, 0, 0, 7)]
    body = loft([sect(y, k) for y, k in ((.335, .80), (.338, .90), (.348, .975), (.364, 1), (.515, 1), (.519, 1.018), (.527, 1.018), (.531, 1), (.660, 1), (.682, .975), (.696, .90), (.700, .78))])
    column = pipe([(-.22, .30, -1.42), (-.22, .655, -1.065), (-.22, .80, -.92)], .036, 24, 8)
    straps = []
    for x in (-.300, .300):
        rows = [[(x + dx, y, z) for dx, (y, z) in ((-.014, p), (.014, p), (.014, q), (-.014, q))] for p, q in zip([(.700, -1.293), (.702, -1.290), (.7035, -1.27), (.7035, -1.11), (.702, -1.094), (.700, -1.091)], [(.696, -1.293), (.697, -1.289), (.699, -1.27), (.699, -1.11), (.697, -1.095), (.696, -1.091)])]
        straps.append(loft(rows))
    part("70-10-C-fuel-tank-composite", body, "Polymer", c, cut=[column])

    def module(x, top, bottom, r, head):
        out = [lathe([(top - .004, 0), (top - .004, head), (top, head + .002), (top + .006, head + .002), (top + .009, head - .004), (top + .010, 0)], (x, 0, c[2]), "y", 44),
               rod((x, 0, c[2]), "y", bottom, bottom + (top - bottom) * .55, r, 36, .003)]
        out += [rod((x + a * r * .7, 0, c[2] + .004), "y", bottom + .02, top, .004, 12) for a in (-1, 1)]
        return out
    pump = module(.140, .700, .352, .043, .060)
    pump += [ring(y, y + .006, .043, .0455, (.140, 0, c[2]), "y", 40) for y in (.39, .44, .49)]
    pump += [connector((.120, .716, c[2] - .03), 3, "y"), pipe([(.160, .705, c[2] + .01), (.160, .735, c[2] + .01), (.175, .742, c[2] + .03), (.200, .742, c[2] + .05)], .0055, 12, 16)]
    pump += [bolt((.140 + .054 * math.cos(a), .708, c[2] + .054 * math.sin(a)), "y", .004, .0035) for a in [TAU * i / 8 for i in range(8)]]
    part("70-20-C-internal-fuel-pump-module", join(*pump), "Alu", (.140, .53, c[2]))

    sender = [lathe([(.697, 0), (.697, .034), (.703, .036), (.708, .034), (.709, 0)], (-.060, 0, c[2]), "y", 36), rod((-.060, 0, c[2]), "y", .370, .700, .0055, 14), box((-.060, .520, c[2] + .008), (.026, .060, .010), .003)]
    sender += [pipe([(-.060, .520, c[2] + .012), (-.030, .505, c[2] + .012), (.020, .470, c[2] + .010)], .0020, 8, 12), rod((.022, .470, c[2]), "z", -.014, .030, .014, 24, .003), connector((-.060, .712, c[2]), 2, "y")]
    part("70-40-C-fuel-level-sender-unit", join(*sender), "Alu", (-.060, .54, c[2]))

    neck = pipe([(.330, .640, c[2]), (.400, .690, c[2] + .005), (.500, .735, c[2] + .010), (.600, .760, c[2] + .015), (.700, .782, c[2] + .020)], [.026, .026, .025, .025, .027], 28, 40)
    bellows = [loft([[(p[0] + dx, p[1] + dy + r * math.cos(a), p[2] + r * math.sin(a)) for a in [TAU * i / 28 for i in range(28)]] for dx, dy, r in ((-.004, -.0018, .0255), (0, 0, .0295), (.004, .0018, .0255))]) for p in [(.480 + i * .010, .7275 + i * .0036, c[2] + .0095) for i in range(6)]]
    cap = move(spin(join(lathe([(-.004, .027), (.0, .036), (.012, .037), (.018, .034), (.020, 0)], (0, 0, 0), "x", 40), box((.024, 0, 0), (.016, .012, .050), .004)), "z", 18), .700, .782, c[2] + .020)
    flange = spin(ring(-.005, .003, .025, .040, (0, 0, 0), "x", 36), "z", 30)
    part("70-30-R-fuel-filler-neck-cap", join(neck, *bellows, cap, move(flange, .362, .662, c[2])), "Polymer", (.52, .73, c[2]))

    v = (-.150, .700, c[2] + .030)
    part("70-50-C-fuel-tank-vent-evap-valve", join(lathe([(.0, .018), (.004, .020), (.010, .016), (.030, .016), (.036, .012), (.038, 0)], v, "y", 32), pipe([(v[0], v[1] + .024, v[2]), (v[0] - .030, v[1] + .026, v[2]), (v[0] - .055, v[1] + .018, v[2] - .004)], .0045, 12, 12), connector((v[0] + .014, v[1] + .018, v[2]), 1, "x")), "Polymer", v)
    q = (-.300, .752, c[2] + .005)
    can = [loft([[(q[0] + x, q[1] + y * k, q[2] + z_ * k) for y, z_ in rrect(.072, .100, .022, 0, 0, 5)] for x, k in ((-.075, .85), (-.071, .97), (-.064, 1), (.064, 1), (.071, .97), (.075, .85))])]
    can += [loft([[(q[0] + x + d, q[1] + y * k, q[2] + z_ * k) for y, z_ in rrect(.072, .100, .022, 0, 0, 5)] for d, k in ((-.003, 1), (0, 1.03), (.003, 1))]) for x in (-.040, -.013, .013, .040)]
    can += [rod((q[0], q[1] + .012, q[2] + z_), "x", .070, .098, .007, 16) for z_ in (-.022, .022)]
    part("70-60-C-carbon-evap-canister", join(*can), "Polymer", q)

    def line(s):
        path = [(.200, .742, c[2] + .050), (.235, .690, -1.088), (.240, .40, -1.076), (.190, .190, -1.060), (.098, .168, -.960), (.092, .168, -.50), (.092, .168, .30), (.110, .172, .470), (.215, .215, .590), (.300, .400, .668), (.306, .580, .800), (.300, .650, 1.00), (.255, .662, 1.180), (.200, .640, 1.255 - (.028 if s < 0 else 0))]
        path[0] = path[0] if s > 0 else (.110, .715, c[2] + .06)
        path[1] = path[1] if s > 0 else (.150, .700, -1.088)
        tube = pipe([(s * x, y, z) for x, y, z in path], .0042, 12, 130)
        clips = [box((s * .092, .168, z), (.014, .014, .010), .002) for z in (-.84, -.52, -.20, .24)]
        ends = [rod((s * .098, .168, -.93), "z", -.012, .012, .0068, 14)]
        return join(tube, *clips, *ends)
    part("70-70-L-fuel-feed-line-underfloor", line(-1), "Steel", (-.092, .168, -.35))
    part("70-70-R-fuel-return-line-underfloor", line(1), "Steel", (.092, .168, -.35))
    f = (-.092, .174, .080)
    part("70-80-C-inline-micro-fuel-filter", lathe([(-.050, .0045), (-.040, .0045), (-.036, .010), (-.030, .0135), (-.026, .0140), (.026, .0140), (.030, .0135), (.036, .010), (.040, .0045), (.050, .0045)], f, "z", 32), "Alu", f)


# ─── 75 Electronics ───────────────────────────────────────────────────────────────────
def build_electronics():
    b = (0, .292, -1.535)
    case = [box(b, (.236, .116, .140), .006), box((0, b[1] + .064, b[2]), (.240, .016, .144), .005), box((0, b[1] - .060, b[2]), (.256, .008, .160), .003)]
    case += [box((x, b[1] - .004, b[2] + s * .0705), (.004, .096, .003), .001) for x in (-.09, -.06, -.03, 0, .03, .06, .09) for s in (-1, 1)]
    posts = [join(lathe([(.066, .013), (.074, .013), (.075, .0085), (.092, .0080), (.093, 0)], (s * .085, b[1], b[2] + .035), "y", 24), box((s * .085, b[1] + .084, b[2] + .035), (.030, .014, .026), .003)) for s in (-1, 1)]
    bar = [box((0, b[1] + .075, b[2] - .02), (.262, .006, .022), .002)] + [rod((s * .127, 0, b[2] - .02), "y", b[1] - .058, b[1] + .084, .003, 10) for s in (-1, 1)]
    cables = [pipe([(s * .097, b[1] + .084, b[2] + .035), (s * .130, b[1] + .090, b[2] + .050), (s * .165, b[1] + .045, b[2] + .045), (s * .175, b[1] - .02, b[2] + .035)], .0065, 12, 20) for s in (-1, 1)]
    part("75-10-C-lithium-starter-battery-12v", join(*case, *posts, *bar, *cables), "Polymer", b)

    hang = [box((s * .052, .024, z), (.014, .060, .004), .0015) for s in (-1, 1) for z in (-.045, .045)]
    for name, s in (("75-20-C-engine-control-unit", -1), ("75-22-C-transmission-control-unit", 1)):
        size = (.120, .030, .150) if s < 0 else (.104, .030, .120)
        plugs = ((-.24, 4), (.24, 4)) if s < 0 else ((0, 5),)
        at = (s * .372, .655, .800)
        part(name, move(join(control_box(size, plugs), *hang), *at), "Cast", at)
    at = (-.600, .480, -.985)
    part("75-24-C-body-control-module", move(spin(control_box((.150, .032, .115), ((-.3, 4), (0, 3), (.3, 4)), fins=False), "x", 90), *at), "Polymer", at)
    at = (.585, .480, -.985)
    part("75-26-C-chassis-dynamics-controller", move(spin(control_box((.135, .032, .105), ((-.25, 4), (.25, 4))), "x", 90), *at), "Cast", at)

    at = (-.455, .735, -.990)
    fuse = [box((0, 0, 0), (.170, .110, .040), .006), box((0, 0, .022), (.160, .100, .010), .004)]
    fuse += [box((-.062 + i * .0138, .018 - j * .030, .030), (.0085, .020, .010), .001) for i in range(10) for j in range(2)]
    fuse += [box((-.050 + i * .034, .040, .034), (.026, .014, .018), .002) for i in range(4)]
    fuse += [connector((x, -.050, 0), 4, "y", -1) for x in (-.045, .045)]
    part("75-30-C-power-distribution-fusebox", move(join(*fuse), *at), "Polymer", at)

    def loom(points, r, count):
        tube = pipe(points, r, 12, count)
        P = curve(points, count)
        ties = []
        for i in range(4, len(P) - 2, 7):
            p, q = P[i], P[i + 1]
            m = math.dist(p, q)
            d = tuple((q[k] - p[k]) / m * .0022 for k in range(3))
            ties.append(pipe([tuple(p[k] - d[k] for k in range(3)), p, tuple(p[k] + d[k] for k in range(3))], r * 1.20, 12, 3))
        return join(tube, *ties)
    trunk = loom([(-.360, .690, -.985), (-.200, .560, -.990), (-.060, .330, -1.000), (0, .222, -.930), (0, .211, -.60), (0, .211, .20), (0, .205, .440), (.06, .300, .560), (.14, .520, .620), (.18, .690, .660)], .0095, 90)
    branches = [loom([(-.060, .330, -1.0), (-.300, .400, -1.000), (-.540, .455, -.990)], .0050, 24), loom([(-.060, .330, -1.0), (.250, .400, -1.000), (.530, .455, -.990)], .0050, 28),
                loom([(-.200, .560, -.990), (-.300, .700, -.860), (-.370, .820, -.640), (-.375, .870, -.540)], .0045, 24), loom([(-.200, .560, -.990), (-.080, .680, -.840), (0, .760, -.600), (0, .790, -.510)], .0045, 24),
                loom([(.18, .690, .660), (.27, .715, .760), (.372, .700, .880), (.372, .655, .905)], .0050, 20), loom([(.14, .520, .620), (-.10, .690, .650), (-.300, .712, .760), (-.360, .690, .900), (-.350, .655, .920)], .0050, 30)]
    part("75-40-C-main-tunnel-wiring-harness", join(trunk, *branches), "Polymer", (0, .211, -.20))

    sub = []
    for s, zs in ((1, (1.518, 1.400, 1.282)), (-1, (1.490, 1.372, 1.254))):
        sub.append(loom([(s * .320, .690, .940), (s * .330, .660, 1.120), (s * .352, .575, 1.200), (s * .372, .560, 1.300), (s * .372, .560, 1.450), (s * .368, .556, 1.560)], .0060, 44))
        for z in zs:
            sub += [loom([(s * .372, .560, z - .02), (s * .405, .545, z - .006), (s * .420, .505, z), (s * .408, .470, z)], .0032, 14), loom([(s * .372, .560, z - .03), (s * .330, .600, z - .02), (s * .285, .645, z - .01)], .0028, 12)]
    sub.append(loom([(.320, .690, .940), (.200, .700, .985), (0, .705, 1.000), (-.200, .700, .985), (-.320, .690, .940)], .0055, 36))
    part("75-42-C-engine-sub-harness-loom", join(*sub), "Polymer", (0, .60, 1.25))

    # Headlamp: four projector modules on a finned carrier, behind the clear cover.
    hc = (.668, .655, -2.000)
    lamp = [box((0, 0, .012), (.196, .116, .014), .006)]
    lamp += [box(((i - 7) * .0125, 0, .046), (.0026, .100, .056), .0008) for i in range(15)]
    for x in (-.047, .047):
        for y in (-.027, .027):
            lamp += [lathe([(.006, .0265), (-.030, .0265), (-.036, .0245), (-.036, .0215), (-.031, .0210), (-.036, .0190), (-.0415, .0140), (-.0440, .0070), (-.0448, 0)], (x, y, 0), "z", 36), ring(-.020, -.012, .0265, .0285, (x, y, 0), "z", 36)]
    lamp += [box((0, -.072, .030), (.110, .026, .070), .005), connector((.030, -.072, .060), 3), *[box((s * .104, y, .012), (.020, .018, .006), .002) for s in (-1, 1) for y in (-.03, .04)]]
    both("75-50-FL-matrix-led-headlight-unit", part("75-50-FR-matrix-led-headlight-unit", move(spin(join(*lamp), "y", -24), *hc), "Lens", hc))

    arc = [(.810, 1.675), (.765, 1.742), (.705, 1.838), (.635, 1.905), (.535, 1.952), (.390, 1.990), (.200, 2.018), (0, 2.026)]
    run = [(x, .768, z) for x, z in arc] + [(-x, .768, z) for x, z in arc[-2::-1]]
    strip = beam(run, .026, .010, .003, 96, across=(0, 1, 0))
    ends = [join(box((s * .735, .766, 1.765), (.030, .060, .090), .008), connector((s * .700, .766, 1.765), 3, "x", -s)) for s in (-1, 1)]
    part("75-55-C-oled-taillight-lightbar", join(strip, *ends), "Lamp", (0, .768, 1.95))

    for tag, s in (("FL", -1), ("FR", 1)):
        at = (s * .292, .318, 1.636)
        probe = join(lathe([(-.012, .0055), (.000, .0055), (.002, .0085), (.006, .0085), (.030, .0075), (.034, .0055), (.046, .0050)], (0, 0, 0), "y", 24), prism(circle(.0115, 6), "y", .004, .014, .0008),
                     pipe([(0, .044, 0), (0, .075, .002), (s * .040, .120, .010), (s * .090, .200, .012)], .0032, 10, 22))
        part(f"75-80-{tag}-lambda-oxygen-sensor-wideband", move(spin(probe, "z", -s * 12), *at), "Steel", at)
    at = (-.045, .632, 1.168)
    part("75-85-C-crankshaft-position-sensor", move(join(rod((0, 0, 0), "y", -.048, .004, .008, 22), box((0, .006, 0), (.046, .010, .020), .003), box((0, .018, 0), (.022, .018, .018), .003), bolt((.016, .011, 0), "y", .004, .004), pipe([(0, .020, -.008), (0, .024, -.030), (.010, .040, -.060)], .0035, 10, 12)), *at), "Polymer", at)
    at = (0, .2460, .395)
    part("75-90-C-inertial-measurement-unit-6axis", move(control_box((.062, .022, .052), ((0, 3),), fins=False), *at), "Cast", at)


# ─── 85 Climate ───────────────────────────────────────────────────────────────────────
def build_climate():
    cond = [heat_core(.600, .300, .014, 30, 90)] + [lathe([(-.160, 0), (-.160, .008), (-.157, .011), (.157, .011), (.160, .008), (.160, 0)], (s * .308, 0, 0), "y", 20) for s in (-1, 1)]
    cond += [box((0, s * .153, 0), (.610, .006, .016), .0015) for s in (-1, 1)] + [lathe([(-.100, 0), (-.100, .010), (-.096, .014), (.096, .014), (.100, .010), (.100, 0)], (.332, 0, 0), "y", 22)]
    cond += [rod((-.308, y, 0), "z", -.024, 0, .006, 14) for y in (-.10, .10)]
    n = (math.sin(math.radians(-LEAN)), math.cos(math.radians(-LEAN)))
    c = (0, RAD[1] - .052 * n[0], RAD[2] - .052 * n[1])
    part("85-10-C-lightweight-ac-condenser", lean(join(*cond), c), "Alu", c)

    p = (.225, .690, -.955)
    scroll = []
    for i in range(61):
        a = TAU * i / 60
        r = .052 + .024 * i / 60
        scroll.append((r * math.cos(a), r * math.sin(a)))
    house = join(prism(scroll[:-1], "x", -.036, .036, .004), prism(rrect(.034, .074, .005, .0615, -.030), "x", -.036, .036, .002))
    vanes = [box((.0365, .036 * math.cos(a), .036 * math.sin(a)), (.012, .008, .0022), .0005) for a in [TAU * i / 26 for i in range(26)]]
    grille = [ring(.034, .044, .042, .0465, (0, 0, 0), "x", 48), rod((0, 0, 0), "x", .030, .046, .014, 28, .003), ring(.040, .045, .024, .026, (0, 0, 0), "x", 36)]
    motor = rod((0, 0, 0), "x", -.072, -.034, .026, 30, .004)
    part("85-20-C-cabin-hvac-blower-fan", move(join(house, *vanes, *grille, motor, connector((-.060, -.026, 0), 2, "y", -1)), *p), "Polymer", p)

    e = (0, .690, -.955)
    evap = [heat_core(.190, .150, .038, 16, 44)] + [box((0, s * .080, 0), (.200, .012, .046), .004) for s in (-1, 1)] + [box((s * .099, 0, 0), (.008, .160, .044), .003) for s in (-1, 1)]
    evap += [pipe([(-.060 + k * .030, .078, -.010), (-.060 + k * .030, .100, -.020), (-.060 + k * .030, .100, -.060), (-.060 + k * .030, .100, -.100)], .006 + .002 * k, 12, 18) for k in (0, 1)]
    part("85-30-C-evaporator-core-microchannel", move(join(*evap), *e), "Alu", e)

    f = (.235, .815, -.965)
    filt = [box((0, 0, 0), (.190, .040, .120), .008), box((0, .022, 0), (.180, .008, .110), .003)] + [box(((i - 10) * .0078, .028, 0), (.0022, .008, .090), .0005) for i in range(21)]
    filt += [loft([[(x * k, y, z * k) for x, z in rrect(.110, .080, .014, 0, 0, 5)] for y, k in ((-.050, .82), (-.032, .95), (-.018, 1.05))])]
    part("85-40-C-cabin-air-pollen-filter-housing", move(join(*filt), *f), "Polymer", f)

    ducts = [beam([(s * .05, .745, -.875), (s * .12, .770, -.780), (s * .30, .775, -.720), (s * .52, .775, -.690), (s * .640, .782, -.620), (s * .655, .790, -.560)], [.055, .055, .050, .048, .050, .054], [.060, .060, .056, .054, .060, .078], .012, 34, across=(0, 1, 0)) for s in (-1, 1)]
    ducts += [beam([(s * .05, .745, -.875), (s * .100, .775, -.760), (s * .175, .800, -.640), (s * .205, .810, -.560)], [.055, .050, .048, .050], [.060, .060, .066, .082], .012, 22, across=(0, 1, 0)) for s in (-1, 1)]
    ducts += [beam([(0, .740, -.880), (0, .800, -.850), (0, .862, -.800)], [.120, .300, .560], [.060, .036, .016], .006, 18)]
    vanes = [box((s * x, y + dy, z + .004), (w, .003, .016), .001) for s in (-1, 1) for x, y, z, w in ((.655, .790, -.560, .070), (.205, .810, -.560, .074)) for dy in (-.015, -.005, .005, .015)]
    part("85-50-C-cockpit-air-duct-distribution", join(*ducts, *vanes), "Polymer", (0, .77, -.72))


reset()
build_structure()
build_steering()
build_cooling()
build_fuel()
build_electronics()
build_climate()
for system in ("10", "45", "60", "70", "75", "85"):
    export(system, os.path.join(EXPORTS, f"{system}.raw.glb"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "sources", "992_services.blend"))

if "--render" in sys.argv:
    render(os.path.join(ROOT, "blender", "renders", "assembly5_services"), (
        ("01_front_cooling_fuel", (1.55, 1.35, -3.05), (0, .48, -1.55), 42, lambda n: True),
        ("02_structure", (2.9, 2.0, -3.0), (0, .55, -.15), 42, lambda n: n.startswith("10")),
        ("03_radiator_fans", (.95, 1.15, -.85), (0, .47, -1.75), 42, lambda n: n.startswith(("60-10", "60-3", "60-2"))),
        ("04_fuel", (.95, 1.25, -2.25), (.05, .52, -1.15), 45, lambda n: n.startswith("70")),
        ("05_electronics_climate", (1.5, 1.5, -2.6), (0, .6, -.85), 42, lambda n: n.startswith(("75", "85"))),
        ("07_steering", (.75, .95, -2.25), (0, .36, -1.25), 42, lambda n: n.startswith("45")),
        ("06_rear", (1.5, 1.4, 3.0), (0, .55, 1.25), 42, lambda n: True),
    ), (((0, 2.2, -1.6), 1.8, 90), ((-2.0, 1.1, -2.4), 1.4, 60), ((2.0, 1.1, -.6), 1.4, 60), ((0, 1.8, 1.8), 1.6, 70)), (0, .5, -.5))
