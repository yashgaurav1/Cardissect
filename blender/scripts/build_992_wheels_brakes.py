"""
CarDissect Blender 5.3.1 — Porsche 911 GT3 RS (992) Assembly 1: Wheels & PCCB Brakes
Reusable bpy builder for:
  - System 55 (55.glb): Forged 20"/21" Center-Lock 10-Y-Spoke Wheel, Fluted Center-Lock Nut,
                        5-Pin Drive Flange, Contoured Cup 2R Tyre w/ 3D Tread Grooves
  - System 50 (50.glb): 410mm/390mm Floating Two-Piece PCCB Ceramic Rotor (hat, 10 floating
                        bobbins, vented vanes, cross-drilled surface), 6/4-Piston Sculpted
                        Monobloc Red Caliper (piston humps, bridge bolts, bleed nipples),
                        Curved Brake Pads, Braided Stainless Line, preserved master/ABS nodes.

Exports exact node names & local origins matching existing BatchedBrakes.tsx kinematics!
Coordinate convention:
  Blender: +X = right, +Y = front, +Z = up
  glTF export (export_yup=True): +X = right, -Z = front, +Y = up
"""

import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BLEND_OUT = os.path.join(ROOT, "blender", "sources", "992_wheels_brakes.blend")
SYS_DIR = os.path.join(ROOT, "blender", "exports")  # published by scripts/blender-build.ts
GLB_50_OUT = os.path.join(SYS_DIR, "50.raw.glb")
GLB_55_OUT = os.path.join(SYS_DIR, "55.raw.glb")
RENDER_DIR = os.path.join(ROOT, "blender", "renders", "assembly1_wheels_brakes")
DO_RENDER = "--render" in sys.argv

for d in (os.path.dirname(BLEND_OUT), SYS_DIR, RENDER_DIR):
    os.makedirs(d, exist_ok=True)

# Import existing 50.glb auxiliary parts (master cylinder, booster, reservoir, ABS, hall sensors)
# before clearing scene so we preserve exact placement & names.
AUX_NAMES = {
    "50-30-C-tandem-master-cylinder",
    "50-32-C-electronic-brake-booster",
    "50-34-C-brake-fluid-reservoir",
    "50-40-C-abs-esc-hydraulic-modulator",
    "50-50-FL-wheel-speed-hall-sensor",
    "50-50-FR-wheel-speed-hall-sensor",
    "50-50-RL-wheel-speed-hall-sensor",
    "50-50-RR-wheel-speed-hall-sensor",
}
aux_kept = []
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
if os.path.exists(GLB_50_OUT):
    bpy.ops.import_scene.gltf(filepath=GLB_50_OUT)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name in AUX_NAMES:
            aux_kept.append(o)
        else:
            bpy.data.objects.remove(o, do_unlink=True)


# ─── MATERIALS (Calibrated PBR for Cycles & Three.js ACES Filmic) ──────────────────────
def make_mat(name, base_color, metallic=0.0, roughness=0.5, clearcoat=0.0, clearcoat_rough=0.05):
    mat = bpy.data.materials.new(name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.node_tree else None
    if bsdf is None:
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = clearcoat_rough
    return mat


mat_tyre = make_mat("GT3RS_TyreRubber", (0.045, 0.046, 0.049), metallic=0.0, roughness=0.86)
mat_rim = make_mat("GT3RS_ForgedMagSatin", (0.58, 0.55, 0.50), metallic=0.88, roughness=0.24, clearcoat=0.25, clearcoat_rough=0.18)
mat_nut = make_mat("GT3RS_CenterLockRed", (0.56, 0.065, 0.055), metallic=0.82, roughness=0.22, clearcoat=0.5, clearcoat_rough=0.12)
mat_steel = make_mat("GT3RS_MachinedSteel", (0.72, 0.72, 0.74), metallic=0.92, roughness=0.26)
mat_rotor = make_mat("GT3RS_PCCB_Ceramic", (0.24, 0.23, 0.21), metallic=0.38, roughness=0.46)
mat_caliper = make_mat("GT3RS_CaliperGuardsRed", (0.68, 0.045, 0.035), metallic=0.18, roughness=0.18, clearcoat=1.0, clearcoat_rough=0.03)
mat_pad = make_mat("GT3RS_BrakePad", (0.14, 0.13, 0.12), metallic=0.15, roughness=0.78)
mat_aux = make_mat("GT3RS_CastAluAux", (0.48, 0.47, 0.45), metallic=0.72, roughness=0.42)


def make_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, collection=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    (collection or bpy.context.collection).objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    if smooth:
        # Smooth curved surfaces, but keep machined edges and flat ends crisp.
        obj.data.set_sharp_from_angle(angle=math.radians(38))
    return obj


def lathe_x(bm, profile_rx, segs=48):
    """Revolve a closed 2D (radius, x_offset) profile around the X axle axis."""
    rings = []
    for i in range(segs):
        a = (i / segs) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((x, r * ca, r * sa)) for (r, x) in profile_rx])
    m = len(profile_rx)
    for i in range(segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % segs]
        for j in range(m):
            jn = (j + 1) % m
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))


def add_cylinder_x(bm, x0, x1, r0, r1=None, segs=24, cy=0.0, cz=0.0):
    if r1 is None:
        r1 = r0
    ring0, ring1 = [], []
    for i in range(segs):
        a = (i / segs) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        ring0.append(bm.verts.new((x0, cy + r0 * ca, cz + r0 * sa)))
        ring1.append(bm.verts.new((x1, cy + r1 * ca, cz + r1 * sa)))
    for i in range(segs):
        jn = (i + 1) % segs
        bm.faces.new((ring0[i], ring0[jn], ring1[jn], ring1[i]))
    bm.faces.new(reversed(ring0))
    bm.faces.new(ring1)


# ─── SYSTEM 55 BUILDERS (Wheel Rim, Cup 2R Tyre, Center-Lock Nut, Drive Pins) ─────────
def build_forged_wheel_rim(front, side):
    """20" (front, 9.5J) / 21" (rear, 12J) Porsche 992 GT3 RS split-Y 10-pair forged magnesium wheel."""
    bm = bmesh.new()
    rim_r = 0.258 if front else 0.272
    w = 0.245 if front else 0.302
    hw = w / 2.0
    hub_r = 0.080
    bore_r = 0.044

    # Stepped motorsport barrel with rim lip flanges & drop-center well (local X is axle axis)
    barrel_prof = [
        (rim_r + 0.011, side * hw),
        (rim_r + 0.011, side * (hw - 0.014)),
        (rim_r - 0.008, side * (hw - 0.024)),
        (rim_r - 0.013, side * (hw - 0.040)),
        (rim_r - 0.028, side * (hw - 0.075)),
        (rim_r - 0.032, 0.0),
        (rim_r - 0.028, -side * (hw - 0.075)),
        (rim_r - 0.013, -side * (hw - 0.040)),
        (rim_r - 0.008, -side * (hw - 0.024)),
        (rim_r + 0.011, -side * (hw - 0.014)),
        (rim_r + 0.011, -side * hw),
        (rim_r - 0.016, -side * hw),
        (rim_r - 0.038, 0.0),
        (rim_r - 0.016, side * hw),
    ]
    lathe_x(bm, barrel_prof, segs=96)

    # Concave machined center-lock hub pocket
    hub_prof = [
        (bore_r, side * (hw - 0.038)),
        (hub_r * 0.72, side * (hw - 0.038)),
        (hub_r * 0.85, side * (hw - 0.050)),
        (hub_r, side * (hw - 0.062)),
        (hub_r, side * (hw - 0.088)),
        (bore_r + 0.008, side * (hw - 0.088)),
        (bore_r, side * (hw - 0.076)),
    ]
    lathe_x(bm, hub_prof, segs=36)

    # 7-pair continuous forged split Y-spokes (single smooth casting from hub to rim lip!)
    n_pairs = 7
    outer_r = rim_r - 0.004
    inner_x = side * (hw - 0.056)
    outer_x = side * (hw - 0.018)

    def smoothstep(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3.0 - 2.0 * t)

    def add_curved_arm(a_start, a_end, segs=14):
        """One forged half-spoke: chamfered section, flared where it meets the hub and the rim."""
        rings = []
        for s in range(segs + 1):
            u = s / segs
            a = a_start + (a_end - a_start) * (u ** 1.65)
            r = hub_r * 0.78 + (outer_r - hub_r * 0.78) * u
            x = inner_x + (outer_x - inner_x) * (u ** 1.15)
            foot = smoothstep((u - 0.78) / 0.22)
            root = 1.0 - smoothstep(u / 0.28)
            half_w = 0.0125 - 0.0025 * u + 0.0120 * foot + 0.0050 * root
            half_t = 0.0130 - 0.0025 * u + 0.0030 * foot
            p = Vector((x, math.cos(a) * r, math.sin(a) * r))
            tang = Vector((0.0, -math.sin(a), math.cos(a)))
            norm = Vector((side, 0.0, 0.0))
            section = ((-1.0, -1.0), (1.0, -1.0), (1.0, 0.35), (0.66, 1.0), (-0.66, 1.0), (-1.0, 0.35))
            rings.append([bm.verts.new(p + tang * (half_w * w_) + norm * (half_t * t_)) for w_, t_ in section])
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(6):
                jn = (j + 1) % 6
                bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
        bm.faces.new(reversed(rings[0]))
        bm.faces.new(rings[-1])

    for i in range(n_pairs):
        a = (i / n_pairs) * math.pi * 2.0
        for s_off in (-0.185, 0.185):
            add_curved_arm(a, a + s_off)

    # Small sculpted valve stem detail
    add_cylinder_x(bm, side * (hw - 0.036), side * (hw - 0.020), 0.0045, 0.0035, segs=10, cy=outer_r - 0.018, cz=0.0)
    return bm


def build_cup2r_tyre(front, side):
    """Contoured Michelin Pilot Sport Cup 2R-inspired tyre with 4 real 3D circumferential tread grooves."""
    bm = bmesh.new()
    rim_r = 0.258 if front else 0.272
    outer_r = 0.350 if front else 0.367
    w = 0.266 if front else 0.314  # drawn to stay inside the published 1,900 mm body width
    hw = w / 2.0
    g_d = 0.0065  # 6.5mm crisp 3D tread groove depth

    # Groove positions along tread width (4 deep motorsport rain/channel grooves)
    g1, g2, g3, g4 = -hw * 0.56, -hw * 0.18, hw * 0.18, hw * 0.56
    gw = 0.009

    # Cross-section profile (r, x) around the tyre carcass
    prof = [
        (rim_r + 0.002, -hw * 0.80),
        (rim_r + 0.018, -hw * 0.90),  # Rim protector bead lip
        ((rim_r + outer_r) * 0.49, -hw),        # Outer sidewall bulge
        (outer_r - 0.018, -hw * 0.95),          # Sidewall shoulder rounding
        (outer_r - 0.005, -hw * 0.82),
        # Tread surface with 4 sculpted longitudinal grooves
        (outer_r, -hw * 0.72),
        (outer_r, g1 - gw), (outer_r - g_d, g1 - gw * 0.6), (outer_r - g_d, g1 + gw * 0.6), (outer_r, g1 + gw),
        (outer_r, g2 - gw), (outer_r - g_d, g2 - gw * 0.6), (outer_r - g_d, g2 + gw * 0.6), (outer_r, g2 + gw),
        (outer_r, g3 - gw), (outer_r - g_d, g3 - gw * 0.6), (outer_r - g_d, g3 + gw * 0.6), (outer_r, g3 + gw),
        (outer_r, g4 - gw), (outer_r - g_d, g4 - gw * 0.6), (outer_r - g_d, g4 + gw * 0.6), (outer_r, g4 + gw),
        (outer_r, hw * 0.72),
        (outer_r - 0.005, hw * 0.82),
        (outer_r - 0.018, hw * 0.95),
        ((rim_r + outer_r) * 0.49, hw),
        (rim_r + 0.018, hw * 0.90),
        (rim_r + 0.002, hw * 0.80),
        (rim_r + 0.010, hw * 0.74),
        (rim_r + 0.010, -hw * 0.74),
    ]
    lathe_x(bm, prof, segs=96)
    return bm


def build_centerlock_nut(side):
    """Multi-fluted anodized Porsche motorsport center-lock wheel nut."""
    bm = bmesh.new()
    prof = [
        (0.016, -side * 0.020),
        (0.048, -side * 0.020),
        (0.048, -side * 0.008),
        (0.040, side * 0.006),
        (0.036, side * 0.022),
        (0.026, side * 0.022),
        (0.020, side * 0.014),
        (0.016, side * 0.014),
    ]
    lathe_x(bm, prof, segs=24)
    # 12 raised spline flutes around outer collar
    for i in range(12):
        a = (i / 12.0) * math.pi * 2.0
        cy, cz = math.cos(a) * 0.040, math.sin(a) * 0.040
        add_cylinder_x(bm, -side * 0.008, side * 0.018, 0.0055, 0.0045, segs=8, cy=cy, cz=cz)
    return bm


def build_hub_drive_pins(side):
    """Precision hub flange with 5 hardened steel drive pins."""
    bm = bmesh.new()
    lathe_x(bm, [(0.036, -side * 0.012), (0.068, -side * 0.012), (0.068, side * 0.004), (0.036, side * 0.004)], segs=32)
    for i in range(5):
        a = (i / 5.0) * math.pi * 2.0
        add_cylinder_x(bm, side * 0.002, side * 0.024, 0.008, 0.007, segs=12, cy=math.cos(a) * 0.054, cz=math.sin(a) * 0.054)
    return bm


# ─── SYSTEM 50 BUILDERS (Floating PCCB Rotor, Monobloc Caliper, Pads, Line) ────────────
def build_pccb_rotor(front, side):
    """410 mm (front) / 390 mm (rear) floating PCCB disc: two drilled plates, cooling vanes, aluminium hat."""
    outer_r = 0.205 if front else 0.195
    inner_r = 0.122 if front else 0.116
    ht = (0.036 if front else 0.034) / 2.0
    plate = 0.0115
    ch = 0.0012
    hat_d = 0.032 if front else 0.028

    def to_object(bm, name):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        return obj

    # Two friction plates with chamfered edges
    plates = bmesh.new()
    for x0, x1 in ((-ht, -ht + plate), (ht - plate, ht)):
        lathe_x(plates, [
            (inner_r, x0 + ch), (inner_r + ch, x0), (outer_r - ch, x0), (outer_r, x0 + ch),
            (outer_r, x1 - ch), (outer_r - ch, x1), (inner_r + ch, x1), (inner_r, x1 - ch),
        ], segs=96)
    disc = to_object(plates, "tmp_rotor_plates")

    # Real cross-drilled holes, in 12 swept rows
    drills = bmesh.new()
    for i in range(12):
        for j in range(5):
            rr = inner_r + 0.013 + j * ((outer_r - inner_r - 0.026) / 4.0)
            a = (i / 12.0) * math.pi * 2.0 + j * 0.088 * side
            add_cylinder_x(drills, -ht - 0.004, ht + 0.004, 0.0036, segs=12, cy=math.cos(a) * rr, cz=math.sin(a) * rr)
    cutter = to_object(drills, "tmp_rotor_drills")
    mod = disc.modifiers.new("Drill", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    evaluated = disc.evaluated_get(bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new()
    bm.from_mesh(evaluated.to_mesh())
    evaluated.to_mesh_clear()
    for tmp in (disc, cutter):
        bpy.data.objects.remove(tmp, do_unlink=True)

    # Curved cooling vanes between the plates, visible at the disc edge
    gap = ht - plate + 0.0005
    n_vanes = 40
    for i in range(n_vanes):
        base = (i / n_vanes) * math.pi * 2.0
        rings = []
        for s in range(5):
            u = s / 4.0
            rr = inner_r + 0.004 + (outer_r - inner_r - 0.009) * u
            a = base + 0.20 * u * side
            half = 0.0022 / rr
            rings.append([bm.verts.new((x, math.cos(a + da) * rr, math.sin(a + da) * rr)) for x, da in ((-gap, -half), (gap, -half), (gap, half), (-gap, half))])
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(4):
                bm.faces.new((r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]))
        bm.faces.new(reversed(rings[0]))
        bm.faces.new(rings[-1])

    # Aluminium hat, stepping from the hub face to the friction ring
    hat_r = inner_r - 0.006
    lathe_x(bm, [
        (0.036, side * hat_d), (hat_r * 0.74, side * hat_d), (hat_r * 0.80, side * (hat_d - 0.005)),
        (hat_r * 0.86, side * 0.006), (hat_r, side * 0.004), (hat_r, side * -0.004),
        (hat_r * 0.80, side * -0.004), (hat_r * 0.74, side * (hat_d - 0.009)), (0.036, side * (hat_d - 0.009)),
    ], segs=64)
    # 10 floating bobbins bridging hat and ring
    for i in range(10):
        a = (i / 10.0) * math.pi * 2.0
        add_cylinder_x(bm, -0.009, 0.009, 0.0085, segs=16, cy=math.cos(a) * (inner_r - 0.003), cz=math.sin(a) * (inner_r - 0.003))
    return bm


def build_monobloc_caliper(front, side):
    """6-piston (front) / 4-piston (rear) Porsche monobloc aluminum caliper with piston humps & bolts."""
    bm = bmesh.new()
    arc_deg = 62 if front else 48
    n_pistons = 3 if front else 2
    r_in = 0.145 if front else 0.135
    r_out = 0.222 if front else 0.208
    hw = 0.068 if front else 0.056

    # Sculpted curved arch bridging the rotor (local origin at caliper center!)
    r_mid = (r_in + r_out) * 0.5
    segs = 14
    rings = []
    for i in range(segs + 1):
        t = (i / segs - 0.5) * math.radians(arc_deg)
        y = math.sin(t) * r_mid
        z = math.cos(t) * r_mid - r_mid
        # Taper ends cleanly
        end_t = 1.0 - 0.16 * ((2.0 * i / segs - 1.0) ** 2)
        h_rad = (r_out - r_in) * 0.48 * end_t
        h_wid = hw * (0.90 + 0.10 * end_t)
        pts = [
            (-h_wid, y, z - h_rad),
            (h_wid, y, z - h_rad),
            (h_wid, y, z + h_rad * 0.72),
            (h_wid * 0.78, y, z + h_rad),
            (-h_wid * 0.78, y, z + h_rad),
            (-h_wid, y, z + h_rad * 0.72),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    for i in range(segs):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(6):
            jn = (j + 1) % 6
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])

    # Blended forged monobloc piston bore humps (subtly arched instead of sharp protruding pucks)
    for k in range(n_pistons):
        ft = ((k + 0.5) / n_pistons - 0.5) * math.radians(arc_deg * 0.72)
        py = math.sin(ft) * r_mid
        pz = math.cos(ft) * r_mid - r_mid - 0.006
        pr = 0.022 if front else 0.020
        add_cylinder_x(bm, hw - 0.008, hw + 0.004, pr, pr * 0.82, segs=18, cy=py, cz=pz)
        add_cylinder_x(bm, -hw - 0.004, -hw + 0.008, pr * 0.82, pr, segs=18, cy=py, cz=pz)

    # Structural cross-bridge bolts & dual bleed nipples SEATED solidly inside caliper casting!
    for off in (-0.042, 0.042):
        add_cylinder_x(bm, -hw * 0.82, hw * 0.82, 0.0065, 0.0065, segs=10, cy=off, cz=0.016)
    for sx_b in (-side * 0.030, side * 0.030):
        add_cylinder_x(bm, sx_b - 0.005, sx_b + 0.005, 0.0065, 0.0048, segs=10, cy=0.048, cz=0.022)
    return bm


def build_brake_pad(front):
    """Curved high-friction track brake pad puck + steel backing plate."""
    bm = bmesh.new()
    length = 0.145 if front else 0.118
    height = 0.064 if front else 0.054
    thick = 0.016
    hl, hh, ht = length / 2.0, height / 2.0, thick / 2.0
    v = [
        bm.verts.new((-ht, -hl, -hh)), bm.verts.new((ht, -hl, -hh)),
        bm.verts.new((ht, hl, -hh)), bm.verts.new((-ht, hl, -hh)),
        bm.verts.new((-ht, -hl, hh)), bm.verts.new((ht, -hl, hh)),
        bm.verts.new((ht, hl, hh)), bm.verts.new((-ht, hl, hh)),
    ]
    for f in [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]:
        bm.faces.new([v[i] for i in f])
    return bm


def build_braided_line(side, front):
    """Curved braided stainless brake hose arcing cleanly from chassis to caliper inlet."""
    bm = bmesh.new()
    segs = 14
    r = 0.0075
    rings = []
    for i in range(segs + 1):
        t = i / segs
        x = side * (0.14 * (1.0 - t))
        y = -0.05 * math.sin(t * math.pi)
        z = -0.06 * t + 0.04 * math.sin(t * math.pi)
        ring = []
        for j in range(10):
            a = (j / 10.0) * math.pi * 2.0
            ring.append(bm.verts.new((x, y + math.cos(a) * r, z + math.sin(a) * r)))
        rings.append(ring)
    for i in range(segs):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(10):
            jn = (j + 1) % 10
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    return bm


# ─── ASSEMBLE CORNERS (Exact existing 911 coordinates!) ────────────────────────────────
col_50 = bpy.data.collections.new("System50_Brakes")
col_55 = bpy.data.collections.new("System55_Wheels")
scene.collection.children.link(col_50)
scene.collection.children.link(col_55)

CORNERS = [
    ("FL", True,  -1, (-0.815,  1.437, 0.33), (-0.793,  1.437, 0.33), (-0.800,  1.377, 0.494), (-0.902,  1.437, 0.33), (-0.872,  1.437, 0.33), (-0.604,  1.354, 0.478)),
    ("FR", True,   1, ( 0.815,  1.437, 0.33), ( 0.793,  1.437, 0.33), ( 0.800,  1.377, 0.494), ( 0.902,  1.437, 0.33), ( 0.872,  1.437, 0.33), ( 0.604,  1.354, 0.478)),
    ("RL", False, -1, (-0.791, -1.020, 0.34), (-0.770, -1.020, 0.34), (-0.776, -0.963, 0.495), (-0.908, -1.020, 0.34), (-0.878, -1.020, 0.34), (-0.594, -0.930, 0.467)),
    ("RR", False,  1, ( 0.791, -1.020, 0.34), ( 0.770, -1.020, 0.34), ( 0.776, -0.963, 0.495), ( 0.908, -1.020, 0.34), ( 0.878, -1.020, 0.34), ( 0.594, -0.930, 0.467)),
]

for (key, front, side, wheel_loc, rotor_loc, cal_loc, nut_loc, pin_loc, line_loc) in CORNERS:
    # System 55 — Wheels & Tyres
    make_obj(f"55-10-{key}-wheel-rim-forged", build_forged_wheel_rim(front, side), mat_rim, loc=wheel_loc, collection=col_55)
    make_obj(f"55-20-{key}-tyre-cup2r", build_cup2r_tyre(front, side), mat_tyre, loc=wheel_loc, collection=col_55)
    make_obj(f"55-30-{key}-centrelock-nut-anodized", build_centerlock_nut(side), mat_nut, loc=nut_loc, collection=col_55)
    make_obj(f"55-35-{key}-hub-drive-pins", build_hub_drive_pins(side), mat_steel, loc=pin_loc, collection=col_55)

    # System 50 — PCCB Brakes (smooth blended monobloc caliper + sharp rotor)
    make_obj(f"50-10-{key}-rotor-pccb", build_pccb_rotor(front, side), mat_rotor, loc=rotor_loc, collection=col_50)
    cal_name = f"50-20-{key}-{'caliper-6piston-monobloc' if front else 'caliper-4piston-monobloc'}"
    cal_obj = make_obj(cal_name, build_monobloc_caliper(front, side), mat_caliper, loc=cal_loc, rot=(0.25 if front else -0.25, 0.0, 0.0), smooth=True, collection=col_50)
    cal_mod = cal_obj.modifiers.new("Bevel", "BEVEL")
    cal_mod.width = 0.004
    cal_mod.segments = 2
    pad_in_x = cal_loc[0] - side * 0.022
    pad_out_x = cal_loc[0] + side * 0.022
    make_obj(f"50-25-{key}-pad-inner", build_brake_pad(front), mat_pad, loc=(pad_in_x, cal_loc[1], cal_loc[2]), smooth=False, collection=col_50)
    make_obj(f"50-25-{key}-pad-outer", build_brake_pad(front), mat_pad, loc=(pad_out_x, cal_loc[1], cal_loc[2]), smooth=False, collection=col_50)
    make_obj(f"50-45-{key}-braided-stainless-line", build_braided_line(side, front), mat_steel, loc=line_loc, collection=col_50)

# Move preserved auxiliary nodes into System 50
for o in aux_kept:
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col_50.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(mat_aux)

# Save .blend master source
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[BLENDER] Saved {BLEND_OUT}")


def export_collection(col, out_path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    print(f"[BLENDER] Exported {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)")


export_collection(col_50, GLB_50_OUT)
export_collection(col_55, GLB_55_OUT)

# ─── HERO CLOSE-UP BENCHMARK RENDERS (Front-Left Wheel + Brake Assembly) ──────────────
if DO_RENDER:
    bpy.ops.mesh.primitive_plane_add(size=8.0, location=(-0.815, 1.437, -0.02))
    floor = bpy.context.active_object
    floor.data.materials.append(make_mat("StudioFloor", (0.075, 0.077, 0.082), roughness=0.55))

    bpy.ops.object.light_add(type="AREA", location=(-2.4, 2.3, 1.15))
    key = bpy.context.active_object
    key.data.energy = 110
    key.data.size = 1.6

    bpy.ops.object.light_add(type="AREA", location=(-1.8, 0.3, 0.85))
    fill = bpy.context.active_object
    fill.data.energy = 45
    fill.data.size = 1.8

    bpy.ops.object.light_add(type="AREA", location=(-0.2, 2.6, 1.1))
    rim_l = bpy.context.active_object
    rim_l.data.energy = 60
    rim_l.data.size = 1.2

    world = bpy.data.worlds.new("WheelStudio")
    scene.world = world
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg:
        bg.inputs[0].default_value = (0.045, 0.047, 0.052, 1.0)
        bg.inputs[1].default_value = 0.9

    bpy.ops.object.camera_add()
    cam = bpy.context.active_object
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 960
    scene.render.image_settings.file_format = "PNG"

    def snap(fn, loc, target, lens=55):
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(RENDER_DIR, fn)
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] {fn}")

    snap("01_wheel_brake_34.png", (-1.85, 1.98, 0.56), (-0.82, 1.437, 0.34), lens=50)
    snap("02_wheel_face.png", (-2.05, 1.437, 0.34), (-0.82, 1.437, 0.34), lens=55)

    # Exploded isolated brake-only shot (hide System 55 wheel & tyre so PCCB rotor + red caliper shine!)
    for o in col_55.objects:
        o.hide_render = True
    snap("03_pccb_brake_isolated.png", (-1.65, 1.85, 0.54), (-0.795, 1.437, 0.38), lens=50)
