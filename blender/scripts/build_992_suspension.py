"""
CarDissect Blender 5.3.1 — Porsche 911 GT3 RS (992) Assembly 2: Suspension (System 40)
Builds motorsport-grade geometry around the exact 2,457 mm wheelbase & hub mounting points:
  - Front: Teardrop aero double-wishbone lower arms, forged upper wishbones, uprights,
           bearing hubs, PASM coilover dampers, real 3D helical springs, tubular anti-roll bar.
  - Rear:  Cast subframe bridge, multi-link camber/track/trailing arms, uprights, bearing hubs,
           PASM coilovers, helical progressive springs, rear anti-roll bar, active RAS actuators.

Preserves exact original node names & local origins for zero-drift animation & explode!
Coordinate convention:
  Blender: +X = right, +Y = front, +Z = up
  glTF export (export_yup=True): +X = right, -Z = front, +Y = up
"""

import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BLEND_OUT = os.path.join(ROOT, "blender", "sources", "992_suspension.blend")
GLB_40_OUT = os.path.join(ROOT, "public", "models", "porsche-911-gt3-rs-992", "systems", "40.glb")
RENDER_DIR = os.path.join(ROOT, "blender", "renders", "assembly2_suspension")
DO_RENDER = "--render" in sys.argv

for d in (os.path.dirname(BLEND_OUT), RENDER_DIR):
    os.makedirs(d, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def make_mat(name, base_color, metallic=0.0, roughness=0.5, clearcoat=0.0):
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
    return mat


mat_alu = make_mat("GT3RS_ForgedAlu", (0.72, 0.70, 0.66), metallic=0.86, roughness=0.28)
mat_cast = make_mat("GT3RS_CastAlu", (0.58, 0.56, 0.52), metallic=0.80, roughness=0.42)
mat_spring = make_mat("GT3RS_SpringYellow", (0.82, 0.62, 0.08), metallic=0.18, roughness=0.24, clearcoat=0.85)
mat_damper = make_mat("GT3RS_DamperAnodized", (0.16, 0.16, 0.18), metallic=0.78, roughness=0.30)
mat_chrome = make_mat("GT3RS_ChromeShaft", (0.90, 0.90, 0.92), metallic=0.96, roughness=0.10)
mat_bar = make_mat("GT3RS_SwayBarSteel", (0.22, 0.23, 0.26), metallic=0.75, roughness=0.36)


def make_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def sweep_tube(bm, points, radius, segs=12, scale_y=1.0, cap=True):
    rings = []
    n = len(points)
    for i, p in enumerate(points):
        if i == 0:
            t = (points[1] - p).normalized()
        elif i == n - 1:
            t = (p - points[i - 1]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = u.cross(t).normalized()
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        rings.append([bm.verts.new(p + u * (math.cos(j / segs * math.pi * 2) * r) + v * (math.sin(j / segs * math.pi * 2) * r * scale_y)) for j in range(segs)])
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(segs):
            jn = (j + 1) % segs
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    if cap:
        bm.faces.new(reversed(rings[0]))
        bm.faces.new(rings[-1])


def add_cyl_z(bm, p0, p1, r, segs=16):
    sweep_tube(bm, [Vector(p0), Vector(p1)], r, segs=segs, cap=True)


def build_wishbone(side, span_x, spread_y, thick, aero=False):
    """Forged A-arm wishbone with inner clevis bushings & outer ball-joint boss."""
    bm = bmesh.new()
    in_x = -side * span_x * 0.5
    out_x = side * span_x * 0.5
    y0, y1 = -spread_y * 0.5, spread_y * 0.5
    # Two curved swept arms meeting at outer ball-joint pocket
    for y_in in (y0, y1):
        pts = [
            Vector((in_x, y_in, 0.0)),
            Vector((in_x * 0.35 + out_x * 0.65, y_in * 0.42, 0.0)),
            Vector((out_x, 0.0, 0.0)),
        ]
        # Aero lower wishbone uses flattened teardrop-like cross-section
        sweep_tube(bm, pts, thick * (1.2 if aero else 1.0), segs=12, scale_y=0.45 if aero else 0.72)
    # Outer ball-joint boss & inner rubber-bushed pivot barrels
    add_cyl_z(bm, (out_x, 0, -thick * 1.15), (out_x, 0, thick * 1.15), thick * 1.45, 16)
    for y_in in (y0, y1):
        sweep_tube(bm, [Vector((in_x, y_in - thick * 1.6, 0)), Vector((in_x, y_in + thick * 1.6, 0))], thick * 1.25, 14)
    return bm


def build_upright(height, width_y, thick_x):
    """Sculpted forged aluminum knuckle upright with upper/lower clevis ears & hub bore."""
    bm = bmesh.new()
    hh = height * 0.5
    hw = width_y * 0.5
    # Main tapered spine from lower to upper ball joint
    pts = [Vector((0, -hw * 0.25, -hh)), Vector((0, 0.0, 0.0)), Vector((0, hw * 0.18, hh))]
    sweep_tube(bm, pts, [thick_x * 0.95, thick_x * 1.35, thick_x * 0.85], segs=12, scale_y=1.45)
    # Bearing carrier boss centered at local origin
    sweep_tube(bm, [Vector((-thick_x * 1.1, 0, 0)), Vector((thick_x * 1.1, 0, 0))], thick_x * 2.1, 20)
    # Steering arm / caliper mounting ears
    sweep_tube(bm, [Vector((0, hw * 0.4, -hh * 0.15)), Vector((0, hw, -hh * 0.22))], thick_x * 0.65, 10)
    sweep_tube(bm, [Vector((0, -hw * 0.3, hh * 0.28)), Vector((0, -hw * 0.85, hh * 0.36))], thick_x * 0.65, 10)
    return bm


def build_hub():
    bm = bmesh.new()
    sweep_tube(bm, [Vector((-0.044, 0, 0)), Vector((0.044, 0, 0))], 0.048, 24)
    sweep_tube(bm, [Vector((-0.016, 0, 0)), Vector((0.016, 0, 0))], 0.068, 24)
    return bm


def build_coilover_damper(height=0.44, side=1):
    """Anodized PASM damper body, chrome piston shaft, threaded perches & top pillowball plate."""
    bm = bmesh.new()
    hh = height * 0.5
    # Lower body & fork mount
    add_cyl_z(bm, (0, 0, -hh), (0, 0, hh * 0.18), 0.029, 20)
    add_cyl_z(bm, (0, 0, hh * 0.14), (0, 0, hh * 0.22), 0.042, 20)  # Lower spring perch
    # Chrome piston rod
    add_cyl_z(bm, (0, 0, hh * 0.18), (0, 0, hh * 0.88), 0.012, 16)
    # Upper spring perch & pillowball camber plate
    add_cyl_z(bm, (0, 0, hh * 0.78), (0, 0, hh * 0.86), 0.045, 20)
    add_cyl_z(bm, (0, 0, hh * 0.86), (0, 0, hh), 0.056, 20)
    # Lower clevis eye
    sweep_tube(bm, [Vector((0, -0.022, -hh)), Vector((0, 0.022, -hh))], 0.022, 14)
    return bm


def build_helical_spring(height=0.25, radius=0.052, wire_r=0.0075, turns=7.5):
    """True 3D swept helical coilover spring."""
    bm = bmesh.new()
    steps = int(turns * 18)
    pts = []
    for i in range(steps + 1):
        t = i / steps
        ang = t * turns * math.pi * 2.0
        pts.append(Vector((math.cos(ang) * radius, math.sin(ang) * radius, (t - 0.5) * height)))
    sweep_tube(bm, pts, wire_r, segs=8, cap=True)
    return bm


def build_sway_bar(width):
    bm = bmesh.new()
    hw = width * 0.5
    pts = [
        Vector((-hw, -0.11, 0.04)),
        Vector((-hw * 0.88, -0.02, 0.0)),
        Vector((-hw * 0.60, 0.0, 0.0)),
        Vector((hw * 0.60, 0.0, 0.0)),
        Vector((hw * 0.88, -0.02, 0.0)),
        Vector((hw, -0.11, 0.04)),
    ]
    sweep_tube(bm, pts, 0.015, 14)
    for s in (-1, 1):
        add_cyl_z(bm, (s * hw, -0.11, 0.03), (s * hw, -0.11, 0.09), 0.010, 10)
    return bm


def build_link(length, thick=0.018):
    bm = bmesh.new()
    hl = length * 0.5
    sweep_tube(bm, [Vector((-hl, 0, 0)), Vector((hl, 0, 0))], thick, 12)
    for s in (-1, 1):
        add_cyl_z(bm, (s * hl, 0, -thick * 1.4), (s * hl, 0, thick * 1.4), thick * 1.35, 14)
    return bm


def build_ras_actuator(length=0.28):
    """Active rear-axle steering electromechanical actuator housing."""
    bm = bmesh.new()
    hl = length * 0.5
    sweep_tube(bm, [Vector((-hl, 0, 0)), Vector((hl, 0, 0))], 0.020, 16)
    sweep_tube(bm, [Vector((-hl * 0.45, 0, 0)), Vector((hl * 0.45, 0, 0))], 0.033, 20)
    return bm


def build_rear_subframe():
    bm = bmesh.new()
    sweep_tube(bm, [Vector((-0.44, -0.16, 0.0)), Vector((0.44, -0.16, 0.0))], 0.036, 14)
    sweep_tube(bm, [Vector((-0.44, 0.16, 0.0)), Vector((0.44, 0.16, 0.0))], 0.036, 14)
    for s in (-1, 1):
        sweep_tube(bm, [Vector((s * 0.42, -0.18, 0.0)), Vector((s * 0.42, 0.18, 0.0))], 0.042, 14)
    return bm


# ─── FRONT AXLE (y = +1.437, matching 50.glb/55.glb hubs exactly!) ────────────────────
for sx, label in [(-1, "FL"), (1, "FR")]:
    make_obj(f"40-10-{label}-aero-double-wishbone-lower", build_wishbone(sx, 0.32, 0.42, 0.020, aero=True), mat_alu, loc=(sx * 0.533, 1.447, 0.21))
    make_obj(f"40-12-{label}-wishbone-upper", build_wishbone(sx, 0.25, 0.30, 0.017, aero=False), mat_alu, loc=(sx * 0.557, 1.447, 0.46))
    make_obj(f"40-14-{label}-wheel-upright-knuckle", build_upright(0.30, 0.14, 0.026), mat_cast, loc=(sx * 0.695, 1.437, 0.33))
    make_obj(f"40-16-{label}-wheel-bearing-hub", build_hub(), mat_cast, loc=(sx * 0.765, 1.437, 0.33))
    make_obj(f"40-18-{label}-coilover-damper-pasm", build_coilover_damper(0.42, sx), mat_damper, loc=(sx * 0.538, 1.457, 0.49), rot=(0.0, sx * -0.18, 0.0))
    make_obj(f"40-19-{label}-spring-helper-set", build_helical_spring(0.24, 0.052, 0.0075, 7.5), mat_spring, loc=(sx * 0.538, 1.458, 0.488), rot=(0.0, sx * -0.18, 0.0))
make_obj("40-22-C-front-anti-roll-bar", build_sway_bar(1.38), mat_bar, loc=(0.0, 1.27, 0.209))

# ─── REAR AXLE (y = -1.020, matching 50.glb/55.glb hubs exactly!) ────────────────────
make_obj("40-20-C-rear-multilink-suspension", build_rear_subframe(), mat_cast, loc=(0.0, -0.94, 0.22))
for sx, label in [(-1, "RL"), (1, "RR")]:
    make_obj(f"40-24-{label}-camber-link-upper", build_link(0.32, 0.017), mat_alu, loc=(sx * 0.53, -0.88, 0.42))
    make_obj(f"40-26-{label}-track-control-arm", build_link(0.32, 0.017), mat_alu, loc=(sx * 0.53, -1.14, 0.22))
    make_obj(f"40-28-{label}-trailing-arm-link", build_link(0.34, 0.020), mat_alu, loc=(sx * 0.56, -0.835, 0.25), rot=(0.0, 0.0, sx * 0.62))
    make_obj(f"40-30-{label}-wheel-upright-cast", build_upright(0.32, 0.15, 0.027), mat_cast, loc=(sx * 0.671, -1.020, 0.34))
    make_obj(f"40-32-{label}-wheel-bearing-hub", build_hub(), mat_cast, loc=(sx * 0.741, -1.020, 0.34))
    make_obj(f"40-34-{label}-coilover-damper-pasm", build_coilover_damper(0.45, sx), mat_damper, loc=(sx * 0.514, -1.08, 0.50), rot=(0.0, sx * -0.15, 0.0))
    make_obj(f"40-36-{label}-progressive-spring", build_helical_spring(0.26, 0.054, 0.0080, 8.0), mat_spring, loc=(sx * 0.512, -1.082, 0.499), rot=(0.0, sx * -0.15, 0.0))
    make_obj(f"40-40-{'L' if sx < 0 else 'R'}-active-rear-axle-steer-actuator", build_ras_actuator(0.28), mat_damper, loc=(sx * 0.355, -0.96, 0.32))
make_obj("40-38-C-rear-anti-roll-bar", build_sway_bar(1.34), mat_bar, loc=(0.0, -0.78, 0.209))

# Save .blend master source
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[BLENDER] Saved {BLEND_OUT}")

# Export 40.glb (Y-up glTF 2.0)
bpy.ops.export_scene.gltf(
    filepath=GLB_40_OUT,
    export_format="GLB",
    export_yup=True,
    export_apply=False,
    export_materials="EXPORT",
    export_normals=True,
)
print(f"[BLENDER] Exported {GLB_40_OUT} ({os.path.getsize(GLB_40_OUT) / 1024:.1f} KB)")

# ─── BENCHMARK STUDIO RENDERS ─────────────────────────────────────────────────────────
if DO_RENDER:
    bpy.ops.mesh.primitive_plane_add(size=10.0, location=(0, 0.2, 0.0))
    floor = bpy.context.active_object
    floor.data.materials.append(make_mat("StudioFloor", (0.065, 0.067, 0.072), roughness=0.55))

    bpy.ops.object.light_add(type="AREA", location=(-2.4, 2.8, 1.8))
    key = bpy.context.active_object
    key.data.energy = 260
    key.data.size = 2.4

    bpy.ops.object.light_add(type="AREA", location=(2.6, 0.6, 1.4))
    fill = bpy.context.active_object
    fill.data.energy = 120
    fill.data.size = 2.6

    world = bpy.data.worlds.new("SuspStudio")
    scene.world = world
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg:
        bg.inputs[0].default_value = (0.045, 0.047, 0.052, 1.0)
        bg.inputs[1].default_value = 0.85

    bpy.ops.object.camera_add()
    cam = bpy.context.active_object
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800
    scene.render.image_settings.file_format = "PNG"

    def snap(fn, loc, target, lens=45):
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(RENDER_DIR, fn)
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] {fn}")

    snap("01_front_wishbone_fl.png", (-1.55, 2.05, 0.62), (-0.56, 1.44, 0.36), lens=48)
    snap("02_rear_multilink_rl.png", (-1.55, -1.70, 0.62), (-0.52, -1.00, 0.36), lens=48)
    snap("03_full_4corner_overview.png", (-2.6, 2.7, 1.65), (0.0, 0.22, 0.34), lens=38)
