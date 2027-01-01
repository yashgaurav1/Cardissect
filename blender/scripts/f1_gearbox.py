"""The McLaren F1 behind its engine: clutch, gears across the car, offset final drive, drive shafts, catalysts and silencer.

The gear ratios and final drive come from the car's record. The layout (shafts across the car, final drive beside the clutch,
four catalysts, one box across the tail) follows McLaren's 1992 press release; shapes are drawn by eye.
"""

import math

from f40_chassis import tube
from f40_engine import wheel as bladed
from mechanics_kit import PARTS, SIDES, SPEC, asm, lathe, ring_of, side
from mesh_kit import TAU, bolt, box, gear, hull, join, loft, move, pipe, prism, resample, ring, rod, rrect, spin

CY = PARTS["20-20-C-crankshaft"]["pos"][1]
IN = PARTS["30-15-C-transverse-gear-shaft"]["pos"][1:]  # height, distance along the car
OUT = PARTS["30-16-C-output-shaft-and-final-pinion"]["pos"][1:]
AXLE = PARTS["30-40-RL-rear-differential"]["pos"][1:]
FINAL = SPEC["finalDrive"]
RING_X = PARTS["30-42-C-differential-ring-gear"]["pos"][0]
Z_ENGINE = PARTS["20-22-C-flywheel"]["pos"][2] - .030


def meshed(t1, t2, a, b, width, bores, x, helix=.35):
    """Two gears on shafts that run across the car at a and b, sized by their teeth and turned so the teeth interlock."""
    d = math.dist(a, b)
    r1 = d * t1 / (t1 + t2)
    u = ((b[0] - a[0]) / d, (b[1] - a[1]) / d)

    def put(shape, at):  # drawn with the axis on z and the other gear towards +x
        return [(x + z, at[0] + u[0] * p - u[1] * q, at[1] + u[1] * p + u[0] * q) for p, q, z in shape[0]], shape[1]

    return put(gear(t1, r1, width, bores[0], helix=helix), a), put(gear(t2, d - r1, width, bores[1], helix=-helix, phase=0 if t2 % 2 else .5), b)


def teeth_for(ratio, total):
    """Whole teeth on a pair whose sum stays near `total`."""
    t1 = round(total / (1 + ratio))
    return t1, round(t1 * ratio)


def across(points):
    """(height, along, radius) circles as an outline for a prism on the x axis."""
    return hull([(-z, y, r) for y, z, r in points], 48)


def build_case():
    """One magnesium casting: a bell round the clutch, a bulge beside it for the final drive, and the gear case behind."""
    full = across([(*AXLE, .130), (*OUT, .080), (*IN, .064), (.290, 1.555, .050)])
    slim = across([(AXLE[0], AXLE[1], .078), (*OUT, .078), (*IN, .064), (.290, 1.552, .048)])
    bell = []
    for z, r, k in ((Z_ENGINE + .002, .1235, 0), (Z_ENGINE + .012, .1235, 0), (Z_ENGINE + .016, .1165, 0), (1.300, .1120, .25), (1.345, .100, .6), (1.400, .085, 1)):
        bell.append([(r * (1 + .25 * k) * math.cos(TAU * i / 56), CY + .02 * k + r * math.sin(TAU * i / 56), z) for i in range(56)])
    ribs = [prism(across([(AXLE[0], AXLE[1], .1335), (*OUT, .0835), (*IN, .0675), (.290, 1.555, .0535)]), "x", x - .003, x + .003, .001) for x in (-.150, -.110, -.070)]
    ribs += [prism(across([(AXLE[0], AXLE[1], .0815), (*OUT, .0815), (*IN, .0675), (.290, 1.552, .0515)]), "x", x - .003, x + .003, .001) for x in (.020, .065, .110, .150)]
    flange = [prism(across([(AXLE[0], AXLE[1], .1365), (*OUT, .0865), (*IN, .0705), (.290, 1.555, .0565)]), "x", -.184, -.174, .002),
              prism(across([(AXLE[0], AXLE[1], .0845), (*OUT, .0845), (*IN, .0705), (.290, 1.552, .0545)]), "x", .172, .182, .002)]
    lids = [lathe([(-.196, 0), (-.196, .028), (-.190, .036), (-.182, .036), (-.182, 0)], (0, y, z), "x", 36) for y, z in (IN, OUT)] + [lathe([(.180, 0), (.180, .036), (.188, .036), (.194, .028), (.194, 0)], (0, y, z), "x", 36) for y, z in (IN, OUT)]
    collars = [ring(-.198, -.180, .034, .062, (0, *AXLE), "x", 44, .002), ring(.178, .194, .030, .054, (0, *AXLE), "x", 44, .002)]
    studs = []
    for x, d, r in ((-.184, -1, (.1320, .0820, .0660, .0520)), (.182, 1, (.0800, .0800, .0660, .0500))):
        studs += [bolt((x, y, -z), "x", .0040, .006, d) for z, y in resample(across([(AXLE[0], AXLE[1], r[0]), (*OUT, r[1]), (*IN, r[2]), (.290, 1.553, r[3])]), 22)]
    studs += [bolt((.114 * math.cos(a), CY + .114 * math.sin(a), Z_ENGINE + .012), "z", .0050, .007) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    rows = [[(x, y, 1.540 + q) for x, q in rrect(w, d, .016, n=4)] for y, w, d in ((.400, .30, .100), (.440, .29, .092), (.452, .28, .082), (.455, .26, .070))]
    turret = [(-x, y, z) for r in [loft(rows)] for x, y, z in r[0]], [tuple(reversed(f)) for f in loft(rows)[1]]
    selector = join(rod((.090, .452, 1.540), "y", 0, .032, .013, 24), box((.090, .486, 1.522), (.016, .008, .060), .003), rod((.090, .486, 1.498), "y", -.012, .012, .0045, 12))
    slave = join(rod((-.085, .345, 1.262), "x", -.050, 0, .016, 24, .002), pipe([(-.135, .345, 1.262), (-.150, .350, 1.255), (-.158, .395, 1.240)], .0035, 10, 10))
    plugs = [rod((.10, .165 + .032, 1.49), "y", -.006, .010, .012, 6), rod((.182, .300, 1.545), "x", 0, .010, .012, 6)]
    fins = [box((x, .199, 1.49), (.004, .012, .090), .0015) for x in [-.145 + .0215 * i for i in range(14)]]
    asm("30-10-C-manual-gearbox", (prism(full, "x", -.178, -.022, .004), "Magnesium"), (prism(slim, "x", -.030, .176, .004), "Magnesium"), (loft(bell), "Magnesium"), (join(*ribs, *flange, *lids, *collars, *fins, turret), "Magnesium"), (join(*studs, selector, slave, *plugs), "Steel"))


def build_gears():
    c = PARTS["30-12-C-clutch-pack"]["pos"]
    cover = lathe([(-.020, .060), (-.020, .088), (-.016, .0925), (.014, .0925), (.022, .080), (.022, .036), (.018, .034), (.014, .076), (.010, .0865), (-.016, .0865), (-.016, .060)], c, segs=56)
    plates = [ring(z - .0028, z + .0028, .030, .0845, c, segs=56) for z in (-.013, -.005, .003)]
    fingers = ring_of(16, .050, box((0, 0, .0215), (.040, .006, .0022), .0008), c=c)
    asm("30-12-C-clutch-pack", (cover, "Alu"), (join(*plates), "Carbon"), (join(fingers, ring(-.018, .030, .0135, .022, c, segs=32), ring_of(8, .0865, bolt((0, 0, 0), "z", .0038, .006), c=(c[0], c[1], c[2] + .014))), "Steel"))

    bx = .030  # the bevel gears meet where the two shafts' centre lines cross
    end = IN[1] - .038
    asm("30-14-C-gearbox-input-shaft", (join(rod((0, CY, 0), "z", c[2] - .024, end - .010, .0125, 30), move(gear(18, .0138, .050, .008, web=False), 0, CY, c[2] + .004), ring(1.330, 1.346, .0125, .028, (0, CY, 0), segs=36), ring(1.400, 1.418, .0125, .030, (0, CY, 0), segs=36)), "Steel"),
        (join(lathe([(end - .016, .0125), (end - .016, .034), (end - .010, .035), (end + .012, .0215), (end + .012, 0)], (0, CY, 0), segs=40)), "Steel"),
        (ring_of(17, .0285, spin(box((0, 0, 0), (.0075, .0046, .026), .0008), "y", -32), c=(0, CY, end + .001)), "Bright"))
    bearing = lambda x, at, r0, r1: ring(x - .008, x + .008, r0, r1, (0, *at), "x", 36)
    crown = lathe([(bx + .026, .015), (bx + .026, .046), (bx + .018, .0480), (bx - .002, .0330), (bx - .002, .015)][::-1], (0, *IN), "x", 48)
    crown_teeth = ring_of(25, .0405, spin(box((0, 0, 0), (.0046, .026, .0052), .0008), "z", -53), "x", (bx + .0065, *IN))
    pairs = [(g, PARTS[f"30-20-C-gear-pair-{g}"]["pos"][0], r) for g, r in enumerate(SPEC["gearRatios"], 1)]
    asm("30-15-C-transverse-gear-shaft", (join(rod((0, *IN), "x", -.176, .176, .0125, 30), bearing(-.164, IN, .0125, .028), bearing(.168, IN, .0125, .028), crown), "Steel"), (crown_teeth, "Bright"))
    for g, x, ratio in pairs:
        t1, t2 = teeth_for(ratio, 52)
        small, big = meshed(t1, t2, IN, OUT, .0165, (.0120, .0165), x)
        cone = [ring(x + .0090, x + .0140, .0165, .0265, (0, *OUT), "x", 36, .0005), ring(x + .0140, x + .0178, .0165, .0240, (0, *OUT), "x", 36, .0005), ring_of(30, .0262, box((x + .0160, 0, 0), (.0042, .0030, .0026), .0006), "x", (0, *OUT))]
        asm(f"30-20-C-gear-pair-{g}", (join(small, big), "Bright"), (join(*cone), "Brass"))
    t1, t2 = teeth_for(FINAL, 88)
    pinion, crown = meshed(t1, t2, OUT, AXLE, .024, (.0160, .0780), RING_X, .5)
    asm("30-16-C-output-shaft-and-final-pinion", (join(rod((0, *OUT), "x", -.176, .176, .0160, 32), bearing(-.1735, OUT, .0160, .034), bearing(.168, OUT, .0160, .034)), "Steel"), (pinion, "Bright"))

    rails = [rod((0, .434, z), "x", -.150, .150, .0055, 18) for z in (1.518, 1.540, 1.562)]
    forks = []
    for (x, z) in zip((-.106, .082, -.020), (1.518, 1.540, 1.562)):
        arc = [(x, OUT[0] + .033 * math.sin(t), OUT[1] + .033 * math.cos(t)) for t in [math.radians(6 + 168 * i / 14) for i in range(15)]]
        forks += [pipe(arc, .0046, 12, 28), tube((x, .434, z), (x, OUT[0] + .033, OUT[1] + (z - 1.540) * .3), .0060), ring(x - .012, x + .012, .0055, .0110, (0, .434, z), "x", 24)]
    asm("30-18-C-shift-forks-and-rails", (join(*rails), "Bright"), (join(*forks), "Brass"))

    d = PARTS["30-40-RL-rear-differential"]["pos"]
    shell = lathe([(-.098, .020), (-.098, .033), (-.088, .034), (-.082, .070), (-.060, .072), (-.056, .064), (.052, .060), (.062, .036), (.098, .033), (.098, .020)], d, "x", 48)
    windows = [box((d[0] - .002, d[1] + v * .058, d[2]), (.048, .050, .050), .012) for v in (-1, 1)]
    spider = [move(spin(lathe([(0, .007), (0, .022), (.013, .013), (.013, .007)], axis="y", segs=28), "x", 0 if v < 0 else 180), d[0], d[1] + v * .040, d[2]) for v in (-1, 1)]
    asm("30-40-RL-rear-differential", (shell, "Steel", {"cut": windows}), (join(rod(d, "y", -.055, .055, .0080, 20), *spider), "Bright"))
    r = PARTS["30-42-C-differential-ring-gear"]["pos"]
    asm("30-42-C-differential-ring-gear", (crown, "Bright"), (ring(-.006, .006, .060, .084, r, "x", 64), "Steel"), (ring_of(12, .0665, bolt((0, 0, 0), "x", .0044, .006, -1), "x", (r[0] - .006, r[1], r[2])), "Coat"))
    l = PARTS["30-44-C-limited-slip-clutch-plates"]["pos"]
    asm("30-44-C-limited-slip-clutch-plates", (join(*[ring(x, x + .0025, .022, .049, l, "x", 44, .0004) for x in (-.012, -.004, .004)]), "Heat"), (join(*[ring(x, x + .0025, .020, .045, l, "x", 44, .0004) for x in (-.008, 0, .008)], ring(.0115, .016, .022, .047, l, "x", 44)), "Steel"))
    y, z = AXLE
    for tag, word, s in SIDES:
        x0, x1 = .198, abs(PARTS[f"40-10-R{tag}-upright-rear-{word}"]["pos"][0]) + .040
        boot = lambda x, k: lathe([(x, .038), (x + k * .010, .041), (x + k * .018, .033), (x + k * .026, .036), (x + k * .034, .027), (x + k * .042, .029), (x + k * .050, .020), (x + k * .056, .0155)][::k], (0, y, z), "x", 36)
        cv = lambda x, k: join(lathe([(x - k * .034, .012), (x - k * .034, .043), (x - k * .030, .047), (x, .047), (x + k * .002, .041), (x + k * .002, .014)][::k], (0, y, z), "x", 44), ring_of(6, .036, bolt((0, 0, 0), "x", .0042, .006, k), "x", (x + k * .002, y, z)))
        stub = rod((0, y, z), "x", .104 if s < 0 else .022, x0 + .01, .0175, 28)
        asm(f"30-45-R{tag}-rear-drive-shaft-{word}", (side(join(rod((0, y, z), "x", x0, x1, .0125, 28), stub, cv(x0 + .034, 1), cv(x1 - .034, -1)), s), "Steel"), (side(join(boot(x0 + .036, 1), boot(x1 - .036, -1)), s), "Rubber"))


def build_exhaust():
    c = PARTS["35-20-C-rear-silencer"]["pos"]
    w, h, d = (PARTS["35-20-C-rear-silencer"]["shape"][k] for k in "whd")
    for tag, word, s in SIDES:
        x = abs(PARTS[f"35-10-{tag}-catalytic-converter-{word}-upper"]["pos"][0])
        out = []
        for sub, where in (("10", "upper"), ("11", "lower")):
            y = PARTS[f"35-{sub}-{tag}-catalytic-converter-{word}-{where}"]["pos"][1]
            can = lathe([(1.250, .0230), (1.250, .0265), (1.258, .0265), (1.284, .0420), (1.300, .0435), (1.448, .0435), (1.464, .0420), (1.490, .0265), (1.500, .0265), (1.500, .0230)], (x, y, 0), segs=40)
            bands = [ring(z - .006, z + .006, .0425, .0455, (x, y, 0), segs=40) for z in (1.318, 1.430)]
            flange = [ring(z - .004, z + .004, .0240, .0350, (x, y, 0), segs=32) for z in (1.256, 1.498)]
            probe = join(rod((x + .030, y + (.030 if where == "upper" else -.030), 1.276), "y", *((-.012, .022) if where == "upper" else (-.022, .012)), .0065, 6), rod((x + .030, y + (.030 if where == "upper" else -.030), 1.276), "y", *((.020, .040) if where == "upper" else (-.040, -.020)), .0042, 12))
            asm(f"35-{sub}-{tag}-catalytic-converter-{word}-{where}", (side(can, s), "Heat"), (side(join(*bands, *flange, probe), s), "Steel"))
            out.append(pipe([(x, y, 1.500), (x, y + .002, 1.545), (x + .010, c[1] + (.040 if where == "upper" else -.040), 1.625), (x + .012, c[1] + (.040 if where == "upper" else -.040), c[2] - d / 2 + .006)], .0255, 26, 24))
        clamps = [ring(1.652, 1.664, .0258, .0290, (x + .012, c[1] + v, 0), segs=32) for v in (.040, -.040)]
        asm(f"35-30-{tag}-exhaust-pipe-{word}", (side(join(*out), s), "Heat"), (side(join(*clamps), s), "Steel"))
        for which in ("outer", "inner"):
            pid = f"35-40-{tag}-tailpipe-{word}-{which}"
            p, q = PARTS[pid]["pos"], PARTS[pid]["shape"]
            n = q["len"] / 2
            asm(pid, (ring(-n + .05, n, q["r"] - .0030, q["r"], p, segs=48, bevel=.0012), "Bright"),
                (pipe([(p[0], p[1], p[2] - n + .056), (p[0], p[1] + .004, p[2] - n + .02), (p[0], c[1] - h / 2 + .030, p[2] - n - .030)], q["r"] - .006, 24, 14), "Heat"))
    rows = [[(x, c[1] + v, c[2] + q) for v, q in rrect(h * k, d * k, .070 * k, n=8)] for x, k in ((-w / 2, .86), (-w / 2 + .008, .95), (-w / 2 + .020, 1), (w / 2 - .020, 1), (w / 2 - .008, .95), (w / 2, .86))]
    hoop = lambda x, t, g: loft([[(x + e, c[1] + v, c[2] + q) for v, q in rrect(h + g, d + g, .072, n=8)] for e in (-t, t)])
    swage = [loft([[(x + e, c[1] + v, c[2] + q) for v, q in rrect(h + g, d + g, .070, n=8)] for e, g in ((-.008, -.002), (-.004, .006), (.004, .006), (.008, -.002))]) for x in (-.30, -.20, -.10, 0, .10, .20, .30)]
    hang = [side(join(box((.155, c[1] - .020, c[2] - d / 2 - .030), (.020, .070, .070), .004), box((.155, c[1] - .030, c[2] - d / 2 - .066), (.050, .060, .008), .002)), s) for s in (-1, 1)]
    asm("35-20-C-rear-silencer", (loft(rows), "Heat"), (join(*swage), "Heat"), (join(*[hoop(s * (w / 2 - .020), .004, .007) for s in (-1, 1)], *[hoop(s * .25, .012, .006) for s in (-1, 1)], *hang), "Steel"))


def build_fans():
    for tag, word, s in SIDES:
        x, y, z = PARTS[f"65-40-{tag}-underbody-fan-{word}"]["pos"]
        put = lambda sh: side(move(spin(sh, "x", 62), abs(x), y, z), s)
        shroud = lathe([(-.034, .070), (-.034, .080), (-.028, .076), (.024, .073), (.030, .082), (.033, .082), (.033, .0705), (-.030, .0700)], segs=56)
        arms = [spin(box((.042, 0, .022), (.060, .006, .005), .0015), "z", 20 + 120 * i) for i in range(3)]
        asm(f"65-40-{tag}-underbody-fan-{word}", (put(join(shroud, *arms, rod((0, 0, 0), "z", .004, .034, .026, 28, .003))), "Kevlar"), (put(bladed(-.020, .014, .017, .066, .067, 9, .7)), "Coat"))



def build_gearbox():
    for step in (build_case, build_gears, build_exhaust, build_fans):
        step()
