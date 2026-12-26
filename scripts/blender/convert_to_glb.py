"""Repeatable headless Blender -> GLB 2.0 converter for CarDissect.

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/convert_to_glb.py -- <input> <output.glb> [--scale 1.0] [--decimate 1.0]

Preserves hierarchy and object names (ADS-2026 convention: SS-XX-SIDE-name),
normalizes scale/rotation, ensures metric units (+Y up in glTF), and exports
uncompressed GLB 2.0 for downstream optimization with `scripts/assets/optimize.ts`
(meshopt + KHR_mesh_quantization).
"""

import os
import sys
import bpy


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if len(argv) < 2:
        raise SystemExit("Usage: convert_to_glb.py -- <input> <output.glb> [--scale F] [--decimate F]")
    src, dst = os.path.abspath(argv[0]), os.path.abspath(argv[1])
    scale = 1.0
    decimate = 1.0
    i = 2
    while i < len(argv):
        if argv[i] == "--scale" and i + 1 < len(argv):
            scale = float(argv[i + 1])
            i += 2
        elif argv[i] == "--decimate" and i + 1 < len(argv):
            decimate = float(argv[i + 1])
            i += 2
        else:
            raise SystemExit(f"Unknown option: {argv[i]}")
    return src, dst, scale, decimate


def import_source(src: str):
    ext = os.path.splitext(src)[1].lower()
    if ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=src, use_custom_normals=True)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=src)
    elif ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=src)
    elif ext in (".stp", ".step", ".igs", ".iges"):
        raise SystemExit(
            f"Extension {ext} requires an installed Blender STEP/IGES importer add-on "
            "or pre-conversion via occt-import-js."
        )
    else:
        raise SystemExit(f"Unsupported input format: {ext}")


def inspect_and_prepare(scale: float, decimate: float):
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit("No mesh objects found after import.")

    bpy.ops.object.select_all(action="DESELECT")
    total_verts = 0
    total_faces = 0
    for obj in meshes:
        obj.select_set(True)
        if scale != 1.0:
            obj.scale = (obj.scale[0] * scale, obj.scale[1] * scale, obj.scale[2] * scale)
        total_verts += len(obj.data.vertices)
        total_faces += len(obj.data.polygons)

    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if 0.05 <= decimate < 1.0:
        for obj in meshes:
            mod = obj.modifiers.new(name="CarDissect_Decimate", type="DECIMATE")
            mod.ratio = decimate
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)

    print(f"[convert_to_glb] Prepared {len(meshes)} meshes ({total_verts} verts, {total_faces} faces).")


def export_glb(dst: str):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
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
        export_draco_mesh_compression_enable=False,
    )
    print(f"[convert_to_glb] Exported {dst} ({os.path.getsize(dst)} bytes).")


def main():
    src, dst, scale, decimate = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import_source(src)
    inspect_and_prepare(scale, decimate)
    export_glb(dst)


if __name__ == "__main__":
    main()
