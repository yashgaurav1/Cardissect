"""The F40's twin-turbo V8: block, crank train, valve gear, induction and turbos.

Bore, stroke, bank angle and firing order come from the car's record. The castings are drawn by eye, not Ferrari CAD.
"""

import math

from mechanics_kit import ENGINE, PARTS, SIDES, asm, bank, lathe, placed, ring_of, side
from mesh_kit import TAU, bolt, box, circle, coil, gear, hull, join, loft, move, pipe, prism, resample, ring, rod, rrect, spin

CY, ZE, LEN = ENGINE["crankY"], ENGINE["zE"], ENGINE["engLen"]
DECK, BORE, THROW, ROD, PITCH = ENGINE["deckD"], ENGINE["bore"], ENGINE["stroke"] / 2, ENGINE["rodLen"], ENGINE["pitch"]
Z0, Z1 = ZE - LEN / 2, ZE + LEN / 2
CAM_U, CAM_V = BORE * .32, DECK + .075
BASE_R, LIFT = .0145, ENGINE["valveLift"]
DROP = .046  # height of the exhaust and intake ports above the deck


def zc(k, s):
    """Cylinder k (0 to 3) of a bank; the right bank sits one rod's width further back."""
    return ZE + (.022 if s > 0 else 0) - LEN / 2 + .08 + PITCH * (k + .5)


def number(k, s):
    return k + 1 + (4 if s > 0 else 0)


def zmid(s):
    return ZE + (.022 if s > 0 else 0)


def build_block():
    # Crankcase: a deep casting with ribs, mounting flanges and a bell-housing face
    w = .145
    case = [(w * .70, CY - .085), (w * .92, CY - .078), (w, CY - .05), (w, CY + .005), (w * .98, CY + .035), (.118, CY + .088), (.075, CY + .125), (-.075, CY + .125), (-.118, CY + .088),
            (-w * .98, CY + .035), (-w, CY + .005), (-w, CY - .05), (-w * .92, CY - .078), (-w * .70, CY - .085)]
    tunnel = prism(circle(.066, 40, 0, CY), "z", Z0 + .012, Z1 - .012)
    ribs = [side(box((w + .002, CY - .028, z), (.016, .10, .008), .003), s) for s in (-1, 1) for z in [Z0 + .05 + i * (LEN - .10) / 7 for i in range(8)]]
    rails = [side(box((w * .96, CY - .079, ZE), (.022, .012, LEN - .01), .004), s) for s in (-1, 1)]
    bell = ring(Z1 - .006, Z1 + .014, .118, .172, (0, CY, 0), segs=64, bevel=.003)
    studs = [bolt((.160 * math.cos(a), CY + .160 * math.sin(a), Z1 - .006), "z", .0055, .007, -1) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    mounts = [side(box((w + .012, CY - .045, ZE + dz), (.026, .05, .06), .006), s) for s in (-1, 1) for dz in (0,)]
    filt = lathe([(0, 0), (0, .036), (.008, .040), (.092, .040), (.100, .034), (.100, 0)], (-w - .002, CY - .01, ZE - .12), "x", 36)
    asm("20-10-C-crankcase", (prism(case, "z", Z0, Z1, .004), "Cast", {"cut": [tunnel]}), (join(*ribs, *rails, bell, *mounts), "Cast"), (join(*studs), "Steel"), (side(move(filt, 2 * w + .004, 0, 0), -1), "Polymer"))

    pan = [(w * .78, CY - .084), (w * .74, CY - .118), (w * .60, CY - .135), (-w * .60, CY - .135), (-w * .74, CY - .118), (-w * .78, CY - .084)][::-1]
    fins = [box((x, CY - .138, ZE), (.005, .016, LEN * .74), .002) for x in [-.075 + i * .0188 for i in range(9)]]
    screws = [side(bolt((w * .84, CY - .0955, Z0 + .03 + i * (LEN - .06) / 8), "y", .0045, .006, -1), s) for s in (-1, 1) for i in range(9)]
    flange = box((0, CY - .0895, ZE), (w * 1.86, .010, LEN - .008), .004)
    ports = [rod((side_x * .05, CY - .118, Z0 + .0), "z", -.02, .03, .015, 24) for side_x in (-1, 1)]
    asm("20-12-C-oil-sump", (prism(pan, "z", Z0 + .012, Z1 - .012, .006), "Cast"), (join(*fins, flange, *ports), "Cast"), (join(*screws), "Steel"))

    caps = []
    nuts = []
    for i in range(5):
        z = Z0 + .08 + PITCH * i + .011
        arch = [(.060, CY - .002), (.033, CY - .002)] + [(.033 * math.cos(a), CY - .002 - .033 * math.sin(a)) for a in [math.pi * j / 20 for j in range(1, 20)]] + [(-.033, CY - .002), (-.060, CY - .002), (-.054, CY - .042), (-.028, CY - .053), (.028, CY - .053), (.054, CY - .042)]
        caps.append(prism(arch[::-1], "z", z - .010, z + .010, .0015))
        nuts += [bolt((x, CY - .046, z), "y", .006, .008, -1) for x in (-.046, .046)]
    asm("20-13-C-main-bearing-caps", (join(*caps), "Iron"), (join(*nuts), "Steel"))

    for tag, word, s in SIDES:
        z0, z1 = zmid(s) - LEN / 2 + .03, zmid(s) + LEN / 2 - .03
        v0, v1 = .066, DECK
        shell = [(.044, v0 + .006), (.058, v0 + .012), (.058, v1), (-.058, v1), (-.058, v0 + .046), (-.046, v0 + .034)][::-1]
        holes = [rod((0, 0, zc(k, s)), "y", v0 - .02, v1 + .02, BORE / 2 + .0038, 48, .0001) for k in range(4)]
        swell = [lathe([(v0 + .026, .046), (v0 + .034, .0495), (v1 - .020, .0495), (v1 - .012, .046)], (.0115, 0, zc(k, s)), "y", 40) for k in range(4)]
        ribs = [box((.0585, (v0 + v1) / 2 + .004, zc(k, s) + PITCH / 2), (.009, v1 - v0 - .03, .008), .003) for k in range(-1, 4)]
        plugs = [rod((.060, v0 + .050, zc(k, s)), "x", -.002, .006, .014, 24) for k in range(4)]
        asm(f"20-{'30' if s < 0 else '31'}-{tag}-cylinder-bank-{word}-bank", (bank(prism(shell, "z", z0, z1, .003), s), "Cast", {"cut": [bank(h, s) for h in holes]}),
            (bank(join(*swell), s), "Cast", {"cut": [bank(h, s) for h in holes]}), (bank(join(*ribs), s), "Cast"), (bank(join(*plugs), s), "Steel"))
        for k in range(4):
            liner = lathe([(.072, BORE / 2), (.072, BORE / 2 + .0035), (DECK - .007, BORE / 2 + .0035), (DECK - .007, BORE / 2 + .0062), (DECK - .0003, BORE / 2 + .0062), (DECK - .0003, BORE / 2)], (0, 0, 0), "y", 64)
            asm(f"20-32-{tag}-cylinder-liner-cylinder-{number(k, s)}", (bank(move(liner, 0, 0, zc(k, s)), s), "Bright"))


def build_crank():
    c = PARTS["20-20-C-crankshaft"]
    pins = sorted(c["shape"]["pins"], key=lambda p: p["z"])
    webs, journals = [], []
    for p in pins:
        z, a = ZE + p["z"], p["angle"]
        px, py = THROW * math.sin(a), THROW * math.cos(a)
        journals.append(rod((px, CY + py, z), "z", -.0235, .0235, .0235, 36))
        for d in (-1, 1):
            cheek = hull([(0, 0, .030), (px, py, .029)], 48)
            back = math.pi / 2 - a + math.pi
            fan = [(.062 * math.cos(back + t), .062 * math.sin(back + t)) for t in [math.radians(-62 + 124 * i / 20) for i in range(21)]]
            shape = hull([(x, y, .002) for x, y in fan] + [(0, 0, .030)], 12)
            za, zb = sorted((z + d * .0238, z + d * .0385))
            webs += [move(prism(cheek, "z", za, zb, .0015), 0, CY, 0), move(prism(shape, "z", za + .0005, zb - .0005, .0015), 0, CY, 0)]
    mains = [rod((0, CY, Z0 + .08 + PITCH * i + .011), "z", -.0125, .0125, .0290, 40) for i in range(5)]
    nose = lathe([(Z0 - .086, 0), (Z0 - .086, .013), (Z0 - .03, .013), (Z0 - .03, .0195), (Z0 + .07, .0195), (Z0 + .07, .027), (Z0 + .082, .027), (Z0 + .082, 0)], (0, CY, 0), segs=36)
    tail = lathe([(Z1 - .085, 0), (Z1 - .085, .028), (Z1 - .02, .028), (Z1 - .02, .040), (Z1 + .012, .040), (Z1 + .012, 0)], (0, CY, 0), segs=40)
    sprocket = move(gear(20, .0255, .026, .012, web=False), 0, CY, Z0 - .012)
    asm("20-20-C-crankshaft", (join(*webs, nose, tail), "Steel"), (join(*journals, *mains, sprocket), "Bright"))

    z = PARTS["20-22-C-flywheel"]["pos"][2]
    fly = lathe([(z - .012, .016), (z - .012, .112), (z - .008, .128), (z - .008, .1435), (z + .006, .1435), (z + .006, .118), (z + .012, .114), (z + .012, .070), (z + .005, .062), (z + .005, .016)], (0, CY, 0), segs=72)
    teeth = move(gear(110, .1455, .010, .139, web=False), 0, CY, z - .001)
    asm("20-22-C-flywheel", (fly, "Steel"), (teeth, "Iron"), (ring_of(8, .034, bolt((0, 0, 0), "z", .0055, .006), c=(0, CY, z + .005)), "Coat"))

    z = PARTS["20-24-C-crankshaft-pulley"]["pos"][2]
    groove = [(z - .016, .014), (z - .016, .056), (z - .013, .062)] + [q for i in range(5) for q in ((z - .011 + i * .005, .0620), (z - .0085 + i * .005, .0580))] + [(z + .015, .062), (z + .016, .054), (z + .016, .014)]
    asm("20-24-C-crankshaft-pulley", (lathe(groove, (0, CY, 0), segs=64), "Steel"), (bolt((0, CY, z - .016), "z", .013, .010, -1), "Coat"))

    for tag, _, s in SIDES:
        for k in range(4):
            piston_and_rod(tag, number(k, s), .0355)


def piston_and_rod(tag, n, crown):
    """Cylinder n's piston, with its rings, pin and valve pockets, and its rod. crown is the height above the pin."""
    r = BORE / 2
    pid = f"20-50-{tag}-piston-{n}"
    body = lathe([(crown, 0), (crown, r - .0016), (crown - .0012, r - .0004), (crown - .006, r - .0004), (crown - .006, r - .0030), (crown - .0078, r - .0030), (crown - .0078, r - .0004), (crown - .0115, r - .0004),
                  (crown - .0115, r - .0030), (crown - .0133, r - .0030), (crown - .0133, r - .0004), (crown - .017, r - .0004), (crown - .017, r - .0034), (crown - .0200, r - .0034), (crown - .0200, r - .0003),
                  (-.0210, r - .0003), (-.0220, r - .0020), (-.0220, r - .0040), (.0080, r - .0045), (.0150, r - .011), (.0150, 0)], axis="y", segs=48)
    reliefs = [rod((u * .019, 0, d * .018), "y", crown - .0016, .06, .0160, 32, .0001) for u in (-1, 1) for d in (-1, 1)]
    sides = [box((0, -.012, d * .040), (.046, .030, .020), .008) for d in (-1, 1)]
    bosses = join(*[ring(min(d * .012, d * .029), max(d * .012, d * .029), .0100, .0165, axis="z", segs=28) for d in (-1, 1)])
    rings = join(*[ring(a, a + .0014, r - .0032, r, axis="y", segs=48, bevel=.0002) for a in (crown - .0076, crown - .0131)])
    pin = ring(-.0270, .0270, .0060, .0100, axis="z", segs=28)
    asm(pid, (placed(pid, body), "Alu", {"cut": [placed(pid, t) for t in (*reliefs, *sides)]}), (placed(pid, bosses), "Alu"), (placed(pid, join(rings, pin)), "Steel"))

    pid = f"20-52-{tag}-connecting-rod-{n}"
    big = prism(hull([(ROD, 0, .0320), (ROD, .025, .011), (ROD, -.025, .011)], 44), "z", -.0095, .0095, .0012)
    small = prism(circle(.0150, 36), "z", -.0095, .0095, .0010)
    shank = prism([(.008, -.0095), (ROD - .018, -.0165), (ROD - .018, .0165), (.008, .0095)], "z", -.0075, .0075, .0010)
    flute = [prism([(.022, -.0052), (ROD - .036, -.0095), (ROD - .036, .0095), (.022, .0052)], "z", a, b) for a, b in ((.0030, .02), (-.02, -.0030))]
    eyes = [rod((0, 0, 0), "z", -.02, .02, .0101, 28, .0001), rod((ROD, 0, 0), "z", -.02, .02, .0236, 40, .0001)]
    split = box((ROD + .001, 0, 0), (.0008, .12, .05), .0001)
    caps = [bolt((ROD + .018, d * .0300, 0), "x", .0045, .006) for d in (-1, 1)]
    asm(pid, (placed(pid, shank), "Steel", {"fuse": [placed(pid, big), placed(pid, small)], "cut": [placed(pid, t) for t in (*flute, *eyes, split)]}), (placed(pid, join(*caps)), "Coat"))


def lobe(peak, z, half=.0062):
    """Cam lobe cut to the lift curve the app plays: a squared cosine over 125 degrees of cam angle. Angles run from up towards +x."""
    pts = []
    for i in range(90):
        rel = (i * 4 + 180) % 360 - 180
        lift = LIFT * math.cos(math.radians(rel / 62.5 * 90)) ** 2 if abs(rel) < 62.5 else 0
        a = math.pi / 2 - peak - math.radians(i * 4)
        pts.append(((BASE_R + lift) * math.cos(a), (BASE_R + lift) * math.sin(a)))
    return prism(pts[::-1], "z", z - half, z + half, .0006)


def valves(tag, s, n, z, r_in=.0148, r_out=.0135):
    """Two intake and two exhaust valves of cylinder n, with their springs and buckets."""
    for kind, u, sub, r in (("intake", -1, "41", r_in), ("exhaust", 1, "42", r_out)):
        lean = math.degrees(math.atan2(CAM_U - .019, .0615))
        place = lambda sh: bank(move(spin(sh, "z", -u * lean), u * .019, DECK - .001, z), s)
        L = math.hypot(CAM_U - .019, .0615)
        stem = lathe([(0, 0), (0, r - .0006), (.0010, r), (.0022, r - .0004), (.0050, r * .52), (.0100, .0042), (.0160, .0031), (L - .008, .0031), (L - .008, 0)], axis="y", segs=32)
        bucket = lathe([(L - .014, .0128), (L - .0005, .0132), (L, .0126), (L, 0)], axis="y", segs=32)
        pair = lambda sh: join(*[place(move(sh, 0, 0, d * .018)) for d in (-1, 1)])
        asm(f"20-{sub}-{tag}-{kind}-valves-cylinder-{n}", (pair(stem), "Steel" if u < 0 else "Heat"), (pair(bucket), "Bright"))
        spring = coil((0, 0, 0), "y", .0200, L - .0035, .0092, .0015, 5, 11, 5)
        seat = ring(.0175, .0200, .0040, .0115, axis="y", segs=24)
        asm(f"20-{sub}-{tag}-{kind}-valve-springs-cylinder-{n}", (pair(join(spring, seat)), "Steel"))


def build_heads():
    for tag, word, s in SIDES:
        z0, z1 = zmid(s) - LEN / 2 + .02, zmid(s) + LEN / 2 - .02
        v = DECK
        body = [(.060, v + .0003), (.064, v + .010), (.066, v + .060), (.060, v + .066), (-.060, v + .066), (-.066, v + .060), (-.064, v + .010), (-.060, v + .0003)][::-1]
        cuts = [lathe([(v - .004, .0385), (v + .001, .0385), (v + .010, .030), (v + .0125, 0)], (0, 0, zc(k, s)), "y", 40) for k in range(4)]
        cuts += [rod((0, 0, zc(k, s)), "y", v, v + .08, .0115, 24, .0001) for k in range(4)]
        galley = [box((u * CAM_U, v + .060, zmid(s)), (.030, .040, LEN - .09), .006) for u in (-1, 1)]
        ports = [move(prism(rrect(.030, .024, .010), "x", -.004, .006, .001), u * .0665, v + DROP * .75, zc(k, s)) for u in (-1, 1) for k in range(4)]
        studs = [bolt((u * .0665, v + DROP * .75 + d * .018, zc(k, s) + d * .022), "x", .0042, .006, 1 if u > 0 else -1) for u in (-1, 1) for k in range(4) for d in (-1, 1)]
        caps = [box((u * CAM_U, CAM_V + .004, zmid(s) + (k - 1.5) * PITCH + PITCH / 2), (.036, .020, .012), .004) for u in (-1, 1) for k in range(-1, 4)]
        asm(f"20-40-{tag}-cylinder-head-{word}-bank", (bank(prism(body, "z", z0, z1, .003), s), "Cast", {"cut": [bank(q, s) for q in (*cuts, *galley)]}), (bank(join(*ports), s), "Cast"), (bank(join(*caps), s), "Alu"), (bank(join(*studs), s), "Steel"))

        top = v + .074
        cover = [(.062, top - .007), (.064, top), (.060, top + .020), (.046, top + .034), (.016, top + .037), (.012, top + .027), (-.012, top + .027), (-.016, top + .037), (-.046, top + .034), (-.060, top + .020), (-.064, top), (-.062, top - .007)][::-1]
        wells = [rod((0, 0, zc(k, s)), "y", top - .02, top + .05, .0135, 28, .0001) for k in range(4)]
        ribs = [box((u * .031, top + .0362, zmid(s)), (.0035, .004, LEN * .78), .0012) for u in (-1.22, -1, -.78, .78, 1, 1.22)]
        rim = [bolt((u * .0625, top - .0005, zmid(s) + (i - 3) * .078), "y", .0042, .007) for u in (-1, 1) for i in range(7)]
        collars = [ring(top + .020, top + .030, .0135, .0175, (0, 0, zc(k, s)), "y", 28) for k in range(4)]
        asm(f"20-45-{tag}-cam-cover-{word}-bank", (bank(prism(cover, "z", z0 + .012, z1 - .012, .005), s), "Coat", {"cut": [bank(w, s) for w in wells]}), (bank(join(*ribs, *collars), s), "Coat"), (bank(join(*rim), s), "Steel"))

        # Camshafts, with each lobe set from its own cylinder's firing point
        for kind, u, sub in (("intake", -1, "46"), ("exhaust", 1, "47")):
            pid = f"20-{sub}-{tag}-{kind}-camshaft-{word}-bank"
            cx, cy, _ = PARTS[pid]["pos"]
            bits = [rod((0, 0, 0), "z", Z0 - .020, z1 - .012, .0100, 28)]
            for k in range(4):
                m = PARTS[f"20-{'41' if u < 0 else '42'}-{tag}-{kind}-valves-cylinder-{number(k, s)}"]["motion"]
                toward = math.atan2(m["dir"][0], m["dir"][1])
                bits += [lobe(toward - m["phase"] / 2, zc(k, s) + d * .018) for d in (-1, 1)]
                bits.append(rod((0, 0, zc(k, s) + PITCH / 2), "z", -.0075, .0075, .0128, 28))
            asm(pid, (move(join(*bits), cx, cy, 0), "Bright"))

        pid = f"20-48-{tag}-cam-pulleys-{word}-bank"
        zp = PARTS[pid]["pos"][2]
        wheels = [move(gear(28, .0235, .022, .009), u * CAM_U, CAM_V, zp) for u in (-1, 1)]
        idler = [lathe([(zp - .012, 0), (zp - .012, .016), (zp - .010, .018), (zp + .010, .018), (zp + .012, .016), (zp + .012, 0)], (u, .135, 0), segs=32) for u in (.050,)]
        asm(pid, (bank(join(*wheels), s), "Alu"), (bank(join(*idler, *[bolt((u * CAM_U, CAM_V, zp - .011), "z", .0075, .008, -1) for u in (-1, 1)]), s), "Steel"))

        pid = f"20-61-{tag}-timing-belt-{word}-bank"
        loop = resample(hull([(0, 0, .0285), (CAM_U, CAM_V, .0262), (-CAM_U, CAM_V, .0262)], 60), 150)
        rows = []
        for i, (x, y, nx, ny) in enumerate(with_normals(loop)):
            t = .0022 if i % 2 else .0042  # teeth on the inside
            rows.append([(x - nx * t, y - ny * t, zp - .0095), (x, y, zp - .0095), (x, y, zp + .0095), (x - nx * t, y - ny * t, zp + .0095)])
        asm(pid, (bank(loft(rows, closed=True), s), "Rubber", {"sharp": 30}))

        for k in range(4):
            n = number(k, s)
            valves(tag, s, n, zc(k, s))
            # Plug at the foot of its well, lead and boot above it
            plug = lathe([(v + .004, 0), (v + .004, .0045), (v + .022, .0050), (v + .022, .0090), (v + .032, .0090), (v + .032, .0055), (v + .060, .0048), (v + .060, 0)], axis="y", segs=20)
            boot = lathe([(v + .050, .0070), (v + .100, .0085), (v + .112, .0115), (v + .126, .0110), (v + .132, .0060), (v + .132, 0)], axis="y", segs=24)
            lead = pipe([(0, v + .128, 0), (-.006, v + .146, .004), (-.034, v + .150, .014), (-.062, v + .128, .024)], .0036, 10, 18)
            asm(f"20-70-{tag}-spark-plug-{n}", (bank(move(plug, 0, 0, zc(k, s)), s), "Bright"), (bank(move(join(boot, lead), 0, 0, zc(k, s)), s), "Rubber"))

    zt = Z0 - .030
    cover = hull([(0, CY, .060)] + [(s * .7071 * (CAM_V + u * CAM_U), CY + .7071 * (CAM_V - u * CAM_U), .036) for s in (-1, 1) for u in (-1, 1)], 48)
    inset = hull([(0, CY, .046)] + [(s * .7071 * (CAM_V + u * CAM_U), CY + .7071 * (CAM_V - u * CAM_U), .024) for s in (-1, 1) for u in (-1, 1)], 48)
    valley = prism([(0, CY + .075), (.125, CY + .215), (.10, CY + .40), (-.10, CY + .40), (-.125, CY + .215)], "z", zt - .05, zt + .05)
    groove = prism(inset, "z", zt - .05, zt - .0095)
    asm("20-60-C-timing-cover", (prism(cover, "z", zt - .012, zt + .004, .003), "Coat", {"cut": [valley, groove]}),
        (join(*[bolt((s * r * math.sin(a), CY + r * math.cos(a), zt - .012), "z", .0042, .006, -1) for s in (-1, 1) for r, a in ((.053, 2.1), (.053, 2.9), (.293, .79), (.278, .92), (.278, .65))]), "Steel"))


def build_induction():
    p = PARTS["20-90-C-intake-plenum"]["pos"]
    box_ = lambda s: loft([[(s * .068 + x, p[1] + y, z) for x, y in rrect(.104 * k, .092 * k, .034 * k)] for z, k in ((p[2] - .232, .78), (p[2] - .226, .92), (p[2] - .212, 1), (p[2] + .212, 1), (p[2] + .226, .92), (p[2] + .232, .78))])
    ribs = [box((s * .068 + dx, p[1] + .0465, p[2]), (.004, .005, .36), .0015) for s in (-1, 1) for dx in (-.024, -.012, 0, .012, .024)]
    bridge = [move(prism(rrect(.05, .05, .016), "x", -.03, .03), 0, p[1], p[2] + dz) for dz in (-.14, .14)]
    bolts = [bolt((s * .068 + dx, p[1] + dy, p[2] + .229), "z", .004, .005) for s in (-1, 1) for dx, dy in ((-.036, 0), (.036, 0), (0, .031), (0, -.031))]
    asm("20-90-C-intake-plenum", (join(box_(-1), box_(1), *bridge), "Alu"), (join(*ribs), "Bright"), (join(*bolts), "Steel"))
    for tag, _, s in SIDES:
        for k in range(4):
            z = zc(k, s)
            u, v = -.066, DECK + DROP * .75
            a = bank(([(u, v, z)], []), s)[0][0]
            path = [a, (a[0] - s * .020, a[1] + .024, z), (s * .080, p[1] - .068, z), (s * .070, p[1] - .036, z)]
            flange = bank(move(prism(rrect(.042, .030, .010), "x", -.006, 0, .001), u, v, z), s)
            trumpet = lathe([(-.004, .017), (-.004, .0235), (.004, .0225), (.010, .0185)], (s * .070, p[1] - .046, z), "y", 28)
            asm(f"20-91-{tag}-intake-runner-{1 if s < 0 else 2}-{k + 1}", (pipe(path, [.0150, .0165, .0180], 22, 18), "Alu"), (join(flange, trumpet), "Alu"))

    t = PARTS["20-92-C-throttle-bodies"]["pos"]
    bodies, plates, screws = [], [], []
    for s in (-1, 1):
        c = (s * .068, t[1], t[2])
        bodies += [ring(-.030, .034, .0275, .0340, c, segs=40), move(prism(rrect(.078, .078, .012), "z", .026, .035, .001), *c)]
        plates += [move(spin(prism(circle(.0272, 36), "z", -.0008, .0008), "x", 14), *c)]
        screws += [rod(c, "x", -.045, .045, .0035, 14), bolt((s * .114, t[1], t[2]), "x", .006, .006, s)]
    asm("20-92-C-throttle-bodies", (join(*bodies), "Cast"), (join(*plates), "Brass"), (join(*screws, rod((0, t[1], t[2]), "x", -.03, .03, .0035, 14)), "Steel"))

    for tag, word, s in SIDES:
        rail_u, rail_v = -.094, DECK + .082
        x, y, _ = bank(([(rail_u, rail_v, 0)], []), s)[0][0]
        zs = [zc(k, s) for k in range(4)]
        asm(f"70-42-{tag}-fuel-rail-{word}-bank", (rod((x, y, 0), "z", zs[0] - .045, zs[3] + .045, .0095, 24), "Alu"),
            (join(*[lathe([(z - .007, .0095), (z - .007, .0120), (z + .007, .0120), (z + .007, .0095)], (x, y, 0), segs=24) for z in zs], rod((x, y, zs[0] - .045), "z", -.012, .002, .006, 6)), "Steel"))
        inj = [spin(lathe([(-.046, 0), (-.046, .0035), (-.036, .0045), (-.034, .0078), (-.014, .0078), (-.012, .0058), (-.002, .0058), (-.002, 0)], axis="y", segs=18), "z", -26) for _ in zs]
        plug = spin(box((.011, -.022, 0), (.012, .012, .010), .002), "z", -26)
        asm(f"70-44-{tag}-fuel-injectors-{word}-bank", (bank(join(*[move(i, rail_u, rail_v - .008, z) for i, z in zip(inj, zs)]), s), "Steel"), (bank(join(*[move(plug, rail_u, rail_v - .008, z) for z in zs]), s), "Polymer"))


def scroll(c, r0, r1, tube0, tube1, turns=.94, start=0.0, segs=18, count=44):
    """Snail-shaped housing round the z axis: the tube grows as it winds outwards."""
    pts, rad = [], []
    for i in range(count + 1):
        t = i / count
        a = start + TAU * turns * t
        r = r0 + (r1 - r0) * t
        pts.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a), c[2]))
        rad.append(tube0 + (tube1 - tube0) * t)
    a = start + TAU * turns
    for d in (.02, .045):
        pts.append((c[0] + r1 * math.cos(a) - d * math.sin(a), c[1] + r1 * math.sin(a) + d * math.cos(a), c[2]))
        rad.append(tube1)
    return pipe(pts, rad, segs, len(pts) * 2)


def wheel(z0, z1, r_hub, r0, r1, blades, twist):
    """Bladed wheel on the z axis, from the wide end at z0 to the narrow eye at z1."""
    hub = lathe([(z0, 0), (z0, r1), (z0 + (z1 - z0) * .06, r1), (z0 + (z1 - z0) * .35, r_hub * 1.7), (z0 + (z1 - z0) * .8, r_hub), (z1, r_hub * .8), (z1, 0)], segs=36)
    fins = []
    for b in range(blades):
        rows = []
        for i in range(7):
            t = i / 6
            z = z0 + (z1 - z0) * (.06 + .86 * t)
            ro = r1 + (r0 - r1) * math.sin(t * math.pi / 2)
            ri = r_hub * .8 if t > .5 else r_hub * (1.7 - 1.8 * t)
            a = TAU * b / blades + twist * t
            n = (-math.sin(a) * .0005, math.cos(a) * .0005)
            rows.append([(ri * math.cos(a) + n[0], ri * math.sin(a) + n[1], z), (ro * math.cos(a) + n[0], ro * math.sin(a) + n[1], z), (ro * math.cos(a) - n[0], ro * math.sin(a) - n[1], z), (ri * math.cos(a) - n[0], ri * math.sin(a) - n[1], z)])
        fins.append(loft(rows))
    return join(hub, *fins)


def turbo(tag, s, i):
    """One turbocharger with its shaft along the car and the turbine at the back. Returns its centre and the planes of turbine and compressor."""
    x, y, z = PARTS[f"20-95-{tag}-turbocharger-{i}"]["pos"]
    R = lambda sh: side(sh, s)
    c = (abs(x), y)
    zt, zk = z + .052, z - .052
    hot = scroll((c[0], c[1], zt), .040, .052, .010, .0215, start=math.radians(150))
    cold = scroll((c[0], c[1], zk), .042, .056, .009, .0200, start=math.radians(40))
    hot_body = ring(zt - .016, zt + .046, .026, .036, (*c, 0), segs=40)
    cold_body = ring(zk - .050, zk + .014, .027, .037, (*c, 0), segs=40)
    plates = [ring(zt - .024, zt - .016, .010, .054, (*c, 0), segs=48), ring(zk + .014, zk + .022, .010, .056, (*c, 0), segs=48)]
    middle = lathe([(zk + .020, .030), (zk + .028, .024), (z, .027), (zt - .028, .024), (zt - .022, .034)], (*c, 0), segs=36)
    feed = [rod((c[0], c[1], z), "y", .020, .048, .0085, 20), rod((c[0], c[1], z), "y", -.050, -.020, .0110, 20)]
    vband = ring(zt + .038, zt + .047, .036, .0415, (*c, 0), segs=40)
    bolts = [ring_of(8, .049, bolt((0, 0, 0), "z", .0036, .005, -1), c=(*c, zt - .024)), ring_of(8, .051, bolt((0, 0, 0), "z", .0036, .005), c=(*c, zk + .022))]
    asm(f"20-95-{tag}-turbocharger-{i}", (R(join(hot, hot_body, plates[0])), "Iron"), (R(join(cold, cold_body)), "Alu"), (R(join(middle, plates[1], *feed)), "Cast"), (R(join(vband, *bolts)), "Steel"))
    turbine, comp = wheel(zt - .012, zt + .020, .0075, .0205, .0245, 11, .9), wheel(zk + .010, zk - .024, .0070, .0200, .0255, 12, -.8)
    asm(f"20-94-{tag}-turbocharger-rotor-{i}", (R(move(join(turbine, rod((0, 0, 0), "z", zk - .030, zt, .0042, 18)), *c, 0)), "Heat"), (R(move(comp, *c, 0)), "Bright"))
    return c, zt, zk


def build_turbos():
    for tag, word, s in SIDES:
        i = 1 if s < 0 else 2
        R = lambda sh: side(sh, s)
        c, zt, zk = turbo(tag, s, i)

        pid = f"20-97-{tag}-wastegate-actuator-{i}"
        wx, wy, wz = PARTS[pid]["pos"]
        can = lathe([(-.030, 0), (-.030, .016), (-.024, .026), (-.004, .029), (-.004, .033), (.002, .033), (.002, .029), (.018, .024), (.026, .012), (.026, 0)], (abs(wx), wy, wz), "z", 36)
        stem = pipe([(abs(wx), wy, wz + .02), (abs(wx) - .004, wy - .020, wz + .055), (c[0] + .028, c[1] + .045, zt + .008)], .004, 12, 16)
        asm(pid, (R(can), "Alu"), (R(stem), "Steel"))

        # Four-into-one headers, each pipe its own length, meeting above the turbine
        ends = []
        flanges = []
        top = (c[0] - .022, c[1] + .075, zt)
        for k in range(4):
            zz = zc(k, 1) if s > 0 else zc(k, -1)
            px, py, _ = bank(([(.068, DECK + DROP * .75, zz)], []), 1)[0][0]
            q = [(px, py, zz), (px + .030, py - .034, zz + .004), (px + .052 + .006 * k, py - .052 + .012 * (k % 2), zz + .05), (top[0] - .012 + .008 * (k % 2), top[1] + .012, max(zz + .06, zt - .07 + .01 * k)), (top[0] + (.012 if k % 2 else -.012), top[1] + .002, top[2] + (.012 if k > 1 else -.012))]
            ends.append(pipe(q, .0165, 20, 30))
            flanges.append(bank(move(prism(rrect(.046, .042, .012), "x", 0, .008, .001), .0665, DECK + DROP * .75, zz), 1))
        collector = pipe([(top[0], top[1] + .006, top[2]), (top[0] + .002, top[1] - .018, top[2]), (top[0] + .004, c[1] + .038, zt)], [.028, .024, .021], 24, 14)
        asm(f"20-80-{tag}-exhaust-manifold-{word}-bank", (R(join(*ends, collector)), "Heat"), (R(join(*flanges)), "Iron"))

        ic = PARTS[f"60-14-{tag}-charge-air-intercooler-{word}"]["pos"]
        ix, iy, iz = abs(ic[0]), ic[1], ic[2]
        up = pipe([(c[0] + .062, c[1] + .028, zk), (c[0] + .090, c[1] + .12, zk - .005), (ix + .035, iy - .14, zk + .03), (ix + .050, iy - .065, iz + .175)], .0240, 24, 30)
        over = pipe([(ix - .050, iy + .018, iz - .185), (ix - .100, iy + .040, iz - .27), (.150, .690, ZE - .345), (.068, .667, ZE - .325), (.068, .665, ZE - .300)], .0250, 24, 34)
        hoses = [ring(-.018, .018, .0235, .0275, (.068, .665, ZE - .314), segs=32)]
        clips = [ring(d - .003, d + .003, .0272, .0290, (.068, .665, ZE - .314), segs=32, bevel=.0005) for d in (-.012, .012)]
        asm(f"20-96-{tag}-charge-pipe-{i}", (R(join(up, over)), "Alu"), (R(join(*hoses)), "Rubber"), (R(join(*clips)), "Steel"))


def build_ancillaries():
    a = PARTS["20-62-R-alternator"]["pos"]
    zb = PARTS["20-24-C-crankshaft-pulley"]["pos"][2]  # the belt runs in this plane
    slots = [ring_of(18, .050, box((0, 0, z), (.014, .005, .016), .001), c=(a[0], a[1], a[2])) for z in (-.048, .050)]
    asm("20-62-R-alternator", (lathe([(-.055, 0), (-.055, .045), (-.046, .060), (.050, .060), (.060, .046), (.060, 0)], a, segs=48), "Cast", {"cut": slots}),
        (join(ring(-.012, .020, .0560, .0615, a, segs=48), lathe([(zb - a[2] - .012, 0), (zb - a[2] - .012, .026), (zb - a[2] - .008, .030), (zb - a[2] + .008, .030), (zb - a[2] + .012, .012), (-.055, .012)], a, segs=36)), "Steel"))
    w = PARTS["20-64-C-water-pump"]["pos"]
    pulley = lathe([(-.014, 0), (-.014, .040), (-.011, .044), (.011, .044), (.014, .040), (.014, 0)], (w[0], w[1], zb), segs=44)
    asm("20-64-C-water-pump", (join(lathe([(-.012, 0), (-.012, .024), (.002, .040), (.040, .042), (.046, .034), (.046, 0)], w, segs=40), pipe([(0, w[1] + .02, w[2] + .02), (0, w[1] + .035, w[2] + .08), (0, w[1] + .01, w[2] + .16)], .019, 20, 18)), "Cast"), (pulley, "Steel"))
    m = PARTS["20-66-L-starter-motor"]["pos"]
    asm("20-66-L-starter-motor", (rod(m, "z", -.095, .055, .038, 36, .004), "Coat"), (join(lathe([(.055, .040), (.075, .038), (.095, .024), (.095, 0)], m, segs=32), rod((m[0] - .012, m[1] + .046, m[2]), "z", -.030, .050, .019, 24, .002), move(gear(11, .013, .014, .005, web=False), m[0], m[1], m[2] + .104)), "Steel"))
    for tag, _, s in SIDES:
        x, y, z = PARTS[f"20-98-{tag}-engine-mount"]["pos"]
        arm = prism([(.150, y + .035), (.150, y - .012), (.225, y - .030), (.262, y - .030), (.262, y - .008), (.225, y + .002)][::-1], "z", z - .026, z + .026, .003)
        asm(f"20-98-{tag}-engine-mount", (side(arm, s), "Cast"), (side(join(rod((.243, y - .040, z), "y", -.022, .010, .027, 32, .003)), s), "Rubber"), (side(join(bolt((.243, y - .008, z), "y", .008, .009), ring(-.066, -.060, .009, .034, (.243, y, z), "y", 32)), s), "Steel"))
    asm("20-49-L-oil-filler-cap", (placed("20-49-L-oil-filler-cap", join(lathe([(-.02, 0), (-.02, .019), (.004, .019), (.004, .026), (.018, .025), (.020, .020), (.020, 0)], axis="y", segs=36), ring_of(10, .0255, box((0, .011, 0), (.005, .012, .004), .001), "y"))), "Coat"))
    o = PARTS["20-14-L-dry-sump-oil-pumps"]["pos"]
    asm("20-14-L-dry-sump-oil-pumps", (join(*[lathe([(d - .024, 0), (d - .024, .036), (d - .020, .041), (d + .016, .041), (d + .020, .036), (d + .020, 0)], o, segs=36) for d in (-.046, 0, .046)], *[rod((o[0] + .030, o[1], o[2] + d), "x", 0, .034, .011, 20) for d in (-.046, 0, .046)]), "Cast"),
        (join(ring_of(4, .036, rod((0, 0, 0), "z", -.076, .074, .0042, 10), c=o, start=45), move(gear(22, .030, .014, .008), o[0], o[1], o[2] - .084)), "Steel"))
    t = PARTS["20-15-L-oil-tank"]["pos"]
    asm("20-15-L-oil-tank", (lathe([(-.165, 0), (-.165, .040), (-.140, .066), (.120, .066), (.145, .046), (.145, .026), (.162, .026), (.162, 0)], t, "y", 44), "Alu"), (join(lathe([(.158, .030), (.172, .030), (.175, .026), (.175, 0)], t, "y", 32)), "Coat"),
        (join(ring(-.080, -.066, .0655, .0685, t, "y", 44), ring(.070, .084, .0655, .0685, t, "y", 44)), "Steel"))
    # Belt round the crank, water-pump and alternator pulleys
    loop = resample(hull([(0, CY, .0585), (w[0], w[1], .0435), (a[0], a[1], .0290)], 60), 110)
    asm("20-68-C-serpentine-belt", (loft([[(x * 1.0, y, zb - .010), (x + nx * .0035, y + ny * .0035, zb - .010), (x + nx * .0035, y + ny * .0035, zb + .010), (x, y, zb + .010)] for x, y, nx, ny in with_normals(loop)], closed=True), "Rubber"))


def with_normals(loop):
    for i, (x, y) in enumerate(loop):
        (ax, ay), (bx, by) = loop[i - 1], loop[(i + 1) % len(loop)]
        m = math.hypot(bx - ax, by - ay)
        yield x, y, (by - ay) / m, -(bx - ax) / m


def build_engine():
    for step in (build_block, build_crank, build_heads, build_induction, build_turbos, build_ancillaries):
        step()
