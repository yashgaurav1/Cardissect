"""
CarDissect: Ferrari F40 exterior body, modelled from published dimensions.

Original geometry: 4,358 x 1,970 x 1,124 mm on a 2,450 mm wheelbase (Ferrari's own F40 page). The
surface between those dimensions is drawn by eye. It is not Ferrari CAD and carries no badges.

Writes blender/exports/f40_body.raw.glb; scripts/blender-build.ts publishes it.
"""

import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body_surface  # noqa: E402
from body_aero import aerofoil  # noqa: E402
from body_mesh import add, car_materials, drum, edge_only, halves, inside_out, material, merge, mirrored, plate, publish_parts, recess, review, setup, tube, wheel_housing  # noqa: E402
from body_surface import Patch, cap, capped, carve, ellipse, inset, polygon, press, refine, sheet, skin, solid, split  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RENDER_DIR = os.path.join(ROOT, "blender", "renders", "f40_body")
os.makedirs(RENDER_DIR, exist_ok=True)

LENGTH, HALF_WIDTH, HEIGHT = 4.358, 0.985, 1.124
FRONT_AXLE, REAR_AXLE = 1.010, 3.460  # metres behind the nose
NOSE_Y = 2.235  # puts the axles at z = -1.225 and +1.225 in the app
HUB_F, HUB_R, ARCH_F, ARCH_R = 0.315, 0.335, 0.350, 0.368
GAP = 0.0016
NS, NT = 210, 116
VIEWS = next((a[8:].split(",") for a in sys.argv if a.startswith("--views=")), None)

# One line per station: metres behind the nose, then (x, h) for 12 rows. Rows: 0 floor centre, 1 floor edge,
# 2 sill, 3 lower side, 4 widest, 5 shoulder, 6 wing crest, 7 glass base / bonnet edge, 8 side glass,
# 9 roof rail, 10 roof, 11 centre.
LOW = [(0, .10), (.52, .10)]
STATIONS = [
    (0.000, [(0, .20), (.25, .20), (.45, .205), (.58, .23), (.62, .28), (.61, .315), (.57, .335), (.48, .347), (.38, .352), (.27, .355), (.14, .357), (0, .358)]),
    (0.030, [(0, .13), (.44, .13), (.72, .14), (.84, .20), (.855, .28), (.84, .335), (.79, .368), (.66, .382), (.52, .387), (.37, .390), (.18, .392), (0, .393)]),
    (0.120, [(0, .11), (.50, .11), (.80, .12), (.888, .20), (.900, .30), (.885, .385), (.830, .430), (.69, .440), (.54, .442), (.38, .443), (.19, .444), (0, .445)]),
    (0.300, [(0, .105), (.52, .105), (.85, .115), (.915, .21), (.926, .34), (.912, .460), (.852, .528), (.71, .530), (.55, .525), (.39, .522), (.19, .522), (0, .522)]),
    (0.500, [*LOW, (.87, .11), (.925, .22), (.938, .38), (.925, .540), (.862, .618), (.72, .610), (.56, .598), (.40, .592), (.20, .591), (0, .591)]),
    (0.750, [*LOW, (.87, .11), (.930, .23), (.945, .42), (.932, .625), (.868, .708), (.73, .695), (.57, .675), (.41, .665), (.20, .664), (0, .664)]),
    (1.010, [*LOW, (.87, .11), (.930, .24), (.948, .44), (.934, .680), (.868, .766), (.74, .757), (.59, .742), (.42, .734), (.20, .735), (0, .736)]),
    (1.250, [*LOW, (.87, .10), (.918, .24), (.930, .44), (.918, .690), (.860, .783), (.76, .788), (.63, .789), (.45, .789), (.22, .794), (0, .797)]),
    (1.420, [*LOW, (.88, .10), (.905, .24), (.915, .44), (.905, .690), (.855, .772), (.795, .788), (.730, .812), (.580, .838), (.30, .858), (0, .865)]),
    (1.650, [*LOW, (.89, .10), (.900, .24), (.910, .44), (.900, .685), (.853, .765), (.798, .778), (.735, .860), (.625, .932), (.33, .955), (0, .962)]),
    (1.850, [*LOW, (.89, .10), (.898, .24), (.908, .44), (.899, .685), (.853, .765), (.800, .780), (.718, .928), (.600, 1.012), (.32, 1.037), (0, 1.045)]),
    (2.020, [*LOW, (.89, .10), (.898, .24), (.909, .44), (.900, .687), (.854, .767), (.800, .782), (.708, .970), (.584, 1.066), (.32, 1.093), (0, 1.101)]),
    (2.250, [*LOW, (.89, .10), (.905, .24), (.917, .44), (.907, .690), (.858, .770), (.802, .785), (.702, .985), (.575, 1.086), (.32, 1.115), (0, 1.123)]),
    (2.550, [*LOW, (.90, .10), (.925, .25), (.938, .45), (.925, .700), (.870, .783), (.798, .796), (.696, .985), (.570, 1.083), (.32, 1.112), (0, 1.120)]),
    (2.880, [*LOW, (.90, .10), (.952, .26), (.965, .47), (.950, .725), (.893, .803), (.787, .813), (.676, .955), (.548, 1.037), (.31, 1.064), (0, 1.072)]),
    (3.140, [*LOW, (.90, .11), (.968, .28), (.980, .48), (.966, .740), (.908, .818), (.780, .824), (.660, .915), (.530, .982), (.30, 1.008), (0, 1.016)]),
    (3.460, [*LOW, (.90, .12), (.972, .30), (.985, .50), (.972, .752), (.914, .830), (.770, .834), (.640, .860), (.505, .893), (.29, .912), (0, .918)]),
    (3.800, [(0, .12), (.52, .12), (.915, .125), (.974, .30), (.984, .51), (.970, .756), (.911, .836), (.765, .840), (.620, .844), (.480, .851), (.27, .858), (0, .861)]),
    (4.100, [(0, .14), (.52, .14), (.922, .135), (.970, .30), (.978, .52), (.964, .758), (.905, .838), (.760, .843), (.610, .845), (.470, .846), (.26, .848), (0, .849)]),
    (4.300, [(0, .15), (.52, .15), (.920, .145), (.962, .30), (.969, .52), (.955, .756), (.896, .833), (.750, .840), (.600, .842), (.460, .843), (.25, .845), (0, .846)]),
    (4.345, [(0, .16), (.52, .16), (.912, .155), (.953, .305), (.960, .52), (.946, .750), (.888, .826), (.740, .833), (.595, .835), (.455, .836), (.25, .838), (0, .839)]),
    (4.358, [(0, .18), (.50, .18), (.896, .175), (.937, .32), (.944, .52), (.930, .738), (.874, .811), (.730, .819), (.590, .821), (.450, .822), (.25, .824), (0, .825)]),
]


def waist(d):
    """Height of the black line that runs round the car and parts the upper body from the lower."""
    return np.interp(d, [0, .6, 2.0, 2.9, LENGTH], [.347, .362, .415, .430, .455])


def smooth_max(*f):
    return np.maximum.reduce(f)


def ramp(x, a, b):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def body_skin():
    def closed(station, h):
        return (station[0], [(x, h) for x, _ in station[1]])

    net = []
    for d, rows in [closed(STATIONS[0], .29), *STATIONS, closed(STATIONS[-1], .50)]:
        nose = lambda x: 0.25 * (x / .95) ** 3.0 * max(0.0, 1 - d / 1.0) ** 1.5
        tail = lambda x: 0.045 * (x / .95) ** 2.6 * max(0.0, 1 - (LENGTH - d) / .5) ** 1.5
        net.append([(d + nose(x) - tail(x), x, h) for x, h in rows])
    body = skin(net, NS, NT)
    lo, hi = body.p[:, 0].min(), body.p[:, 0].max()
    body.p[:, 0] = (body.p[:, 0] - lo) * LENGTH / (hi - lo)
    body.p[:, 1] *= HALF_WIDTH / body.p[:, 1].max()
    body.p[:, 2] *= HEIGHT / body.p[:, 2].max()
    for _ in range(2):
        body = refine(body, lambda q: (scallops(q.d, q.h) > 1e-5) & (q.x > .7), .010)
    return press(body, scallops)


def scallops(d, h):
    """Hollows in the sides: they start in the door and deepen towards the two intakes."""
    low = np.interp(d, [1.80, 2.62], [.700, .555])
    upper = .050 * ramp(d, 1.80, 2.60) * (1 - ramp(d, 2.752, 2.760)) * ramp(h, low - .012, low + .034) * (1 - ramp(h, .722, .752))
    top = np.interp(d, [2.40, 2.80], [.305, .385])
    lower = .050 * ramp(d, 2.38, 2.80) * (1 - ramp(d, 2.925, 2.933)) * ramp(h, .232, .264) * (1 - ramp(h, top - .024, top + .008))
    return upper + lower


def door_field(q):
    f = polygon(q.d, q.h, [(1.454, .205), (2.330, .205), (2.455, .290), (2.560, .430), (2.592, .700), (2.592, 1.30), (1.454, 1.30)], .025)
    return smooth_max(f, .5 - q.x) + np.where(q.t > 7.30, 1, 0)


def cowl(x):
    return 1.315 + .20 * (np.abs(x) / .70) ** 2.2


def rear_edge(h):
    """Front edge of the one-piece rear section, from the wheel arch up to the roof."""
    return np.interp(h, [.60, .80, .95, 1.07], [3.27, 3.12, 2.985, 2.875])


def cut_panels():
    body, out = body_skin(), {}

    def take(name, field, gap=GAP):
        nonlocal body
        for reach in (.030, .014):  # finer triangles along the cut, so its edge is clean
            body = refine(body, lambda q: np.abs(field(q)) < reach, reach * .6)
        out[name], body = carve(body, field(body), gap)

    def glazed(name, field, width=.011):
        """Glass inside a thin black frame."""
        take(name, field)
        out[name + "_frame"], out[name] = split(out[name], -field(out[name]) - width)

    up = lambda q: np.where(q.n[:, 2] > .25, 0, 1)
    side = lambda q: np.where(q.n[:, 1] > .5, 0, 1)
    ahead = lambda q: smooth_max(q.d - .55, (q.n[:, 0] + .10) * .3)
    behind = lambda q: smooth_max(4.2 - q.d, (.30 - q.n[:, 0]) * .3)

    out["underside"], body = split(body, smooth_max(body.h - .125 - .05 * np.clip(body.d - 3.5, 0, 1), body.n[:, 2] + .55))
    for cd, ch, r in ((FRONT_AXLE, HUB_F, ARCH_F), (REAR_AXLE, HUB_R, ARCH_R)):
        _, body = split(body, smooth_max(np.hypot(body.d - cd, np.maximum(body.h - ch, -.5)) - r, .55 - body.x, body.h - .78))

    # Glass
    glazed("windscreen", lambda q: smooth_max(cowl(q.x) - q.d, q.d - 1.985 - .03 * (q.x / .6) ** 2, (8.74 - q.t) * .10))
    band = lambda q: smooth_max((7.34 - q.t) * .075, (q.t - 8.46) * .11)
    glazed("door_window", lambda q: smooth_max(band(q), 1.500 - q.d + .115 * (q.t - 7.34), q.d - 2.560))
    glazed("quarter_window", lambda q: smooth_max(band(q), q.d - 3.000 + .24 * np.clip(q.t - 7.45, 0, 2) ** 1.3, 2.592 - q.d))
    # Clear engine cover, with its slots cut right through
    take("screen", lambda q: polygon(q.d, q.x, [(2.970, -.9), (2.970, .405), (3.20, .470), (3.55, .555), (3.845, .600), (3.855, -.9)], .045) + up(q))
    slots = np.full(len(out["screen"].p), 1e3)
    for i in range(5):
        d0 = 3.130 + i * .100
        slots = np.minimum(slots, polygon(out["screen"].d, out["screen"].x, [(d0, .060), (d0, .330 + i * .016), (d0 + .052, .338 + i * .016), (d0 + .052, .060)], .018))
    slots = np.minimum(slots, polygon(out["screen"].d, out["screen"].x, [(3.645, .020), (3.645, .215), (3.690, .215), (3.690, .020)], .018))
    out["slots"], out["screen"] = split(out["screen"], slots)

    # Nose: lamps under clear covers, pop-up lamp lids, two small ducts, three intakes
    take("lamp", lambda q: polygon(q.d, q.x, [(.150, .495), (.425, .475), (.480, .850), (.325, .872)], .022) + np.where(q.n[:, 2] > .12, 0, 1))
    take("popup", lambda q: polygon(q.d, q.x, [(.520, .485), (.790, .485), (.815, .790), (.565, .790)], .018) + up(q))
    take("duct", lambda q: polygon(q.d, q.x, [(.800, .292), (.960, .225), (.975, .235), (.975, .350), (.960, .360)], .004) + up(q), 0.0)
    take("grille", lambda q: smooth_max(polygon(q.x, q.h, [(-.9, .190), (.400, .190), (.440, .225), (.425, .283), (-.9, .290)], .020), ahead(q)), 0.0)
    take("grille_side", lambda q: smooth_max(polygon(q.x, q.h, [(.555, .190), (.705, .200), (.705, .275), (.540, .275)], .016), ahead(q)), 0.0)

    # Tail: open mesh panel, exhaust opening, small lower lamps, and the cut-away under the bumper
    take("tail_panel", lambda q: smooth_max(polygon(q.x, q.h, [(-1.5, .492), (.868, .492), (.858, .772), (-1.5, .772)], .040), behind(q)), 0.0)
    take("exhaust", lambda q: smooth_max(ellipse(q.x, q.h, 0, .262, .162, .054, power=3.6), behind(q)), 0.0)
    take("bumper_lamp", lambda q: smooth_max(polygon(q.x, q.h, [(.660, .285), (.815, .285), (.815, .350), (.660, .350)], .008), behind(q)), .001)
    take("cutaway", lambda q: smooth_max(q.h - np.interp(q.x, [0, .215, .285, .600, .680], [.172, .172, .242, .242, .120]), 4.05 - q.d), 0.0)

    # Sides: intakes, and the seven upright slots behind the rear wheel
    take("intake_high", lambda q: polygon(q.d, q.h, [(2.622, .572), (2.752, .585), (2.752, .738), (2.622, .738)], .012) + side(q), 0.0)
    take("intake_low", lambda q: polygon(q.d, q.h, [(2.800, .258), (2.925, .258), (2.925, .378), (2.850, .370)], .010) + side(q), 0.0)
    slit = lambda q: np.minimum.reduce([polygon(q.d, q.h, [(4.020 + i * .041, .530), (4.038 + i * .041, .530), (4.038 + i * .041, .735), (4.020 + i * .041, .735)], .008) for i in range(7)])
    take("slits", lambda q: slit(q) + side(q), 0.0)

    # Panels
    take("stripe", lambda q: np.abs(q.h - waist(q.d)) - .0085, 0.0)
    out["stripe_door"], out["stripe"] = split(out["stripe"], door_field(out["stripe"]))
    out["stripe_rear"], out["stripe"] = split(out["stripe"], 3.6 - out["stripe"].d)
    take("door", door_field)
    take("front_bumper", lambda q: smooth_max(q.h - waist(q.d), q.d - 1.01), 0.0)
    take("front_clam", lambda q: smooth_max(waist(q.d) - q.h, q.d - np.minimum(cowl(q.x) - .022, 1.405)))
    take("rear_bumper", lambda q: smooth_max(q.h - waist(q.d), 3.46 - q.d), 0.0)
    take("rear_clam", lambda q: smooth_max(waist(q.d) - q.h, rear_edge(q.h) - q.d))
    take("roof", lambda q: smooth_max((7.30 - q.t) * .08), 0.0)
    take("sill", lambda q: smooth_max(q.h - .196, 1.30 - q.d, q.d - 3.16), 0.0)
    out["strip"], out["quarter"] = split(body, body.d - 2.0)
    return out


body_surface.SHARED_FOLDS = True
setup(NOSE_Y)
car_materials()


def oval_pipe(x0, half, r, d0, d1):
    """Open exhaust tip with a flattened oval mouth."""
    def loop(d, k):
        a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
        return [(d, x0 + math.copysign(half, math.cos(t)) * (half > 0) + (r + k) * math.cos(t), .262 + (r + k) * math.sin(t)) for t in a]
    p, n, t = sheet([loop(d1, -.002), loop(d1 - .004, -.003), loop(d0, -.003)], True)
    return merge(sheet([loop(d0, 0), loop(d1 - .002, 0), loop(d1, -.002)], True), (p, -n, t))


def build():
    c, paint, seals = cut_panels(), .016, []

    def shell(name, *keys):
        """Painted outer face; the folded edge becomes a dark seal."""
        seals.extend(edge_only(c[k], paint) for k in keys)
        add(name, "paint", merge(*[solid(c[k], 0) for k in keys]))

    lining = lambda *keys: merge(*[g for k in keys for g in (solid(inset(c[k], .017), 0), inside_out(solid(inset(c[k], .0175), 0)))])
    shell("BodyLower", "front_bumper", "strip", "quarter")
    shell("BodyRearBumper", "rear_bumper")
    shell("BodySills", "sill")
    shell("BodyRoofPanel", "roof")
    add("BodyFrontClam", "paint", solid(c["front_clam"], paint))
    add("BodyFrontClamUnder", "dark", lining("front_clam"))
    add("BodyRearClam", "paint", solid(c["rear_clam"], paint))
    add("BodyRearClamUnder", "dark", lining("rear_clam"))
    add("BodySeals", "dark", merge(*seals))
    add("BodyLining", "dark", lining("front_bumper", "rear_bumper", "sill", "strip", "quarter", "roof"))
    add("BodyUnderside", "trim", solid(c["underside"], 0))
    add("BodyWaistLine", "trim", solid(inset(c["stripe"], .003), 0))
    add("BodyWaistLineRear", "trim", solid(inset(c["stripe_rear"], .003), 0))
    for tag, geo in zip("LR", halves(c["popup"], paint)):
        add(f"BodyPopup{tag}", "paint", geo)

    f = np.array([1, -1, 1])
    for i, tag in enumerate("LR"):
        add(f"BodyDoor{tag}Color1", "paint", halves(c["door"], 0)[i])
        add(f"BodyDoor{tag}Window", "glass", halves(c["door_window"], .004)[i])
        add(f"BodyQuarterWindow{tag}", "glass", halves(c["quarter_window"], .004)[i])
        inner, back = (halves(inset(c["door"], k), 0)[i] for k in (.017, .0175))
        p, n, t = solid(c["door"], paint, mirror=False)
        rim = (p, n, t[(t >= len(c["door"].p)).all(1)])
        rim = rim if tag == "R" else (p * f, n * f, rim[2][:, ::-1])
        add(f"BodyDoor{tag}Color2", "dark", merge(inner, inside_out(back), rim, halves(inset(c["stripe_door"], .003), 0)[i]))
        s = -1 if tag == "L" else 1
        for name, key, depth in (("IntakeHigh", "intake_high", .085), ("IntakeLow", "intake_low", .070)):
            p, n, t = recess(c[key], depth)
            mine = (p[t].mean(1)[:, 1] * s) > 0
            add(f"Body{name}{tag}", "dark", (p, n, t[mine]))
    add("BodyWindshield", "glass", solid(c["windscreen"], .005))
    add("BodyWindscreenFrame", "trim", solid(c["windscreen_frame"], .005))
    add("BodyQuarterFrames", "trim", solid(c["quarter_window_frame"], .005))
    add("BodyDoorWindowFrames", "trim", solid(c["door_window_frame"], .005))
    add("BodyScreen", "screen", solid(c["screen"], .004))

    # Openings
    add("BodyDucts", "dark", recess(c["duct"], .035))
    add("BodySlits", "dark", recess(c["slits"], .018))
    add("BodyGrilles", "dark", merge(recess(c["grille"], .090), recess(c["grille_side"], .070)))
    add("BodyCutaway", "dark", merge(solid(inset(c["cutaway"], .035), 0), edge_only(c["cutaway"], .035)))

    # Nose lamps: two round units in a dark bowl under each clear cover
    lamp = c["lamp"]
    add("BodyHeadlightCovers", "lens", solid(lamp, .004))
    add("BodyHeadlightBowls", "dark", recess(lamp, .075))
    look, faces, rings = np.array([-.97, .06, .22]), [], []
    for x, d in ((.565, .335), (.720, .385)):
        h = float(lamp.h[np.argmin((lamp.d - d) ** 2 + (lamp.x - x) ** 2)]) - .050
        faces.append(drum((d, x, h), look, .040, .016))
        rings.append(drum((d + .004, x, h), look, .051, .012))
    add("BodyHeadlights", "lamp", mirrored(merge(*faces)))
    add("BodyHeadlightRings", "chrome", mirrored(merge(*rings)))

    # Tail: recessed mesh, four round lamps, lower lamps
    panel = c["tail_panel"]
    add("BodyTailPanel", "dark", recess(panel, .060))
    face = float(np.median(panel.d))
    wires = []
    for s in (-1, 1):
        for k in np.arange(-1.2, 1.2, .030):  # crossing wires, clipped to the opening
            ends = [(k + s * (h - .492), h) for h in np.linspace(.496, .768, 9)]
            run = [(face - .030, x, h) for x, h in ends if abs(x) < .855]
            if len(run) > 1:
                wires.append(tube([run[0], run[-1]], .0016, 4))
    add("BodyTailMesh", "trim", merge(*wires))
    back = np.array([1.0, 0, 0])
    both = lambda x, r, length, d: merge(*[drum((d, s * x, .640), back, r, length) for s in (-1, 1)])
    for tag, s in (("L", -1), ("R", 1)):
        add(f"BodyTailLampOuter{tag}", "amber", drum((face - .045, s * .755, .640), back, .073, .052))
        add(f"BodyTailLampCentre{tag}", "clear", drum((face + .005, s * .755, .640), back, .030, .008))
        add(f"BodyTailLampInner{tag}", "tail", merge(drum((face - .045, s * .565, .640), back, .073, .052), drum((face + .005, s * .565, .640), back, .030, .008)))
    add("BodyBumperLamps", "tail", solid(c["bumper_lamp"], .010))
    add("BodyExhaustOpening", "dark", recess(c["exhaust"], .100))
    add("BodyTailpipes", "steel", merge(oval_pipe(0, 0, .034, 4.26, 4.345), *[oval_pipe(s * .092, .024, .030, 4.26, 4.345) for s in (-1, 1)]))

    # Wing: uprights grow out of the body sides and carry one blade level with the roof
    hs = np.array([.700, .760, .800, .840, .880, .930, .990, 1.050, 1.092, 1.106])
    lead = np.interp(hs, [.70, .80, .84, .88, .93, .99, 1.05, 1.106], [3.80, 3.86, 3.925, 3.975, 4.005, 4.025, 4.038, 4.050])
    trail = np.interp(hs, [.70, .80, 1.106], [4.318, 4.322, 4.318])
    outer = np.interp(hs, [.70, .76, .80, .84, .88, .93, .99, 1.05, 1.092, 1.106], [.952, .951, .944, .928, .908, .882, .850, .818, .796, .782])
    thick = np.interp(hs, [.70, .84, .93, 1.106], [.050, .060, .046, .036])
    for tag, s in (("L", -1), ("R", 1)):
        rows = []
        for h, a, b, x, w in zip(hs, lead, trail, outer, thick):
            t = np.linspace(0, 2 * math.pi, 44, endpoint=False)
            u, v = (np.sign(g) * np.abs(g) ** (2 / 5) for g in (np.cos(t), np.sin(t)))
            rows.append(np.stack([(a + b) / 2 + u * (b - a) / 2, s * (x - w / 2 + v * w / 2), np.full(44, h)], 1))
        add(f"AeroWingUpright{tag}", "paint", capped(rows, merge))
    blade = aerofoil(4.045, 1.094, .275, .034, .020)
    blade[:, 1] += HEIGHT - .004 - blade[:, 1].max()
    add("AeroWingBlade", "paint", capped([[(d, x, h) for d, h in blade] for x in np.linspace(-.772, .772, 9)], merge))

    # Details: catches on the two big body sections, one wiper, wheel housings
    clip = lambda d, x, h, out, tall: plate([(d - .008 * out[1], x - .008 * out[0], h), (d + .008 * out[1], x + .008 * out[0], h), (d + .008 * out[1], x + .008 * out[0], h + tall), (d - .008 * out[1], x - .008 * out[0], h + tall)], .006)
    add("BodyCatches", "trim", mirrored(clip(1.428, .9125, .435, (0, 1), .085)))
    add("BodyWiper", "trim", merge(tube([(1.300, -.10, .822), (1.345, -.30, .850), (1.395, -.50, .862)], .006, 8), tube([(1.318, -.06, .834), (1.395, -.56, .862)], .004, 6)))
    add("BodyWheelHousings", "dark", mirrored(merge(wheel_housing(FRONT_AXLE, HUB_F, ARCH_F, .60, .45, .915), wheel_housing(REAR_AXLE, HUB_R, ARCH_R, .58, .45, .955))))

    # Mirrors: a body-coloured pod on a short arm, flat glass facing back
    for tag, s in (("L", -1), ("R", 1)):
        rows = []
        for d, w, hh in ((1.530, .030, .018), (1.545, .058, .034), (1.580, .078, .047), (1.630, .085, .052), (1.672, .083, .051), (1.678, .079, .047)):
            t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
            u, v = (np.sign(g) * np.abs(g) ** (2 / 3) for g in (np.cos(t), np.sin(t)))
            rows.append(np.stack([np.full(40, d), s * (.920 + u * w), .815 + v * hh], 1))
        add(f"BodyDoor{tag}MirrorColor1", "paint", capped(rows, merge))
        add(f"BodyDoor{tag}MirrorGlass", "chrome", cap(np.array([(1.679, y, .815 + (z - .815) * .9) for _, y, z in rows[-1]]), [1, 0, 0]))
        add(f"BodyDoor{tag}Mirror", "trim", tube([(1.615, s * .845, .752), (1.615, s * .870, .775), (1.615, s * .890, .795)], .015, 12))


build()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "sources", "f40_body.blend"))

if "--render" in sys.argv:
    rubber, rim = material("Tyre", (.012, .012, .012), 0, .8), material("Rim", (.5, .5, .48), .9, .3)
    for s in (-1, 1):
        for cd, r, w, track in ((FRONT_AXLE, HUB_F, .245, .797), (REAR_AXLE, HUB_R, .335, .803)):
            for radius, width, mat in ((r, w, rubber), (.216, w + .004, rim)):
                bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=radius, depth=width, location=(s * track, NOSE_Y - cd, r), rotation=(0, math.pi / 2, 0))
                bpy.context.active_object.data.materials.append(mat)
    review(RENDER_DIR, (
        ("01_front_34", (-4.0, 6.2, 1.75), (0, .10, .48), 52),
        ("02_side", (9.5, 0.0, .95), (0, .03, .52), 62),
        ("03_rear_34", (-3.9, -5.9, 1.75), (0, -.1, .52), 52),
        ("04_rear", (0, -9.5, .95), (0, 0, .55), 90),
        ("05_front", (0, 9.5, .95), (0, 0, .50), 90),
        ("06_top", (-.01, .05, 9.0), (0, .05, 0), 56),
    ), VIEWS)

# The wall between the nose and the cabin: closes the view from the driver's seat.
wall = np.array([(1.41, x, h) for x, h in ((.90, .13), (.90, .56), (.78, .66), (.40, .70), (-.40, .70), (-.78, .66), (-.90, .56), (-.90, .13))])
add("BodyWall", "bulkhead", cap(wall, [-1, 0, 0]))

# ─── The app's part ids ──────────────────────────────────────────────────────────────
LR = {}
for s, word in (("L", "left"), ("R", "right")):
    LR |= {
        f"15-40-{s}-door-{word}": [f"BodyDoor{s}Color1", f"BodyDoor{s}Color2"],
        f"15-2{'2' if s == 'L' else '4'}-{s}-side-windows-{word}": [f"BodyDoor{s}Window", f"BodyQuarterWindow{s}", f"BodyQuarterFrames:{s}", f"BodyDoorWindowFrames:{s}"],
        f"15-60-{s}-headlamp-{word}": [f"{n}:{s}" for n in ("BodyHeadlightCovers", "BodyHeadlightBowls", "BodyHeadlights", "BodyHeadlightRings")],
        f"15-61-{s}-pop-up-headlamp-cover-{word}": [f"BodyPopup{s}"],
        f"15-62-{s}-tail-lamp-{word}": [f"BodyTailLampOuter{s}", f"BodyTailLampCentre{s}"],
        f"15-63-{s}-tail-lamp-{word}-inner": [f"BodyTailLampInner{s}"],
        f"15-80-{s}-side-intake-{word}": [f"BodyIntakeHigh{s}", f"BodyIntakeLow{s}"],
        f"15-64-{s}-exterior-mirror-{word}": [f"BodyDoor{s}MirrorColor1"],
        f"15-64-{s}-mirror-glass-{word}": [f"BodyDoor{s}MirrorGlass"],
        f"15-65-{s}-mirror-stalk-{word}": [f"BodyDoor{s}Mirror"],
        f"15-66-{s}-side-skirt-{word}": [f"BodySills:{s}"],
        f"65-12-{s}-wing-endplate-{s.lower()}": [f"AeroWingUpright{s}"],
    }
publish_parts(os.path.join(ROOT, "blender", "exports", "body-ferrari-f40.raw.glb"), LR | {
    "15-10-C-body-envelope": ["BodyLower", "BodySeals", "BodyLining", "BodyUnderside", "BodyWaistLine", "BodyWaistLineRear", "BodyCutaway", "BodyWall", "BodySlits", "BodyBumperLamps",
                              "BodyExhaustOpening", "BodyTailpipes", "BodyWheelHousings", "BodyCatches", "BodyTailPanel", "BodyTailMesh"],
    "15-14-C-rear-valance": ["BodyRearBumper"],
    "15-12-C-front-grille": ["BodyGrilles"],
    "15-50-C-bonnet": ["BodyFrontClam", "BodyFrontClamUnder", "BodyDucts"],
    "15-52-C-roof-panel": ["BodyRoofPanel"],
    "15-54-C-decklid": ["BodyRearClam", "BodyRearClamUnder"],
    "15-20-C-windscreen": ["BodyWindshield", "BodyWindscreenFrame"],
    "15-26-C-rear-window": ["BodyScreen"],
    "15-76-L-windscreen-wiper-left": ["BodyWiper"],
    "65-10-C-rear-wing": ["AeroWingBlade"],
})
