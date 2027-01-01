"""
CarDissect: everything mechanical in the Porsche 959: flat-six, gearbox, four-wheel drive, exhaust, suspension, brakes, wheels and shell.

Run through scripts/blender-build.ts (`npm run blender:build -- 959-mechanics`), which writes the part list this reads
and compresses the result. An original illustration built to the record's figures, not Porsche CAD.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ["MECHANICS_CAR"] = "porsche-959"
import mechanics_kit  # noqa: E402
from mesh_kit import reset  # noqa: E402

ONLY = os.environ.get("MECH_VIEWS", "").split()  # names of the pictures to draw; all of them when empty


def main():
    reset()
    mechanics_kit.extra_materials()
    from p959_chassis import build_chassis
    from p959_engine import build_engine
    build_engine()
    build_chassis()
    lights = [((-2.5, 3.2, -1.0), 2.4, 160), ((2.8, 2.6, 2.6), 2.2, 130), ((0, 3.6, .8), 2.6, 120), ((-2.5, 1.0, 3.0), 1.6, 60)]
    eng = lambda n: n[:2] == "20" and "air-duct" not in n or n.startswith("70-4")
    bare = lambda n: eng(n) and not any(w in n for w in ("plenum", "runner", "duct", "intercooler", "charge-pipe", "throttle", "tank", "filler", "line"))
    inside = lambda n: n.startswith(("20-20", "20-5", "20-41", "20-42", "20-46", "20-47", "20-48", "20-61", "20-22", "20-24", "20-32", "20-14", "20-94"))
    drive = lambda n: n[:2] in ("30", "35")
    gears = lambda n: n[:2] == "30" and "manual-gearbox" not in n and "casing" not in n and "tube" not in n
    full = lambda n: "tyre" not in n
    views = [("engine", (1.25, 1.15, 2.75), (0, .44, 1.60), 50, eng), ("engine_front", (-1.15, .95, .45), (0, .44, 1.58), 50, eng), ("engine_bare", (1.05, 1.0, 2.55), (0, .38, 1.60), 55, bare), ("engine_below", (.9, -.55, 2.5), (0, .32, 1.62), 50, eng), ("internals", (.85, .85, 2.35), (0, .37, 1.58), 62, inside),
             ("all", (2.9, 2.0, -3.3), (0, .36, 0), 42, full), ("all_rear", (-2.5, 1.5, 3.6), (0, .36, .4), 42, full), ("gearbox", (1.3, .95, -.15), (0, .32, .95), 50, drive), ("gears", (.75, .62, .35), (0, .31, .90), 60, gears),
             ("front_drive", (.75, .65, -.35), (0, .30, -1.02), 65, drive), ("front_gears", (.62, .55, -.45), (0, .30, -1.03), 75, gears), ("rear", (-1.5, 1.2, 2.9), (-.1, .42, 1.5), 50, full), ("wheel", (-2.1, .5, -1.7), (-.8, .33, -1.136), 80, lambda n: n[:2] in ("50", "55", "40") and full(n)),
             ("front", (1.5, 1.2, -3.0), (0, .40, -1.3), 46, full), ("corner", (-1.9, .95, -2.0), (-.55, .38, -1.1), 60, lambda n: n[:2] in ("40", "50", "45", "55") and full(n)), ("above", (0, 4.2, .1), (0, .3, 0), 32, lambda n: True)]
    mechanics_kit.finish(views, lights, ONLY)


main()
