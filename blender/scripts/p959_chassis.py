"""The Porsche 959 around its drive train: corners, steering, cooling for the heads, fuel, lamps and the steel shell.

Disc, wheel and tyre sizes come from the car's record. Two dampers a wheel, one of them for ride height, and hollow magnesium wheels
follow motorsport.com, evo and AutoZine. None of them places the radiators, tank or intercoolers: those, and all shapes, are drawn by eye.
"""

import math

from chassis_kit import build_wheel, expansion_tank, radiator_and_fan
from f40_chassis import CORNERS, build_battery, build_corners, build_steering, coilover, core, tube
from mechanics_kit import PARTS, SIDES, asm, lathe, placed, ring_of, side
from mesh_kit import TAU, beam, bolt, box, join, loft, move, pipe, prism, ring, rod, rrect, spin
from p959_engine import DECK, PORT, at
from p959_gearbox import build_gearbox

ZF, ZR = PARTS["30-40-FL-front-differential"]["pos"][2], PARTS["30-40-RL-rear-differential"]["pos"][2]


def wheel(tag, word, S):
    """Five broad spokes, rounded outwards: each is hollow on the real car and shares its air with the tyre."""
    build_wheel(tag, word, S, root=.0350, waist=.0030, flare=.0210, hollow=-.0055)


def build_towers():
    for where, top_y, low, z0, sub in (("front", .692, .435, ZF, "44"), ("rear", .688, .428, ZR, "54")):
        for tag, word, s in SIDES:
            mount = PARTS[f"40-34-{where[0].upper()}{tag}-strut-top-mount-{where}-{word}"]["pos"]
            mx = abs(mount[0])
            skin = [(.308, low), (.322, low + .040), (.322, top_y - .030), (.334, top_y + .004), (.338, top_y + .004), (.327, top_y - .030), (.327, low + .038), (.313, low)][::-1]
            wall = prism(skin, "z", z0 - .165, z0 + .165, .001)
            cap = move(spin(box((0, .0125, 0), (.118, .0050, .270), .002), "z", -17.2), mx, mount[1], z0)
            ends = [move(prism([(.326, top_y - .17), (.342, top_y - .17), (.452, top_y - .035), (.436, top_y - .012), (.334, top_y + .012), (.326, top_y)], "z", -.002, .002, .0005), 0, 0, z0 + d * .131) for d in (-1, 1)]
            other = (mx, mount[1], 2 * z0 - mount[2])
            tilt = lambda sh: move(spin(sh, "z", -17.2), *other)
            plate = tilt(lathe([(-.008, .010), (-.008, .050), (.002, .050), (.008, .026), (.008, .010)], axis="y", segs=40))
            nuts = tilt(join(rod((0, 0, 0), "y", -.004, .026, .008, 18), ring_of(4, .038, bolt((0, .0150, 0), "y", .0045, .007), "y")))
            asm(f"10-{sub}-{tag}-{where}-suspension-tower-{word}", (side(join(wall, cap, *ends), s), "Cast"), (side(plate, s), "Alu"), (side(nuts, s), "Steel"))
    for tag, word, s, front in CORNERS:
        coilover(f"40-38-{tag}-ride-height-damper-spring-{word}", f"40-36-{tag}-ride-height-damper-{word}")


def build_cooling():
    for tag, word, s in SIDES:
        radiator_and_fan(tag, word, s)
        rad = PARTS[f"60-10-{tag}-radiator-{word}"]["shape"]
        neck = placed(f"60-10-{tag}-radiator-{word}", ([(-s * (rad["w"] / 2 - .024), -s * rad["h"] * .32, .050)], []))[0][0]
        hx, hy, _ = at(-.040, DECK + .024, 0, s)
        head = PARTS[f"20-40-{tag}-cylinder-head-{word}-bank"]
        hz = head["pos"][2] - .185 - .028
        run = [neck, (neck[0] - s * .020, neck[1] * .6 + .100, neck[2] + .060), (s * .215, .250, -1.560), (s * .200, .238, -1.300), (s * .190, .238, -.880), (s * .135, .190, -.680), *[(s * .120, .180, -.500 + .2 * i) for i in range(7)], (s * .134, .179, .900), (s * .182, .176, 1.050), (s * .205, .190, 1.215), (hx + s * .004, .300, hz - .035), (hx, hy - .030, hz - .022), (hx, hy, hz + .004)]
        rubber = [pipe(run[:2], .0148, 18, 10), pipe(run[-2:], .0148, 18, 8)]
        if s < 0:  # from the pump into the back of the left head
            w = PARTS["20-64-C-water-pump"]["pos"]
            rubber.append(pipe([(w[0] - .058, w[1] + .013, w[2] - .028), (w[0] - .074, w[1] + .030, w[2] - .050), (-.238, .318, head["pos"][2] + .200), (-.240, .330, head["pos"][2] + .180)], .0150, 18, 16))
        asm(f"60-30-{tag}-coolant-pipe-{word}", (pipe(run, .0120, 18, 100), "Alu"), (join(*rubber), "Rubber"))

        pid = f"20-93-{tag}-charge-air-intercooler-{word}"
        x, y, z = PARTS[pid]["pos"]
        x = abs(x)
        turn = lambda sh: side(move(spin(spin(sh, "z", 90), "y", 90), x, y, z), s)
        tubes, fins = core(.190, .280, .092, 22, 44)
        flat = lambda v, k: [(x + a, y + v, z + b) for a, b in rrect(.104 * k, .290 * k, .018, n=4)]
        caps = [loft([flat(v, k) for v, k in rows]) for rows in (((-.138, .55), (-.132, .84), (-.112, 1), (-.094, 1)), ((.094, 1), (.112, 1), (.132, .84), (.138, .55)))]
        bars = [box((x, y, z + d * .1425), (.098, .200, .007), .002) for d in (-1, 1)]
        asm(pid, (turn(tubes), "Core"), (turn(fins), "Alu"), (side(join(*caps, *bars), s), "Alu"))
        # Air from the intake behind the door passes over the tyre and is turned in through the core
        rows = []
        for q, cx, cy, w_, h_ in ((.700, .712, .730, .150, .120), (.800, .722, .735, .160, .110), (1.000, .742, .730, .170, .090), (1.140, .748, .728, .172, .086), (1.300, .758, .728, .150, .092), (1.440, .775, .700, .100, .150), (1.560, .768, .655, .084, .185), (1.800, .740, .635, .036, .190)):
            rows.append([(cx + a, cy + b, q) for a, b in rrect(w_, h_, min(w_, h_) * .28, n=5)])
        bead = loft([[(.712 + a, .730 + b, q) for a, b in rrect(.160, .130, .036, n=5)] for q in (.700, .712)])
        asm(f"20-89-{tag}-intercooler-air-duct-{word}", (side(loft(rows), s), "Kevlar"), (side(bead, s), "Rubber"))
    expansion_tank()


def build_fuel():
    x, y, z = PARTS["70-10-C-fuel-tank"]["pos"]
    w, h, d = (PARTS["70-10-C-fuel-tank"]["shape"][k] for k in "whd")
    slab = lambda rows: loft([[(x + a, y + v, z + b) for a, b in rrect(w * k, d * k, .070 * k, n=7)] for v, k in rows])
    tank = slab(((-h / 2, .84), (-h / 2 + .010, .90), (-h / 2 + .034, .985), (-.004, 1), (h / 2 - .030, .99), (h / 2 - .008, .94), (h / 2, .88)))
    seam = slab(((-.0035, 1.030), (.0015, 1.030)))
    straps = [move(loft([[(u + e, v, q) for v, q in rrect(h + .004, d + .012, .030, n=4)] for e in (-.014, .014)]), x, y, z) for u in (-.17, .17)]
    asm("70-10-C-fuel-tank", (tank, "Coat"), (seam, "Coat"), (join(*straps), "Steel"))
    p = PARTS["70-20-C-fuel-pump"]["pos"]
    top = y + h / 2
    asm("70-20-C-fuel-pump", (lathe([(-.130, 0), (-.130, .030), (-.004, .030), (-.004, 0)], (p[0], top, p[2]), "y", 32), "Polymer"), (join(lathe([(-.004, 0), (-.004, .058), (.004, .058), (.006, .050), (.016, .046), (.018, 0)], (p[0], top, p[2]), "y", 44), ring_of(10, .052, bolt((0, .0045, 0), "y", .0032, .004), "y", (p[0], top, p[2])), *[rod((p[0] + e, top, p[2]), "y", .016, .036, .0060, 12) for e in (-.018, .018)]), "Steel"))
    asm("70-30-R-filler-neck", (pipe([(.235, top - .020, -.960), (.300, top + .020, -.955), (.440, .715, -.950), (.620, .765, -.950), (.745, .787, -.950)], .0230, 24, 28), "Rubber"), (pipe([(.730, .785, -.950), (.785, .795, -.950)], [.030, .030], 28, 4), "Alu"))
    rails = [PARTS[f"70-42-{t}-fuel-rail-{n}-bank"]["pos"] for t, n, _ in SIDES]
    ends = [(r[0], r[1], r[2] - .176) for r in rails]
    main = pipe([(p[0] + .018, top + .034, p[2]), (p[0] + .030, top + .040, p[2] + .050), (.190, .520, -.600), (.140, .235, -.480), *[(.120, .214, -.300 + .2 * i) for i in range(6)], (.128, .213, .880), (.160, .212, 1.020), (.176, .214, 1.160), (.215, .245, 1.275), (.244, .340, 1.345), (.258, .450, 1.395), (ends[1][0], ends[1][1], ends[1][2] - .012), ends[1]], .0052, 12, 130)
    link = pipe([(.257, .470, 1.400), (.220, .515, 1.372), (0, .530, 1.360), (-.220, .515, 1.345), (ends[0][0], ends[0][1], ends[0][2] - .014), ends[0]], .0052, 12, 60)
    asm("70-40-C-fuel-line", (join(main, link), "Steel"))


def build_shell():
    """Pressed steel: floor and tunnel, sills, rails, bulkheads, pillars and bumper beams."""
    f = PARTS["10-10-C-floor-pan"]
    x, y, z = f["pos"]
    w, d = f["shape"]["w"], f["shape"]["d"]
    arch = lambda foot, mid, top, h0, h1: [(foot, .158), (mid, h0), (top, h1), (-top, h1), (-mid, h0), (-foot, .158)]
    hollow = lambda o, i, a, b: prism(o + i[::-1], "z", a, b)
    z0, z1, zs = z - d / 2, z + d / 2, .440
    front = hollow(arch(.152, .106, .080, .300, .388), arch(.147, .101, .077, .300, .383), z0, zs)
    back = hollow(arch(.158, .126, .100, .380, .468), arch(.153, .121, .097, .380, .463), zs, z1)
    step = hollow(arch(.158, .126, .100, .380, .468), arch(.147, .101, .077, .300, .383), zs - .004, zs + .002)
    swage = [box((s * (.30 + .115 * i), y + .016, z), (.030, .012, d - .30), .005) for s in (-1, 1) for i in range(3) if i < 2] + [box((s * .53, y + .016, .05), (.030, .012, 1.25), .005) for s in (-1, 1)]
    cross = [box((s * (w / 4 + .075), y + .022, q), (w / 2 - .170, .034, .060), .008) for s in (-1, 1) for q in (-.02, .52)]
    asm("10-10-C-floor-pan", (join(*[q for s in (-1, 1) for q in (box((s * (w / 4 + .075), y, (z0 + .780) / 2), (w / 2 - .150, .014, .780 - z0), .005), box((s * .3725, y, (.776 + z1) / 2), (.445, .014, z1 - .776), .005))]), "Cast"), (join(front, back, step), "Cast"), (join(*swage, *cross), "Cast"))
    zb, zc = PARTS["10-60-C-front-bulkhead"]["pos"][2], PARTS["10-62-C-rear-bulkhead"]["pos"][2]
    for tag, word, s in SIDES:
        p = PARTS[f"10-20-{tag}-sill-{word}"]
        sx, sy, sz = p["pos"]
        sd = p["shape"]["d"]
        sect = [(-.070, -.085), (.030, -.090), (.052, -.060), (.056, .030), (.020, .090), (-.050, .095), (-.070, .070)]
        R = lambda sh: side(move(sh, abs(sx), sy, sz), s)
        asm(f"10-20-{tag}-sill-{word}", (R(prism(sect, "z", -sd / 2, sd / 2, .004)), "Cast"), (R(join(*[box((-.071, .020, q), (.005, .060, .130), .002) for q in [-.52 + .26 * i for i in range(5)]], *[rod((-.073, -.045, -.52 + .13 * i), "x", -.002, .002, .010, 16) for i in range(9)])), "Cast"))
        # Up beside the windscreen, along the roof and down behind the side glass, all under the body's own skin
        pts = [(.715, .700, -.560), (.690, .860, -.585), (.625, 1.005, -.450), (.550, 1.135, -.230), (.522, 1.172, .040), (.520, 1.160, .380), (.548, 1.085, .660), (.606, .965, .880), (.660, .830, .970), (.690, .700, .945)]
        foot = [beam([(sx, sy + .070, -.580), (.715, .710, -.560)], [.080, .060], [.120, .080], .014, 2, across=(1, 0, 0))]
        asm(f"10-30-{tag}-a-pillar-{word}", (side(join(beam(pts, [.056, .042, .038, .040, .054], [.046, .034, .030, .034, .044], count=72), *foot), s), "Cast"))
        fore = [(.430, .425, zb - .010), (.345, .405, -.800), (.325, .400, -.980), (.325, .400, -1.420), (.255, .398, -1.630), (.250, .398, -1.900)]
        asm(f"10-40-{tag}-front-rail-{word}", (side(beam(fore, [.060, .050, .046, .046, .054, .054], [.100, .074, .066, .066, .080, .080], .008, 60), s), "Cast"), (side(join(box((.250, .398, -1.905), (.090, .110, .008), .003), *[bolt((.250 + u * .033, .398 + v * .042, -1.909), "z", .0046, .006, -1) for u in (-1, 1) for v in (-1, 1)]), s), "Steel"))
        aft = [(.430, .425, zc + .014), (.345, .398, 1.030), (.335, .394, 1.250), (.350, .462, 1.375), (.355, .474, 1.800), (.355, .466, 1.985)]
        bracket = box((.305, .502, PARTS["20-98-L-engine-mount"]["pos"][2]), (.130, .010, .064), .003)
        asm(f"10-50-{tag}-rear-rail-{word}", (side(beam(aft, [.060, .048, .046, .046, .046, .046], [.100, .068, .064, .060, .060, .070], .008, 60), s), "Cast"), (side(join(bracket, box((.355, .466, 1.990), (.080, .100, .008), .003)), s), "Steel"))
    for pid, foot, top in (("10-60-C-front-bulkhead", .160, .400), ("10-62-C-rear-bulkhead", .166, .480)):
        p = PARTS[pid]
        x, y, z = p["pos"]
        w, h = p["shape"]["w"], p["shape"]["h"]
        lo, hi = y - h / 2, y + h / 2
        sheet = [*([(-w / 2, lo + .04), (-w / 2 + .05, lo)] if foot < .165 else [(-w / 2, .665), (-.595, .610), (-.595, lo)]), (-foot, lo), (-foot + .020, top - .030), (-foot + .050, top), (foot - .050, top), (foot - .020, top - .030), (foot, lo), *([(w / 2 - .05, lo), (w / 2, lo + .04)] if foot < .165 else [(.595, lo), (.595, .610), (w / 2, .665)]), (w / 2, hi - .05), (w / 2 - .06, hi), (-w / 2 + .06, hi), (-w / 2, hi - .05)]
        presses = [move(prism(rrect(.30, .012, .005), "z", -.007, .007, .001), s * .40, y + q, z) for s in (-1, 1) for q in (-.17, -.10, -.03, .04, .11)]
        asm(pid, (prism(sheet, "z", z - .004, z + .004, .001), "Cast"), (join(*presses, beam([(-w / 2 + .06, hi - .010, z), (0, hi - .010, z), (w / 2 - .06, hi - .010, z)], .030, .026, .005, 4, across=(0, 0, 1))), "Cast"))
    asm("10-70-C-front-bumper-beam", (beam([(-.58, .420, -1.925), (-.36, .418, -1.990), (0, .416, -2.020), (.36, .418, -1.990), (.58, .420, -1.925)], .030, .070, .010, 24, across=(0, 0, 1)), "Alu"), (join(*[rod((s * .250, .398, 0), "z", -1.996, -1.908, .022, 24) for s in (-1, 1)]), "Steel"))
    asm("10-72-C-rear-bumper-beam", (beam([(-.64, .462, 1.950), (-.36, .462, 2.020), (0, .462, 2.045), (.36, .462, 2.020), (.64, .462, 1.950)], .028, .060, .010, 24, across=(0, 0, 1)), "Alu"), (join(*[rod((s * .355, .466, 0), "z", 1.992, 2.014, .022, 24) for s in (-1, 1)]), "Steel"))


def build_abs():
    """Four-channel ABS unit: valve block with its pump motor, and one outlet for each wheel."""
    x, y, z = PARTS["50-32-R-abs-unit"]["pos"]
    motor = lathe([(.036, .012), (.036, .034), (.030, .038), (-.030, .038), (-.030, 0)], (x + .050, y, z), "x", 40)
    lid = box((x - .050, y, z), (.030, .100, .112), .006)
    unions = [rod((x - .022 + .022 * (i % 2), y, z - .030 + .060 * (i // 2)), "y", .046, .062, .0062, 6) for i in range(4)]
    pipes = [pipe([(x - .022 + .022 * (i % 2), y + q, z - .030 + .060 * (i // 2) + e) for q, e in ((.060, 0), (.074, 0), (.084, .010), (.086, .030))], .0026, 10, 14) for i in range(4)]
    feet = [box((x - .004, y - .052, z + d * .056), (.070, .006, .028), .002) for d in (-1, 1)]
    asm("50-32-R-abs-unit", (box((x - .006, y, z), (.064, .096, .100), .004), "Alu"), (lid, "Polymer"), (motor, "Coat"), (join(*unions, *pipes, *feet), "Steel"))


def build_lamps():
    """The units behind the body's own lamp glass."""
    for tag, word, s in SIDES:
        x, y, z = PARTS[f"75-40-{tag}-headlight-{word}"]["pos"]
        c = (abs(x), y, z)
        bowl = lathe([(-.036, .0490), (-.036, .0530), (-.028, .0530), (.006, .0440), (.036, .0240), (.052, .0180), (.052, 0), (.036, 0), (.030, .0180), (.002, .0400), (-.028, .0490)], c, "z", 44)
        asm(f"75-40-{tag}-headlight-{word}", (side(bowl, s), "Bright"), (side(join(lathe([(-.040, 0), (-.036, .030), (-.029, .0485), (-.026, .0485), (-.030, 0)], c, "z", 44), lathe([(-.010, 0), (-.010, .007), (.034, .009), (.034, 0)], c, "z", 20)), s), "Glow"), (side(join(box((c[0], c[1], c[2] + .046), (.120, .024, .010), .003), rod(c, "z", .048, .066, .020, 24)), s), "Coat"))
        path = [(.350, .605, 2.030), (.480, .605, 2.000), (.620, .605, 1.945), (.735, .605, 1.872)]
        asm(f"75-42-{tag}-tail-light-{word}", (side(beam(path, .050, .064, .008, 24, across=(0, 0, 1)), s), "Polymer"), (side(beam([(a, b, q + .026) for a, b, q in path], .010, .056, .004, 24, across=(0, 0, 1)), s), "Lamp"))


def build_chassis():
    build_gearbox()
    build_corners(wheel, drilled=True, steer=-1)
    build_steering(pinion=-.16, steer=-1)
    for step in (build_towers, build_cooling, build_fuel, build_shell, build_battery, build_abs, build_lamps):
        step()
