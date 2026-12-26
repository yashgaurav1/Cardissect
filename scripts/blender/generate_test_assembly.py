"""Generates a multi-part ADS-2026-named synthetic test assembly and exports it via glTF 2.0.

Used exclusively to validate the installed Blender headless pipeline end-to-end.
Never bundled as a production vehicle model.
"""

import os
import sys
import bpy


def make_mat(name: str, rgba, metallic: float, roughness: float):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if not argv:
        raise SystemExit("Usage: generate_test_assembly.py -- <output.glb>")
    dst = os.path.abspath(argv[0])
    os.makedirs(os.path.dirname(dst), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0

    parent = bpy.data.objects.new("50-00-C-brake-test-assembly", None)
    bpy.context.collection.objects.link(parent)

    mat_rotor = make_mat("CarDissect_CarbonCeramic", (0.28, 0.27, 0.25, 1.0), 0.35, 0.42)
    mat_caliper = make_mat("CarDissect_AnodizedMetal", (0.55, 0.48, 0.35, 1.0), 0.85, 0.28)
    mat_hub = make_mat("CarDissect_ForgedAlloy", (0.45, 0.44, 0.42, 1.0), 0.88, 0.24)

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.205, depth=0.036, location=(0, 0, 0))
    rotor = bpy.context.active_object
    rotor.name = "50-10-FL-test-rotor"
    rotor.data.materials.append(mat_rotor)
    rotor.parent = parent

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.175, 0.0, 0.0))
    caliper = bpy.context.active_object
    caliper.name = "50-20-FL-test-caliper"
    caliper.scale = (0.095, 0.16, 0.085)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    caliper.data.materials.append(mat_caliper)
    caliper.parent = parent

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.09, depth=0.055, location=(0, 0, 0.015))
    hub = bpy.context.active_object
    hub.name = "55-30-FL-test-hub"
    hub.data.materials.append(mat_hub)
    hub.parent = parent

    bpy.ops.export_scene.gltf(
        filepath=dst,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_lights=False,
        export_cameras=False,
    )
    print(f"[generate_test_assembly] Exported {dst} ({os.path.getsize(dst)} bytes).")


if __name__ == "__main__":
    main()
