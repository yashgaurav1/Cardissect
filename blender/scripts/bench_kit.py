"""CarDissect: the dark bench, window light and film shared by the site's rendered plates (render_layout.py, render_engines.py)."""

import bpy
from mathutils import Vector


def finishes():
    """Finishes a little richer than the app's."""
    for m in bpy.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
        if not b:
            continue
        if m.name.startswith("BodyPaint"):
            b.inputs["Base Color"].default_value = (.34, .012, .008, 1)
            b.inputs["Coat Weight"].default_value, b.inputs["Roughness"].default_value = 1, .32
        if "Dark" in m.name or "Rubber" in m.name or "Trim" in m.name:
            b.inputs["Base Color"].default_value = (.022, .021, .020, 1)
            b.inputs["Roughness"].default_value = .5


def bench():
    """A dark, slightly worn surface at height 0."""
    bpy.ops.mesh.primitive_plane_add(size=60)
    bench = bpy.data.materials.new("Bench")
    bench.use_nodes = True
    nodes, links = bench.node_tree.nodes, bench.node_tree.links
    b = nodes["Principled BSDF"]
    noise, fine, ramp, bump = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeBump")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = .55, 8
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 90, 4
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.030, .027, .023, 1), (.046, .042, .036, 1)
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .25, .002
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    links.new(fine.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = .62
    bpy.context.active_object.data.materials.append(bench)


def light(lamps):
    """Large soft windows, (place, size, power, tint), all turned to the middle."""
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("Room")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.055, .052, .048, 1)
    for loc, size, power, tint in lamps:
        lamp = bpy.data.lights.new("Window", "AREA")
        lamp.shape, lamp.size, lamp.size_y, lamp.energy, lamp.color = "RECTANGLE", *size, power, tint
        o = bpy.data.objects.new("Window", lamp)
        o.location = loc
        o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)


def camera(place, aim, lens):
    cam = bpy.context.scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.scene.collection.objects.link(cam)
    cam.location = place
    cam.rotation_euler = (Vector(aim) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit, cam.data.sensor_width, cam.data.lens = "HORIZONTAL", 36, lens


def shoot(path, size, samples):
    """One photograph on the graphics card."""
    scene = bpy.context.scene
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.render.engine, scene.cycles.device = "CYCLES", "GPU"
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 6
    scene.cycles.denoising_use_gpu, scene.cycles.use_adaptive_sampling, scene.cycles.adaptive_threshold = True, True, .04
    scene.view_settings.view_transform, scene.view_settings.look = "AgX", "AgX - Medium High Contrast"
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
