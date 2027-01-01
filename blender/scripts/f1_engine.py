"""The McLaren F1's V12: block, crank train, chain-driven valve gear, twelve throttles, airbox and headers.

Bore, stroke, bank angle and firing order come from the car's record. Chain drive, magnesium covers, the 200 mm flywheel, a water
pump for each bank and the bare coated bores follow McLaren's 1992 press release. The castings are drawn by eye, not McLaren CAD.
"""

import math
import random

from f40_engine import lobe, piston_and_rod, valves, with_normals
from mechanics_kit import ENGINE, PARTS, SIDES, along, asm, bank, lathe, placed, ring_of, side
from mesh_kit import TAU, bolt, box, circle, gear, hull, join, loft, move, pipe, prism, resample, ring, rod, rrect, spin

CY, ZE, LEN, GAP = ENGINE["crankY"], ENGINE["zE"], ENGINE["engLen"], ENGINE["endGap"]
DECK, BORE, THROW, PITCH = ENGINE["deckD"], ENGINE["bore"], ENGINE["stroke"] / 2, ENGINE["pitch"]
Z0, Z1 = ZE - LEN / 2, ZE + LEN / 2
CAM_U, CAM_V = BORE * .32, DECK + .075
PORT = DECK + .035
CHAIN_Z = Z0 - .018
BELT_Z = PARTS["20-24-C-crankshaft-pulley"]["pos"][2]
SIX = range(6)


def zmid(s):
    return ZE + (.022 if s > 0 else 0)


def zc(k, s):
    """Cylinder k (0 to 5) of a bank; the right bank sits one rod's width further back."""
    return zmid(s) - LEN / 2 + GAP + PITCH * (k + .5)


def number(k, s):
    return k + 1 + (6 if s > 0 else 0)


def at(u, v, z, s):
    return bank(([(u, v, z)], []), s)[0][0]


def build_block():
    w = .125
    half = [(w * .72, CY - .088), (w * .93, CY - .080), (w, CY - .052), (w, CY + .010), (w * .95, CY + .045), (.098, CY + .078), (.040, CY + .118)]
    case = half + [(-x, y) for x, y in half[::-1]]
    tunnel = prism(circle(.066, 40, 0, CY), "z", Z0 + .012, Z1 - .012)
    ribs = [side(box((w + .002, CY - .022, Z0 + .03 + i * (LEN - .06) / 9), (.014, .092, .007), .003), s) for s in (-1, 1) for i in range(10)]
    rails = [side(box((w * .97, CY - .080, ZE), (.020, .012, LEN - .01), .004), s) for s in (-1, 1)]
    webs = [side(box((w + .001, CY + .012, ZE), (.010, .008, LEN - .03), .003), s) for s in (-1, 1)]
    bell = ring(Z1 - .006, Z1 + .012, .104, .1235, (0, CY, 0), segs=64, bevel=.003)
    studs = [bolt((.114 * math.cos(a), CY + .114 * math.sin(a), Z1 - .006), "z", .0050, .007, -1) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    filt = lathe([(0, 0), (0, .034), (.008, .038), (.082, .038), (.090, .032), (.090, 0)], (w, CY - .012, ZE + .17), "x", 36)
    asm("20-10-C-crankcase", (prism(case, "z", Z0, Z1, .004), "Alu", {"cut": [tunnel]}), (join(*ribs, *rails, *webs, bell), "Alu"), (join(*studs), "Steel"), (filt, "Polymer"))

    pan = [(w * .80, CY - .0865), (w * .76, CY - .108), (w * .60, CY - .120), (-w * .60, CY - .120), (-w * .76, CY - .108), (-w * .80, CY - .0865)][::-1]
    fins = [box((x, CY - .122, ZE), (.005, .012, LEN * .80), .002) for x in [-.066 + i * .0165 for i in range(9)]]
    screws = [side(bolt((w * .86, CY - .0955, Z0 + .03 + i * (LEN - .06) / 10), "y", .0042, .006, -1), s) for s in (-1, 1) for i in range(11)]
    drains = [side(rod((w * .62, CY - .104, Z0 + .09 + i * .14), "x", 0, .042, .0095, 20), -1) for i in range(4)]  # one pick-up for each pair of crank pins, plus one
    asm("20-12-C-oil-sump", (prism(pan, "z", Z0 + .010, Z1 - .010, .005), "Magnesium"), (join(*fins, box((0, CY - .0905, ZE), (w * 1.88, .009, LEN - .008), .004), *drains), "Magnesium"), (join(*screws), "Steel"))

    caps, nuts = [], []
    for i in range(7):
        z = Z0 + GAP + PITCH * i + .011
        arch = [(.058, CY - .002), (.0325, CY - .002)] + [(.0325 * math.cos(a), CY - .002 - .0325 * math.sin(a)) for a in [math.pi * j / 20 for j in range(1, 20)]] + [(-.0325, CY - .002), (-.058, CY - .002), (-.053, CY - .040), (-.028, CY - .051), (.028, CY - .051), (.053, CY - .040)]
        caps.append(prism(arch[::-1], "z", z - .0105, z + .0105, .0015))
        nuts += [bolt((x, CY - .044, z), "y", .0055, .008, -1) for x in (-.045, .045)]
    asm("20-13-C-main-bearing-caps", (join(*caps), "Iron"), (join(*nuts), "Steel"))

    for tag, word, s in SIDES:
        z0, z1 = zmid(s) - LEN / 2 + .004, zmid(s) + LEN / 2 - .004
        v0, v1 = .066, DECK
        shell = [(.040, v0 + .004), (.056, v0 + .012), (.056, v1), (-.056, v1), (-.056, v0 + .060), (-.044, v0 + .044)][::-1]
        holes = [rod((0, 0, zc(k, s)), "y", v0 - .03, v1 + .02, BORE / 2 + .0003, 56, .0001) for k in SIX]
        swell = join(*[lathe([(v0 + .030, .044), (v0 + .038, .0475), (v1 - .020, .0475), (v1 - .012, .044)], (.0115, 0, zc(k, s)), "y", 40) for k in SIX])
        ribs = [box((.0565, (v0 + v1) / 2 + .006, zc(k, s) + PITCH / 2), (.008, v1 - v0 - .03, .007), .003) for k in range(-1, 6)]
        gallery = rod((.061, v0 + .034, 0), "z", z0 + .01, z1 - .01, .010, 22, .003)
        plugs = [rod((.057, v0 + .078, zc(k, s)), "x", -.002, .006, .013, 24) for k in SIX]
        cut = {"cut": [bank(h, s) for h in holes]}
        asm(f"20-{'30' if s < 0 else '31'}-{tag}-cylinder-bank-{word}-bank", (bank(prism(shell, "z", z0, z1, .003), s), "Alu", cut), (bank(swell, s), "Alu", cut),
            (bank(join(*ribs, gallery), s), "Alu"), (bank(join(*plugs), s), "Steel"))


def build_crank():
    webs, journals = [], []
    for p in sorted(PARTS["20-20-C-crankshaft"]["shape"]["pins"], key=lambda q: q["z"]):
        z, a = ZE + p["z"], p["angle"]
        px, py = THROW * math.sin(a), THROW * math.cos(a)
        journals.append(rod((px, CY + py, z), "z", -.0212, .0212, .0235, 36))
        for d in (-1, 1):
            back = math.pi / 2 - a + math.pi
            fan = [(.0615 * math.cos(back + t), .0615 * math.sin(back + t)) for t in [math.radians(-60 + 6 * i) for i in range(21)]]
            za, zb = sorted((z + d * .0214, z + d * .0328))
            webs += [move(prism(hull([(0, 0, .0295), (px, py, .0285)], 48), "z", za, zb, .0015), 0, CY, 0), move(prism(hull([(x, y, .002) for x, y in fan] + [(0, 0, .0295)], 12), "z", za + .0005, zb - .0005, .0015), 0, CY, 0)]
    mains = [rod((0, CY, Z0 + GAP + PITCH * i + .011), "z", -.0135, .0135, .0285, 40) for i in range(7)]
    nose = lathe([(BELT_Z - .010, 0), (BELT_Z - .010, .013), (Z0 - .03, .013), (Z0 - .03, .0185), (Z0 + .026, .0185), (Z0 + .026, 0)], (0, CY, 0), segs=36)
    tail = lathe([(Z1 - .020, 0), (Z1 - .020, .028), (Z1 + .004, .028), (Z1 + .004, .036), (Z1 + .020, .036), (Z1 + .020, 0)], (0, CY, 0), segs=40)
    teeth = [move(gear(22, .0240, .005, .012, web=False), 0, CY, CHAIN_Z + d) for d in (-.0045, .0045)]
    asm("20-20-C-crankshaft", (join(*webs, nose, tail), "Steel"), (join(*journals, *mains, *teeth), "Bright"))

    z = PARTS["20-22-C-flywheel"]["pos"][2]
    fly = lathe([(z - .009, .014), (z - .009, .088), (z - .005, .0945), (z + .005, .0945), (z + .005, .086), (z + .009, .082), (z + .009, .054), (z + .002, .048), (z + .002, .014)], (0, CY, 0), segs=72)
    asm("20-22-C-flywheel", (fly, "Alu"), (move(gear(96, .0985, .009, .0935, web=False), 0, CY, z), "Iron"), (ring_of(8, .030, bolt((0, 0, 0), "z", .0052, .006), c=(0, CY, z + .002)), "Coat"))

    z = BELT_Z
    groove = [(z - .013, .013), (z - .013, .047), (z - .011, .053)] + [q for i in range(5) for q in ((z - .0095 + i * .0045, .0530), (z - .0072 + i * .0045, .0495))] + [(z + .013, .053), (z + .013, .040), (z + .004, .034), (z + .004, .013)]
    asm("20-24-C-crankshaft-pulley", (lathe(groove, (0, CY, 0), segs=64), "Steel"), (join(bolt((0, CY, z - .013), "z", .012, .010, -1), ring_of(6, .032, bolt((0, 0, 0), "z", .0038, .005, -1), c=(0, CY, z - .013))), "Coat"))
    for tag, _, s in SIDES:
        for k in SIX:
            piston_and_rod(tag, number(k, s), .0368)


def chain(loop, z):
    """Two-row roller chain round a closed path."""
    n = len(loop)
    bits = []
    for i, (x, y) in enumerate(loop):
        x1, y1 = loop[(i + 1) % n]
        d, a = math.hypot(x1 - x, y1 - y), math.degrees(math.atan2(y1 - y, x1 - x))
        bits.append(rod((x, y, z), "z", -.0095, .0095, .0023, 7, .0003))
        for off in ((-.0092, 0, .0092) if i % 2 else (-.0076, -.0013, .0013, .0076)):
            bits.append(move(spin(prism(rrect(d + .0052, .0058, .0024, n=2), "z", -.0005, .0005), "z", a), (x + x1) / 2, (y + y1) / 2, z + off))
    return join(*bits)


def build_heads():
    v = DECK
    for tag, word, s in SIDES:
        z0, z1 = zmid(s) - LEN / 2 + .002, zmid(s) + LEN / 2 - .002
        body = [(.058, v + .0003), (.062, v + .010), (.064, v + .060), (.058, v + .066), (-.058, v + .066), (-.064, v + .060), (-.062, v + .010), (-.058, v + .0003)][::-1]
        cuts = [lathe([(v - .004, .0415), (v + .001, .0415), (v + .011, .031), (v + .0135, 0)], (0, 0, zc(k, s)), "y", 40) for k in SIX] + [rod((0, 0, zc(k, s)), "y", v, v + .08, .0115, 24, .0001) for k in SIX]
        galley = [box((u * CAM_U, v + .060, zmid(s)), (.030, .040, LEN - .04), .006) for u in (-1, 1)]
        ports = [move(prism(rrect(.034, .030, .012), "x", -.004, .006, .001), u * .0645, PORT, zc(k, s)) for u in (-1, 1) for k in SIX]
        studs = [bolt((.0645 + .002, PORT + d * .020, zc(k, s) + d * .021), "x", .0042, .006) for k in SIX for d in (-1, 1)]
        caps = [box((u * CAM_U, CAM_V + .004, zc(k, s) + PITCH / 2), (.036, .020, .012), .004) for u in (-1, 1) for k in range(-1, 6)]
        asm(f"20-40-{tag}-cylinder-head-{word}-bank", (bank(prism(body, "z", z0, z1, .003), s), "Alu", {"cut": [bank(q, s) for q in (*cuts, *galley)]}), (bank(join(*ports), s), "Alu"), (bank(join(*caps), s), "Alu"), (bank(join(*studs), s), "Steel"))

        # Magnesium cam cover: two smooth barrels over the camshafts with the coils sunk between them
        top = v + .070
        barrel = lambda u0: [(u0 + .030 * math.cos(a), top + .004 + .030 * math.sin(a)) for a in [math.radians(8 + 164 * i / 12) for i in range(13)]]
        cover = [(.063, top - .004), (.063, top + .003)] + barrel(.030) + [(0, top + .009)] + barrel(-.030) + [(-.063, top + .003), (-.063, top - .004)]
        ribs = [box((u * .030, top + .0335, zc(k, s) + PITCH / 2), (.040, .003, .005), .001) for u in (-1, 1) for k in range(-1, 6)]
        rim = [bolt((u * .0605, top + .003, zmid(s) + (i - 3) * .091), "y", .0040, .007) for u in (-1, 1) for i in range(7)]
        pads = [lathe([(top + .002, .0175), (top + .020, .0165), (top + .020, .0110), (top + .002, .0110)], (0, 0, zc(k, s)), "y", 28) for k in SIX]
        vanos = lathe([(z0 - .030, 0), (z0 - .030, .020), (z0 - .024, .0275), (z0 + .016, .0275), (z0 + .016, 0)], (-CAM_U - .002, CAM_V, 0), segs=36)  # variable intake timing unit
        asm(f"20-45-{tag}-cam-cover-{word}-bank", (bank(prism(cover, "z", z0 + .006, z1 - .006, .005), s), "Magnesium"), (bank(join(*ribs, *pads), s), "Magnesium"), (bank(join(*rim), s), "Steel"), (bank(vanos, s), "Magnesium"))

        for kind, u, sub in (("intake", -1, "46"), ("exhaust", 1, "47")):
            pid = f"20-{sub}-{tag}-{kind}-camshaft-{word}-bank"
            cx, cy, _ = PARTS[pid]["pos"]
            bits = [rod((0, 0, 0), "z", CHAIN_Z - .010, z1 - .010, .0100, 28)]
            for k in SIX:
                m = PARTS[f"20-{'41' if u < 0 else '42'}-{tag}-{kind}-valves-cylinder-{number(k, s)}"]["motion"]
                toward = math.atan2(m["dir"][0], m["dir"][1])
                bits += [lobe(toward - m["phase"] / 2, zc(k, s) + d * .018) for d in (-1, 1)]
                bits.append(rod((0, 0, zc(k, s) + PITCH / 2), "z", -.0075, .0075, .0128, 28))
            asm(pid, (move(join(*bits), cx, cy, 0), "Bright"))

        wheels = [move(gear(44, .0245, .005, .010), u * CAM_U, CAM_V, CHAIN_Z + d) for u in (-1, 1) for d in (-.0045, .0045)]
        nuts = [bolt((u * CAM_U, CAM_V, CHAIN_Z - .009), "z", .0075, .008, -1) for u in (-1, 1)]
        asm(f"20-48-{tag}-cam-sprockets-{word}-bank", (bank(join(*wheels), s), "Steel"), (bank(join(*nuts), s), "Coat"))
        loop = resample(hull([(0, 0, .0245), (CAM_U, CAM_V, .0250), (-CAM_U, CAM_V, .0250)], 60), 92)
        guide = [(u + .0045, w) for u, w in ((.0275, .05), (.0325, .12), (.0395, .20), (.046, .262))]
        rail = loft([[(u, w, CHAIN_Z - .007), (u + .004, w, CHAIN_Z - .007), (u + .004, w, CHAIN_Z + .007), (u, w, CHAIN_Z + .007)] for u, w in guide])
        asm(f"20-61-{tag}-timing-chain-{word}-bank", (bank(chain(loop, CHAIN_Z), s), "Steel"), (bank(rail, s), "Polymer"))

        for k in SIX:
            n, z = number(k, s), zc(k, s)
            valves(tag, s, n, z, .0152, .0138)
            plug = lathe([(v + .004, 0), (v + .004, .0045), (v + .022, .0050), (v + .022, .0085), (v + .032, .0085), (v + .032, .0055), (v + .050, .0048), (v + .050, 0)], axis="y", segs=20)
            stem = lathe([(v + .046, .0070), (v + .060, .0095), (v + .092, .0100), (v + .092, 0)], axis="y", segs=24)
            coil_ = join(move(prism(rrect(.030, .040, .008), "y", v + .091, v + .118, .003), 0, 0, 0), box((.004, v + .112, .026), (.016, .013, .016), .003))
            asm(f"20-70-{tag}-ignition-coil-{n}", (bank(move(plug, 0, 0, z), s), "Bright"), (bank(move(join(stem, coil_), 0, 0, z), s), "Polymer"), (bank(move(bolt((-.0085, v + .118, -.012), "y", .0038, .005), 0, 0, z), s), "Steel"))

    # Chain cover, hollow behind, with the gap between the banks left open
    cams = [(s * x, y, .038) for u in (-1, 1) for x, y, _ in [at(u * CAM_U, CAM_V, 0, 1)] for s in (-1, 1)]
    outline = hull([(0, CY, .066)] + cams, 48)
    inner = hull([(0, CY, .057)] + [(x, y, r - .007) for x, y, r in cams], 48)
    face = hull([(0, CY + .012, .046)] + [(x, y, r - .014) for x, y, r in cams], 48)
    valley = prism([(0, CY + .150), (.088, CY + .262), (.080, CY + .42), (-.080, CY + .42), (-.088, CY + .262)], "z", Z0 - .1, Z0 + .05)
    cuts = [valley, prism(inner, "z", Z0 - .034, Z0 + .02), prism(face, "z", Z0 - .06, Z0 - .0385), rod((0, CY, Z0), "z", -.06, .01, .0165, 32)]
    wall = [side(prism([(0, CY + .143), (.095, CY + .262), (.0910, CY + .304), (.0850, CY + .304), (.0875, CY + .264), (0, CY + .153)], "z", Z0 - .038, Z0 - .0005), s) for s in (-1, 1)]
    lids = [lathe([(Z0 - .046, 0), (Z0 - .046, .024), (Z0 - .040, .028), (Z0 - .036, .028), (Z0 - .036, 0)], (x, y, 0), segs=32) for x, y, _ in cams]
    ribs = [box((s * .034 * 1.0, CY + .085, Z0 - .0395), (.005, .10, .005), .0015) for s in (-1, 1)]
    edge = [q for i, q in enumerate(resample(hull([(0, CY, .0615)] + [(x, y, r - .0045) for x, y, r in cams], 48), 22)) if abs(q[0]) > .085 or q[1] < CY + .2]
    asm("20-60-C-timing-cover", (prism(outline, "z", Z0 - .042, Z0 - .0005, .003), "Magnesium", {"cut": cuts}), (join(*wall, *lids, *ribs, ring(Z0 - .047, Z0 - .036, .0165, .028, (0, CY, 0), segs=36)), "Magnesium"), (join(*[bolt((x, y, Z0 - .042), "z", .0038, .006, -1) for x, y in edge]), "Steel"))


def build_induction():
    for tag, word, s in SIDES:
        plates, barrels, flaps, pins = [], [], [], []
        for k in SIX:
            z = zc(k, s)
            a = at(-.0665, PORT, z, s)
            path = [a, (a[0] - s * .007, a[1] + .011, z), (s * .0715, a[1] + .033, z), (s * .078, .574, z)]
            flange = bank(move(prism(rrect(.044, .038, .012), "x", -.006, 0, .001), -.0645, PORT, z), s)
            asm(f"20-91-{tag}-intake-runner-{1 if s < 0 else 2}-{k + 1}", (pipe(path, [.0165, .0185, .0200, .0210], 24, 18), "Alu"), (flange, "Alu"))
            c = (s * .078, 0, z)
            barrels += [ring(.574, .628, .0215, .0262, c, "y", 40, .001)]
            barrels.append(lathe([(.626, .0215), (.626, .0262), (.650, .0250), (.664, .0290), (.669, .0330), (.667, .0335), (.661, .0295), (.648, .0222)][::-1], c, "y", 36))
            plates += [move(prism(rrect(.064, .066, .010), "y", y, y + .006, .001), *c) for y in (.573, .620)]
            flaps.append(move(spin(prism(circle(.0213, 32), "y", -.0007, .0007), "z", 12), c[0], .600, z))
            pins += [bolt((c[0] + d * .025, .626, z + d * .026), "y", .0034, .005) for d in (-1, 1)]
        shaft = rod((s * .078, .600, 0), "z", zc(0, s) - .045, zc(5, s) + .045, .0038, 14)
        levers = [move(prism(hull([(0, 0, .009), (0, .024, .005)], 20), "z", -.0025, .0025, .0008), s * .078, .600, zc(0, s) - .042), rod((s * .078, .624, zc(0, s) - .042), "z", -.010, .004, .0032, 10)]
        asm(f"20-92-{tag}-throttle-bodies-{word}-bank", (join(*barrels, *plates), "Alu"), (join(*flaps), "Brass"), (join(shaft, *levers, *pins), "Steel"))

        x, y = s * .030, .606
        zs = [zc(k, s) for k in SIX]
        asm(f"70-42-{tag}-fuel-rail-{word}-bank", (rod((x, y, 0), "z", zs[0] - .040, zs[5] + .040, .0085, 24), "Alu"),
            (join(*[lathe([(z - .007, .0085), (z - .007, .0110), (z + .007, .0110), (z + .007, .0085)], (x, y, 0), segs=24) for z in zs], rod((x, y, zs[0] - .040), "z", -.014, .002, .0062, 6)), "Steel"))
        inj = lathe([(.004, 0), (.004, .0058), (.014, .0058), (.016, .0076), (.034, .0076), (.036, .0046), (.050, .0038), (.050, 0)], axis="y", segs=18)
        plug = box((.010, .024, 0), (.012, .012, .010), .002)
        put = lambda sh: join(*[along(sh, (x, y, z), (s * .066, .560, z)) for z in zs])
        asm(f"70-44-{tag}-fuel-injectors-{word}-bank", (put(inj), "Steel"), (put(plug), "Polymer"))

    # Carbon airbox over all twelve intakes, fed from the roof
    rows = []
    for z, w, h, y in ((Z0 - .004, .150, .050, .716), (Z0 + .004, .200, .080, .716), (Z0 + .030, .262, .126, .712), (Z0 + .10, .300, .150, .716), (ZE, .306, .156, .718), (Z1 - .05, .300, .136, .710), (Z1 + .020, .276, .104, .698), (Z1 + .034, .240, .070, .692)):
        rows.append([(x, y + v, z) for x, v in rrect(w, h, min(h * .46, .055), n=8)])
    throat = []
    for z, y, w, h, tilt in ((Z0 + .19, .752, .250, .030, 0), (Z0 + .150, .790, .222, .062, 18), (Z0 + .075, .842, .190, .082, 38), (Z0 - .005, .896, .168, .086, 40), (Z0 - .075, .942, .156, .084, 30), (Z0 - .115, .962, .152, .082, 22)):
        t = math.radians(tilt)
        throat.append([(x, y + v * math.cos(t), z + v * math.sin(t)) for x, v in rrect(w, h, h * .45, n=8)])
    seam = loft([[(x, .681 + d, ZE + .008 + zz) for x, zz in [(-q, p) for p, q in rrect(LEN + .030, .318, .05, n=6)]] for d in (-.004, .004)])
    clips = [side(box((.160, .681, zc(k, 1) - .011), (.008, .030, .018), .003), s) for s in (-1, 1) for k in (0, 2, 4, 5)]
    mouth = loft([[(x, y + .004, z - .004) for x, y, z in throat[-1]], [(x * 1.07, .962 + (y - .962) * 1.10, z) for x, y, z in throat[-1]], [(x * 1.07, .962 + (y - .962) * 1.10, z + .012) for x, y, z in throat[-1]]])
    asm("20-90-C-intake-plenum", (join(loft(rows), loft(throat[::-1])), "Carbon"), (seam, "Carbon"), (join(*clips), "Alu"), (mouth, "Rubber"))


def build_headers():
    """Three into one, twice, on each bank. Lengths are close to equal, as far as the space allows."""
    for tag, word, s in SIDES:
        R = lambda sh: side(sh, s)
        pipes, flanges = [], []
        lo, hi = PARTS[f"35-11-{tag}-catalytic-converter-{word}-lower"]["pos"], PARTS[f"35-10-{tag}-catalytic-converter-{word}-upper"]["pos"]
        for k in SIX:
            z = zc(k, s)
            px, py, _ = at(.0665, PORT, z, 1)
            x, y = (abs(lo[0]), lo[1]) if k < 3 else (abs(hi[0]), hi[1])
            j = k % 3
            dx, dy = ((-.019, -.010), (.019, -.010), (0, .018))[j]
            if k < 3:
                q = [(px, py, z), (px + .024, py - .020, z + .004), (.240 + .020 * j, .362 - .016 * j, z + .055), (.250 + .020 * j, .350 + .010 * j, .985 + .03 * j), (x + dx, y + dy - .012, 1.160), (x + dx, y + dy, 1.205)]
            else:
                q = [(px, py, z), (px + .026, py - .004, z + .004), (.248 + .008 * j, py + .030, z + .030), (x + dx, y + dy - .006, max(z + .055, 1.150)), (x + dx, y + dy, 1.205)]
            pipes.append(pipe(q, .0168, 20, 32))
            flanges.append(bank(move(prism(rrect(.050, .046, .013), "x", 0, .007, .001), .0665, PORT, z), 1))
        cones = [lathe([(1.198, .0365), (1.204, .0380), (1.216, .0370), (1.240, .0265), (1.256, .0265), (1.256, .0235), (1.240, .0235), (1.214, .034), (1.198, .034)][::-1], (abs(c[0]), c[1], 0), segs=36) for c in (lo, hi)]
        asm(f"20-80-{tag}-exhaust-manifold-{word}-bank", (R(join(*pipes, *cones)), "Heat"), (R(join(*flanges)), "Iron"))


def foil(s, x, y0, y1, z0, z1, seed):
    """Crinkled gold foil on a thin sheet."""
    rnd = random.Random(seed)
    nu, nv = 30, 16
    grid = [[x + .020 * math.sin(math.pi * j / nv) + rnd.uniform(-.0022, .0022) for j in range(nv + 1)] for _ in range(nu + 1)]
    V, F = [], []
    for back in (0, .002):
        V += [(s * (grid[i][j] + back), y0 + (y1 - y0) * j / nv, z0 + (z1 - z0) * i / nu) for i in range(nu + 1) for j in range(nv + 1)]
    n = (nu + 1) * (nv + 1)
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j
            F += [(a, b, c, d), (n + d, n + c, n + b, n + a)]
    edge = [i * (nv + 1) for i in range(nu + 1)] + [nu * (nv + 1) + j for j in range(1, nv + 1)] + [i * (nv + 1) + nv for i in range(nu - 1, -1, -1)] + [j for j in range(nv - 1, 0, -1)]
    F += [(edge[i], edge[(i + 1) % len(edge)], n + edge[(i + 1) % len(edge)], n + edge[i]) for i in range(len(edge))]
    return V, F


def build_ancillaries():
    a = PARTS["20-62-R-alternator"]["pos"]
    slots = [ring_of(16, .044, box((0, 0, z), (.012, .005, .014), .001), c=a) for z in (-.042, .044)]
    asm("20-62-R-alternator", (lathe([(-.050, 0), (-.050, .040), (-.042, .053), (.046, .053), (.054, .040), (.054, 0)], a, segs=48), "Cast", {"cut": slots}),
        (join(ring(-.010, .018, .0495, .0545, a, segs=48), lathe([(BELT_Z - a[2] - .012, 0), (BELT_Z - a[2] - .012, .025), (BELT_Z - a[2] - .009, .028), (BELT_Z - a[2] + .009, .028), (BELT_Z - a[2] + .012, .011), (-.049, .011)], a, segs=36), *[box((a[0] - .046, a[1] + .030, a[2] + d), (.050, .016, .014), .004) for d in (-.036, .038)]), "Steel"))
    pumps = []
    for tag, word, s in SIDES:
        w = PARTS[f"20-64-{tag}-water-pump-{word}-bank"]["pos"]
        pumps.append(w)
        vol = lathe([(Z0 - .062, 0), (Z0 - .062, .022), (Z0 - .058, .034), (Z0 - .044, .040), (Z0 - .034, .040), (Z0 - .034, 0)], (w[0], w[1], 0), segs=40)
        spout = pipe([(w[0], w[1] - .010, Z0 - .047), (w[0] + s * .034, w[1] - .022, Z0 - .047), (w[0] + s * .062, w[1] - .050, Z0 - .042)], .0150, 20, 14)
        up = pipe([(w[0] + s * .010, w[1] + .020, Z0 - .046), (w[0] + s * .040, w[1] + .050, Z0 - .040), (w[0] + s * .056, w[1] + .085, Z0 - .010), (w[0] + s * .050, w[1] + .095, Z0 + .016)], .0130, 18, 18)
        wheel = lathe([(BELT_Z - .012, 0), (BELT_Z - .012, .028), (BELT_Z - .010, .0325), (BELT_Z + .010, .0325), (BELT_Z + .012, .028), (BELT_Z + .012, 0)], (w[0], w[1], 0), segs=40)
        asm(f"20-64-{tag}-water-pump-{word}-bank", (join(vol, spout, up), "Alu"), (join(wheel, ring_of(4, .018, bolt((0, 0, 0), "z", .0035, .005, -1), c=(w[0], w[1], BELT_Z - .012))), "Steel"))
    loop = resample(hull([(0, CY, .0532)] + [(w[0], w[1], .0325) for w in pumps] + [(a[0], a[1], .0280)], 60), 120)
    asm("20-68-C-serpentine-belt", (loft([[(x, y, BELT_Z - .009), (x + nx * .0035, y + ny * .0035, BELT_Z - .009), (x + nx * .0035, y + ny * .0035, BELT_Z + .009), (x, y, BELT_Z + .009)] for x, y, nx, ny in with_normals(loop)], closed=True), "Rubber"))

    m = PARTS["20-66-L-starter-motor"]["pos"]
    mate = Z1 + .030
    asm("20-66-L-starter-motor", (rod(m, "z", -.085, .045, .034, 36, .004), "Coat"), (join(lathe([(.045, .036), (.064, .034), (.086, .022), (.086, 0)], m, segs=32), rod((m[0] + .006, m[1] - .040, m[2]), "z", -.030, .040, .016, 24, .002),
        pipe([(m[0], m[1], mate - .030), (m[0] + .030, m[1] + .010, mate - .012), (-.108, CY - .030, mate - .004)], .010, 14, 8), move(gear(10, .0125, .012, .005, web=False), -.1075, CY - .030, mate)), "Steel"))
    for tag, word, s in SIDES:
        arm = [pipe([(.118, CY - .030 + dy, Z0 + .050), (.200, CY - .048, Z0 - .060), (.262, CY - .050, Z0 - .255)], .0135, 18, 20) for dy in (-.030, .020)]
        foot = (.262, CY - .050, Z0 - .285)
        asm(f"20-98-{tag}-engine-mount", (side(join(*arm), s), "Coat"), (side(rod(foot, "z", -.014, .032, .028, 32, .003), s), "Rubber"), (side(join(box((.262, CY - .050, Z0 - .302), (.090, .090, .010), .003), *[bolt((.262 + u * .034, CY - .050 + w * .034, Z0 - .297), "z", .0048, .006) for u in (-1, 1) for w in (-1, 1)], box((.124, CY - .035, Z0 + .050), (.012, .080, .050), .004)), s), "Steel"))
        x, y, z = .352, .662, PARTS[f"20-99-{tag}-rear-engine-mount-{word}"]["pos"][2]
        foot = at(.030, DECK + .100, z, 1)
        link = prism(hull([(foot[0], foot[1], .016), (x - .010, y - .006, .020)], 30), "z", z - .011, z + .011, .003)
        asm(f"20-99-{tag}-rear-engine-mount-{word}", (side(link, s), "Alu", {"cut": [side(rod((x - .010, y - .006, z), "z", -.03, .03, .0145, 28, .0001), s)]}), (side(ring(z - .014, z + .014, .0060, .0145, (x - .010, y - .006, 0), segs=30), s), "Rubber"), (side(join(bolt((x - .010, y - .006, z + .013), "z", .0070, .007), bolt((foot[0], foot[1], z + .011), "z", .0060, .006)), s), "Steel"))
        asm(f"20-97-{tag}-gold-heat-shield-{word}", (foil(s, .318, .225, .590, .640, 1.130, 7 + s), "Gold", {"sharp": 20}), (side(join(*[bolt((.318, y_, z_), "x", .0040, .005) for y_ in (.232, .583) for z_ in (.65, .81, .97, 1.12)]), s), "Steel"))
    asm("20-49-L-oil-filler-cap", (bank(lathe([(DECK + .09, 0), (DECK + .09, .015), (DECK + .112, .015), (DECK + .112, .021), (DECK + .124, .020), (DECK + .126, .016), (DECK + .126, 0)], (.030, 0, zc(0, -1) + PITCH / 2), "y", 36), -1), "Coat"))
    o = PARTS["20-14-L-dry-sump-oil-pumps"]["pos"]
    asm("20-14-L-dry-sump-oil-pumps", (join(*[lathe([(d - .021, 0), (d - .021, .031), (d - .018, .036), (d + .015, .036), (d + .018, .031), (d + .018, 0)], o, segs=36) for d in (-.060, -.020, .020, .060)], *[rod((o[0] + .026, o[1] - .010, o[2] + d), "x", 0, .036, .010, 20) for d in (-.060, -.020, .020, .060)]), "Magnesium"),
        (join(ring_of(4, .032, rod((0, 0, 0), "z", -.086, .083, .0038, 10), c=o, start=45), rod(o, "z", BELT_Z - o[2] + .02, -.080, .0085, 18), move(gear(20, .024, .012, .0085), o[0], o[1], Z0 - .020)), "Steel"))
    t = PARTS["20-15-L-oil-tank"]["pos"]
    asm("20-15-L-oil-tank", (join(lathe([(-.170, 0), (-.170, .036), (-.146, .062), (.126, .062), (.150, .044), (.150, .025), (.168, .025), (.168, 0)], t, "y", 44), pipe([(t[0], t[1] - .165, t[2]), (t[0] + .02, t[1] - .185, t[2]), (t[0] + .12, t[1] - .190, t[2] + .01), (o[0] - .030, o[1], o[2] + .02)], .0110, 16, 24)), "Alu"),
        (lathe([(.164, .029), (.178, .029), (.181, .025), (.181, 0)], t, "y", 32), "Coat"), (join(ring(-.086, -.072, .0615, .0645, t, "y", 44), ring(.074, .088, .0615, .0645, t, "y", 44)), "Steel"))


def build_engine():
    for step in (build_block, build_crank, build_heads, build_induction, build_headers, build_ancillaries):
        step()
