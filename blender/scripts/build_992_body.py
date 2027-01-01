"""
CarDissect — Porsche 911 GT3 RS (992) exterior body, modelled from published dimensions.

Original geometry: 4,572 x 1,900 mm, 2,457 mm wheelbase, 1,058 mm front overhang (see the vehicle
record). The surface between those dimensions is drawn by eye. It is not Porsche CAD and carries no badges.

Writes blender/exports/body.raw.glb; scripts/blender-build.ts publishes it.
"""

import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body_aero import build_aero  # noqa: E402
from body_cabin import build_cabin  # noqa: E402
from body_mesh import MAT, add, edge_only, halves, inside_out, material, merge, mirrored, plate, recess, review, setup, tube, wheel_housing  # noqa: E402
from body_surface import Patch, carve, ellipse, inset, polygon, skin, solid, split  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BLEND_OUT = os.path.join(ROOT, "blender", "sources", "992_body.blend")
GLB_OUT = os.path.join(ROOT, "blender", "exports", "body.raw.glb")
RENDER_DIR = os.path.join(ROOT, "blender", "renders", "assembly3_body")
for folder in (os.path.dirname(BLEND_OUT), os.path.dirname(GLB_OUT), RENDER_DIR):
    os.makedirs(folder, exist_ok=True)

LENGTH, HALF_WIDTH = 4.572, 0.950
FRONT_AXLE, REAR_AXLE = 1.058, 3.515  # metres behind the nose
AXLE_Y = 1.437  # front axle in car coordinates, as used by systems 40, 50 and 55
HUB_F, HUB_R = 0.335, 0.345
ARCH_F, ARCH_R = 0.378, 0.395
GAP = 0.0016
VIEWS = next((a[8:].split(",") for a in sys.argv if a.startswith("--views=")), None)  # e.g. --views=01,05

# ─── Control net ──────────────────────────────────────────────────────────────────────
# One line per station. d: metres behind the nose. Then (x, h) for 12 rows from the floor's
# centre, round the sill and side, over the wing, to the car's centre line.
# Rows: 0 floor centre, 1 floor edge, 2 sill, 3 widest, 4 upper side, 5 shoulder, 6 wing crest,
#       7 glass base / bonnet edge, 8 side glass, 9 roof rail, 10 roof, 11 centre
STATIONS = [
    (0.000, [(0, .30), (.20, .30), (.36, .31), (.45, .35), (.46, .40), (.43, .44), (.38, .47), (.30, .485), (.24, .49), (.18, .495), (.09, .50), (0, .50)]),
    (0.015, [(0, .16), (.36, .16), (.62, .17), (.72, .26), (.73, .38), (.69, .49), (.60, .54), (.48, .56), (.38, .567), (.28, .572), (.14, .576), (0, .577)]),
    (0.070, [(0, .125), (.44, .125), (.73, .135), (.82, .25), (.825, .40), (.78, .54), (.69, .60), (.55, .61), (.43, .615), (.30, .62), (.15, .624), (0, .625)]),
    (0.220, [(0, .115), (.50, .115), (.82, .125), (.885, .25), (.89, .42), (.85, .61), (.745, .712), (.595, .672), (.46, .650), (.32, .667), (.16, .672), (0, .674)]),
    (0.450, [(0, .11), (.52, .11), (.86, .12), (.918, .26), (.925, .46), (.895, .68), (.785, .800), (.625, .742), (.48, .700), (.33, .700), (.17, .708), (0, .712)]),
    (0.750, [(0, .11), (.52, .11), (.87, .12), (.930, .27), (.940, .50), (.912, .75), (.795, .878), (.64, .812), (.49, .765), (.34, .763), (.17, .772), (0, .776)]),
    (1.058, [(0, .11), (.52, .11), (.87, .12), (.932, .27), (.945, .52), (.918, .785), (.80, .912), (.65, .856), (.50, .817), (.34, .816), (.17, .827), (0, .831)]),
    (1.330, [(0, .11), (.52, .11), (.86, .12), (.915, .27), (.925, .52), (.900, .780), (.80, .900), (.67, .882), (.53, .868), (.36, .872), (.18, .884), (0, .889)]),
    (1.540, [(0, .11), (.52, .11), (.892, .125), (0.88, .27), (0.884, .52), (.885, .775), (.805, .898), (.715, .912), (.660, .922), (.560, .930), (.30, .945), (0, .952)]),
    (1.760, [(0, .11), (.52, .11), (.892, .125), (0.866, .27), (0.872, .52), (.878, .775), (.810, .895), (.730, .925), (.705, .972), (.655, 1.022), (.36, 1.055), (0, 1.066)]),
    (2.000, [(0, .11), (.52, .11), (.892, .125), (0.86, .27), (0.868, .52), (.874, .775), (.812, .893), (.735, .930), (.700, 1.030), (.630, 1.128), (.35, 1.172), (0, 1.185)]),
    (2.220, [(0, .11), (.52, .11), (.892, .125), (0.86, .27), (0.868, .52), (.874, .778), (.812, .895), (.735, .934), (.694, 1.065), (.608, 1.196), (.34, 1.247), (0, 1.262)]),
    (2.450, [(0, .11), (.52, .11), (.892, .125), (0.864, .27), (0.873, .52), (.878, .785), (.815, .902), (.732, .940), (.685, 1.078), (.592, 1.218), (.33, 1.270), (0, 1.284)]),
    (2.720, [(0, .11), (.52, .11), (.892, .125), (0.88, .27), (0.89, .53), (.890, .800), (.824, .916), (.722, .950), (.668, 1.072), (.568, 1.203), (.32, 1.255), (0, 1.269)]),
    (3.000, [(0, .11), (.52, .11), (.892, .125), (0.912, .28), (0.926, .55), (.915, .820), (.838, .938), (.704, .960), (.638, 1.046), (.530, 1.155), (.30, 1.205), (0, 1.219)]),
    (3.260, [(0, .115), (.52, .115), (.885, .135), (.938, .30), (.952, .57), (.930, .838), (.846, .952), (.682, .964), (.598, 1.010), (.486, 1.085), (.28, 1.132), (0, 1.146)]),
    (3.515, [(0, .125), (.52, .125), (.890, .15), (.944, .32), (.957, .59), (.934, .846), (.845, .952), (.664, .952), (.560, .968), (.446, 1.005), (.25, 1.042), (0, 1.054)]),
    (3.800, [(0, .14), (.52, .14), (.885, .17), (.938, .34), (.950, .60), (.924, .838), (.828, .932), (.650, .925), (.530, .924), (.410, .930), (.23, .948), (0, .956)]),
    (4.100, [(0, .17), (.52, .17), (.865, .20), (.918, .37), (.928, .61), (.895, .812), (.792, .893), (.625, .893), (.500, .893), (.370, .894), (.20, .897), (0, .899)]),
    (4.350, [(0, .21), (.52, .21), (.825, .24), (.878, .40), (.885, .62), (.845, .785), (.740, .850), (.590, .860), (.460, .864), (.330, .866), (.17, .868), (0, .869)]),
    (4.500, [(0, .25), (.50, .25), (.765, .28), (.815, .42), (.820, .62), (.780, .755), (.690, .810), (.550, .830), (.420, .838), (.300, .842), (.15, .845), (0, .846)]),
    (4.560, [(0, .30), (.44, .30), (.660, .33), (.700, .45), (.700, .61), (.670, .715), (.600, .760), (.480, .782), (.370, .792), (.260, .797), (.13, .800), (0, .801)]),
    (4.572, [(0, .42), (.30, .42), (.430, .43), (.460, .49), (.460, .58), (.440, .640), (.400, .670), (.320, .688), (.250, .696), (.180, .700), (.09, .702), (0, .703)]),
]


def control_net():
    def closed(station, h):
        # A last station pressed flat closes the skin at the bumper face.
        return (station[0], [(x, h) for x, _ in station[1]])

    net = []
    for d, rows in [closed(STATIONS[0], .405), *STATIONS, closed(STATIONS[-1], .56)]:
        line = []
        for x, h in rows:
            # Bow the nose and tail in plan view: corners sit behind (or ahead of) the centre line.
            nose = 0.30 * (x / 0.95) ** 2.4 * max(0.0, 1 - d / 1.0) ** 1.5
            tail = 0.20 * (x / 0.95) ** 2.4 * max(0.0, 1 - (LENGTH - d) / 0.9) ** 1.5
            line.append((d + nose - tail, x, h))
        net.append(line)
    net = np.array(net)
    return net


def fit_to_dimensions(body):
    """The spline pulls slightly inside its control net; scale back to the published length and width."""
    lo, hi = body.p[:, 0].min(), body.p[:, 0].max()
    body.p[:, 0] = (body.p[:, 0] - lo) * LENGTH / (hi - lo)
    body.p[:, 1] *= HALF_WIDTH / body.p[:, 1].max()
    return body


# ─── Panels ───────────────────────────────────────────────────────────────────────────
def smooth_max(*f):
    return np.maximum.reduce(f)


def cut_panels():
    body = fit_to_dimensions(skin(control_net(), 210, 116))
    out = {}

    def take(name, field, gap=GAP):
        nonlocal body
        out[name], body = carve(body, field, gap)
        return out[name]

    def side(f, x_min):
        return smooth_max(f, x_min - body.x)

    # Floor
    out["underside"], body = split(body, smooth_max(body.h - 0.135 - 0.10 * np.clip((body.d - 3.5), 0, 1), body.n[:, 2] + 0.55))

    # Wheel openings
    for cd, ch, r in ((FRONT_AXLE, HUB_F, ARCH_F), (REAR_AXLE, HUB_R, ARCH_R)):
        f = smooth_max(np.hypot(body.d - cd, np.maximum(body.h - ch, -0.5)) - r, 0.55 - body.x, body.h - 0.80)
        _, body = split(body, f)

    # Glass
    d, x, h, t = body.d, body.x, body.h, body.t
    cowl = 1.555 + 0.16 * (x / 0.70) ** 2.2
    header = 2.225 + 0.02 * (x / 0.6) ** 2
    take("windscreen", smooth_max(cowl - d, d - header, (9.10 - t) * 0.10))
    d, x, t = body.d, body.x, body.t
    take("rear_window", smooth_max(3.000 + 0.10 * (x / 0.5) ** 2 - d, d - (3.735 - 0.10 * (x / 0.45) ** 2.4), (9.28 - t) * 0.10))
    d, h, t = body.d, body.h, body.t
    glass_band = smooth_max((7.32 - t) * 0.075, (t - 8.72) * 0.11)
    rear_sweep = (d - 3.185) + 0.34 * np.clip(t - 7.45, 0, 2) ** 1.35
    front_sweep = 1.655 - d + 0.115 * (t - 7.32)
    take("door_window", smooth_max(glass_band, front_sweep, d - 2.600))
    d, t = body.d, body.t
    glass_band = smooth_max((7.32 - t) * 0.075, (t - 8.72) * 0.11)
    rear_sweep = (d - 3.185) + 0.34 * np.clip(t - 7.45, 0, 2) ** 1.35
    take("quarter_window", smooth_max(glass_band, rear_sweep, 2.622 - d))

    # Lights
    q = np.argmin(np.hypot(body.d - 0.372, body.x - 0.728) + np.where(body.n[:, 2] > 0.1, 0, 9))
    c, nn = body.p[q], body.n[q]
    ax = np.cross(nn, [0, 0, 1.0]); ax /= np.linalg.norm(ax)
    up = np.cross(ax, nn)
    rel = body.p - c
    take("headlight", ellipse(rel @ ax, rel @ up, 0, 0, 0.098, 0.142, angle=-0.10, power=2.2) + np.where(np.linalg.norm(rel, axis=1) < 0.25, 0, 1))
    take("taillight", smooth_max(np.abs(body.h - 0.765 - 0.010 * (body.x / 0.8) ** 2) - 0.0135, 4.20 - body.d, body.x - 0.845))

    # Doors
    take("door", side(polygon(body.d, body.h, [(1.475, .235), (2.560, .235), (2.700, .60), (2.655, .935), (2.62, 1.30), (1.50, 1.30), (1.470, .80)], 0.055), 0.5)
         + np.where(body.t > 7.30, 1, 0))

    # Bonnet and its two air outlets
    edge = polygon(body.d, body.x, [(0.400, -0.9), (0.420, .40), (0.55, .555), (1.05, .625), (1.47, .675), (1.535, .50), (1.505, -0.9)], 0.04)
    bonnet = take("bonnet", edge + np.where(body.n[:, 2] > 0.3, 0, 1))
    hole = polygon(bonnet.d, bonnet.x, [(0.800, .090), (0.800, .330), (1.120, .470), (1.215, .440), (1.215, .120)], 0.045)
    out["bonnet_vent"], out["bonnet"] = split(bonnet, hole)

    # Louvred vents over the front wheels
    take("wing_vent", polygon(body.d, body.x, [(0.890, .715), (0.890, .850), (1.265, .850), (1.265, .735)], 0.022) + np.where(body.h > 0.8, 0, 1), 0.0)
    # Outlet behind the front wheel and intake ahead of the rear wheel
    take("side_outlet", side(polygon(body.d, body.h, [(1.438, .22), (1.468, .22), (1.462, .72), (1.400, .70), (1.455, .50)], 0.004), 0.5), 0.0)
    take("side_intake", side(polygon(body.d, body.h, [(2.895, .635), (2.990, .660), (3.060, .860), (2.960, .850)], 0.02), 0.5), 0.0)

    # Front bumper openings
    front = smooth_max(body.d - 0.60, (body.n[:, 0] + 0.06) * 0.3)
    take("grille_centre", smooth_max(polygon(body.x, body.h, [(-0.9, .190), (.385, .190), (.345, .385), (-0.9, .405)], 0.022), front), 0.0)
    front = smooth_max(body.d - 0.70, (body.n[:, 0] + 0.06) * 0.3)
    take("grille_side", smooth_max(polygon(body.x, body.h, [(.450, .190), (.790, .205), (.800, .400), (.415, .385)], 0.022), front), 0.0)

    # Engine lid, roof, bumpers and the remaining wings
    take("engine_lid", smooth_max(3.775 - 0.10 * (body.x / 0.45) ** 2.4 - body.d, body.d - 4.300, body.x - (0.500 - 0.02 * (body.d - 3.8))) + np.where(body.n[:, 2] > 0.3, 0, 1))
    lid = out["engine_lid"]
    out["lid_grille"], out["engine_lid"] = split(lid, polygon(lid.d, lid.x, [(3.850, -0.9), (3.850, .395), (4.100, .385), (4.100, -0.9)], 0.03))
    take("roof", smooth_max(2.245 + 0.02 * (body.x / 0.6) ** 2 - body.d, body.d - 2.98 - 0.10 * (body.x / 0.5) ** 2, (9.22 - body.t) * 0.10))
    take("tail_outlet", smooth_max(ellipse(body.x, body.h, 0, .345, .142, .064, power=3.2), 4.40 - body.d), 0.0)
    # Number plate recess, and the upright slots at the corners that let air out from behind the rear wheels
    take("tail_plate", smooth_max(polygon(body.x, body.h, [(-.9, .540), (.285, .540), (.300, .665), (-.9, .665)], 0.012), 4.35 - body.d), 0.0)
    take("tail_slot", smooth_max(polygon(body.x, body.h, [(.690, .480), (.742, .480), (.790, .668), (.742, .668)], 0.008), 4.0 - body.d), 0.0)
    take("valance", smooth_max(4.10 - body.d, body.h - (0.462 + 0.045 * (body.x / 0.8) ** 2)))
    take("rear_bumper", smooth_max(3.985 - 0.05 * (body.h - 0.5) - body.d, body.h - 0.742))
    take("front_bumper", smooth_max(body.d - (0.66 + 0.06 * (body.h - 0.5)), body.h - (0.640 + 0.10 * np.clip(body.d - 0.35, 0, 1))))
    # What is left: cant rails and pillars, sills, front wings and rear quarters
    take("rails", smooth_max((7.30 - body.t) * 0.08, 1.50 - body.d, body.d - 3.40), 0.0)
    take("sill", smooth_max(body.h - 0.233, 1.44 - body.d, body.d - 3.14), 0.0)
    out["wing_front"], out["quarter"] = split(body, body.d - 2.0)
    return out


setup(AXLE_Y + FRONT_AXLE)
MAT.update({
    "paint": material("BodyPaint", (0.235, 0.012, 0.010), 0.25, 0.30, 1.0),
    "carbon": material("BodyCarbon", (0.022, 0.022, 0.024), 0.1, 0.42, 0.5),
    "glass": material("BodyGlass", (0.012, 0.014, 0.016), 0.0, 0.03, 1.0, 0.72),
    "dark": material("BodyDark", (0.006, 0.006, 0.007), 0.0, 0.85),
    "trim": material("BodyTrim", (0.018, 0.018, 0.019), 0.1, 0.55),
    "lens": material("BodyLens", (0.55, 0.58, 0.62), 0.0, 0.02, 1.0, 0.16),
    "lamp": material("BodyLampWhite", (0.95, 0.97, 1.0), 0.0, 0.2, 0.0, 1.0, 4.0),
    "tail": material("BodyLampRed", (0.42, 0.004, 0.004), 0.0, 0.25, 0.5, 1.0, 0.7),
    "suede": material("InteriorSuede", (0.014, 0.014, 0.0145), 0.0, 0.95, sheen=0.15),
    "leather": material("InteriorLeather", (0.020, 0.0195, 0.019), 0.0, 0.55, sheen=0.3),
    "carpet": material("InteriorCarpet", (0.012, 0.012, 0.012), 0.0, 1.0),
    "metal": material("InteriorMetal", (0.16, 0.157, 0.152), 0.9, 0.34),
    "gloss": material("InteriorGloss", (0.004, 0.004, 0.005), 0.0, 0.06, 0.6),
    "glow": material("InteriorGlow", (0.90, 0.86, 0.78), 0.0, 0.5, 0.0, 1.0, 1.1),
    "web": material("InteriorWebbing", (0.050, 0.049, 0.047), 0.0, 0.9, sheen=0.2),
    "cage": material("InteriorCage", (0.055, 0.054, 0.052), 0.2, 0.42),
    "alloy": material("BodyAlloy", (0.070, 0.069, 0.067), 0.85, 0.38),
    "titanium": material("BodyTitanium", (0.38, 0.36, 0.33), 0.95, 0.28),
    "plate": material("BodyPlate", (0.60, 0.585, 0.54), 0.0, 0.45),
    "chrome": material("BodyReflector", (0.62, 0.63, 0.65), 0.95, 0.16),
})


def build():
    c = cut_panels()
    paint = 0.016
    seals = []

    def shell(key):
        """Painted outer face; the folded edge becomes a dark seal, so no paint shows inside the cabin."""
        seals.append(edge_only(c[key], paint))
        return solid(c[key], 0)

    add("BodyHood", "paint", solid(c["bonnet"], 0))
    add("BodyRoofPanel", "paint", shell("roof"))
    add("BodyFrontBumper", "paint", shell("front_bumper"))
    add("BodyRearPanelsColor1", "paint", shell("rear_bumper"))
    add("BodyEngineLid", "paint", solid(c["engine_lid"], 0))
    add("BodyPillars", "paint", shell("rails"))
    for tag, geo in zip("LR", halves(c["sill"], paint)):
        add(f"BodySill{tag}", "paint", geo)
    for name, key in (("BodyWingFront", "wing_front"), ("BodyQuarterRear", "quarter")):
        seals.append(edge_only(c[key], paint))
        left, right = halves(c[key], 0)
        add(name + "L", "paint", left)
        add(name + "R", "paint", right)
    add("BodySeals", "dark", merge(*seals))
    add("BodyValance", "carbon", solid(c["valance"], paint))
    add("BodyUnderside", "carbon", solid(c["underside"], 0))

    for name, key, mat, depth in (("Color1", "door", "paint", 0), ("Window", "door_window", "glass", 0.004)):
        left, right = halves(c[key], depth)
        add(f"BodyDoorL{name}", mat, left)
        add(f"BodyDoorR{name}", mat, right)
    add("BodyWindshield", "glass", solid(c["windscreen"], 0.005))
    add("BodyRearwindow", "glass", solid(c["rear_window"], 0.005))
    for tag, geo in zip("LR", halves(c["quarter_window"], 0.004)):
        add(f"BodyQuarterWindow{tag}", "glass", geo)

    # Dark lining just under the skin: panel gaps read as shadow lines, and the cabin has walls.
    def lining(*keys):
        return merge(*[g for k in keys for g in (solid(inset(c[k], 0.017), 0), inside_out(solid(inset(c[k], 0.0175), 0)))])

    add("BodyLining", "dark", lining("roof", "front_bumper", "rear_bumper", "wing_front", "quarter", "rails", "sill"))
    add("BodyHoodUnder", "dark", merge(lining("bonnet"), edge_only(c["bonnet"], paint)))
    add("BodyEngineLidUnder", "dark", merge(lining("engine_lid"), edge_only(c["engine_lid"], paint)))
    left, right = halves(inset(c["door"], 0.017), 0)
    p, n, t = solid(c["door"], paint, mirror=False)
    rim_r = (p, n, t[(t >= len(c["door"].p)).all(1)])
    rim_l = (p * [1, -1, 1], n * [1, -1, 1], rim_r[2][:, ::-1])
    add("BodyDoorLColor2", "dark", merge(left, inside_out(left), rim_l))
    add("BodyDoorRColor2", "dark", merge(right, inside_out(right), rim_r))

    # Openings
    add("BodyHoodTopgrill", "dark", recess(c["bonnet_vent"], 0.075))
    add("BodyVents", "dark", merge(recess(c["wing_vent"], 0.06), recess(c["side_outlet"], 0.05), recess(c["side_intake"], 0.07), recess(c["tail_outlet"], 0.10), recess(c["tail_plate"], 0.028), recess(c["tail_slot"], 0.06)))
    add("BodyGrilles", "dark", merge(recess(c["grille_centre"], 0.09), recess(c["grille_side"], 0.09)))

    def on_skin(patch, d, x, drop=0.0):
        """Point on the panel above (d, x), lowered by drop."""
        near = np.argsort((patch.d - d) ** 2 + (patch.x - x) ** 2)[:3]
        w = 1 / (1e-5 + np.hypot(patch.d[near] - d, patch.x[near] - x))
        return (d, x, float(patch.h[near] @ w / w.sum()) - drop)

    slats = []
    for d in np.arange(0.900, 1.240, 0.052):  # wing louvres: flush front edge, dropped rear edge
        slats.append(plate([on_skin(c["wing_vent"], d, .735, .001), on_skin(c["wing_vent"], d, .842, .001),
                            on_skin(c["wing_vent"], d + .044, .842, .022), on_skin(c["wing_vent"], d + .044, .735, .022)], 0.003))
    for i in range(4):  # bonnet outlet vanes
        d = 0.86 + i * 0.085
        o = .125 * i / 3
        slats.append(plate([on_skin(c["bonnet_vent"], d, .100, .004), on_skin(c["bonnet_vent"], d, .335 + o, .004),
                            on_skin(c["bonnet_vent"], d + .050, .345 + o, .034), on_skin(c["bonnet_vent"], d + .050, .100, .034)], 0.003))
    add("BodyLouvres", "trim", mirrored(merge(*slats)))
    lid = c["lid_grille"]
    add("BodyLidGrille", "dark", recess(lid, 0.05))
    fins = [plate([on_skin(lid, d, .01, .002), on_skin(lid, d, .375, .002), on_skin(lid, d + .020, .375, .016), on_skin(lid, d + .020, .01, .016)], 0.003)
            for d in np.arange(3.865, 4.085, 0.030)]
    add("BodyLidFins", "carbon", mirrored(merge(*fins)))
    bars = []
    for h in (.235, .29, .345):
        xs = np.linspace(-.37, .37, 17)
        bars.append(tube([(0.045 + 0.30 * (abs(x) / .95) ** 2.4, x, h) for x in xs], 0.0045, 8))
        for s in (-1, 1):
            xs = np.linspace(.44, .80, 11)
            bars.append(tube([(0.055 + 0.30 * (x / .95) ** 2.4 + .05 * max(0, x - .6), s * x, h) for x in xs], 0.0045, 8))
    add("BodyGrilleBars", "trim", merge(*bars))

    # Headlights: clear cover, dark bowl, four light points and a reflector ring
    lamp = c["headlight"]
    add("BodyHeadlightCovers", "lens", solid(lamp, 0.004))
    add("BodyHeadlightBowls", "dark", recess(lamp, 0.060))
    centre, normal = lamp.p.mean(0), lamp.n.mean(0)
    normal /= np.linalg.norm(normal)
    look = np.array([-0.93, 0.10, 0.35])
    look /= np.linalg.norm(look)
    u = np.cross(look, [0, 0, 1.0]); u /= np.linalg.norm(u)
    v = np.cross(u, look)
    points, rings = [], []
    hub = centre - normal * 0.030
    for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        q = hub + u * a * 0.036 + v * b * 0.030
        points.append(tube([q, q + look * 0.010], 0.0125, 20))
        disc = Patch(np.array([q + look * 0.010] + [q + look * 0.010 + (u * math.cos(k * math.pi / 10) + v * math.sin(k * math.pi / 10)) * 0.0125 for k in range(20)]),
                     np.repeat(look[None], 21, 0), np.zeros((21, 2)), np.array([[0, k + 1, (k + 1) % 20 + 1] for k in range(20)]))
        points.append((disc.p, disc.n, disc.tri))
        rings.append(tube([q + look * 0.011 + (u * math.cos(k * math.pi / 14) + v * math.sin(k * math.pi / 14)) * 0.019 for k in range(28)], 0.0028, 8, closed=True))
    add("BodyHeadlights", "lamp", mirrored(merge(*points)))
    add("BodyHeadlightRings", "chrome", mirrored(merge(*rings)))
    back = float(c["tail_plate"].p[:, 0].max()) - .008
    add("BodyNumberPlate", "plate", plate([(back, -.260, .548), (back, .260, .548), (back - .012, .260, .658), (back - .012, -.260, .658)], 0.003))
    add("BodyTaillights", "tail", solid(c["taillight"], 0.010))

    # Wheel housings
    wells = [wheel_housing(FRONT_AXLE, HUB_F, ARCH_F, .56, .50), wheel_housing(REAR_AXLE, HUB_R, ARCH_R, .56, .32)]
    add("BodyWheelHousings", "dark", mirrored(merge(*wells)))
    build_aero(add, merge, tube, c)
    build_cabin(add, merge, tube, plate, c["door"])


build()

# Mirrors: a faired housing on a slim arm
for tag, s in (("L", -1), ("R", 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1)
    o = bpy.context.active_object
    o.name = f"BodyDoor{tag}MirrorColor1"
    o.data.name = o.name
    for vert in o.data.vertices:
        x, y, z = (math.copysign(abs(c) ** 0.72, c) for c in vert.co)
        back = max(0.0, -y)
        vert.co = (s * (0.938 + x * 0.096), AXLE_Y + FRONT_AXLE - 1.800 + y * (0.070 if y > 0 else 0.040), 1.000 + z * 0.062 * (1 - 0.12 * x) + 0.006 * back)
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.materials.append(MAT["paint"])
    if s < 0:
        o.data.flip_normals()
    add(f"BodyDoor{tag}Mirror", "trim", merge(
        tube([(1.80, s * .735, .945), (1.795, s * .80, .962), (1.80, s * .875, .985)], 0.012, 12)))

bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(filepath=GLB_OUT, export_format="GLB", export_yup=True, export_apply=True, export_normals=True)
print(f"[BODY] {sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')} faces")

# ─── Review renders, with the real wheels in place ────────────────────────────────────
if "--render" in sys.argv:
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "blender", "exports", "55.raw.glb"))
    review(RENDER_DIR, (
        ("01_front_34", (-4.6, 5.9, 1.55), (0, 0.25, 0.52), 54),
        ("02_side", (-9.5, 0.2, 0.95), (0, 0.2, 0.60), 58),
        ("03_rear_34", (-4.4, -5.6, 1.75), (0, 0.1, 0.55), 54),
        ("04_front", (0, 9.5, 1.0), (0, 0, 0.58), 80),
        ("05_cabin", (-0.375, -0.10, 1.03), (-0.20, 0.62, 0.84), 20),
        ("06_cabin_over", (-1.5, -0.9, 1.9), (0, 0.15, 0.6), 30),
    ), VIEWS, lambda view, o: view.startswith("06") and o.name.startswith(("Body", "Aero")) and o.name not in ("BodyUnderside", "BodySillL", "BodySillR"))
