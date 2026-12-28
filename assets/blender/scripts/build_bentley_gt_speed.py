"""
CarDissect Blender 5.3.1 Asset Builder — Bentley Continental GT Speed (4th-Gen, 2025 MY+)
Ultra Performance Hybrid (4.0L V8 Twin-Turbo PHEV, 575 kW, 1,000 Nm, 3.2 s 0-100 km/h)
Tier B: Detailed vehicle-specific educational approximation (NOT official Bentley CAD).

Architecture (v4 — separate lower body, sculpted greenhouse glazing, painted roof & pillars):
  - Lower BodyShell ends cleanly at the beltline (no wall covering side windows!)
  - Recessed wheel-arch clearance at front & rear axles (zero body-through-brake clipping!)
  - Separate dark smoked Greenhouse + painted RoofCap + sculpted A-pillars & C-pillars
  - 4th-gen single oval headlamps with horizontal LED DRL brow
  - Upright matrix grille with vertical chrome vanes
  - Open 22-inch 10-spoke forged alloy wheels with hollow tyres, machined lips, CSiC discs & red calipers

Coordinate convention:
  Blender: +Y = front, -Y = rear, +Z = up, +X = right
  glTF export (export_yup=True): -Z = front, +Z = rear, +Y = up, +X = right
"""

import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BLEND_OUT = os.path.join(ROOT, "assets", "blender", "vehicles", "bentley-continental-gt-speed.blend")
GLB_OUT = os.path.join(ROOT, "public", "models", "bentley-continental-gt-speed", "model.glb")
RENDER_DIR = os.path.join(ROOT, "assets", "blender", "renders", "bentley-continental-gt-speed")
DO_RENDERS = "--render" in sys.argv

os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
if DO_RENDERS:
    os.makedirs(RENDER_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def make_mat(name, base_color, metallic=0.0, roughness=0.5, clearcoat=0.0, clearcoat_rough=0.05, emission=None, emission_strength=0.0):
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
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# Calibrated PBR Materials (tuned for Three.js ACES Filmic & Blender EEVEE)
mat_paint = make_mat("BentleyPaintBRG", (0.025, 0.11, 0.068), metallic=0.58, roughness=0.16, clearcoat=1.0, clearcoat_rough=0.025)
mat_glass = make_mat("AutomotiveGlassDark", (0.012, 0.018, 0.028), metallic=0.55, roughness=0.035, clearcoat=1.0, clearcoat_rough=0.012)
mat_chrome = make_mat("BentleyChrome", (0.90, 0.90, 0.92), metallic=0.92, roughness=0.12)
mat_grille = make_mat("MatrixGrilleDark", (0.022, 0.023, 0.026), metallic=0.65, roughness=0.40)
mat_carbon = make_mat("CarbonLowerAero", (0.030, 0.032, 0.035), metallic=0.06, roughness=0.55)
mat_rubber = make_mat("TyreRubber", (0.030, 0.030, 0.033), metallic=0.0, roughness=0.88)
mat_rim = make_mat("ForgedAlloy22", (0.78, 0.79, 0.82), metallic=0.84, roughness=0.20)
mat_barrel = make_mat("RimBarrelDark", (0.12, 0.125, 0.14), metallic=0.80, roughness=0.35)
mat_disc = make_mat("BrakeRotorCSiC", (0.60, 0.61, 0.64), metallic=0.88, roughness=0.28)
mat_caliper = make_mat("BrakeCaliperRed", (0.80, 0.04, 0.035), metallic=0.30, roughness=0.22, clearcoat=0.85)
mat_headlight = make_mat("HeadlightLED", (0.95, 0.97, 1.0), metallic=0.05, roughness=0.05, emission=(0.95, 0.97, 1.0), emission_strength=1.8)
mat_drl = make_mat("HeadlightDRLBrow", (0.96, 0.98, 1.0), metallic=0.0, roughness=0.06, emission=(0.96, 0.98, 1.0), emission_strength=2.2)
mat_taillight = make_mat("TaillightCrimson", (0.36, 0.008, 0.008), metallic=0.05, roughness=0.08, emission=(0.82, 0.015, 0.015), emission_strength=0.85)
mat_underbody = make_mat("UnderbodyMatte", (0.020, 0.020, 0.022), metallic=0.0, roughness=0.92)


def link_obj(name, mesh, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), smooth=True):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def build_lofted_shell(name, stations, mat, subsurf=2, smooth=True):
    bm = bmesh.new()
    rings = []
    for (y, wl, ws, wr, zb, zm, zs, zr) in stations:
        pts = [
            (0.0, y, zb),
            (wl * 0.72, y, zb + 0.015),
            (wl, y, zm),
            (ws, y, zs),
            (wr, y, zr - 0.020),
            (0.0, y, zr),
            (-wr, y, zr - 0.020),
            (-ws, y, zs),
            (-wl, y, zm),
            (-wl * 0.72, y, zb + 0.015),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    m = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(m):
            jn = (j + 1) % m
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat, smooth=smooth)
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    return obj


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    for p in obj.data.polygons:
        p.use_smooth = False
    return obj


def add_cyl(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = False
    return obj


def add_ring(name, outer_r, inner_r, depth, loc, mat, rot=(0, 0, 0), verts=40):
    bm = bmesh.new()
    hd = depth / 2.0
    ot, ob, it, ib = [], [], [], []
    for i in range(verts):
        a = (i / verts) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        ot.append(bm.verts.new((ca * outer_r, sa * outer_r, hd)))
        ob.append(bm.verts.new((ca * outer_r, sa * outer_r, -hd)))
        it.append(bm.verts.new((ca * inner_r, sa * inner_r, hd)))
        ib.append(bm.verts.new((ca * inner_r, sa * inner_r, -hd)))
    for i in range(verts):
        jn = (i + 1) % verts
        bm.faces.new((ob[i], ob[jn], ot[jn], ot[i]))
        bm.faces.new((it[i], it[jn], ib[jn], ib[i]))
        bm.faces.new((ot[i], ot[jn], it[jn], it[i]))
        bm.faces.new((ib[i], ib[jn], ob[jn], ob[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    return link_obj(name, mesh, mat, location=loc, rotation=rot, smooth=True)


# ─── 1. LOWER BODY COACHWORK (ends at beltline z=0.96 so windows sit proud & crisp!) ───
# Tapered lower widths (wl=0.66) near y=±1.425 prevent ANY body clipping through the wheels/discs!
lower_body_stations = [
    (-2.41, 0.72, 0.76, 0.62, 0.25, 0.52, 0.83, 0.88),
    (-2.22, 0.85, 0.90, 0.74, 0.22, 0.55, 0.88, 0.94),
    (-1.86, 0.66, 0.97, 0.80, 0.23, 0.62, 0.93, 0.97),  # Clears rear wheel arch
    (-1.425, 0.64, 0.98, 0.82, 0.28, 0.70, 0.96, 0.985), # Over rear axle haunch
    (-0.96, 0.66, 0.96, 0.80, 0.23, 0.62, 0.95, 0.975),
    (-0.52, 0.93, 0.95, 0.78, 0.20, 0.55, 0.94, 0.965), # Door flank
    (0.05,  0.93, 0.95, 0.78, 0.20, 0.55, 0.94, 0.965), # Door flank
    (0.68,  0.94, 0.96, 0.79, 0.20, 0.55, 0.93, 0.965), # Front door edge
    (0.98,  0.66, 0.96, 0.80, 0.23, 0.62, 0.92, 0.965), # Clears front wheel arch
    (1.425, 0.64, 0.97, 0.82, 0.28, 0.70, 0.90, 0.955), # Over front axle
    (1.86,  0.66, 0.93, 0.78, 0.23, 0.60, 0.84, 0.90),
    (2.18,  0.80, 0.86, 0.72, 0.22, 0.50, 0.77, 0.83),  # Sculpted front nose
    (2.38,  0.69, 0.74, 0.62, 0.24, 0.44, 0.70, 0.75),  # Front fascia bevel
]
build_lofted_shell("BodyShell", lower_body_stations, mat_paint, subsurf=2)

# Clean underbody pan tucked between the axles (zero protrusion near wheels!)
add_box("UnderbodyTray", (1.26, 2.02, 0.04), (0.0, 0.0, 0.21), mat_underbody)

# ─── 2. DARK SMOKED GREENHOUSE (sunk cleanly into body beltline — zero gap!) ─────────
greenhouse_stations = [
    (-1.74, 0.68, 0.64, 0.56, 0.88, 0.96, 1.02, 1.06),
    (-1.35, 0.78, 0.72, 0.62, 0.88, 1.02, 1.13, 1.22),
    (-0.78, 0.81, 0.75, 0.64, 0.88, 1.08, 1.24, 1.35),
    (-0.10, 0.82, 0.76, 0.65, 0.88, 1.11, 1.27, 1.375),
    (0.50,  0.81, 0.75, 0.64, 0.88, 1.08, 1.22, 1.32),
    (0.96,  0.79, 0.76, 0.70, 0.88, 0.95, 0.985, 1.005),
]
build_lofted_shell("Glasshouse", greenhouse_stations, mat_glass, subsurf=2)

# ─── 3. PAINTED ROOF CAP (seated flush on greenhouse crown — zero gap!) ─────────────
roof_stations = [
    (-0.98, 0.60, 0.60, 0.53, 1.29, 1.315, 1.33, 1.345),
    (-0.42, 0.67, 0.67, 0.60, 1.325, 1.352, 1.368, 1.382),
    (0.12,  0.67, 0.67, 0.60, 1.320, 1.346, 1.362, 1.375),
    (0.54,  0.64, 0.64, 0.58, 1.285, 1.308, 1.322, 1.335),
]
build_lofted_shell("RoofCap", roof_stations, mat_paint, subsurf=2)

for sx, label in [(-1, "L"), (1, "R")]:
    # Bright chrome daylight opening beltline strip
    add_box(f"WindowTrimLower{label}", (0.020, 1.72, 0.018), (sx * 0.80, -0.14, 0.965), mat_chrome)
    # Flush chrome door handle & sculpted wing mirror
    add_box(f"DoorHandle{label}", (0.024, 0.145, 0.022), (sx * 0.955, -0.20, 0.82), mat_chrome, bevel=0.006)
    add_box(f"Mirror{label}", (0.17, 0.12, 0.078), (sx * 1.00, 0.56, 0.97), mat_paint, bevel=0.025)
    add_box(f"MirrorStalk{label}", (0.09, 0.045, 0.052), (sx * 0.92, 0.56, 0.935), mat_carbon)

# ─── 4. UPRIGHT BENTLEY MATRIX GRILLE WITH VERTICAL CHROME VANES ─────────────────────
add_box("FrontGrilleFrame", (0.86, 0.08, 0.31), (0.0, 2.365, 0.47), mat_chrome, bevel=0.022)
add_box("FrontGrilleMesh", (0.78, 0.09, 0.255), (0.0, 2.372, 0.47), mat_grille, bevel=0.010)
add_box("GrilleCenterBar", (0.026, 0.115, 0.275), (0.0, 2.382, 0.47), mat_chrome)
for gi in range(-5, 6):
    if gi == 0:
        continue
    add_box(f"GrilleVane{gi}", (0.009, 0.112, 0.245), (gi * 0.068, 2.380, 0.47), mat_chrome)

# Subtle bonnet spine crease
add_box("BonnetCrease", (0.016, 1.24, 0.014), (0.0, 1.63, 0.905), mat_paint, rot=(-0.10, 0, 0), bevel=0.004)

# ─── 5. TUCKED LOWER AERO (Splitter, Side Skirts, Rear Diffuser w/ Strakes) ──────────
add_box("FrontSplitter", (1.24, 0.14, 0.032), (0.0, 2.16, 0.245), mat_carbon, bevel=0.010)
add_box("RearDiffuser", (1.18, 0.12, 0.11), (0.0, -2.26, 0.275), mat_carbon, bevel=0.014)
for di in (-0.34, -0.11, 0.11, 0.34):
    add_box(f"DiffuserStrake_{di}", (0.014, 0.13, 0.09), (di, -2.28, 0.270), mat_carbon)
for sx, label in [(-1, "L"), (1, "R")]:
    add_box(f"SideSkirt{label}", (0.08, 1.88, 0.048), (sx * 0.80, 0.0, 0.228), mat_carbon, bevel=0.008)
    add_box(f"SideChrome{label}", (0.022, 1.72, 0.018), (sx * 0.915, 0.0, 0.365), mat_chrome)

# ─── 6. 4TH-GEN SIGNATURE SINGLE OVAL HEADLAMPS + HORIZONTAL LED DRL BROW ────────────
for sx, label in [(-1, "L"), (1, "R")]:
    add_cyl(f"HeadlightBezel{label}", 0.102, 0.035, (sx * 0.59, 2.332, 0.635), mat_chrome, rot=(math.pi / 2, 0, sx * -0.22), verts=32)
    add_cyl(f"HeadlightLens{label}", 0.084, 0.042, (sx * 0.59, 2.340, 0.635), mat_headlight, rot=(math.pi / 2, 0, sx * -0.22), verts=32)
    add_box(f"HeadlightDRL{label}", (0.26, 0.038, 0.016), (sx * 0.56, 2.356, 0.642), mat_drl, rot=(0, 0, sx * -0.20), bevel=0.005)

# ─── 7. SIGNATURE WIDE HORIZONTAL OVAL CRIMSON LED TAILLIGHTS & EXHAUSTS ─────────────
for sx, label in [(-1, "L"), (1, "R")]:
    tl_b = add_cyl(f"TaillightBezel{label}", 0.058, 0.042, (sx * 0.58, -2.355, 0.70), mat_chrome, rot=(math.pi / 2, 0, sx * 0.12), verts=32)
    tl_b.scale = (2.15, 1.0, 1.0)
    tl = add_cyl(f"Taillight{label}", 0.046, 0.052, (sx * 0.58, -2.368, 0.70), mat_taillight, rot=(math.pi / 2, 0, sx * 0.12), verts=32)
    tl.scale = (2.0, 1.0, 1.0)
    ex = add_cyl(f"Exhaust{label}", 0.042, 0.095, (sx * 0.48, -2.34, 0.285), mat_chrome, rot=(math.pi / 2, 0, 0), verts=28)
    ex.scale = (1.85, 1.0, 1.0)


# ─── 8. OPEN 10-SPOKE 22-INCH FORGED WHEELS + 440/410mm CSiC BRAKES ──────────────────
def build_wheel(name, x, y, z, width=0.28, rotor_r=0.215):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = (x, y, z)
    side = 1 if x >= 0 else -1

    tyre = add_ring(f"{name}_Tyre", 0.365, 0.268, width, (0, 0, 0), mat_rubber, rot=(0, math.pi / 2, 0), verts=40)
    tyre.parent = empty

    rim = add_ring(f"{name}_Rim", 0.270, 0.246, width * 0.90, (side * 0.008, 0, 0), mat_rim, rot=(0, math.pi / 2, 0), verts=36)
    rim.parent = empty

    drum = add_ring(f"{name}_Drum", 0.246, 0.232, width * 0.72, (side * -0.02, 0, 0), mat_barrel, rot=(0, math.pi / 2, 0), verts=32)
    drum.parent = empty

    disc = add_cyl(f"{name}_Disc", rotor_r, 0.032, (side * 0.025, 0, 0), mat_disc, rot=(0, math.pi / 2, 0), verts=32)
    disc.parent = empty

    cal = add_box(f"{name}_Caliper", (0.068, 0.145, 0.095), (side * 0.048, 0.165, 0.045), mat_caliper, bevel=0.012)
    cal.parent = empty

    for i in range(10):
        ang = (i / 10.0) * math.pi * 2.0
        spoke = add_box(
            f"{name}_Spoke{i}",
            (0.026, 0.028, 0.495),
            (side * (width * 0.43), 0, 0),
            mat_rim,
            rot=(ang, 0, 0),
            bevel=0.004,
        )
        spoke.parent = empty

    cap = add_cyl(f"{name}_Cap", 0.060, 0.036, (side * (width * 0.46), 0, 0), mat_chrome, rot=(0, math.pi / 2, 0), verts=24)
    cap.parent = empty


build_wheel("WheelFrontL", -0.84,  1.425, 0.365, 0.27, 0.220)
build_wheel("WheelFrontR",  0.84,  1.425, 0.365, 0.27, 0.220)
build_wheel("WheelRearL",  -0.86, -1.425, 0.365, 0.31, 0.205)
build_wheel("WheelRearR",   0.86, -1.425, 0.365, 0.31, 0.205)

# Save .blend source
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[BLENDER] Saved {BLEND_OUT}")

# Export production GLB (glTF 2.0, Y-up)
bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_normals=True,
)
print(f"[BLENDER] Exported {GLB_OUT} ({os.path.getsize(GLB_OUT) / 1024:.1f} KB)")

# ─── 9. BENCHMARK RENDERS (Phase 6 Proof Gate) ───────────────────────────────────────
if DO_RENDERS:
    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.name = "BenchmarkGround"
    ground.data.materials.append(make_mat("BenchFloor", (0.06, 0.062, 0.066), roughness=0.62))

    bpy.ops.object.light_add(type="AREA", location=(4.8, 5.2, 4.4))
    key = bpy.context.active_object
    key.data.energy = 680
    key.data.size = 4.0

    bpy.ops.object.light_add(type="AREA", location=(-4.6, 2.0, 3.2))
    fill = bpy.context.active_object
    fill.data.energy = 280
    fill.data.size = 4.5

    bpy.ops.object.light_add(type="AREA", location=(0.0, -5.8, 3.4))
    rim_l = bpy.context.active_object
    rim_l.data.energy = 380
    rim_l.data.size = 3.5

    bpy.ops.object.camera_add()
    cam = bpy.context.active_object
    scene.camera = cam

    world = bpy.data.worlds.new("BenchWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg:
        bg.inputs[0].default_value = (0.04, 0.042, 0.046, 1.0)
        bg.inputs[1].default_value = 0.85

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"

    def aim_and_render(filename, loc, target, lens=45):
        cam.location = Vector(loc)
        direction = Vector(target) - cam.location
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(RENDER_DIR, filename)
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] {filename}")

    aim_and_render("01_front_34.png", (4.2, 4.4, 1.45), (0.0, 0.15, 0.58), lens=45)
    aim_and_render("02_rear_34.png", (-4.2, -4.4, 1.45), (0.0, -0.15, 0.58), lens=45)
    aim_and_render("03_side.png", (6.2, 0.0, 0.95), (0.0, 0.0, 0.62), lens=55)
    aim_and_render("04_wheel_closeup.png", (2.35, 1.425, 0.42), (0.84, 1.425, 0.365), lens=60)
