"""
CarDissect: everything mechanical in the F40: engine, gearbox, exhaust, suspension, brakes, wheels, cooling, fuel and frame.

Run through scripts/blender-build.ts (`npm run blender:build -- f40-mechanics`), which writes the part list this reads
and compresses the result. An original illustration built to the record's figures, not Ferrari CAD.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ["MECHANICS_CAR"] = "ferrari-f40"
import mechanics_kit  # noqa: E402
from mesh_kit import reset  # noqa: E402

ONLY = os.environ.get("MECH_VIEWS", "").split()  # names of the pictures to draw; all of them when empty


def main():
    reset()
    mechanics_kit.extra_materials()
    from f40_chassis import build_chassis
    from f40_engine import build_engine
    build_engine()
    build_chassis()
    lights = [((-2.5, 3.2, -1.0), 2.4, 160), ((2.8, 2.6, 2.6), 2.2, 130), ((0, 3.6, .8), 2.6, 120), ((-2.5, 1.0, 3.0), 1.6, 60)]
    eng = lambda n: n[:2] in ("20",) or n.startswith(("70-4", "60-14"))
    inside = lambda n: n.startswith(("20-20", "20-5", "20-4", "20-32", "20-61", "20-94", "20-22", "20-13")) and "cover" not in n and "head" not in n and "cap" not in n[6:]
    views = [("engine", (1.15, 1.25, -.35), (0, .46, .82), 55, eng), ("engine_rear", (-1.15, 1.05, 2.05), (0, .46, .86), 55, eng), ("internals", (1.0, .95, -.10), (0, .42, .78), 60, inside),
             ("all", (2.9, 2.0, -3.3), (0, .36, 0), 42, lambda n: True), ("all_rear", (-2.7, 1.9, 3.5), (0, .36, .3), 42, lambda n: True), ("gearbox", (1.1, 1.0, 2.5), (0, .34, 1.45), 55, lambda n: n[:2] in ("30", "35")),
             ("corner", (-1.9, .85, -2.2), (-.6, .36, -1.2), 60, lambda n: n[:2] in ("40", "50", "45", "55") and "tyre" not in n), ("under_skin", (0, 4.2, .1), (0, .3, 0), 32, lambda n: True)]
    mechanics_kit.finish(views, lights, ONLY)


main()
