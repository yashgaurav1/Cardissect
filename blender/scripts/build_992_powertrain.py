"""
CarDissect: 911 GT3 RS flat-six (20), PDK gearbox and driveshafts (30), and exhaust (35).

Bore 102 mm, stroke 81.5 mm and the seven gear ratios are the published figures in the vehicle record.
Everything else, such as casting shapes and positions, is an original illustration, not Porsche CAD.
Crank pins, rods and cam lobes are placed from the firing order in src/generators/engine/flat6Kinematics.ts,
so they line up at every crank angle when the app animates them.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

from mesh_kit import (TAU, TO_BLENDER, bolt, box, circle, coil, copy, export, gear, hull, join, lathe, loft, mirror_x, mirrored_copy, move, orient, part, pipe, prism,  # noqa: E402
                      reset, resample, ring, rod, rrect, spin)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORTS = os.path.join(ROOT, "blender", "exports")
RENDERS = os.path.join(ROOT, "blender", "renders", "assembly4_powertrain")

CY = 0.45                   # crankshaft height
THROW, ROD = 0.0815 / 2, 0.130
PIN_X = THROW + ROD         # gudgeon pin at top dead centre
ZM = 1.386                  # middle of the engine
CYL = {1: 1.518, 2: 1.400, 3: 1.282, 4: 1.490, 5: 1.372, 6: 1.254}
SIDE = {c: 1 if c <= 3 else -1 for c in CYL}
PHASE = {c: i * 120 for i, c in enumerate((1, 6, 2, 4, 3, 5))}
VALVE_Y, VALVE_Z = 0.028, 0.021
CAM_X = 0.338
BASE_R, LIFT = 0.0165, 0.0115
CD, OUT_Y, AXLE_Z = 0.105, 0.345, 1.020
RATIOS = (3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84)


def on_side(shape, s):
    return shape if s > 0 else mirror_x(shape)


def build_crank():
    web_parts = []
    z_pairs = ((1, 4), (2, 5), (3, 6))
    pin_angle = {c: (0 if SIDE[c] > 0 else 180) + PHASE[c] for c in CYL}

    def at(c, r=THROW):
        a = math.radians(pin_angle[c])
        return r * math.cos(a), r * math.sin(a)

    for a, b in z_pairs:
        za, zb = CYL[a], CYL[b]
        for c, z0, z1 in ((a, za + .011, za + .027), (b, zb - .027, zb - .011)):
            px, py = at(c)
            cheek = hull([(0, 0, .034), (px, py, .031)], 48)
            web_parts.append(prism(cheek, "z", z0, z1, .0015))
            # Counterweight: a fan opposite the pin
            back = math.radians(pin_angle[c] + 180)
            fan = [(.071 * math.cos(back + k), .071 * math.sin(back + k)) for k in [math.radians(-58 + 116 * i / 20) for i in range(21)]]
            fan += [(.022 * math.cos(back + 1.3), .022 * math.sin(back + 1.3)), (.022 * math.cos(back - 1.3), .022 * math.sin(back - 1.3))]
            web_parts.append(prism(fan, "z", z0 + .0005, z1 - .0005, .002))
        pa, pb = at(a), at(b)
        web_parts.append(prism(hull([(pa[0], pa[1], .029), (pb[0], pb[1], .029)], 48), "z", zb + .011, za - .011, .0005))
        for c in (a, b):
            x, y = at(c)
            web_parts.append(ring(CYL[c] - .0112, CYL[c] + .0112, .008, .0260, (x, y, 0), segs=36, bevel=.0004))
    mains = [z + .059 for z in (CYL[1] - .014, CYL[2] - .014, CYL[3] - .014)] + [CYL[3] - .014 - .059]
    for z in mains:
        web_parts.append(rod((0, 0, 0), "z", z - .0185, z + .0185, .0300, 40, .0005))
    web_parts += [rod((0, 0, 0), "z", 1.178, mains[-1], .0285, 36), rod((0, 0, 0), "z", mains[0], 1.690, .0170, 32)]
    part("20-20-C-crankshaft-flat6", move(join(*web_parts), 0, CY, 0), "Steel", (0, CY, ZM))
    part("20-22-C-crankshaft-main-bearings", join(*[ring(z - .0115, z + .0115, .0302, .0335, (0, CY, 0), segs=48) for z in mains]), "Steel", (0, CY, ZM))

    # Flywheel, bolted to the front of the crank where the gearbox sits
    fly = lathe([(1.153, .020), (1.153, .100), (1.157, .104), (1.157, .131), (1.162, .1335), (1.177, .1335), (1.177, .070), (1.181, .062), (1.181, .020)], (0, CY, 0), segs=72)
    teeth = move(gear(116, .1385, .011, .132, web=False), 0, CY, 1.1695)
    holes = [rod((.083 * math.cos(TAU * i / 12), CY + .083 * math.sin(TAU * i / 12), 0), "z", 1.14, 1.19, .0085, 18) for i in range(12)]
    bolts = [bolt((.040 * math.cos(TAU * i / 8), CY + .040 * math.sin(TAU * i / 8), 1.153), "z", .0055, .006, -1) for i in range(8)]
    fly_obj = part("20-24-C-flywheel-dual-mass", fly, "Steel", (0, CY, 1.168), cut=[join(*holes)])
    extra = part("tmp", join(teeth, *bolts), "Steel", (0, CY, 1.168))
    merge_into(fly_obj, extra)

    groove = [(1.657, .018), (1.657, .070), (1.659, .073)]
    for i in range(5):
        groove += [(1.661 + i * .0036, .073), (1.6628 + i * .0036, .0695)]
    groove += [(1.680, .073), (1.682, .070), (1.682, .058), (1.674, .054), (1.674, .030), (1.684, .027), (1.684, .018)]
    part("20-26-C-harmonic-damper-pulley", join(lathe(groove, (0, CY, 0), segs=64), bolt((0, CY, 1.684), "z", .014, .010)), "Steel", (0, CY, 1.669))
    part("20-28-C-timing-chain-drive-sprocket", join(move(gear(19, .0290, .0085, .017, web=False), 0, CY, 1.606), move(gear(19, .0290, .0085, .017, web=False), 0, CY, 1.620)), "Steel", (0, CY, 1.613))


def merge_into(target, other):
    with bpy.context.temp_override(active_object=target, selected_editable_objects=[target, other], selected_objects=[target, other], object=target):
        bpy.ops.object.join()


def build_pistons():
    # Everything for cylinder 1, then copies. Shapes are drawn about the gudgeon pin, crown towards +x.
    crown = .0252
    body = lathe([(crown, 0), (crown, .0490), (crown - .0012, .0503), (.0198, .0503), (.0198, .0475), (.0180, .0475), (.0180, .0503), (.0145, .0503), (.0145, .0475), (.0127, .0475),
                  (.0127, .0503), (.0090, .0503), (.0090, .0470), (.0062, .0470), (.0062, .0505), (-.0240, .0505), (-.0250, .0485), (-.0250, .0455), (.0040, .0445), (.0120, .0380), (.0120, 0)], axis="x", segs=72)
    bosses = join(ring(.0135, .0330, .0112, .0185, axis="z", segs=28), ring(-.0330, -.0135, .0112, .0185, axis="z", segs=28))
    windows = [move(prism(rrect(.060, .034, .010), "z", .0350, .070), -.0165 - .0120, 0, 0), move(prism(rrect(.060, .034, .010), "z", -.070, -.0350), -.0165 - .0120, 0, 0)]
    pockets = [rod((0, y * VALVE_Y, z * VALVE_Z), "x", crown - .0016, .05, r, 40, .0001) for y, r in ((1, .0178), (-1, .0158)) for z in (-1, 1)]
    bore = rod((0, 0, 0), "z", -.06, .06, .0111, 28, .0001)
    rings = join(*[ring(a, a + .0014, .0478, .0508, axis="x", segs=72, bevel=.0002) for a in (.0182, .0129, .0066)])
    pin = ring(-.0315, .0315, .0065, .0110, axis="z", segs=28)
    # Rod, drawn from the small end at the origin to the big end at -ROD
    big = prism(hull([(-ROD, .0, .0355), (-ROD, .024, .014), (-ROD, -.024, .014)], 48), "z", -.0095, .0095, .0012)
    small = prism(circle(.0180, 40), "z", -.0095, .0095, .0010)
    shank = prism([(-ROD + .020, -.019), (-.010, -.0110), (-.010, .0110), (-ROD + .020, .019)], "z", -.0080, .0080, .0010)
    flute = [prism([(-ROD + .042, -.0110), (-.026, -.0065), (-.026, .0065), (-ROD + .042, .0110)], "z", a, b) for a, b in ((.0035, .02), (-.02, -.0035))]
    eyes = [rod((0, 0, 0), "z", -.02, .02, .0113, 32, .0001), rod((-ROD, 0, 0), "z", -.02, .02, .0264, 44, .0001)]
    split = box((-ROD, 0, 0), (.0008, .12, .05), .0001)
    caps = [bolt((-ROD - .024, s * .0325, 0), "x", .0045, .006, -1) for s in (1, -1)]

    for side, first in ((1, 1), (-1, 4)):
        base = (side * PIN_X, CY, CYL[first])
        place = lambda sh: move(on_side(sh, side), *base)
        made = {
            f"20-25-C-piston-cyl-{first}": part(f"20-25-C-piston-cyl-{first}", place(body), "Steel", base, fuse=[place(bosses)], cut=[place(t) for t in (*windows, *pockets, bore)]),
            f"20-25-C-rings-cyl-{first}": part(f"20-25-C-rings-cyl-{first}", place(rings), "Steel", base),
            f"20-25-C-pin-cyl-{first}": part(f"20-25-C-pin-cyl-{first}", place(pin), "Steel", base),
            f"20-20-FL-rod-cyl-{first}": part(f"20-20-FL-rod-cyl-{first}", place(shank), "Steel", base, fuse=[place(big), place(small)], cut=[place(t) for t in (*flute, *eyes, split)]),
        }
        merge_into(made[f"20-20-FL-rod-cyl-{first}"], part("tmp", place(join(*caps)), "Steel", base))
        for c in (first + 1, first + 2):
            for name, obj in made.items():
                copy(obj, name[:-1] + str(c), (0, 0, CYL[c] - CYL[first]))


def lobe(peak_deg, z, half=.0068):
    """Cam lobe whose lift curve is the one the app animates: a squared sine over 115 degrees of cam angle."""
    pts = []
    for i in range(72):
        rel = (i * 5 + 180) % 360 - 180
        lift = LIFT * math.cos(math.radians(rel / 57.5 * 90)) ** 2 if abs(rel) < 57.5 else 0
        a = math.radians(peak_deg + i * 5)
        pts.append(((BASE_R + lift) * math.cos(a), (BASE_R + lift) * math.sin(a)))
    return prism(pts, "z", z - half, z + half, .0008)


def build_valvetrain():
    for tag, bank, side in (("L", "b1", 1), ("R", "b2", -1)):
        cyls = [c for c in CYL if SIDE[c] == side]
        chain_z = 1.606 if side > 0 else 1.620
        for kind, up, peak in (("intake", 1, 460), ("exhaust", -1, 270)):
            y = CY + up * VALVE_Y
            shaft = [ring(min(CYL[c] for c in cyls) - .045, chain_z + .006, .0055, .0110, segs=28)]
            for c in cyls:
                for v in (-1, 1):
                    shaft.append(lobe((180 if side > 0 else 0) + (peak + PHASE[c]) / 2, CYL[c] + v * VALVE_Z))
                shaft.append(rod((0, 0, 0), "z", CYL[c] - .0062, CYL[c] + .0062, .0135, 32))
            shaft.append(move(gear(15, .0235, .0085, .011, web=False), 0, 0, chain_z))
            shaft.append(bolt((0, 0, chain_z + .006), "z", .008, .006))
            part(f"20-32-{tag}-camshaft-{kind}-{bank}", move(join(*shaft), side * CAM_X, y, 0), "Steel", (side * CAM_X, y, ZM))

        loop = hull([(0, CY, .0305), (side * CAM_X, CY + VALVE_Y, .0250), (side * CAM_X, CY - VALVE_Y, .0250)], 48)
        links = resample(loop, 104)
        chain = []
        for i, (x, yy) in enumerate(links):
            nx, ny = links[(i + 1) % len(links)]
            a = math.degrees(math.atan2(ny - yy, nx - x))
            w = .0042 if i % 2 else .0032
            plate = join(*[move(prism(hull([(-.0040, 0, .0036), (.0040, 0, .0036)], 10), "z", -.0007, .0007), 0, 0, k) for k in (-w, w)], rod((.0040, 0, 0), "z", -.0048, .0048, .0016, 8, .0002))
            chain.append(move(spin(plate, "z", a), (x + nx) / 2, (yy + ny) / 2, chain_z))
        part(f"20-29-{tag}-timing-chain-bank{1 if side > 0 else 2}", join(*chain), "Steel", (side * .17, CY, chain_z))

    for c, z in CYL.items():
        s = SIDE[c]
        for kind, up, r in (("intake", 1, .0165), ("exhaust", -1, .0145)):
            y = CY + up * VALVE_Y
            for k, dz in ((1, -VALVE_Z), (2, VALVE_Z)):
                zz = z + dz
                valve = lathe([(.2085, 0), (.2085, r - .001), (.2093, r), (.2106, r), (.2135, r * .62), (.2190, .0050), (.2270, .0030), (.3000, .0030), (.3000, .0036), (.3030, .0036), (.3030, 0)], axis="x", segs=28)
                keeper = lathe([(.2920, 0), (.2920, .0070), (.2945, .0112), (.2975, .0112), (.2985, .0060), (.2985, 0)], axis="x", segs=24)
                part(f"20-34-{kind}-valve-cyl-{c}-v{k}", move(on_side(join(valve, keeper), s), 0, y, zz), "Steel", (s * .2558, y, zz))
                part(f"20-36-spring-{kind}-cyl-{c}-v{k}", move(on_side(coil((0, 0, 0), "x", .2520, .2925, .0092, .0015, 5.5), s), 0, y, zz), "Steel", (s * .27225, y, zz))
                bucket = lathe([(.3030, 0), (.3030, .0085), (.3040, .0095), (.3200, .0100), (.3215, .0090), (.3215, 0)], axis="x", segs=28)
                part(f"20-37-follower-{kind}-cyl-{c}-v{k}", move(on_side(bucket, s), 0, y, zz), "Steel", (s * .3122, y, zz))


def build_castings():
    bulk = lambda z0, z1: prism(rrect(.150, .215, .030, 0, CY - .004), "z", z0, z1, .002)
    mains = [1.563, 1.445, 1.327, 1.209]
    carriers = [bulk(z - .011, z + .011) for z in mains]
    spine = box((0, CY + .117, 1.386), (.060, .026, .392), .008)
    pan = loft([[(x, y, z) for x, z in rrect(w, l, .030, 0, 1.386)] for y, w, l in ((.338, .300, .396), (.330, .310, .404), (.322, .300, .396), (.306, .220, .330), (.302, .200, .310))])
    flange = ring(1.186, 1.196, .120, .158, (0, CY - .010, 0), segs=72)
    fins = [box((x, .309, 1.386), (.004, .016, .300), .001) for x in (-.085, -.055, -.025, .025, .055, .085)]
    heads = [bolt((s * .1480, .338, 1.215 + i * .057), "y", .0045, .007) for s in (-1, 1) for i in range(7)]
    heads += [bolt((.147 * math.cos(a), CY - .010 + .147 * math.sin(a), 1.186), "z", .0055, .007, -1) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    case = part("20-10-C-boxer6-crankcase", carriers[0], "Cast", (0, CY, ZM), fuse=[*carriers[1:], spine], cut=[rod((0, CY, 0), "z", 1.15, 1.62, .0336, 48, .0001)])
    merge_into(case, part("tmp", join(pan, flange, *fins, *heads), "Cast", (0, CY, ZM)))

    for tag, s, cyls in (("R", 1, (1, 2, 3)),):
        mid = CYL[cyls[1]]
        section = lambda x, h, l, r: [(x, CY + v, mid + u) for u, v in rrect(l, h, r)]
        outer = loft([section(x, h, l, r) for x, h, l, r in ((.0780, .236, .392, .03), (.0800, .240, .396, .03), (.0980, .238, .396, .034), (.1120, .205, .392, .036), (.1250, .160, .386, .030),
                                                             (.1340, .146, .384, .026), (.1860, .146, .384, .026), (.1865, .158, .390, .022), (.1985, .158, .390, .022), (.2000, .155, .387, .021))])
        bores = [rod((0, CY, CYL[c]), "x", .05, .25, .0510, 64, .0001) for c in cyls]
        chamber = loft([section(x, h, l, .03) for x, h, l in ((.060, .214, .372), (.094, .212, .372), (.114, .130, .356))])
        ribs = [box((.158, CY + v * .0755, CYL[c] + dz), (.052, .010, .0045), .0012) for c in cyls for dz in (-.030, 0, .030) for v in (-1, 1)]
        ribs += [box((.095, CY + v * .116, CYL[c] + dz), (.030, .014, .0050), .0012) for c in cyls for dz in (-.045, .015) for v in (-1, 1)]
        studs = [bolt((.0995, CY + v * .101, CYL[c] + dz), "x", .0050, .008) for c in cyls for dz in (-.058, .030) for v in (-1, 1)]
        obj = part(f"20-15-{tag}-crankcase-half-{'left' if s < 0 else 'right'}", on_side(outer, s), "Cast", (s * .14, CY, mid), cut=[on_side(chamber, s), *[on_side(b, s) for b in bores]])
        merge_into(obj, part("tmp", on_side(join(*ribs, *studs), s), "Cast", (s * .14, CY, mid)))
        mirrored_copy(obj, "20-15-L-crankcase-half-left", CYL[4] - CYL[1])

    for name, cover, s, cyls in (("20-30-C-cylinder-heads-dohc", "20-35-L-cam-cover-bank1", 1, (1, 2, 3)),):
        mid = CYL[cyls[1]]
        section = lambda x, h, l, r: [(x, CY + v, mid + u) for u, v in rrect(l, h, r)]
        block = loft([section(x, h, l, r) for x, h, l, r in ((.2015, .152, .386, .020), (.2030, .156, .390, .022), (.2380, .156, .390, .022), (.2460, .176, .390, .024), (.3200, .168, .392, .026), (.3205, .180, .400, .026), (.3290, .180, .400, .026), (.3300, .178, .398, .026))])
        cuts = [loft([section(x, h, l, .018) for x, h, l in ((.2990, .124, .366), (.3400, .140, .372))])]
        adds = []
        for c in cyls:
            z = CYL[c]
            cuts += [loft([[(x, CY + r * math.sin(a), z + r * math.cos(a)) for a in [TAU * i / 40 for i in range(40)]] for x, r in ((.19, .051), (.2022, .0495), (.2090, .038), (.2140, .012))])]
            for up in (1, -1):
                cuts.append(pipe([(.270, CY + up * .115, z), (.262, CY + up * .070, z), (.232, CY + up * .034, z), (.205, CY + up * .030, z)], .0155, 20, 16))
                adds.append(move(prism(rrect(.060, .058, .016), "y", -.004, .004, .001), .270, CY + up * .090, z))
                cuts.append(rod((.270, CY, z), "y", up * .09 - .03, up * .09 + .03, .0175, 28, .0001))
                adds += [bolt((.270 + q * .024, CY + up * .0935, z + q * .020), "y", .0040, .006, up) for q in (-1, 1)]
            cuts.append(rod((0, CY, z), "x", .19, .35, .0125, 24, .0001))
        plates = [a for a in adds if len(a[0]) == 144]
        obj = part(name, on_side(block, s), "Cast", (s * .266, CY, mid), fuse=[on_side(a, s) for a in plates], cut=[on_side(k, s) for k in cuts])
        merge_into(obj, part("tmp", on_side(join(*[a for a in adds if a not in plates]), s), "Cast", (s * .266, CY, mid)))
        mirrored_copy(obj, "20-30-R-cylinder-head-bank2", CYL[4] - CYL[1])

        dome = loft([section(x, h, l, r) for x, h, l, r in ((.3302, .178, .398, .026), (.3380, .178, .398, .026), (.3384, .164, .386, .026), (.3600, .160, .384, .030), (.3780, .146, .374, .034), (.3880, .120, .356, .034), (.3900, .104, .342, .030))])
        wells = [rod((0, CY, CYL[c]), "x", .32, .42, .0150, 28, .0001) for c in cyls]
        inner = loft([section(x, h, l, .022) for x, h, l in ((.3250, .158, .378), (.3600, .150, .372), (.3780, .124, .350))])
        ribs = [box((.3895, CY + v, mid), (.0045, .0040, .330), .0012) for v in (-.040, -.028, .028, .040)]
        studs = [bolt((.3382, CY + v * .0865, mid + k * .060), "x", .0040, .007) for k in (-3, -2, -1, 0, 1, 2, 3) for v in (-1, 1)]
        obj = part(cover, on_side(dome, s), "Polymer", (s * .36, CY, mid), cut=[on_side(inner, s), *[on_side(w, s) for w in wells]])
        merge_into(obj, part("tmp", on_side(join(*ribs, *studs), s), "Polymer", (s * .36, CY, mid)))
        mirrored_copy(obj, "20-35-R-cam-cover-bank2", CYL[4] - CYL[1])

        for c in CYL:
            z, s = CYL[c], SIDE[c]
            plug = lathe([(.2030, 0), (.2030, .0018), (.2060, .0018), (.2060, .0048), (.2180, .0048), (.2180, .0078), (.2210, .0090), (.2280, .0090), (.2290, .0055), (.2500, .0045), (.2620, .0040), (.2620, .0022), (.2680, .0022), (.2680, 0)], axis="x", segs=24)
            part(f"20-62-spark-plug-cyl-{c}", move(on_side(plug, s), 0, CY, z), "Steel", (s * .235, CY, z))
            stick = lathe([(.2560, 0), (.2560, .0078), (.2580, .0088), (.3560, .0095), (.3800, .0115), (.3900, .0115), (.3900, 0)], axis="x", segs=24)
            top = join(box((.3990, CY * 0, 0), (.016, .026, .034), .004), box((.4010, -.019, 0), (.012, .016, .018), .003), bolt((.4070, .004, .011), "x", .0030, .004))
            part(f"20-64-ignition-coil-cyl-{c}", move(on_side(join(stick, top), s), 0, CY, z), "Polymer", (s * .33, CY, z))

    # Timing cover over both chains, at the pulley end
    outline = hull([(CAM_X, CY + VALVE_Y, .046), (CAM_X, CY - VALVE_Y, .046), (-CAM_X, CY + VALVE_Y, .046), (-CAM_X, CY - VALVE_Y, .046), (0, CY, .084)], 48)
    plate = prism(outline, "z", 1.600, 1.642, .006)
    hollow = prism(hull([(CAM_X, CY + VALVE_Y, .037), (CAM_X, CY - VALVE_Y, .037), (-CAM_X, CY + VALVE_Y, .037), (-CAM_X, CY - VALVE_Y, .037), (0, CY, .075)], 48), "z", 1.590, 1.636)
    obj = part("20-38-C-timing-chain-cover", plate, "Polymer", (0, CY, 1.621), cut=[hollow, rod((0, CY, 0), "z", 1.59, 1.66, .022, 32, .0001)])
    edge = resample(hull([(CAM_X, CY + VALVE_Y, .040), (CAM_X, CY - VALVE_Y, .040), (-CAM_X, CY + VALVE_Y, .040), (-CAM_X, CY - VALVE_Y, .040), (0, CY, .078)], 48), 18)
    detail = [bolt((x, y, 1.6418), "z", .0042, .007) for x, y in edge] + [ring(1.640, 1.649, .0225, .040, (0, CY, 0), segs=40)]
    detail += [ring(1.641, 1.646, .016, .034, (s * CAM_X, CY + v * VALVE_Y, 0), segs=32) for s in (-1, 1) for v in (-1, 1)]
    detail += [box((s * x, CY, 1.643), (.004, .100, .004), .001) for s in (-1, 1) for x in (.10, .15, .20, .25)]
    merge_into(obj, part("tmp", join(*detail), "Polymer", (0, CY, 1.621)))


def build_induction():
    def tray(y, w, l, r=.030, cz=1.386):
        return [(x, y, z) for x, z in rrect(w, l, r, 0, cz, 8)]

    plenum = loft([tray(y, w, l, r) for y, w, l, r in ((.6820, .270, .372, .03), (.6840, .290, .392, .04), (.6900, .304, .404, .05), (.7150, .310, .410, .06), (.7400, .296, .400, .06), (.7560, .262, .372, .055), (.7640, .210, .330, .05), (.7660, .170, .290, .045))])
    ribs = [box((0, .7660, 1.386 + k * .050), (.190, .005, .006), .0018) for k in range(-2, 3)]
    rim = loft([tray(y, w, l, .052) for y, w, l in ((.7080, .314, .414), (.7095, .322, .422), (.7145, .322, .422), (.7160, .314, .414))])
    clips = [bolt((s * .158, .7160, 1.246 + k * .070), "y", .0035, .006) for s in (-1, 1) for k in range(5)]
    part("20-40-C-carbon-intake-plenum", join(plenum, rim, *ribs, *clips), "Polymer", (0, .724, 1.386))
    for tag, s in (("L", -1), ("R", 1)):
        disc = join(rod((s * .112, .7250, 0), "z", 1.5925, 1.5965, .0250, 32), ring(1.5900, 1.6030, .0255, .0310, (s * .112, .7250, 0), segs=36), box((s * .112, .7620, 1.5965), (.030, .018, .024), .004), rod((s * .112, 0, 1.5965), "y", .695, .755, .0028, 12))
        part(f"20-42-{tag}-plenum-resonance-valve", disc, "Steel", (s * .112, .725, 1.5965))

    lid = loft([tray(y, w, l, .03, 1.420) for y, w, l in ((.7820, .250, .262), (.7840, .262, .274), (.8000, .268, .280), (.8002, .280, .292), (.8060, .280, .292), (.8062, .268, .280), (.8260, .256, .268), (.8350, .226, .240))])
    neck = pipe([(0, .806, 1.290), (0, .806, 1.235), (0, .780, 1.196), (0, .742, 1.190)], [.030, .034, .034, .030], 28, 20)
    louvres = [box((0, .8350, 1.420 + k * .030), (.180, .004, .008), .0015) for k in range(-3, 4)]
    clips = [box((s * .142, .8030, 1.420 + k * .080), (.006, .020, .018), .0018) for s in (-1, 1) for k in (-1, 0, 1)]
    part("20-44-C-air-cleaner-box-housing", join(lid, neck, *louvres, *clips), "Polymer", (0, .806, 1.420))
    for tag, s in (("L", -1), ("R", 1)):
        pleats = []
        for x, r in ((.140, .0300), (.142, .0330), (.212, .0255), (.214, .0225)):
            pleats.append([(s * x, .806 + (r + (.0016 if i % 2 else -.0016)) * math.sin(TAU * i / 72), 1.420 + (r + (.0016 if i % 2 else -.0016)) * math.cos(TAU * i / 72)) for i in range(72)])
        ends = on_side(join(rod((0, .806, 1.420), "x", .136, .143, .0345, 40), rod((0, .806, 1.420), "x", .211, .219, .0250, 40)), s)
        part(f"20-45-{tag}-conical-air-filter-element", join(loft(pleats), ends), "Polymer", (s * .178, .806, 1.420), sharp=20)

    for c, z in CYL.items():
        s = SIDE[c]
        body = ring(.6380, .6800, .0235, .0285, (.1150, 0, z), "y", 36)
        runner = pipe([(.1150, .6420, z), (.1230, .6080, z), (.1700, .5800, z), (.2350, .5780, z), (.2680, .5620, z), (.2700, .5445, z)], [.0265, .0250, .0230, .0215, .0205, .0200], 24, 28)
        flap = spin(rod((0, 0, 0), "y", -.0008, .0008, .0232, 32, .0003), "z", 38)
        details = [move(flap, .1150, .6600, z), rod((.1150, .6600, z), "z", -.034, .034, .0030, 12), box((.1150, .6600, z + .0370), (.022, .024, .012), .003),
                   ring(.6400, .6450, .0240, .0330, (.1150, 0, z), "y", 36), move(prism(rrect(.056, .054, .014), "y", -.003, .003, .001), .270, .5470, z)]
        part(f"20-46-throttle-body-cyl-{c}", on_side(join(body, runner, *details), s), "Cast", (s * .1150, .6600, z))
        inj = spin(lathe([(-.030, 0), (-.030, .0026), (-.018, .0026), (-.018, .0052), (.004, .0052), (.004, .0075), (.020, .0075), (.020, .0050), (.030, .0050), (.030, 0)], axis="y", segs=20), "z", 24)
        part(f"20-47-fuel-injector-cyl-{c}", on_side(move(join(inj, spin(box((.010, .012, 0), (.014, .010, .009), .002), "z", 24)), .2160, .6060, z), s), "Steel", (s * .2160, .6060, z))
    for tag, s, cyls in (("L", 1, (1, 2, 3)), ("R", -1, (4, 5, 6))):
        z0, z1 = CYL[cyls[2]] - .030, CYL[cyls[0]] + .030
        rail = [rod((.2030, .6360, 0), "z", z0, z1, .0085, 24)] + [rod((.2030, .6360, CYL[c]), "y", -.006, .006, .0100, 18) for c in cyls] + [box((.1960, .6440, CYL[c] + .024), (.022, .008, .014), .002) for c in cyls]
        part(f"20-48-{tag}-high-pressure-fuel-rail", on_side(join(*rail), s), "Steel", (s * .2030, .6360, (z0 + z1) / 2))
    pump = join(rod((-.2650, .5900, 1.205), "y", -.030, .020, .0200, 32), rod((-.2650, .6180, 1.205), "y", -.010, .012, .0130, 6, .001), rod((-.2650, .6000, 1.205), "x", -.036, -.018, .0060, 16), box((-.2650, .5640, 1.205), (.054, .010, .036), .004),
                pipe([(-.2470, .6000, 1.205), (-.2250, .6050, 1.205), (-.2060, .6220, 1.212), (-.2030, .6360, 1.226)], .0035, 12, 20))
    part("20-49-C-high-pressure-fuel-pump", pump, "Steel", (-.2650, .5900, 1.205))


def build_ancillaries():
    tx, ty, tz = .315, .575, 1.750
    tank = lathe([(-.150, 0), (-.149, .030), (-.142, .056), (-.128, .070), (-.110, .075), (.098, .075), (.116, .070), (.130, .056), (.137, .034), (.137, .022), (.150, .022), (.150, 0)], (tx, ty, tz), "y", 56)
    bits = [ring(k - .006, k + .006, .0745, .0785, (tx, ty, tz), "y", 56) for k in (-.070, .060)] + [rod((tx, ty + .150, tz), "y", 0, .014, .030, 20, .003)]
    bits += [pipe([(tx, ty - .140, tz), (tx, ty - .165, tz), (tx - .05, ty - .178, tz - .05), (tx - .10, ty - .19, tz - .12)], .011, 16, 20)]
    part("20-50-C-dry-sump-oil-tank", join(tank, *bits), "Steel", (tx, ty, tz))
    pumps = [lathe([(z, 0), (z, .024), (z + .003, .028), (z + .032, .028), (z + .035, .024), (z + .035, 0)], (0, .2780, 0), segs=32) for z in (1.290, 1.330, 1.370, 1.410)]
    pumps += [rod((0, .2780, 0), "z", 1.270, 1.468, .0080, 20), box((0, .2960, 1.368), (.044, .016, .150), .004)]
    part("20-52-C-crankcase-scavenge-pumps", join(*pumps), "Steel", (0, .2780, 1.368))
    sx, sy, sz = .238, .665, 1.341
    sep = lathe([(-.050, 0), (-.050, .012), (-.038, .020), (-.020, .030), (.030, .030), (.032, .033), (.040, .033), (.042, .028), (.050, .018), (.050, 0)], (sx, sy, sz), "y", 36)
    part("20-54-C-oil-centrifuge-separator", join(sep, rod((sx, sy + .020, sz), "x", .020, .046, .0090, 18), *[box((sx + .0300 * math.cos(a), sy + .004, sz + .0300 * math.sin(a)), (.003, .040, .003), .0008) for a in [TAU * i / 10 for i in range(10)]]), "Steel", (sx, sy, sz))

    ax, ay = -.1500, .5050
    starter = lathe([(1.000, 0), (1.000, .030), (1.004, .034), (1.064, .034), (1.066, .030), (1.090, .030), (1.100, .020), (1.140, .018), (1.140, 0)], (ax, ay, 0), segs=36)
    solenoid = lathe([(1.020, 0), (1.020, .016), (1.022, .018), (1.082, .018), (1.084, .016), (1.084, 0)], (ax - .012, ay + .050, 0), segs=28)
    part("20-56-C-starter-motor-gear-reduction", join(starter, solenoid, move(gear(10, .0125, .018, .005, web=False), ax, ay, 1.152), box((ax - .006, ay + .026, 1.074), (.030, .050, .014), .004), bolt((ax - .012, ay + .056, 1.020), "z", .0045, .010, -1)), "Steel", (ax, ay, 1.06))

    def machine(name, x, y, r, z0, z1, pulley):
        shell = lathe([(z0, 0), (z0, r * .70), (z0 + .006, r * .92), (z0 + .018, r), (z1 - .018, r), (z1 - .006, r * .92), (z1, r * .66), (z1, 0)], (x, y, 0), segs=44)
        vanes = [spin(box((r * .985, 0, 0), (.0060, .0055, (z1 - z0) * .56), .0012), "z", 360 * i / 18) for i in range(18)]
        drive = lathe([(z1, .012), (z1 + .006, .012), (z1 + .006, pulley), (z1 + .009, pulley), (z1 + .011, pulley - .003), (z1 + .013, pulley), (z1 + .015, pulley - .003), (z1 + .017, pulley), (z1 + .019, pulley - .003), (z1 + .021, pulley), (z1 + .024, pulley), (z1 + .024, .012)], (x, y, 0), segs=40)
        lugs = [move(ring(z0 + .012, z0 + .030, .0045, .0105, segs=18), x + q * r * 1.04, y - .018, 0) for q in (-1, 1)]
        part(name, join(shell, *[move(v, x, y, (z0 + z1) / 2) for v in vanes], drive, bolt((x, y, z1 + .024), "z", .008, .008), *lugs, prism([(x - .034, .535), (x + .034, .535), (x + .020, y - r * .6), (x - .020, y - r * .6)], "z", z1 - .030, z1 - .018, .002)), "Steel", (x, y, (z0 + z1) / 2))

    machine("20-58-C-alternator-compact-14v", -.235, .640, .0560, 1.545, 1.650, .026)
    machine("20-59-C-ac-compressor-scroll", .235, .640, .0500, 1.560, 1.650, .042)
    for tag, s in (("L", -1), ("R", 1)):
        arm = prism([(.130, -.026), (.360, -.018), (.392, -.018), (.392, .018), (.360, .018), (.130, .022)], "z", 1.6460, 1.6600, .003)
        bush = [ring(1.632, 1.674, .0100, .0260, (.392, 0, 0), segs=36), ring(1.626, 1.680, .0045, .0100, (.392, 0, 0), segs=20)]
        studs = [bolt((x, 0, 1.660), "z", .0060, .008) for x in (.160, .215)]
        part(f"20-60-{tag}-engine-carrier-mount", move(on_side(join(arm, *bush, *studs), s), 0, .395, 0), "Cast", (s * .30, .395, 1.653))


GEAR_ORDER = ("2nd", "4th", "6th", "reverse", "1st", "3rd", "5th", "7th")  # from the differential forwards
GEAR_Z = {g: .9000 - i * .0245 for i, g in enumerate(GEAR_ORDER)}


def teeth_for(ratio, module=.0017):
    drive = max(13, round(CD / (1 + ratio) / module))
    return drive, round(drive * ratio)


def build_gearbox():
    def sect(z, w, h, cy, r):
        return [(x, y, z) for x, y in rrect(w, h, r, 0, cy, 8)]

    shell = loft([sect(*q) for q in ((1.1840, .318, .318, .440, .150), (1.1760, .332, .332, .440, .160), (1.1660, .332, .332, .440, .160), (1.1640, .312, .312, .440, .150), (1.1100, .300, .306, .436, .140),
                                     (1.0850, .262, .300, .415, .100), (.9600, .246, .306, .402, .070), (.9000, .240, .312, .400, .050), (.7400, .236, .310, .400, .046), (.7100, .222, .296, .400, .050), (.6950, .180, .250, .400, .050))])
    hollow = loft([sect(*q) for q in ((1.2000, .290, .290, .440, .140), (1.1100, .280, .286, .436, .130), (1.0850, .244, .282, .415, .090), (.9000, .224, .296, .400, .040), (.7150, .210, .280, .400, .040))])
    cheeks = [ring(.100, .134, .050, .082, (0, OUT_Y, AXLE_Z), "x", 48), mirror_x(ring(.100, .134, .050, .082, (0, OUT_Y, AXLE_Z), "x", 48))]
    ribs = [loft([sect(z + dz, w + e, h + e, .400, .050) for dz, e in ((-.0025, .008), (-.0015, .010), (.0015, .010), (.0025, .008))]) for z, w, h in ((.930, .243, .309), (.886, .240, .312), (.838, .239, .311), (.790, .238, .310), (.742, .236, .310))]
    obj = part("30-10-C-pdk-transmission-7speed", shell, "Cast", (0, .42, .94), fuse=ribs, cut=[hollow])
    bolts = [bolt((.158 * math.cos(a), .440 + .158 * math.sin(a), 1.1660), "z", .0055, .008, -1) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    bolts += [bolt((s * .134, OUT_Y + .068 * math.sin(a), AXLE_Z + .068 * math.cos(a)), "x", .0045, .007, s) for s in (-1, 1) for a in [TAU * i / 8 for i in range(8)]]
    pan = [move(prism(rrect(.170, .200, .020), "y", -.006, .004, .002), 0, .2440, .818)] + [bolt((s * .076, .2385, .735 + k * .042), "y", .0040, .006, -1) for s in (-1, 1) for k in range(5)]
    fins = [box((s * .124, .470 - k * .020, .820), (.007, .0035, .140), .001) for s in (-1, 1) for k in range(6)]
    merge_into(obj, part("tmp", join(*cheeks, *bolts, *pan, *fins), "Cast", (0, .42, .94)))

    pack = [lathe([(1.1080, .022), (1.1080, .088), (1.1120, .112), (1.1160, .1150), (1.1180, .1150), (1.1180, .022)], (0, CY, 0), segs=60)]
    for i in range(6):
        z = 1.1200 + i * .0042
        pack += [ring(z, z + .0024, .060, .1120, (0, CY, 0), segs=60, bevel=.0003), ring(z + .0024, z + .0042, .064, .1060, (0, CY, 0), segs=48, bevel=.0002)]
    pack += [ring(1.1180, 1.1470, .034, .052, (0, CY, 0), segs=48), ring(1.1455, 1.1505, .030, .1150, (0, CY, 0), segs=60)]
    pack += [box((.1145 * math.cos(a), CY + .1145 * math.sin(a), 1.1320), (.008, .008, .030), .0015) for a in [TAU * i / 12 for i in range(12)]]
    part("30-15-C-dual-clutch-wet-pack", join(*pack), "Steel", (0, CY, 1.130))

    def splined(z0, z1, r, axis_y, bore=0.0):
        body = ring(z0, z1, bore, r, (0, axis_y, 0), segs=32) if bore else rod((0, axis_y, 0), "z", z0, z1, r, 32)
        return [body] + [box((r * math.cos(a), axis_y + r * math.sin(a), z1 - .016), (.0024, .0024, .026), .0005) for a in [TAU * i / 16 for i in range(16)]]

    part("30-20-C-inner-solid-input-shaft", join(*splined(.7120, 1.1500, .0100, CY)), "Steel", (0, CY, .931))
    part("30-22-C-outer-hollow-input-shaft", join(*splined(.8150, 1.1340, .0158, CY, .0108)), "Steel", (0, CY, .975))
    pinion = lathe([(.9180, .016), (.9250, .034), (.9440, .026), (.9440, .016)], (0, 0, 0), segs=40)
    cog = gear(13, .0290, .018, .015, helix=.9, web=False)
    part("30-25-C-pinion-output-shaft", move(join(rod((0, 0, 0), "z", .7120, .9300, .0165, 32), move(cog, 0, 0, .9330), ring(.915, .922, .016, .030, segs=36)), 0, OUT_Y, 0), "Steel", (0, OUT_Y, .828))
    del pinion

    for g, z in GEAR_Z.items():
        n = {"1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6, "7th": 7}.get(g, 8)
        t1, t2 = teeth_for(RATIOS[n - 1] if n < 8 else 3.0)
        r1 = CD * t1 / (t1 + t2)
        bore1 = .0158 if g in ("2nd", "4th", "6th", "reverse") else .0100
        upper = gear(t1, r1, .0150, bore1, helix=.45, phase=0)
        # The lower wheel meets the upper one on the vertical line, half a tooth out of step.
        phase = ((.25 * t2) - (-.25 * t1) * -1 + .5) % 1
        lower = gear(t2, CD - r1, .0150, .0165, helix=-.45, phase=phase)
        code = f"30-3{n}-C-gear-set-{g}"
        part(code, join(move(upper, 0, CY, z), move(lower, 0, OUT_Y, z)), "Steel", (0, CY, z))

    forks = [rod((s * .062, .5200, 0), "z", .7150, .9250, .0052, 18) for s in (-1, 1)]
    for s, z in ((1, .8878), (-1, .8388), (1, .7898), (-1, .7408)):
        claw = [(.0225 * math.cos(a), .0225 * math.sin(a)) for a in [math.radians(20 + 140 * i / 16) for i in range(17)]]
        claw += [(.0300 * math.cos(a), .0300 * math.sin(a)) for a in [math.radians(160 - 140 * i / 16) for i in range(17)]]
        forks += [move(prism(claw[::-1], "z", -.0022, .0022), 0, CY, z), move(prism(hull([(s * .020, .022, .0060), (s * .062, .070, .0095)], 20), "z", -.0021, .0021, .0005), 0, CY, z)]
    part("30-40-C-shift-fork-actuators", join(*forks), "Steel", (0, .500, .820))
    valve = [box((-.1010, .4150, .8150), (.0150, .150, .160), .003)] + [rod((0, .360 + (i % 4) * .036, .755 + (i // 4) * .050), "x", -.0940, -.0780, .0095, 20) for i in range(12)] + [box((-.0900, .4880, .8150), (.012, .018, .120), .002)]
    part("30-42-C-mechatronic-valve-body", join(*valve), "Steel", (-.0950, .4150, .8150))
    part("30-44-C-transmission-oil-pump", join(rod((.0600, .3000, 0), "z", .7170, .7270, .0270, 36), rod((.0600, .3000, 0), "z", .7270, .7330, .0160, 28), *[bolt((.0600 + .0215 * math.cos(a), .3000 + .0215 * math.sin(a), .7170), "z", .0032, .004, -1) for a in [TAU * i / 6 for i in range(6)]]), "Steel", (.0600, .3000, .7240))

    D = (0, OUT_Y, AXLE_Z)
    diff = [lathe([(-.0960, .022), (-.0960, .030), (-.0640, .032), (-.0580, .050), (-.0500, .0560), (.0220, .0560), (.0270, .0640), (.0300, .0640), (.0300, .022)], D, "x", 48), lathe([(.0300, .022), (.0300, .046), (.0560, .044), (.0640, .032), (.0960, .030), (.0960, .022)], D, "x", 48)]
    diff += [ring(-.0560 + i * .0062, -.0526 + i * .0062, .040, .0585, D, "x", 48, .0003) for i in range(6)]
    part("30-20-C-ptv-differential-lock", join(*diff), "Steel", D)
    crown = []
    N = 54
    for r0, r1, x0, x1 in ((.0560, .0850, .0300, .0240),):
        for k in range(N):
            a0 = TAU * k / N
            tooth = []
            for x, half in ((x0 + .0010, .34), (x1, .13)):
                loop = []
                for r, sweep in ((r0, 0), ((r0 + r1) / 2, .55), (r1, 1.35)):
                    loop.append((x, r, a0 + TAU * (sweep - half) / N))
                for r, sweep in ((r1, 1.35), ((r0 + r1) / 2, .55), (r0, 0)):
                    loop.append((x, r, a0 + TAU * (sweep + half) / N))
                tooth.append([(D[0] + xx, D[1] + r * math.sin(a), D[2] + r * math.cos(a)) for xx, r, a in loop])
            crown.append(loft(tooth))
    crown.append(ring(.0300, .0440, .0480, .0860, D, "x", 72, .0015))
    crown += [bolt((.0440, D[1] + .060 * math.sin(a), D[2] + .060 * math.cos(a)), "x", .0042, .006) for a in [TAU * i / 10 for i in range(10)]]
    part("30-52-C-final-drive-ring-gear", join(*crown), "Steel", D)

    def boot(x0, x1, r0, r1, n=5):
        prof = [(x0, r0 - .003)]
        for i in range(n * 2 + 1):
            t = i / (n * 2)
            prof.append((x0 + (x1 - x0) * t, r0 + (r1 - r0) * t + (.0045 if i % 2 == 0 else -.0035)))
        return lathe([*prof, (x1, r1 - .004)], (0, OUT_Y, AXLE_Z), "x", 40)

    for tag, s in (("L", -1), ("R", 1)):
        C = (0, OUT_Y, AXLE_Z)
        shaft = lathe([(.1700, 0), (.1700, .0130), (.2250, .0130), (.2350, .0165), (.5750, .0165), (.5850, .0130), (.6500, .0130), (.6500, 0)], C, "x", 32)
        part(f"30-54-{tag}-halfshaft-high-strength", on_side(shaft, s), "Steel", (s * .41, OUT_Y, AXLE_Z))
        inner = [lathe([(.0970, .014), (.0970, .0440), (.1060, .0440), (.1080, .0400), (.1620, .0400), (.1640, .0370), (.1640, .014)], C, "x", 44), boot(.1620, .2260, .0370, .0190), ring(.1600, .1660, .0380, .0425, C, "x", 40), ring(.2240, .2300, .0135, .0220, C, "x", 32)]
        inner += [bolt((.1060, OUT_Y + .0360 * math.sin(a), AXLE_Z + .0360 * math.cos(a)), "x", .0038, .005) for a in [TAU * i / 6 for i in range(6)]]
        part(f"30-56-{tag}-inner-cv-joint", on_side(join(*inner), s), "Steel", (s * .15, OUT_Y, AXLE_Z))
        outer = [lathe([(.6400, .014), (.6400, .0390), (.6440, .0430), (.6720, .0430), (.6860, .0330), (.6900, .0160), (.7400, .0150), (.7400, 0)], C, "x", 44), boot(.5820, .6420, .0190, .0390), ring(.6380, .6440, .0390, .0445, C, "x", 40), ring(.5780, .5840, .0135, .0220, C, "x", 32)]
        part(f"30-58-{tag}-outer-cv-joint", on_side(join(*outer), s), "Steel", (s * .66, OUT_Y, AXLE_Z))
        arm = [prism([(.108, -.030), (.170, -.016), (.205, -.016), (.205, .016), (.170, .016), (.108, .030)], "z", .7560, .7760, .003), ring(-.026, .026, .0090, .0270, (.2110, 0, .7660), "y", 36), ring(-.032, .032, .0045, .0090, (.2110, 0, .7660), "y", 20)]
        part(f"30-60-{tag}-transmission-mount", move(on_side(join(*arm), s), 0, .4900, 0), "Cast", (s * .17, .49, .766))


def build_exhaust():
    X = .300
    for name, s, cyls in (("35-10-C-titanium-exhaust-system", 1, (1, 2, 3)), ("35-12-R-exhaust-header-bank2", -1, (4, 5, 6))):
        pipes = []
        for i, c in enumerate(cyls):
            z = CYL[c]
            lane = (X + .020, .268) if i == 0 else (X - .020, .268) if i == 1 else (X, .236)
            pipes.append(pipe([(.270, .358, z), (.272, .330, z), (.282 + i * .006, .288 - i * .012, z + .030), (lane[0], lane[1], max(z + .085, 1.560 - i * .020)), (lane[0], lane[1], 1.606), (X + (lane[0] - X) * .6, .255 + (lane[1] - .255) * .6, 1.630)], .0195, 22, 36))
            pipes.append(move(prism(rrect(.064, .056, .014), "y", -.0045, .0045, .0012), .270, .3535, z))
            pipes += [ring(k - .0016, k + .0016, .0190, .0212, (.271, 0, z), "y", 26, .0006) for k in (.336,)]
        pipes += [lathe([(1.614, .020), (1.614, .043), (1.622, .043), (1.638, .036), (1.646, .032), (1.646, .020)], (X, .255, 0), segs=44), ring(1.642, 1.649, .032, .047, (X, .255, 0), segs=44)]
        pipes += [bolt((X + .0405 * math.cos(a), .255 + .0405 * math.sin(a), 1.642), "z", .0036, .005, -1) for a in (.6, 2.2, 3.8, 5.4)]
        part(name, on_side(join(*pipes), s), "Titanium", (s * .28, .29, 1.47))
    for tag, s in (("L", -1), ("R", 1)):
        c = (X, .255, 0)
        seam = lambda z, r: ring(z - .0018, z + .0018, r - .002, r + .0022, c, segs=52, bevel=.0007)
        cat = [ring(1.6495, 1.6560, .032, .047, c, segs=44), lathe([(1.656, .030), (1.662, .036), (1.680, .0490), (1.686, .0510), (1.748, .0510), (1.754, .0490), (1.770, .040), (1.776, .038), (1.776, .030)], c, segs=52), seam(1.686, .051), seam(1.748, .051)]
        cat += [rod((X + .016, .298, 1.700), "y", 0, .016, .0065, 6, .0008)]
        part(f"35-20-{tag}-catalytic-converter-sport", on_side(join(*cat), s), "Titanium", (s * X, .255, 1.724))
        gpf = [lathe([(1.776, .030), (1.776, .039), (1.788, .0540), (1.792, .0550), (1.836, .0550), (1.840, .0540), (1.850, .042), (1.850, .030)], c, segs=52), seam(1.792, .055), seam(1.836, .055), pipe([(X, .255, 1.846), (X, .262, 1.868), (X - .010, .300, 1.886), (X - .014, .330, 1.894)], [.040, .032, .029, .029], 26, 16)]
        part(f"35-25-{tag}-gpf-particulate-filter", on_side(join(*gpf), s), "Titanium", (s * X, .265, 1.82))
        valve = [ring(1.9960, 2.0200, .0290, .0340, (.064, OUT_Y, 0), segs=40), spin(rod((0, 0, 0), "z", -.0009, .0009, .0285, 32, .0002), "y", 35), rod((.064, 0, 2.0080), "y", OUT_Y - .032, OUT_Y + .046, .0030, 14), box((.064, OUT_Y + .0560, 2.0040), (.030, .020, .026), .004)]
        valve[1] = move(valve[1], .064, OUT_Y, 2.0080)
        part(f"35-50-{tag}-active-exhaust-valve", on_side(join(*valve), s), "Titanium", (s * .064, OUT_Y, 2.008))
        rows = []
        for i in range(12):
            z = 1.670 + .172 * i / 11
            arc = [math.radians(20 + 140 * k / 22) for k in range(23)]
            bump = .0022 if i % 2 else 0
            rows.append([(s * (X + (.0720 + bump) * math.cos(a)), .255 + (.0720 + bump) * math.sin(a), z) for a in arc] + [(s * (X + (.0705 + bump) * math.cos(a)), .255 + (.0705 + bump) * math.sin(a), z) for a in arc[::-1]])
        part(f"35-60-{tag}-exhaust-heat-shield-embossed", loft(rows), "Titanium", (s * X, .31, 1.765), sharp=60)

    body = lambda x, k: [(x, .352 + v * k, 1.9450 + u * k) for u, v in rrect(.100, .150, .045, 0, 0, 8)]
    can = loft([body(x, k) for x, k in ((-.340, .82), (-.338, .92), (-.330, .985), (-.318, 1), (.318, 1), (.330, .985), (.338, .92), (.340, .82))])
    beads = [loft([body(x - .003, 1), body(x - .0015, 1.022), body(x + .0015, 1.022), body(x + .003, 1)]) for x in (-.318, -.11, .11, .318)]
    straps = [loft([body(x - .010, 1.0), body(x - .010, 1.030), body(x + .010, 1.030), body(x + .010, 1.0)]) for x in (-.205, .205)]
    hangers = [pipe([(s * .205, .430, 1.945), (s * .205, .455, 1.945), (s * .205, .462, 1.930), (s * .205, .462, 1.905)], .0050, 12, 16) for s in (-1, 1)]
    part("35-30-C-titanium-silencer-muffler", join(can, *beads, *straps, *hangers), "Titanium", (0, .352, 1.945))
    tips = []
    for s in (-1, 1):
        prof = [(2.0200, .0300), (2.0200, .0330), (2.0250, .0345), (2.0340, .0440), (2.0600, .0460), (2.0710, .0455), (2.0750, .0430), (2.0710, .0405), (2.0360, .0400), (2.0270, .0305)]
        tips.append(move(loft([orient([(r * math.cos(TAU * i / 48), r * math.sin(TAU * i / 48), a) for i in range(48)], "z") for a, r in prof], closed=True), s * .064, OUT_Y, 0))
    tips.append(box((0, OUT_Y, 2.0450), (.046, .014, .010), .003))
    part("35-40-C-dual-center-tailpipes", join(*tips), "Titanium", (0, OUT_Y, 2.0475))


reset()
build_crank()
build_pistons()
build_valvetrain()
build_castings()
build_induction()
build_ancillaries()
build_gearbox()
build_exhaust()
print("[GEARS]", [teeth_for(r) for r in RATIOS], teeth_for(3.0))
for system in ("20", "30", "35"):
    export(system, os.path.join(EXPORTS, f"{system}.raw.glb"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "sources", "992_powertrain.blend"))

if "--render" in sys.argv:
    os.makedirs(RENDERS, exist_ok=True)
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.22, .22, .24, 1)
    for loc, size, power in (((0, 1.4, 1.4), 1.6, 60), ((-1.6, .9, 2.2), 1.2, 45), ((1.6, .9, .8), 1.2, 45), ((0, .6, 3.4), 1.2, 35)):
        light = bpy.data.lights.new("Softbox", "AREA")
        light.size, light.energy = size, power
        o = bpy.data.objects.new("Softbox", light)
        o.location = TO_BLENDER @ Vector(loc)
        o.rotation_euler = (TO_BLENDER @ Vector((0, .45, 1.4)) - o.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    shell = ("20-10", "20-15", "20-30", "20-35", "20-38", "20-4", "20-5", "20-60", "30-10", "30-42", "30-60")
    for name, loc, target, lens, keep in (
        ("01_powertrain_rear", (1.25, 1.05, 2.75), (0, .46, 1.45), 48, lambda n: True),
        ("02_powertrain_front", (-1.35, 1.0, .15), (0, .42, 1.25), 45, lambda n: True),
        ("03_moving_parts", (.75, .85, 2.05), (0, .44, 1.36), 42, lambda n: n.startswith("20") and not n.startswith(shell)),
        ("04_gear_train", (-.62, .72, .62), (0, .40, .92), 42, lambda n: n.startswith("30") and not n.startswith(shell)),
        ("05_exhaust", (.85, .75, 2.75), (0, .30, 1.75), 45, lambda n: n.startswith("35")),
        ("06_castings", (.95, .80, 1.95), (.08, .45, 1.40), 45, lambda n: n.startswith(("20-10", "20-15", "20-30"))),
    ):
        for o in bpy.data.objects:
            if o.type == "MESH":
                o.hide_render = not keep(o.name)
        cam.location = TO_BLENDER @ Vector(loc)
        cam.rotation_euler = (TO_BLENDER @ Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(RENDERS, name + ".png")
        bpy.ops.render.render(write_still=True)
