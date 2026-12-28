"""
CarDissect Blender 5.3.1 Asset Builder — Bentley Continental GT Speed (2024)
Tier B: Detailed vehicle-specific educational approximation (NOT official Bentley CAD).
Coordinate convention:
  Blender: +Y = front, -Y = rear, +Z = up, +X = right
  glTF export (export_yup=True): -Z = front, +Z = rear, +Y = up, +X = right
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
BLEND_OUT = os.path.join(ROOT, "assets", "blender", "vehicles", "bentley-continental-gt-speed.blend")
GLB_OUT = os.path.join(ROOT, "public", "models", "bentley-continental-gt-speed", "model.glb")

os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)

# Clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def make_mat(name, base_color, metallic=0.0, roughness=0.5, clearcoat=0.0, clearcoat_rough=0.05, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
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
    if alpha < 1.0 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat


mat_paint = make_mat("BentleyPaintBRG", (0.045, 0.14, 0.095), metallic=0.58, roughness=0.14, clearcoat=1.0, clearcoat_rough=0.025)
mat_glass = make_mat("AutomotiveGlass", (0.03, 0.05, 0.07), metallic=0.32, roughness=0.05, clearcoat=1.0, clearcoat_rough=0.02, alpha=0.88)
mat_chrome = make_mat("BentleyChrome", (0.86, 0.86, 0.88), metallic=0.96, roughness=0.12)
mat_grille = make_mat("MatrixGrilleDark", (0.06, 0.06, 0.07), metallic=0.75, roughness=0.38)
mat_carbon = make_mat("CarbonLowerAero", (0.05, 0.05, 0.055), metallic=0.08, roughness=0.68)
mat_rubber = make_mat("TyreRubber", (0.045, 0.045, 0.048), metallic=0.0, roughness=0.88)
mat_rim = make_mat("ForgedAlloy22", (0.28, 0.285, 0.30), metallic=0.92, roughness=0.22)
mat_disc = make_mat("BrakeRotorSteel", (0.55, 0.56, 0.58), metallic=0.95, roughness=0.28)
mat_caliper = make_mat("BrakeCaliperRed", (0.62, 0.08, 0.06), metallic=0.35, roughness=0.26, clearcoat=0.8)
mat_headlight = make_mat("HeadlightLED", (0.96, 0.98, 1.0), metallic=0.1, roughness=0.05, emission=(0.95, 0.97, 1.0), emission_strength=3.2)
mat_taillight = make_mat("TaillightLED", (0.72, 0.04, 0.03), metallic=0.1, roughness=0.08, emission=(0.95, 0.08, 0.05), emission_strength=4.0)


def link_obj(name, mesh, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0)):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def build_lofted_shell(name, stations, mat, subsurf=2):
    """Build closed symmetric grand-tourer lofted body from cross-section stations.
    Each station: (y, half_w_lower, half_w_shoulder, half_w_roof, z_bottom, z_mid, z_shoulder, z_roof)
    """
    bm = bmesh.new()
    rings = []
    for (y, wl, ws, wr, zb, zm, zs, zr) in stations:
        pts = [
            (0.0, y, zb),
            (wl * 0.72, y, zb + 0.02),
            (wl, y, zm),
            (ws, y, zs),
            (wr, y, zr - 0.025),
            (0.0, y, zr),
            (-wr, y, zr - 0.025),
            (-ws, y, zs),
            (-wl, y, zm),
            (-wl * 0.72, y, zb + 0.02),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    m = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(m):
            jn = (j + 1) % m
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Cap front & rear
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = link_obj(name, mesh, mat)
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    return obj


# Bentley Continental GT Speed (2024) — 4.895 m length, 1.966 m width, 1.405 m height, 2.851 m WB
# Stations from rear (-2.44) to front (+2.44)
body_stations = [
    (-2.43, 0.74, 0.76, 0.56, 0.25, 0.52, 0.84, 0.90),
    (-2.28, 0.88, 0.90, 0.68, 0.21, 0.54, 0.90, 0.97),
    (-1.90, 0.95, 0.97, 0.74, 0.19, 0.56, 0.95, 1.05),
    (-1.42, 0.98, 1.00, 0.74, 0.19, 0.58, 0.98, 1.24),  # Rear axle haunch
    (-0.75, 0.96, 0.97, 0.67, 0.19, 0.56, 0.96, 1.38),  # Fastback roofline peak
    (-0.05, 0.95, 0.96, 0.65, 0.19, 0.56, 0.95, 1.40),  # Cabin center
    (0.58,  0.96, 0.97, 0.68, 0.19, 0.56, 0.94, 1.31),  # A-pillar base
    (0.95,  0.97, 0.98, 0.78, 0.19, 0.55, 0.92, 0.99),  # Long bonnet cowl
    (1.42,  0.98, 0.99, 0.82, 0.19, 0.54, 0.89, 0.95),  # Front axle
    (1.98,  0.93, 0.94, 0.76, 0.20, 0.50, 0.82, 0.88),  # Tapered front wings
    (2.34,  0.80, 0.82, 0.64, 0.22, 0.45, 0.74, 0.79),  # Nose bevel
    (2.44,  0.66, 0.68, 0.52, 0.26, 0.44, 0.68, 0.72),  # Upright front fascia
]

build_lofted_shell("BodyShell", body_stations, mat_paint, subsurf=2)

def add_ring(name, outer_r, inner_r, depth, loc, mat, rot=(0, 0, 0), verts=36):
    """Build a hollow cylinder / tyre or rim barrel (no flat end-cap covering spokes)."""
    bm = bmesh.new()
    half_d = depth / 2.0
    o_top, o_bot, i_top, i_bot = [], [], [], []
    for i in range(verts):
        a = (i / verts) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        o_top.append(bm.verts.new((ca * outer_r, sa * outer_r, half_d)))
        o_bot.append(bm.verts.new((ca * outer_r, sa * outer_r, -half_d)))
        i_top.append(bm.verts.new((ca * inner_r, sa * inner_r, half_d)))
        i_bot.append(bm.verts.new((ca * inner_r, sa * inner_r, -half_d)))
    for i in range(verts):
        jn = (i + 1) % verts
        bm.faces.new((o_bot[i], o_bot[jn], o_top[jn], o_top[i]))
        bm.faces.new((i_top[i], i_top[jn], i_bot[jn], i_bot[i]))
        bm.faces.new((o_top[i], o_top[jn], i_top[jn], i_top[i]))
        bm.faces.new((i_bot[i], i_bot[jn], o_bot[jn], o_bot[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = link_obj(name, mesh, mat, location=loc, rotation=rot)
    return obj


# Flush proud Glasshouse canopy (Windscreen, Roof-glass band, Side windows, Rear backlight)
glass_stations = [
    (-1.58, 0.56, 0.62, 0.50, 1.03, 1.09, 1.15, 1.22),
    (-0.82, 0.78, 0.75, 0.62, 0.99, 1.14, 1.28, 1.39),
    (-0.08, 0.80, 0.77, 0.64, 0.97, 1.16, 1.31, 1.425),
    (0.56,  0.79, 0.76, 0.63, 0.96, 1.13, 1.26, 1.355),
    (0.95,  0.73, 0.70, 0.58, 0.96, 0.985, 1.005, 1.015),
]
build_lofted_shell("Glasshouse", glass_stations, mat_glass, subsurf=2)

# Sculpted front Windscreen & rear Fastback glass panes sitting proud for unmistakable silhouette
ws_stations = [
    (0.54, 0.68, 0.67, 0.62, 1.30, 1.32, 1.335, 1.35),
    (0.76, 0.72, 0.71, 0.65, 1.14, 1.155, 1.17, 1.18),
    (0.97, 0.74, 0.72, 0.66, 0.99, 1.005, 1.015, 1.022),
]
build_lofted_shell("Windscreen", ws_stations, mat_glass, subsurf=1)

rw_stations = [
    (-1.62, 0.54, 0.53, 0.48, 1.13, 1.145, 1.155, 1.165),
    (-1.22, 0.62, 0.61, 0.55, 1.24, 1.255, 1.27, 1.28),
    (-0.78, 0.66, 0.65, 0.58, 1.35, 1.365, 1.38, 1.39),
]
build_lofted_shell("RearWindow", rw_stations, mat_glass, subsurf=1)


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


def add_cyl(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=28):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = False
    return obj


# Upright Bentley Matrix Grille (front at +Y) with vertical chrome vanes
add_box("FrontGrilleFrame", (0.90, 0.10, 0.34), (0.0, 2.41, 0.48), mat_chrome, bevel=0.025)
add_box("FrontGrilleMesh", (0.82, 0.11, 0.28), (0.0, 2.42, 0.48), mat_grille, bevel=0.015)
add_box("GrilleCenterBar", (0.026, 0.125, 0.30), (0.0, 2.425, 0.48), mat_chrome)
for gi in range(-5, 6):
    if gi == 0:
        continue
    add_box(f"GrilleVane{gi}", (0.008, 0.12, 0.26), (gi * 0.072, 2.423, 0.48), mat_chrome)

# Tucked lower front splitter, side sills & rear diffuser
add_box("FrontSplitter", (1.44, 0.16, 0.036), (0.0, 2.24, 0.215), mat_carbon, bevel=0.012)
add_box("RearDiffuser", (1.38, 0.14, 0.13), (0.0, -2.31, 0.275), mat_carbon, bevel=0.018)
for sx, label in [(-1, "L"), (1, "R")]:
    add_box(f"SideSkirt{label}", (0.08, 2.08, 0.05), (sx * 0.89, 0.0, 0.21), mat_carbon, bevel=0.01)
    add_box(f"SideChrome{label}", (0.024, 1.88, 0.022), (sx * 0.96, 0.0, 0.37), mat_chrome)
    # Sculpted wing mirrors
    add_box(f"Mirror{label}", (0.18, 0.13, 0.085), (sx * 1.02, 0.56, 0.97), mat_paint, bevel=0.025)
    add_box(f"MirrorStalk{label}", (0.09, 0.045, 0.055), (sx * 0.94, 0.56, 0.93), mat_carbon)

# Signature Twin Oval Crystal LED Headlamps (cleanly seated forward of fascia curve)
for sx, label in [(-1, "L"), (1, "R")]:
    add_cyl(f"HeadlightOuterBezel{label}", 0.108, 0.05, (sx * 0.62, 2.385, 0.66), mat_chrome, rot=(math.pi / 2, 0, sx * -0.14))
    add_cyl(f"HeadlightOuter{label}", 0.088, 0.06, (sx * 0.62, 2.398, 0.66), mat_headlight, rot=(math.pi / 2, 0, sx * -0.14))
    add_cyl(f"HeadlightInnerBezel{label}", 0.072, 0.05, (sx * 0.79, 2.305, 0.65), mat_chrome, rot=(math.pi / 2, 0, sx * -0.32))
    add_cyl(f"HeadlightInner{label}", 0.055, 0.06, (sx * 0.79, 2.318, 0.65), mat_headlight, rot=(math.pi / 2, 0, sx * -0.32))

# Signature Wide Horizontal Oval Crimson LED Taillights (rear at -Y)
for sx, label in [(-1, "L"), (1, "R")]:
    tl_b = add_cyl(f"TaillightBezel{label}", 0.068, 0.07, (sx * 0.61, -2.39, 0.72), mat_chrome, rot=(math.pi / 2, 0, 0))
    tl_b.scale = (2.15, 1.0, 1.0)
    tl = add_cyl(f"Taillight{label}", 0.054, 0.085, (sx * 0.61, -2.405, 0.72), mat_taillight, rot=(math.pi / 2, 0, 0))
    tl.scale = (2.0, 1.0, 1.0)
    # Wide oval twin chrome exhaust tips
    ex = add_cyl(f"Exhaust{label}", 0.052, 0.14, (sx * 0.54, -2.40, 0.285), mat_chrome, rot=(math.pi / 2, 0, 0))
    ex.scale = (1.85, 1.0, 1.0)


def build_wheel(name, x, y, z, width=0.29):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = (x, y, z)
    side = 1 if x >= 0 else -1

    # Hollow tyre sidewall & tread shell (no solid cap hiding the alloy spokes!)
    tyre = add_ring(f"{name}_Tyre", 0.365, 0.268, width, (0, 0, 0), mat_rubber, rot=(0, math.pi / 2, 0), verts=36)
    tyre.parent = empty

    # Hollow deep forged rim outer lip/barrel
    rim = add_ring(f"{name}_Rim", 0.270, 0.242, width * 0.90, (side * 0.008, 0, 0), mat_rim, rot=(0, math.pi / 2, 0), verts=32)
    rim.parent = empty

    # Recessed steel brake disc visible through the open spokes
    disc = add_cyl(f"{name}_Disc", 0.205, 0.032, (side * 0.035, 0, 0), mat_disc, rot=(0, math.pi / 2, 0), verts=28)
    disc.parent = empty

    # Red brake caliper sitting near top-rear of disc
    cal = add_box(f"{name}_Caliper", (0.065, 0.135, 0.088), (side * 0.055, 0.155, 0.04), mat_caliper, bevel=0.01)
    cal.parent = empty

    # 10 crisp radial forged alloy spokes sitting cleanly on the outer face
    for i in range(10):
        ang = (i / 10.0) * math.pi * 2
        spoke = add_box(
            f"{name}_Spoke{i}",
            (0.022, 0.026, 0.49),
            (side * (width * 0.41), 0, 0),
            mat_rim,
            rot=(ang, 0, 0),
        )
        spoke.parent = empty

    # Center hub cap
    cap = add_cyl(f"{name}_Cap", 0.058, 0.032, (side * (width * 0.44), 0, 0), mat_chrome, rot=(0, math.pi / 2, 0), verts=20)
    cap.parent = empty


build_wheel("WheelFrontL", -0.84, 1.425, 0.365, 0.27)
build_wheel("WheelFrontR",  0.84, 1.425, 0.365, 0.27)
build_wheel("WheelRearL",  -0.86, -1.425, 0.365, 0.31)
build_wheel("WheelRearR",   0.86, -1.425, 0.365, 0.31)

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
