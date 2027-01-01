"""911 GT3 RS cabin: original, simplified geometry in (d, x, h) metres, left-hand drive."""

import math

import numpy as np

from body_surface import cap, inset, sheet, skin, solid, split, sweep

DRIVER_X = -0.375
WHEEL = np.array([2.030, DRIVER_X, 0.790])


def frame(normal, up=(0, 0, 1.0)):
    n = np.asarray(normal, float) / np.linalg.norm(normal)
    u = np.cross(up, n)
    u /= np.linalg.norm(u)
    return u, np.cross(n, u), n


def disc(c, normal, r, segs=32, squash=1.0):
    u, v, n = frame(normal)
    a = np.linspace(0, 2 * math.pi, segs, endpoint=False)
    p = np.concatenate([[c], c + np.outer(np.cos(a), u) * r + np.outer(np.sin(a), v) * r * squash])
    return p, np.repeat(n[None], segs + 1, 0), np.array([[0, i + 1, (i + 1) % segs + 1] for i in range(segs)])


def thick(patch, depth, merge):
    """Closed shell: front, folded rim and back."""
    back = inset(patch, depth)
    return merge(solid(patch, depth, mirror=False), (back.p, -back.n, back.tri[:, ::-1]))


def seat(x0, merge, tube):
    d0, h0 = 2.600, 0.030
    # (d, h, half width, bolster) from the front of the cushion to the headrest
    line = [(-.50, .205, .215, .030), (-.44, .262, .245, .050), (-.28, .245, .262, .085), (-.10, .190, .262, .105), (.00, .185, .250, .110), (.060, .275, .250, .115),
            (.105, .430, .262, .125), (.150, .600, .275, .120), (.190, .735, .268, .075), (.220, .830, .195, .040), (.243, .915, .150, .030), (.262, .985, .135, .022), (.272, 1.022, .100, .008)]
    pts = np.array([(a, b) for a, b, _, _ in line])
    tan = np.gradient(pts, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    net = []
    for (d, h, w, b), t in zip(line, tan):
        nd, nh = -t[1], t[0]  # towards the occupant
        net.append([(d0 + d + nd * b * abs(v) ** 2.6, x0 + w * math.copysign(abs(v) ** 0.9, v), h0 + h + nh * b * abs(v) ** 2.6) for v in np.linspace(1, -1, 11)])
    shell = skin(net, 64, 40)
    centre, edges = split(shell, np.abs(shell.x - x0) - 0.118 - 0.02 * np.sin(shell.s * 0.9))
    carbon = inset(shell, 0.046)
    trim = merge(thick(edges, 0.045, merge))
    pad = thick(centre, 0.045, merge)
    back = (carbon.p, -carbon.n, carbon.tri[:, ::-1])
    rails = merge(*[tube([(d0 - .42, x0 + s * .17, .175), (d0 + .02, x0 + s * .17, .175)], 0.014, 10) for s in (-1, 1)])
    return trim, pad, back, rails, shell


def harness(x0, shell, merge, tube):
    """Shoulder, lap and crotch straps laid on the seat surface, meeting at a rotary buckle."""
    rows, cols = 64, 40
    P, N = shell.p.reshape(rows, cols, 3), shell.n.reshape(rows, cols, 3)
    face = 1 if N[rows // 3, cols // 2, 2] > 0 else -1  # towards the occupant

    def on(s, across, lift=.005):
        """Point on the seat: s runs 0 (front of the cushion) to 12 (headrest), across is metres from the centre."""
        q = s / 12 * (rows - 1)
        i = min(int(q), rows - 2)
        p, n = (A[i] + (A[i + 1] - A[i]) * (q - i) for A in (P, N))
        order = np.argsort(p[:, 1])
        at = lambda V: np.array([np.interp(x0 + across, p[order, 1], V[order, k]) for k in range(3)])
        return at(p) + at(n) * face * lift, at(n) * face

    out = []
    hub, normal = on(3.15, 0, .030)
    web = lambda pts, across, n: out.append(sweep(pts, across, .0235, .0016, merge, n, 12, 6))
    for s in (-1, 1):
        web([(2.935, x0 + s * .070, .742), on(9.5, s * .070, .006)[0]] + [on(k, s * .070)[0] for k in np.linspace(9.2, 4.4, 16)] + [on(3.9, s * .048, .010)[0], hub + (0, s * .024, 0)], [0, 1, 0], 90)
        web([on(4.9, s * .228, -.012)[0], on(4.5, s * .190)[0], on(4.2, s * .150, .007)[0], on(3.8, s * .100, .012)[0], on(3.4, s * .055, .022)[0], hub + (0, s * .026, 0)], [1, 0, .5], 40)
        web([on(k, s * .030, .005)[0] for k in (.9, 1.3, 1.7, 2.1)] + [on(2.6, s * .024, .014)[0], hub + (-.022, s * .012, 0)], [0, 1, 0], 30)
        for k, lat in ((6.2, .070),):  # length adjusters
            q, _ = on(k, s * lat, .008)
            out.append(tube([q + (0, -.027, 0), q + (0, .027, 0)], .0042, 10))
    u, v, n = frame(normal)
    loop = lambda k, r: [hub + n * k + (u * math.cos(t) + v * math.sin(t)) * r for t in np.linspace(0, 2 * math.pi, 36, endpoint=False)]
    out += [sheet([loop(-.008, .034), loop(.010, .034), loop(.014, .030)], True), cap(loop(.014, .030), n)]
    return merge(*out)


def build_cabin(add, merge, tube, plate, door_patch):
    shells = {}
    for tag, x0 in (("LF", DRIVER_X), ("RF", -DRIVER_X)):
        trim, pad, back, rails, shells[tag] = seat(x0, merge, tube)
        add(f"InteriorSeatsColor1_{tag}", "leather", trim)
        add(f"InteriorSeatsColor2_{tag}", "suede", pad)
        add(f"InteriorSeatsFrame1_{tag}", "carbon", back)
        add(f"InteriorSeatsFrame2_{tag}", "metal", rails)

    # Dashboard: one swept skin, slightly raised ahead of the driver
    xs = [-.76, -.68, -.56, -.44, -.31, -.18, 0, .20, .45, .66, .76]
    net = []
    for x in xs:
        up = -0.030 * math.exp(-((x - DRIVER_X) / 0.20) ** 4)  # cleared ahead of the instruments
        bow = 0.055 * (x / .76) ** 2
        net.append([(1.66 + bow, x, .885), (1.76 + bow, x, .912 + up * .6), (1.90 + bow * .7, x, .925 + up), (1.995 + bow * .5, x, .905 + up), (2.015 + bow * .4, x, .860),
                    (1.985 + bow * .4, x, .795), (1.975 + bow * .4, x, .720), (1.930 + bow * .4, x, .625), (1.820 + bow * .3, x, .540),
                    (1.700 + bow * .3, x, .560), (1.640 + bow * .5, x, .700), (1.645 + bow, x, .850), (1.66 + bow, x, .885)])
    dash = skin(net, 90, 70)
    ends = [cap(dash.p.reshape(90, 70, 3)[k], [0, s, 0]) for k, s in ((0, -1), (-1, 1))]
    lip, rest = split(dash, np.where((dash.t > 3.2) & (dash.t < 5.2), np.abs(dash.h - .832) - .0035, 1))
    top, lower = split(rest, np.where(rest.t < 3.4, -1, np.where(rest.t > 9.5, -1, .832 - rest.h)))
    add("InteriorDashMid", "suede", merge(solid(top, 0, mirror=False), *ends))
    add("InteriorDashSides", "leather", solid(lower, 0, mirror=False))
    add("InteriorDashTrim", "metal", solid(lip, 0, mirror=False))

    # Instruments: hood, dark panel and five round dials, as in every 911
    look = np.array([0.955, 0, 0.297])
    c = np.array([1.990, DRIVER_X, 0.930])
    u, v, n = frame(look)
    hood = skin([[c + u * (.168 * math.cos(a)) + v * (.064 * max(math.sin(a), -.35)) + n * k for a in np.linspace(-0.25, math.pi + 0.25, 13)] for k in (-.05, .0, .035, .050)], 20, 48)
    add("InteriorInstrumentHood", "leather", thick(hood, 0.008, merge))
    panel = disc(c + n * 0.004, look, .160, 48, .40)
    add("InteriorInstrumentPanel", "gloss", panel)
    faces, marks = [], []
    for k, r in ((-2, .027), (-1, .037), (0, .050), (1, .037), (2, .027)):
        q = c + n * 0.008 + u * (k * .062 + math.copysign(.006, k) * (abs(k) == 1)) - v * (.004 * abs(k))
        ring = [q + u * math.cos(a) * r + v * math.sin(a) * r for a in np.linspace(0, 2 * math.pi, 36, endpoint=False)]
        faces.append(tube(ring, 0.0016, 6, closed=True))
        for i in range(9):  # graduations over 240 degrees
            a = math.radians(210 - i * 30)
            w = u * math.cos(a) + v * math.sin(a)
            marks.append(tube([q + w * r * .78, q + w * r * .92], 0.0009, 5))
        a = math.radians(210 - 40 - 12 * k)
        w = u * math.cos(a) + v * math.sin(a)
        marks.append(tube([q, q + w * r * .74], 0.0012, 5))
    add("InteriorInstrumentRings", "metal", merge(*faces))
    add("InteriorInstrumentMarks", "glow", merge(*marks))

    # Centre screen and console
    screen = lambda w, k, front: sweep([(2.012 + front, 0, .878 + k), (2.040 + front, 0, .742 - k)], [0, 1, 0], w, .010, merge, 10, 28, 9)
    add("InteriorScreenFrame", "leather", screen(.158, .012, -.007))
    add("InteriorScreen", "gloss", screen(.146, 0, 0))
    net = [[(d, .125 * s, h - .20), (d, .122 * s, h - .03), (d, .095 * s, h), (d, 0, h + .004), (d, -.095 * s, h), (d, -.122 * s, h - .03), (d, -.125 * s, h - .20)]
           for d, h, s in ((1.90, .66, 1.05), (2.02, .625, 1.05), (2.12, .520, 1.0), (2.30, .455, .95), (2.55, .435, .90), (2.80, .430, .90), (2.88, .420, .90))]
    add("InteriorMid", "leather", solid(skin(net, 40, 40), 0, mirror=False))
    add("InteriorSelector", "metal", merge(tube([(2.22, 0, .475), (2.225, 0, .535)], 0.010, 14), tube([(2.195, 0, .545), (2.255, 0, .545)], 0.016, 16)))

    # Steering wheel: rim, three spokes, boss, four rotary controls and paddles
    sn = np.array([0.925, 0, 0.380])
    u, v, n = frame(sn)
    rim = [WHEEL + u * math.cos(a) * .180 + v * math.sin(a) * .176 for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]
    add("InteriorSteeringWheel01", "suede", tube(rim, 0.0155, 16, closed=True))
    at = lambda a, r, k=0.0: WHEEL + (u * math.cos(math.radians(a)) + v * math.sin(math.radians(a))) * r + n * k
    add("InteriorSteeringMark", "glow", tube([at(a, .1765, .0005) for a in (87.6, 88.8, 90, 91.2, 92.4)], 0.0162, 16))
    spokes = []
    for s in (-1, 1):  # twin-arm side spokes, dished back towards the boss
        ang = lambda a: a if s > 0 else 180 - a
        spokes.append(sweep([at(ang(12), .040, -.020), at(ang(11), .095, -.012), at(ang(8), .140, -.004), at(ang(7), .172, 0)], v, [.011, .010, .010, .016], .005, merge, 24))
        spokes.append(sweep([at(ang(-28), .040, -.020), at(ang(-20), .095, -.012), at(ang(-11), .140, -.004), at(ang(-7), .172, 0)], v, [.011, .010, .010, .016], .005, merge, 24))
        spokes.append(sweep([at(270 + s * 16, .045, -.020), at(270 + s * 10, .110, -.011), at(270 + s * 8, .170, 0)], u, [.007, .006, .009], .005, merge, 20))
    add("InteriorSteeringWheel02", "metal", merge(*spokes))
    rings = []
    for k in np.linspace(0, math.pi / 2, 12):  # domed boss, slightly flattened towards the bottom
        r = .057 * math.cos(k) ** 0.55
        rings.append([WHEEL + u * r * math.cos(a) + v * r * (.96 * math.sin(a) - .05) + n * (-.034 + .036 * math.sin(k)) for a in np.linspace(0, 2 * math.pi, 44, endpoint=False)])
    add("InteriorSteeringWheel03", "leather", merge(sheet(rings[:-1], True), cap(rings[-2], n), sheet([[q - n * .03 for q in rings[0]], rings[0]], True)))
    dials = []
    for a in (-8, 188, -52, 232):  # four rotary controls, set into the spokes
        q = at(a, .083, -.016)
        loop = lambda r, k: [q + (u * math.cos(t) + v * math.sin(t)) * r + n * k for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
        dials += [sheet([loop(.0125, 0), loop(.0125, .016), loop(.0115, .0185)], True), cap(loop(.0115, .0185), n)]
    add("InteriorSteeringWheel04", "metal", merge(*dials))
    paddles = [sweep([at(90 - s * 90 - s * 24, .105, -.034), at(90 - s * 90, .118, -.036), at(90 - s * 90 + s * 26, .112, -.034)], u, [.016, .024, .018], .0025, merge, 16) for s in (-1, 1)]
    add("InteriorSteeringPaddles", "metal", merge(*paddles))
    add("InteriorSteeringColumn", "metal", tube([WHEEL - n * .18, WHEEL - n * .26, (1.560, -.24, .722), (1.484, -.220, .715)], 0.017, 18))
    add("InteriorSteeringBase", "leather", tube([WHEEL - n * .030, WHEEL - n * .19], 0.032, 24))

    pedals = [plate([(1.60, DRIVER_X + a, .20), (1.60, DRIVER_X + b, .20), (1.555, DRIVER_X + b, .20 + k), (1.555, DRIVER_X + a, .20 + k)], 0.008) for a, b, k in ((.02, .075, .15), (-.085, -.005, .09))]
    add("InteriorPedals", "metal", merge(*pedals))

    # Floor, rear bulkhead and door cards
    add("InteriorFloor", "carpet", merge(
        plate([(1.50, -.85, .165), (2.95, -.85, .165), (2.95, .85, .165), (1.50, .85, .165)], 0.006),
        plate([(1.50, .70, .165), (1.50, -.70, .165), (1.44, -.66, .60), (1.44, .66, .60)], 0.006),
        plate([(2.95, .72, .165), (2.95, -.72, .165), (3.07, -.66, .80), (3.07, .66, .80)], 0.006),
        plate([(3.07, .66, .80), (3.07, -.66, .80), (3.62, -.48, .83), (3.62, .48, .83)], 0.006)))
    card, _ = split(inset(door_patch, 0.060), door_patch.h - 0.895)
    inner, outer = split(card, card.h - 0.52)
    flip = np.array([1, -1, 1])
    for tag, f in (("L", flip), ("R", np.ones(3))):
        add(f"InteriorDoor{tag}01", "leather", (outer.p * f, -outer.n * f, outer.tri))
        add(f"InteriorDoor{tag}02", "suede", (inner.p * f, -inner.n * f, inner.tri))
        s = f[1]
        add(f"InteriorDoor{tag}03", "metal", tube([(d, s * (.800 - .045 * math.sin(math.pi * (d - 1.95) / .42)), .700) for d in np.linspace(1.95, 2.37, 15)], 0.011, 10))

    # Roll cage: main hoop, harness bar, diagonal and rear stays
    hoop = skin([[(2.945, .640, .17)] * 2, [(2.945, .638, .45)] * 2, [(2.945, .628, .80)] * 2, [(2.935, .565, 1.01)] * 2, [(2.925, .440, 1.118)] * 2, [(2.925, .20, 1.150)] * 2, [(2.925, 0, 1.152)] * 2], 40, 2)
    arc = hoop.p.reshape(40, 2, 3)[:, 0]
    full = np.concatenate([arc, (arc * flip)[::-1][1:]])
    stay = [tube([(2.930, s * .50, 1.075), (3.60, s * .44, .78)], 0.018, 14) for s in (-1, 1)]
    add("InteriorCage", "cage", merge(tube(full, 0.020, 16), tube([(2.945, -.632, .72), (2.945, .632, .72)], 0.018, 14), tube([(2.945, -.632, .24), (2.930, .50, 1.075)], 0.018, 14)))
    add("InteriorCageStruts", "cage", merge(*stay))

    # Six-point harnesses lying on the seats, and the trim over each sill
    for tag, x0 in (("LF", DRIVER_X), ("RF", -DRIVER_X)):
        add(f"InteriorHarness_{tag}", "web", harness(x0, shells[tag], merge, tube))
    for tag, s in (("L", -1), ("R", 1)):
        guard = [(.692, .170), (.694, .222), (.704, .2395), (.740, .2425), (.786, .2425), (.802, .2385)]
        rows = [[(d, s * x, h) for x, h in guard] for d in np.linspace(1.56, 2.86, 24)]
        under = [[(d, s * (x + .0016), h - .0016) for x, h in guard] for d in np.linspace(1.56, 2.86, 24)]
        p, n, t = sheet(rows)
        q = np.array(under).reshape(-1, 3)
        out = n * np.sign((n * (p - q)).sum(1, keepdims=True))
        add(f"InteriorSillGuard{tag}", "carbon", merge((p, out, t), (q, -out, t)))
