"""A second body colour: stripes along the car, everything above the shoulder, or everything behind a curve."""

import numpy as np

from body_surface import polygon


def tint(colour):
    """sRGB hex to the linear values Blender works in."""
    v = np.array([int(colour[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return tuple(float(x) for x in np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4))


def second_colour(c, livery):
    """Returns a field in metres, negative where the second colour goes, or None."""
    if not livery:
        return None
    if livery["kind"] == "stripes":
        a, b = livery["x0"] * c.HW, livery["x1"] * c.HW
        return lambda q: np.maximum.reduce([a - q.x, q.x - b, livery["d0"] - q.d, q.d - livery["d1"], np.where(q.n[:, 1] > .80, .05, -1.0)])
    if livery["kind"] == "above":
        return lambda q: np.maximum((livery["t"] - q.t) * .08, c.K(np.clip(q.d, .05, c.L - .05)) - .03 - q.h)
    line = list(livery["line"])
    region = [(line[0][0], -1), *line, (line[-1][0], 3), (99, 3), (99, -1)]
    return lambda q: polygon(q.d, q.h, region)
