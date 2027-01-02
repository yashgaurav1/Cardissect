"""CarDissect: the dark studio shared by the car pictures (render_cars.py) and the opening film (render_film.py)."""

import bpy
import numpy as np
from mathutils import Vector


def lamp(place, aim, size, power, tint=(1, 1, 1), on_floor=False):
    data = bpy.data.lights.new("Window", "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", *size, power, tint
    o = bpy.data.objects.new("Window", data)
    o.location = place
    o.rotation_euler = (Vector(aim) - Vector(place)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    bpy.context.scene.collection.objects.link(o)
    if not on_floor:  # lights the car and leaves the floor dark
        o.light_linking.receiver_collection = bpy.data.collections["Car"]


def card(place, aim, size, bright, tint=(1, 1, 1)):
    """A white card lit from the top, for the long soft fade along a car's flank and over its glass."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=place)
    o = bpy.context.active_object
    o.scale = (*size, 1)
    o.rotation_euler = (Vector(aim) - Vector(place)).to_track_quat("Z", "Y").to_euler()
    o.visible_camera = o.visible_shadow = o.visible_diffuse = False
    m = bpy.data.materials.new("Card")
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    at, axis, curve, glow, end = (nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeMath", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
    curve.operation, curve.inputs[1].default_value = "POWER", 2.2
    gain = nodes.new("ShaderNodeMath")
    gain.operation, gain.inputs[1].default_value = "MULTIPLY", bright
    links.new(at.outputs["Generated"], axis.inputs["Vector"])
    links.new(axis.outputs["Y"], curve.inputs[0])
    links.new(curve.outputs[0], gain.inputs[0])
    links.new(gain.outputs[0], glow.inputs["Strength"])
    links.new(glow.outputs[0], end.inputs["Surface"])
    glow.inputs["Color"].default_value = (*tint, 1)
    o.data.materials.append(m)


def studio(view):
    """One long window over the car, graded cards along its flanks, and a rim from behind."""
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("Room")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.0075, .007, .0065, 1)
    world = scene.world.node_tree  # the camera itself sees black behind the car, so the floor has no horizon
    path, mix, black = world.nodes.new("ShaderNodeLightPath"), world.nodes.new("ShaderNodeMixShader"), world.nodes.new("ShaderNodeBackground")
    black.inputs[0].default_value = (0, 0, 0, 1)
    world.links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    world.links.new(world.nodes["Background"].outputs[0], mix.inputs[1])
    world.links.new(black.outputs[0], mix.inputs[2])
    world.links.new(mix.outputs[0], world.nodes["World Output"].inputs["Surface"])
    scene.view_settings.exposure = .35
    car = bpy.data.collections.new("Car")
    for o in [o for o in scene.objects if o.type == "MESH"]:
        car.objects.link(o)
    warm, cool = (1, .95, .88), (.90, .95, 1)
    end = 1 if view != "rear" else -1
    lamp((0, 0, 4.4), (0, 0, 0), (1.3, 7), 300, warm)
    lamp((0, 0, 5.5), (0, 0, 0), (2.5, 5), 260, warm, on_floor=True)
    lamp((6.5, 2.5 * end, 3.2), (0, 0, .5), (1.1, 8), 320, warm)
    lamp((-5.5, 0, 2.6), (0, 0, .7), (.7, 9), 190, cool)
    if view != "side":
        lamp((2.5, 9 * end, 2.6), (0, 0, .4), (5, .8), 230, warm)
    lamp((-3.5, -8 * end, 3.6), (0, 0, .8), (6, .7), 300, cool)
    card((9, 0, 1.3), (0, 0, 1.3), (22, 3.2), 1.5, warm)
    card((0, 11 * end, 5.2), (0, 0, 1), (16, 7), 1.1, cool)
    if view == "side":
        scene.render.film_transparent = True
        return
    bpy.ops.mesh.primitive_plane_add(size=200)
    floor = bpy.data.materials.new("Floor")
    floor.use_nodes = True
    b = floor.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (.055, .051, .046, 1)
    b.inputs["Roughness"].default_value = .33
    b.inputs["Specular IOR Level"].default_value = .3
    bpy.context.active_object.data.materials.append(floor)


def too_dark(path):
    """Now and then the graphics card loses the lamps; such a picture is taken again."""
    image = bpy.data.images.load(path)
    px = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(px)
    bpy.data.images.remove(image)
    px = px.reshape(-1, 4)
    return (px[:, :3].max(1) > .25).mean() < .012
