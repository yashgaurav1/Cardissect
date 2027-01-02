"""People for the stands and the pit lane: limbs as tapered capsules, melted together garment by garment.

Frame: x to the person's left, y up, z the way they face; the origin is on the floor between the feet.
Vertex colour says what each surface is: red = jacket, green = trousers or hat, blue = skin, black = hair and shoes.
"""

import bpy
import numpy as np

JACKET, TROUSERS, SKIN, DARK = (1, 0, 0, 1), (0, 1, 0, 1), (0, 0, 1, 1), (0, 0, 0, 1)

# Joints that differ by pose. Arms: shoulder → elbow → hand, left and right.
SEATED = dict(hip=(.09, .50, 0), knee=(.125, .52, .42), ankle=(.125, .10, .40), toe=(.135, .045, .56), pelvis=(0, .55, -.02), chest=(0, .86, -.05), neck=(0, 1.03, -.02), head=(0, 1.175, .01))
STANDING = dict(hip=(.09, .90, 0), knee=(.10, .50, .02), ankle=(.11, .10, -.01), toe=(.13, .045, .15), pelvis=(0, .96, 0), chest=(0, 1.28, -.01), neck=(0, 1.47, 0), head=(0, 1.615, .025))


def lean(base, by):
    """Tip the upper body forwards from the pelvis."""
    c, s = np.cos(by), np.sin(by)
    p0 = np.array(base["pelvis"])
    out = dict(base)
    for k in ("chest", "neck", "head"):
        q = np.array(base[k]) - p0
        out[k] = tuple(p0 + (q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c))
    return out


POSES = {
    "SitLap": (SEATED, ((.255, .74, .04), (.10, .60, .27)), ((.255, .74, .04), (.10, .60, .25)), "short"),
    "SitLean": (lean(SEATED, .55), ((.27, .70, .30), (.03, .68, .52)), ((.27, .70, .30), (.03, .66, .50)), "cap"),
    "SitFold": (lean(SEATED, -.06), ((.25, .74, .07), (-.10, .80, .17)), ((.25, .73, .08), (-.10, .75, .19)), "long"),
    "SitFilm": (SEATED, ((.22, .84, .20), (.05, 1.11, .33)), ((.22, .84, .20), (.05, 1.11, .33)), "phone"),
    "StandCheer": (STANDING, ((.36, 1.62, .02), (.27, 1.90, .07)), ((.37, 1.55, .05), (.33, 1.84, .08)), "short"),
    "StandClap": (STANDING, ((.25, 1.16, .10), (.02, 1.30, .32)), ((.25, 1.16, .10), (.02, 1.28, .33)), "long"),
    "CrewFold": (STANDING, ((.25, 1.15, .09), (-.10, 1.20, .21)), ((.25, 1.14, .10), (-.10, 1.15, .23)), "crew"),
    "CrewReady": (lean(STANDING, .08), ((.27, 1.16, -.04), (.20, .98, .10)), ((.27, 1.16, -.04), (.20, .98, .10)), "crew"),
}


def capsule(a, b, ra, rb, flat=1.0, rings=5, sides=14):
    """A tapered limb; `flat` squeezes it front to back."""
    a, b = np.array(a, float), np.array(b, float)
    way = b - a
    way = way / (np.linalg.norm(way) + 1e-9)
    x = np.cross(way, (0, 0, 1.0) if abs(way[2]) < .9 else (0, 1.0, 0))
    x /= np.linalg.norm(x)
    y = np.cross(way, x)
    V, F = [], []
    lat = [(a, ra, -np.pi / 2 + np.pi / 2 * k / rings) for k in range(rings + 1)] + [(b, rb, np.pi / 2 * k / rings) for k in range(rings + 1)]
    for c, r, t in lat:
        for k in range(sides):
            w = 2 * np.pi * k / sides
            d = (x * np.cos(w) + y * np.sin(w)) * np.cos(t) * r
            d[2] *= flat
            V.append(c + d + way * np.sin(t) * r)
    n = len(lat)
    for i in range(n - 1):
        for k in range(sides):
            F.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k))
    return np.array(V), F


def egg(c, r, sides=16, rings=10):
    V, F = capsule((0, -1e-4, 0), (0, 1e-4, 0), 1, 1, 1, rings // 2, sides)
    return V * np.array(r) + np.array(c), F


def melt(pieces, voxel, smooth, faces):
    """Union by voxels, soften, thin out."""
    V, F, n = [], [], 0
    for v, f in pieces:
        V.append(v); F += [tuple(i + n for i in q) for q in f]; n += len(v)
    V = np.concatenate(V)
    me = bpy.data.meshes.new("Limb")
    me.from_pydata([(x, -z, y) for x, y, z in V], [], F)
    o = bpy.data.objects.new("Limb", me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("R", "REMESH"); m.mode, m.voxel_size = "VOXEL", voxel
    if smooth:
        s = o.modifiers.new("S", "SMOOTH"); s.factor, s.iterations = .5, smooth
    d = o.modifiers.new("D", "DECIMATE")
    dg = bpy.context.evaluated_depsgraph_get()
    d.ratio = 1
    have = len(o.evaluated_get(dg).to_mesh().polygons) * 2
    d.ratio = min(1, faces / max(1, have))
    dg = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    return done


def person(name, mat, share=1.0):
    base, left, right, style = POSES[name]
    J = {k: np.array(v, float) for k, v in base.items()}
    flip = np.array((-1, 1, 1.0))
    shoulder = J["neck"] * .35 + J["chest"] * .65 + np.array((.160, .012, 0))
    jacket = [capsule(J["pelvis"] - (0, .03, 0), J["chest"], .150, .152, .80), capsule(J["chest"], J["neck"] - (0, .02, 0), .140, .062, .80), capsule(shoulder, shoulder * flip, .068, .068)]
    trousers = [capsule(J["pelvis"] + (.05, -.03, 0), J["pelvis"] + (-.05, -.03, 0), .118, .118, .9)]
    skin = [egg(J["head"], (.076, .098, .090)), capsule(J["neck"] - (0, .03, 0), J["head"] - (0, .05, .015), .045, .043), egg(J["head"] + (0, -.012, .088), (.012, .020, .016))]
    shoes = []
    for side, arm in ((np.ones(3), left), (flip, right)):
        elbow, hand = np.array(arm[0]) * side, np.array(arm[1]) * side
        wrist = elbow + (hand - elbow) * .88
        jacket += [capsule(shoulder * side, elbow, .060, .046), capsule(elbow, wrist, .046, .034)]
        skin.append(capsule(wrist, hand + (hand - wrist) * .6, .030, .034, .8))
        trousers += [capsule(J["hip"] * side, J["knee"] * side, .088, .062), capsule(J["knee"] * side, J["ankle"] * side, .060, .046)]
        shoes.append(capsule(J["ankle"] * side - (0, .045, .02), J["toe"] * side, .046, .038))
    top = J["head"]
    hair, hat = [egg(top + (0, .024, -.010), (.082, .098, .098))], []
    if style == "long":
        hair.append(capsule(top + (0, .01, -.045), J["neck"] + (0, -.03, -.065), .075, .050, .8))
    if style == "cap":
        hat = [egg(top + (0, .045, -.004), (.084, .072, .096)), capsule(top + (-.035, .050, .10), top + (.035, .050, .10), .034, .034, 1.2)]
    if style == "crew":
        hat = [egg(top + (0, .045, -.004), (.084, .072, .096))]
        hair += [capsule(top + (s * .080, -.005, 0), top + (s * .098, -.005, 0), .034, .034) for s in (-1, 1)]
    if style == "phone":
        v, f = capsule((0, 1.11, .345), (0, 1.17, .345), .030, .030)
        shoes.append((np.clip(v, (-.075, 1.09, .338), (.075, 1.20, .352)), f))
    if style in ("cap", "crew"):  # cropped hair, under the hat
        hair[0] = egg(top + (0, .000, -.016), (.078, .088, .086))
    # Clear the face: hair only behind and above the brow
    groups = [(jacket, JACKET, .016, 3, 300), (trousers, TROUSERS, .018, 3, 170), (skin, SKIN, .011, 1, 170), (shoes, DARK, .014, 1, 60), (hair, DARK, .011, 1, 90)] + ([(hat, TROUSERS, .011, 1, 70)] if hat else [])
    parts = []
    for pieces, colour, voxel, smooth, faces in groups:
        if pieces is hair:
            pieces = [(np.where((v[:, 2:3] > top[2] + .045) & (v[:, 1:2] < top[1] + .030), v * (1, 1, 0) + (0, 0, top[2] + .02), v), f) for v, f in pieces]
        me = melt(pieces, voxel, smooth, int(faces * share))
        at = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
        at.data.foreach_set("color", np.tile(np.array(colour, np.float32), len(at.data)))
        me.materials.clear(); me.materials.append(mat)
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        parts.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name if share == 1 else f"{name}Far"
    o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), bool))
    return o
