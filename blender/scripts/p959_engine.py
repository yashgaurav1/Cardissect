"""The Porsche 959's flat-six: split crankcase, finned air-cooled barrels, water-cooled four-valve heads, fan, induction and two turbos.

Bore, stroke and firing order come from the car's record. Motorsport.com, evo and AutoZine describe the air-cooled cylinders, the
water-cooled heads, the dry sump and the turbo beside each bank. None says how the camshafts are driven or where the pumps and the fan
sit: the chains at the tail, the belt and the fan are drawn by eye, as are all the castings. It is not Porsche CAD.
"""

import math

from f40_engine import lobe, piston_and_rod, turbo, valves, with_normals
from mechanics_kit import ENGINE, PARTS, SIDES, along, asm, bank, chain, lathe, placed, ring_of, side
from mesh_kit import TAU, bolt, box, circle, coil, gear, hull, join, loft, move, pipe, prism, resample, ring, rod, rrect, spin

CY, ZE, LEN, GAP = ENGINE["crankY"], ENGINE["zE"], ENGINE["engLen"], ENGINE["endGap"]
DECK, BORE, THROW, PITCH = ENGINE["deckD"], ENGINE["bore"], ENGINE["stroke"] / 2, ENGINE["pitch"]
Z0, Z1 = ZE - LEN / 2, ZE + LEN / 2
CAM_U, CAM_V = BORE * .32, DECK + .075
PORT = DECK + .035
BELT_Z = PARTS["20-24-C-crankshaft-pulley"]["pos"][2]
WALL = .078  # the barrels stand on the crankcase this far from the crankshaft
THREE = range(3)


def zmid(s):
    return ZE + s * PITCH / 4


def zc(k, s):
    """Cylinder k (0 to 2) of a bank. Each piston has its own crank pin, so the banks sit half a cylinder apart."""
    return zmid(s) - LEN / 2 + GAP + PITCH * (k + .5)


def number(k, s):
    return k + 1 + (3 if s > 0 else 0)


def at(u, v, z, s):
    return bank(([(u, v, z)], []), s)[0][0]


def mains():
    """Seven main bearings, one between each pair of neighbouring crank pins and one at either end."""
    first = ZE - 2.5 * PITCH / 2
    return [first + PITCH / 2 * (i - .5) for i in range(7)]


def build_block():
    half = [(.044, CY - .106), (.066, CY - .094), (WALL, CY - .070), (WALL, CY + .066), (.064, CY + .084), (.030, CY + .092)]
    case = half + [(-x, y) for x, y in half[::-1]]
    cuts = [prism(circle(.064, 40, 0, CY), "z", Z0 + .010, Z1 - .010), box((0, CY - .088, ZE), (.084, .060, LEN - .05), .010)]
    cuts += [bank(rod((0, 0, zc(k, s)), "y", .03, WALL + .02, BORE / 2 + .0042, 48, .0001), s) for _, _, s in SIDES for k in THREE]
    seam = [box((0, CY + .0935, ZE), (.020, .010, LEN - .006), .002), *[box((0, CY + .099, z), (.034, .018, .016), .004) for z in mains()[1:-1]]]
    seam += [rod((d * .017, CY + .099, z), "x", -.005, .005, .0058, 6) for z in mains()[1:-1] for d in (-1, 1)]
    ribs = [box((s * .055, CY + .082, z), (.040, .012, .006), .002) for s in (-1, 1) for z in mains()]
    bell = ring(Z0 - .010, Z0 + .008, .118, .152, (0, CY, 0), segs=64, bevel=.003)
    studs = [bolt((.143 * math.cos(a), CY + .143 * math.sin(a), Z0 + .008), "z", .0052, .007) for a in [TAU * (i + .5) / 10 for i in range(10)]]
    saddles = [ring(z - .0078, z + .0078, .0300, .0655, (0, CY, 0), segs=40) for z in mains()]
    asm("20-10-C-crankcase", (prism(case, "z", Z0, Z1, .004), "Alu", {"cut": cuts}), (join(*seam[:6], *ribs, bell, *saddles), "Alu"), (join(*seam[6:], *studs), "Steel"))

    pan = [(.060, CY - .1065), (.060, CY - .114), (.046, CY - .128), (-.046, CY - .128), (-.060, CY - .114), (-.060, CY - .1065)][::-1]
    fins = [box((x, CY - .129, ZE), (.004, .010, LEN * .78), .0015) for x in [-.039 + i * .013 for i in range(7)]]
    screws = [bolt((s * .0555, CY - .114, Z0 + .03 + i * (LEN - .06) / 7), "y", .0038, .006, -1) for s in (-1, 1) for i in range(8)]
    asm("20-12-C-oil-sump", (prism(pan, "z", Z0 + .012, Z1 - .012, .004), "Alu"), (join(*fins, rod((0, CY - .128, ZE - .12), "y", -.012, .004, .030, 32)), "Alu"), (join(*screws, rod((0, CY - .140, ZE - .12), "y", -.007, .002, .009, 6)), "Steel"))

    for tag, word, s in SIDES:
        fins, sleeves, flanges, nuts = [], [], [], []
        for k in THREE:
            z = zc(k, s)
            for i in range(12):
                v = WALL + .012 + i * .0074
                u = .066 if i < 10 else .060
                fins.append(loft([[(a, v + d, z + b) for a, b in rrect(u * 2, PITCH - .0035, .030, n=5)] for d in (0, .0021)]))
            sleeves.append(ring(WALL - .006, DECK - .0006, BORE / 2 + .0036, BORE / 2 + .0078, (0, 0, z), "y", 64))
            flanges.append(loft([[(a, v, z + b) for a, b in rrect(.140, PITCH - .003, .026, n=5)] for v in (WALL + .0005, WALL + .0070)]))
            nuts += [rod((u * .060, 0, z + d * .042), "y", WALL + .002, DECK + .002, .0036, 12) for u in (-1, 1) for d in (-1, 1)]
        holes = [rod((0, 0, zc(k, s)), "y", .05, DECK + .02, BORE / 2 + .0050, 48, .0001) for k in THREE]
        asm(f"20-{'30' if s < 0 else '31'}-{tag}-cylinder-bank-{word}-bank", (bank(join(*fins), s), "Alu", {"cut": [bank(h, s) for h in holes]}), (bank(join(*flanges), s), "Alu", {"cut": [bank(h, s) for h in holes]}), (bank(join(*sleeves), s), "Alu"), (bank(join(*nuts), s), "Steel"))
        for k in THREE:
            liner = ring(WALL - .010, DECK - .0003, BORE / 2, BORE / 2 + .0035, (0, 0, zc(k, s)), "y", 64, .0004)
            asm(f"20-32-{tag}-cylinder-liner-cylinder-{number(k, s)}", (bank(liner, s), "Bright"))


def build_crank():
    pins = sorted(PARTS["20-20-C-crankshaft"]["shape"]["pins"], key=lambda p: p["z"])
    webs, journals = [], []
    for p in pins:
        z, a = ZE + p["z"], p["angle"]
        px, py = THROW * math.sin(a), THROW * math.cos(a)
        journals.append(rod((px, CY + py, z), "z", -.0108, .0108, .0235, 36))
        for d in (-1, 1):
            cheek = hull([(0, 0, .030), (px, py, .028)], 48)
            back = math.pi / 2 - a + math.pi
            fan = hull([(.050 * math.cos(back + t), .050 * math.sin(back + t), .002) for t in [math.radians(-58 + 116 * i / 20) for i in range(21)]] + [(0, 0, .028)], 12)
            za, zb = sorted((z + d * .0106, z + d * .0212))
            webs += [move(prism(cheek, "z", za, zb, .0012), 0, CY, 0), move(prism(fan, "z", za + .0005, zb - .0005, .0012), 0, CY, 0)]
    bearings = [rod((0, CY, z), "z", -.0092, .0092, .0296, 40) for z in mains()]
    bearings[0] = rod((0, CY, 0), "z", Z0 - .006, mains()[0] + .0092, .0296, 40)
    bearings[-1] = rod((0, CY, 0), "z", mains()[-1] - .0092, Z1 - .004, .0296, 40)
    tail = rod((0, CY, 0), "z", Z1 - .010, BELT_Z + .012, .0135, 30)
    zs = [PARTS[f"20-61-{tag}-timing-chain-{word}-bank"]["pos"][2] for tag, word, _ in SIDES]
    sprockets = [move(gear(20, .0225, .0050, .012, web=False), 0, CY, z) for z in zs]
    asm("20-20-C-crankshaft", (join(*webs, tail), "Steel"), (join(*journals, *bearings, *sprockets), "Bright"))

    z = PARTS["20-22-C-flywheel"]["pos"][2]
    fly = lathe([(z - .012, .016), (z - .012, .062), (z - .005, .070), (z - .010, .078), (z - .010, .112), (z - .005, .1175), (z + .008, .1175), (z + .008, .050), (z + .012, .046), (z + .012, .016)], (0, CY, 0), segs=72)
    asm("20-22-C-flywheel", (fly, "Steel"), (move(gear(100, .1205, .010, .1150, web=False), 0, CY, z + .002), "Iron"), (ring_of(9, .034, bolt((0, 0, 0), "z", .0052, .006, -1), c=(0, CY, z - .012)), "Coat"))

    z = BELT_Z
    groove = [(z - .013, .0135), (z - .013, .050), (z - .010, .056)] + [q for i in range(4) for q in ((z - .0080 + i * .0045, .0560), (z - .0058 + i * .0045, .0525))] + [(z + .011, .056), (z + .013, .049), (z + .013, .0135)]
    asm("20-24-C-crankshaft-pulley", (lathe(groove, (0, CY, 0), segs=64), "Steel"), (bolt((0, CY, z + .013), "z", .012, .009), "Coat"))
    for tag, _, s in SIDES:
        for k in THREE:
            piston_and_rod(tag, number(k, s), .0370)


def build_heads():
    v = DECK
    for tag, word, s in SIDES:
        z0, z1 = zmid(s) - LEN / 2 + .050, zmid(s) + LEN / 2 - .050
        zs = [zc(k, s) for k in THREE]
        mid, length = (z0 + z1) / 2, z1 - z0
        body = [(.062, v + .0003), (.066, v + .010), (.066, v + .060), (.060, v + .066), (-.060, v + .066), (-.066, v + .060), (-.066, v + .010), (-.062, v + .0003)][::-1]
        cuts = [lathe([(v - .004, .0455), (v + .001, .0455), (v + .011, .034), (v + .0135, 0)], (0, 0, z), "y", 40) for z in zs] + [rod((0, 0, z), "y", v, v + .08, .0115, 24, .0001) for z in zs]
        galley = [box((u * CAM_U, v + .060, mid), (.030, .040, length - .030), .006) for u in (-1, 1)]
        ports = [move(prism(rrect(.036, .032, .012), "x", -.004, .006, .001), u * .0665, PORT, z) for u in (-1, 1) for z in zs]
        studs = [bolt((u * .0685, PORT + d * .021, z + d * .023), "x", .0042, .006, u) for u in (-1, 1) for z in zs for d in (-1, 1)]
        caps = [box((u * CAM_U, CAM_V + .004, zs[0] + PITCH * (k - .5)), (.036, .020, .012), .004) for u in (-1, 1) for k in range(4)]
        water = [rod((-.040, v + .024, z0), "z", -.030, .004, .0115, 24), ring(-.030, -.024, .0110, .0135, (-.040, v + .024, z0), segs=24)]
        webs = [box((u * .0672, v + .012, z + PITCH / 2), (.006, .020, .012), .002) for u in (-1, 1) for z in zs[:-1]]
        asm(f"20-40-{tag}-cylinder-head-{word}-bank", (bank(prism(body, "z", z0, z1, .003), s), "Alu", {"cut": [bank(q, s) for q in (*cuts, *galley)]}), (bank(join(*ports, *water, *webs), s), "Alu"), (bank(join(*caps), s), "Alu"), (bank(join(*studs), s), "Steel"))

        top = v + .070
        barrel = lambda u0: [(u0 + .029 * math.cos(a), top + .004 + .029 * math.sin(a)) for a in [math.radians(8 + 164 * i / 12) for i in range(13)]]
        cover = [(.065, top - .004), (.065, top + .003)] + barrel(.031) + [(0, top + .009)] + barrel(-.031) + [(-.065, top + .003), (-.065, top - .004)]
        wells = [rod((0, 0, z), "y", top - .03, top + .05, .0135, 28, .0001) for z in zs]
        collars = [ring(top - .002, top + .020, .0135, .0180, (0, 0, z), "y", 28) for z in zs]
        ribs = [box((u * .031, top + .0335, mid), (w_, .003, length - .05), .001) for u in (-1, 1) for w_ in (.003,)] + [box((u * .031 + d * .011, top + .0300, mid), (.003, .004, length - .05), .001) for u in (-1, 1) for d in (-1, 1)]
        rim = [bolt((u * .0625, top + .003, mid + (i - 2.5) * length / 6.4), "y", .0040, .006) for u in (-1, 1) for i in range(6)]
        asm(f"20-45-{tag}-cam-cover-{word}-bank", (bank(prism(cover, "z", z0 + .004, z1 - .004, .005), s), "Magnesium", {"cut": [bank(w, s) for w in wells]}), (bank(join(*ribs, *collars), s), "Magnesium"), (bank(join(*rim), s), "Steel"))

        zp = PARTS[f"20-48-{tag}-cam-sprockets-{word}-bank"]["pos"][2]
        for kind, u, sub in (("intake", -1, "46"), ("exhaust", 1, "47")):
            pid = f"20-{sub}-{tag}-{kind}-camshaft-{word}-bank"
            cx, cy, _ = PARTS[pid]["pos"]
            bits = [rod((0, 0, 0), "z", z0 + .004, zp + .004, .0100, 28)]
            for k, z in enumerate(zs):
                m = PARTS[f"20-{'41' if u < 0 else '42'}-{tag}-{kind}-valves-cylinder-{number(k, s)}"]["motion"]
                toward = math.atan2(m["dir"][0], m["dir"][1])
                bits += [lobe(toward - m["phase"] / 2, z + d * .018) for d in (-1, 1)]
                bits += [rod((0, 0, z + d * PITCH / 2), "z", -.0075, .0075, .0128, 28) for d in ((-1, 1) if k == 0 else (1,))]
            asm(pid, (move(join(*bits), cx, cy, 0), "Bright"))
        asm(f"20-48-{tag}-cam-sprockets-{word}-bank", (bank(join(*[move(gear(24, .0262, .0050, .009), u * CAM_U, CAM_V, zp) for u in (-1, 1)]), s), "Steel"), (bank(join(*[bolt((u * CAM_U, CAM_V, zp + .004), "z", .0070, .006) for u in (-1, 1)]), s), "Coat"))
        loop = [(x, y) for x, y in resample(hull([(0, 0, .0228), (CAM_U, CAM_V, .0266), (-CAM_U, CAM_V, .0266)], 60), 74)]
        rail = lambda d: pipe([(d * .0330, .050, zp), (d * .0400, .110, zp), (d * .0480, .170, zp), (d * .0560, .222, zp)], .0042, 10, 16)
        asm(f"20-61-{tag}-timing-chain-{word}-bank", (bank(chain(loop, zp, 1), s), "Steel"), (bank(join(rail(-1), rail(1)), s), "Polymer"))

        for k, z in enumerate(zs):
            n = number(k, s)
            valves(tag, s, n, z, .0172, .0152)
            plug = lathe([(v + .004, 0), (v + .004, .0045), (v + .022, .0050), (v + .022, .0090), (v + .032, .0090), (v + .032, .0055), (v + .060, .0048), (v + .060, 0)], axis="y", segs=20)
            boot = lathe([(v + .050, .0070), (v + .088, .0085), (v + .098, .0115), (v + .110, .0110), (v + .116, .0060), (v + .116, 0)], axis="y", segs=24)
            lead = pipe([(0, v + .112, 0), (-.008, v + .124, .004), (-.040, v + .124, .016), (-.072, v + .102, .030)], .0034, 10, 18)
            asm(f"20-70-{tag}-spark-plug-{n}", (bank(move(plug, 0, 0, z), s), "Bright"), (bank(move(join(boot, lead), 0, 0, z), s), "Rubber"))

    zt = PARTS["20-60-C-timing-cover"]["pos"][2]
    lobes = [(0, CY, .062)] + [(s * CAM_V, CY + u * CAM_U, .037) for s in (-1, 1) for u in (-1, 1)]
    arm = lambda grow: hull([(x, y, r + grow) for x, y, r in lobes], 48)
    frame = [prism(arm(0), "z", Z1 + .0005, zt - .0045, .001)]
    hole = prism(arm(-.006), "z", Z1 - .02, zt + .02)
    bosses = ring(-.006, .010, .016, .030, (0, CY, zt), segs=36)
    swage = [box((s * .165, CY + d * .018, zt + .004), (.150, .006, .005), .002) for s in (-1, 1) for d in (-1, 0, 1)]
    bolts = [bolt((x, y, zt + .0045), "z", .0038, .005) for x, y in resample(arm(-.0055), 18)]
    asm("20-60-C-timing-cover", (frame[0], "Magnesium", {"cut": [hole]}), (prism(arm(.0015), "z", zt - .0045, zt + .0045, .002), "Magnesium", {"cut": [rod((0, CY, zt), "z", -.03, .03, .0158, 32, .0001)]}), (join(bosses, *swage), "Magnesium"), (join(*bolts), "Steel"))


def build_air_cooling():
    """A fan at the tail blows over the barrels through a duct along each bank."""
    fx, fy, fz = PARTS["20-36-C-engine-cooling-fan"]["pos"]
    blades = []
    for i in range(11):
        rows = []
        for q, c, tw in ((.050, .020, .55), (.078, .026, .75), (.1025, .030, .92)):
            rows.append([(q, a * math.cos(tw) - b * math.sin(tw), a * math.sin(tw) + b * math.cos(tw)) for a, b in ((-c / 2 * 1.6, -.0008), (0, -.0034), (c / 2 * 1.6, -.0008), (0, .0006))])
        blades.append(spin(loft(rows), "z", 360 * i / 11))
    hub = lathe([(-.014, .030), (-.014, .050), (-.010, .0525), (.010, .0525), (.014, .049), (.016, .020), (.016, 0), (.010, 0), (.010, .030)][::-1], segs=48)
    zb = BELT_Z - fz
    pulley = lathe([(.014, 0), (.014, .020), (zb - .010, .022), (zb - .009, .0335), (zb + .009, .0335), (zb + .010, .026), (zb + .010, 0)], segs=44)
    asm("20-36-C-engine-cooling-fan", (move(join(*blades, hub), fx, fy, fz), "Magnesium"), (move(join(pulley, bolt((0, 0, zb + .010), "z", .009, .008)), fx, fy, fz), "Steel"))
    shell = lathe([(-.050, .1060), (-.050, .1160), (-.044, .1120), (.010, .1110), (.022, .1180), (.026, .1180), (.026, .1150), (.014, .1070), (-.040, .1060)], (fx, fy, fz), segs=64)
    stays = ring_of(6, .081, box((0, 0, -.040), (.060, .007, .014), .002), c=(fx, fy, fz), start=15)
    foot = [box((s * .060, CY + .0955, fz - .035), (.030, .024, .030), .005) for s in (-1, 1)]
    asm("20-37-C-cooling-fan-housing", (shell, "Magnesium"), (join(stays, ring(-.048, -.030, .0500, .0560, (fx, fy, fz), segs=48), *foot), "Magnesium"))
    for tag, word, s in SIDES:
        rows = []
        for z, x0, x1, y0, y1 in ((fz - .050, .012, .098, .470, .600), (fz - .075, .024, .130, .458, .560), (fz - .120, .040, .190, .4425, .492), (zmid(s), .046, .194, .4425, .478), (zmid(s) - LEN / 2 + .070, .050, .194, .4425, .462)):
            rows.append([(x0 + (x1 - x0) / 2 + a, (y0 + y1) / 2 + b, z) for a, b in rrect(x1 - x0, y1 - y0, min(.012, (y1 - y0) * .4), n=4)])
        creases = [box((s_x, .4790, zmid(s) + .02), (.004, .005, .20), .0015) for s_x in (.080, .120, .160)]
        clips = [box((.196, .452, zc(k, s) + PITCH / 2), (.012, .020, .016), .003) for k in (0, 1)]
        asm(f"20-34-{tag}-cylinder-cooling-duct-{word}-bank", (side(loft(rows[::-1]), s), "Kevlar"), (side(join(*creases, *clips), s), "Kevlar"))


def build_induction():
    x, y, z = PARTS["20-90-C-intake-plenum"]["pos"]
    w, h, d = (PARTS["20-90-C-intake-plenum"]["shape"][k] for k in "whd")
    tank = loft([[(x + a, y + b, z + q) for a, b in rrect(w * k, h * k, .040 * k, n=7)] for q, k in ((-d / 2, .76), (-d / 2 + .008, .92), (-d / 2 + .024, 1), (d / 2 - .024, 1), (d / 2 - .008, .92), (d / 2, .76))])
    ribs = [loft([[(x + a, y + b, z + q + e) for a, b in rrect(w + .005, h + .005, .042, n=7)] for e in (-.003, .003)]) for q in (-.12, -.04, .04, .12)]
    asm("20-90-C-intake-plenum", (tank, "Alu"), (join(*ribs), "Alu"), (rod((x, y + h / 2 - .003, z + .14), "y", 0, .016, .009, 20), "Steel"))
    for tag, _, s in SIDES:
        for k in THREE:
            a = at(-.0725, PORT, zc(k, s), s)
            b = (s * (w / 2 - .006), y, min(max(a[2], z - d / 2 + .045), z + d / 2 - .045))
            path = [a, (a[0] + s * .002, a[1] + .040, a[2]), (s * .195, .575, a[2] * .8 + b[2] * .2), (s * .125, y + .004, b[2]), b]
            flange = bank(move(prism(rrect(.056, .048, .014), "x", -.007, 0, .001), -.0725, PORT, zc(k, s)), s)
            collar = ring(-.004, .004, .019, .0245, (s * (w / 2 + .006), y + .001, b[2]), "x", 30)
            asm(f"20-91-{tag}-intake-runner-{1 if s < 0 else 2}-{k + 1}", (pipe(path, [.0165, .0175, .0185, .0190], 22, 24), "Alu"), (join(flange, collar), "Alu"))
    t = PARTS["20-92-C-throttle-body"]["pos"]
    neck = loft([[(t[0] + a * wx, t[1] + b * .036, t[2] + q) for a, b in circle(1, 40)] for q, wx in ((-.066, .084), (-.050, .082), (-.022, .046), (-.006, .041))])
    body = ring(-.008, .034, .0330, .0420, t, segs=44)
    plate = move(spin(prism(circle(.0326, 36), "z", -.0008, .0008), "x", 16), t[0], t[1], t[2] + .014)
    asm("20-92-C-throttle-body", (neck, "Alu"), (join(body, move(prism(rrect(.094, .094, .016), "z", .026, .036, .001), *t)), "Alu"), (plate, "Brass"), (join(rod((t[0], t[1], t[2] + .014), "x", -.052, .060, .0042, 14), ring(.056, .062, .006, .020, (t[0], t[1], t[2] + .014), "x", 28)), "Steel"))
    for tag, word, s in SIDES:
        rx, ry, rz = PARTS[f"70-42-{tag}-fuel-rail-{word}-bank"]["pos"]
        zs = [zc(k, s) for k in THREE]
        asm(f"70-42-{tag}-fuel-rail-{word}-bank", (rod((rx, ry, 0), "z", zs[0] - .045, zs[2] + .045, .0095, 24), "Alu"), (join(*[ring(q - .007, q + .007, .0092, .0122, (rx, ry, 0), segs=24) for q in zs], rod((rx, ry, zs[0] - .045), "z", -.012, .002, .006, 6)), "Steel"))
        inj = lathe([(0, 0), (0, .0058), (.010, .0058), (.012, .0078), (.032, .0078), (.034, .0045), (.046, .0035), (.046, 0)], axis="y", segs=18)
        tip = at(-.0725, PORT, 0, s)
        ends = [((rx - s * .003, ry - .007, q), (tip[0] + s * .008, tip[1] + .018, q)) for q in zs]
        asm(f"70-44-{tag}-fuel-injectors-{word}-bank", (join(*[along(inj, a, b) for a, b in ends]), "Steel"), (join(*[along(box((s * .010, .020, 0), (.012, .012, .010), .002), a, b) for a, b in ends]), "Polymer"))


def build_turbos():
    for tag, word, s in SIDES:
        i = 1 if s < 0 else 2
        R = lambda sh: side(sh, s)
        c, zt, zk = turbo(tag, s, i)
        pid = f"20-97-{tag}-wastegate-actuator-{i}"
        wx, wy, wz = PARTS[pid]["pos"]
        wx = abs(wx)
        can = lathe([(-.030, 0), (-.030, .016), (-.024, .026), (-.004, .029), (-.004, .033), (.002, .033), (.002, .029), (.018, .024), (.026, .012), (.026, 0)], (wx, wy, wz), "z", 36)
        asm(pid, (R(can), "Alu"), (R(pipe([(wx, wy, wz + .02), (wx, wy - .014, wz + .058), (c[0] + .026, c[1] + .046, zt + .006)], .004, 12, 16)), "Steel"))

        # Three headers a side run under the head and meet where the turbine takes them in
        meet = (.318, .262, zt)
        ends, flanges = [], []
        for k in THREE:
            zz = zc(k, s)
            px, py, _ = at(.0725, PORT, 0, 1)
            lane = (k - 1) * .013
            ends.append(pipe([(px, py, zz), (px + .004, py - .030, zz), (px + .038, .243, zz + (zt - zz) * .35), (meet[0] - .022, .250 + abs(lane) * .3, zt + lane), (meet[0] + .004, meet[1], zt + lane * .8)], .0155, 20, 30))
            flanges.append(bank(move(prism(rrect(.056, .050, .014), "x", 0, .008, .001), .0725, PORT, zz), 1))
        collector = pipe([(meet[0] - .006, meet[1] - .003, zt), (.342, .276, zt), (c[0] - .060, c[1] + .018, zt)], [.029, .025, .0205], 26, 14)
        ring_ = along(ring(-.004, .004, .0200, .0300, axis="y", segs=32), (c[0] - .066, c[1] + .013, zt), (c[0] - .040, c[1] + .034, zt))
        asm(f"20-80-{tag}-exhaust-manifold-{word}-bank", (R(join(*ends, collector)), "Heat"), (R(join(*flanges, ring_)), "Iron"))

        ix, iy, iz = PARTS[f"20-93-{tag}-charge-air-intercooler-{word}"]["pos"]
        ix = abs(ix)
        up = pipe([(c[0] + .062, c[1] + .028, zk), (c[0] + .098, c[1] + .105, zk - .008), (c[0] + .150, c[1] + .178, zk - .004), (ix - .012, iy - .142, iz - .095), (ix, iy - .128, iz - .075)], .0235, 24, 34)
        t = PARTS["20-92-C-throttle-body"]["pos"]
        over = pipe([(ix - .010, iy + .136, iz - .075), (ix - .060, iy + .168, iz - .140), (.400, .780, 1.370), (.235, .728, 1.235), (.110, .664, 1.180), (.050, .630, 1.205), (.044, t[1], t[2] - .060)], .0255, 24, 54)
        hoses = [pipe([(.046, .6268, 1.235), (.044, t[1], t[2] - .060)], .0288, 24, 6)]
        asm(f"20-96-{tag}-charge-pipe-{i}", (R(join(up, over)), "Alu"), (R(join(*hoses)), "Rubber"), (R(ring(-.003, .003, .0285, .0305, (.045, t[1] + .001, t[2] - .066), segs=32, bevel=.0005)), "Steel"))
    cross = PARTS["20-82-C-exhaust-crossover-pipe"]["pos"]
    half = [(.300, .243, 1.668), (.255, .216, cross[2] - .004), (.160, cross[1], cross[2])]
    bellows = [ring(-.0025 + e, .0025 + e, .0165, .0205, cross, "x", 28) for e in [(-3 + j) * .007 for j in range(7)]]
    asm("20-82-C-exhaust-crossover-pipe", (pipe([(-x, y, z) for x, y, z in half] + [cross] + half[::-1], .0165, 22, 60), "Heat"), (join(*bellows), "Steel"))


def build_ancillaries():
    a = PARTS["20-62-R-alternator"]["pos"]
    slots = [ring_of(16, .042, box((0, 0, q), (.012, .005, .014), .001), c=a) for q in (-.040, .034)]
    asm("20-62-R-alternator", (lathe([(-.045, 0), (-.045, .034), (-.036, .0485), (.034, .0485), (.042, .036), (.042, 0)], a, segs=48), "Alu", {"cut": slots}), (join(ring(-.014, .012, .0470, .0498, a, segs=48), rod(a, "z", .040, .056, .010, 24)), "Steel"))
    w = PARTS["20-64-C-water-pump"]["pos"]
    zb = BELT_Z - w[2]
    asm("20-64-C-water-pump", (join(lathe([(-.050, 0), (-.050, .018), (-.030, .020), (-.022, .038), (.014, .040), (.022, .026), (.030, .016), (.030, 0)], w, segs=40), pipe([(w[0], w[1] + .010, w[2] - .006), (w[0] - .038, w[1] + .020, w[2] - .010), (w[0] - .062, w[1] + .012, w[2] - .030)], .0135, 20, 14)), "Alu"),
        (lathe([(.028, 0), (.028, .012), (zb - .010, .014), (zb - .009, .0355), (zb + .009, .0355), (zb + .010, .028), (zb + .010, 0)], w, segs=44), "Steel"))
    f = PARTS["20-36-C-engine-cooling-fan"]["pos"]
    loop = resample(hull([(0, CY, .0565), (f[0], f[1], .0340), (w[0], w[1], .0360)], 60), 110)
    asm("20-68-C-serpentine-belt", (loft([[(x, y, BELT_Z - .008), (x + nx * .0032, y + ny * .0032, BELT_Z - .008), (x + nx * .0032, y + ny * .0032, BELT_Z + .008), (x, y, BELT_Z + .008)] for x, y, nx, ny in with_normals(loop)], closed=True), "Rubber"))
    m = PARTS["20-66-L-starter-motor"]["pos"]
    asm("20-66-L-starter-motor", (rod(m, "z", -.095, .035, .036, 36, .004), "Coat"), (join(lathe([(.035, .038), (.052, .036), (.066, .022), (.066, 0)], m, segs=32), rod((m[0] - .014, m[1] + .044, m[2]), "z", -.050, .026, .018, 24, .002), move(gear(11, .0135, .014, .005, web=False), m[0], m[1], PARTS["20-22-C-flywheel"]["pos"][2] + .001)), "Steel"))
    for tag, _, s in SIDES:
        x, y, z = PARTS[f"20-98-{tag}-engine-mount"]["pos"]
        x = abs(x)
        arm = prism([(.100, CY + .060), (.130, CY + .060), (.150, y + .002), (x + .026, y + .002), (x + .026, y + .014), (.140, y + .018), (.112, CY + .078)], "z", z - .014, z + .014, .002)
        asm(f"20-98-{tag}-engine-mount", (side(arm, s), "Alu"), (side(rod((x, y + .030, z), "y", -.016, .012, .025, 32, .003), s), "Rubber"), (side(join(bolt((x, y + .002, z), "y", .008, .008, -1), ring(.042, .047, .009, .032, (x, y, z), "y", 32)), s), "Steel"))
    o = PARTS["20-14-C-dry-sump-oil-pumps"]["pos"]
    asm("20-14-C-dry-sump-oil-pumps", (join(*[lathe([(q - .020, 0), (q - .020, .016), (q - .016, .020), (q + .014, .020), (q + .018, .016), (q + .018, 0)], (o[0] + e, o[1], o[2]), segs=32) for q in (-.042, 0, .042) for e in (-.014, .014)]), "Alu"), (join(rod((o[0] - .014, o[1], o[2]), "z", -.085, .085, .0050, 14), rod((o[0] + .014, o[1], o[2]), "z", -.070, .070, .0050, 14)), "Steel"))
    t = PARTS["20-15-R-oil-tank"]["pos"]
    asm("20-15-R-oil-tank", (lathe([(-.120, 0), (-.120, .040), (-.100, .066), (.088, .066), (.112, .044), (.112, 0)], t, "y", 44), "Alu"), (join(*[ring(q, q + .014, .0655, .0685, t, "y", 44) for q in (-.070, .050)], *[rod((t[0] - .060, t[1] - .060 + e, t[2] + .030), "x", -.034, .004, .0095, 20) for e in (0, .045)]), "Steel"))
    pid = "20-49-L-oil-filler-cap"
    asm(pid, (placed(pid, join(lathe([(-.040, 0), (-.040, .017), (.004, .017), (.004, .025), (.016, .024), (.018, .019), (.018, 0)], axis="y", segs=36), ring_of(10, .0245, box((0, .010, 0), (.005, .011, .004), .001), "y"))), "Coat"))


def build_engine():
    for step in (build_block, build_crank, build_heads, build_air_cooling, build_induction, build_turbos, build_ancillaries):
        step()
