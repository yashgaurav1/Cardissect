"""
CarDissect: everything mechanical in the McLaren F1: V12, gearbox, exhaust, suspension, brakes, wheels, cooling, fuel and tub.

Run through scripts/blender-build.ts (`npm run blender:build -- f1-mechanics`), which writes the part list this reads
and compresses the result. An original illustration built to the record's figures, not McLaren CAD.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ["MECHANICS_CAR"] = "mclaren-f1"
import mechanics_kit  # noqa: E402
from mesh_kit import reset  # noqa: E402

ONLY = os.environ.get("MECH_VIEWS", "").split()  # names of the pictures to draw; all of them when empty


def main():
    reset()
    mechanics_kit.extra_materials()
    from f1_engine import build_engine
    build_engine()
    from f1_chassis import build_chassis
    build_chassis()
    lights = [((-2.5, 3.2, -1.0), 2.4, 160), ((2.8, 2.6, 2.6), 2.2, 130), ((0, 3.6, .8), 2.6, 120), ((-2.5, 1.0, 3.0), 1.6, 60)]
    eng = lambda n: n[:2] == "20" and "gold" not in n or n.startswith("70-4")
    bare = lambda n: eng(n) and "airbox" not in n and "plenum" not in n
    inside = lambda n: n.startswith(("20-20", "20-5", "20-4", "20-61", "20-22", "20-13", "20-24")) and "cover" not in n and "head" not in n and "cap" not in n[6:]
    full = lambda n: "tyre" not in n
    views = [("engine", (1.15, 1.15, -.20), (0, .46, .88), 55, eng), ("engine_rear", (-1.15, 1.05, 2.05), (0, .46, .90), 55, bare), ("engine_front", (.35, .75, -.55), (0, .42, .6), 60, bare), ("internals", (1.0, .85, 0), (0, .40, .88), 60, inside),
             ("all", (2.9, 2.0, -3.3), (0, .36, 0), 42, full), ("all_rear", (-2.5, 1.5, 3.4), (0, .36, .5), 46, full), ("gearbox", (.95, .95, 2.2), (0, .38, 1.45), 60, lambda n: n[:2] in ("30", "35")),
             ("gears", (.75, .75, 2.05), (0, .32, 1.43), 75, lambda n: n[:2] == "30" and "manual-gearbox" not in n), ("rear", (-1.5, 1.2, 2.6), (-.1, .42, 1.4), 55, lambda n: full(n) and "silencer" not in n),
             ("fans", (-.75, -.15, 2.35), (-.28, .28, 1.62), 70, lambda n: n.startswith(("65-40", "30-10"))), ("wheel", (-2.1, .5, -1.9), (-.8, .33, -1.36), 80, lambda n: n[:2] in ("50", "55", "40") and full(n)), ("front", (1.5, 1.1, -3.1), (0, .38, -1.4), 50, full),
             ("corner", (-1.9, .85, -2.2), (-.6, .36, -1.2), 60, lambda n: n[:2] in ("40", "50", "45", "55") and full(n)), ("above", (0, 4.2, .1), (0, .3, 0), 32, lambda n: True)]
    mechanics_kit.finish(views, lights, ONLY)


main()
