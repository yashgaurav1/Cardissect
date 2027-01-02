"""
What was drawn by hand for each car, on top of its record and traits. Keys are read in car_shape.py, car_cuts.py
and build_fleet_body.py. Distances are metres behind the nose; widths are shares of the half width; grille heights
run 0..1 over the nose face; tail heights at or below zero count down from the tail edge. All of it is by eye.
"""

import math


def box(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def arc(cx, cy, rx, ry, w, a0, a1, n=26):
    """A curved band, for lines such as the one round a Bugatti's door."""
    t = [math.radians(a0 + (a1 - a0) * k / (n - 1)) for k in range(n)]
    return [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in t] + [(cx + (rx - w) * math.cos(a), cy + (ry - w) * math.sin(a)) for a in reversed(t)]


CARS = {
    # ── Rear-engined Porsches
    "porsche-911-gt3-rs-4-0-997": dict(
        splitter=True, canards=(.34, .46),
        lamps=[("oval", (.36, .745, .22, .125))], grille=[box(-1, .36, .10, .42)], corner=[[(.46, .10), (.80, .16), (.82, .50), (.50, .46)]],
        lamp_red=[[(.52, -.145), (.95, -.10), (.95, -.045), (.50, -.085)]], pipes=[(0.06, .22, .045)], wing=dict(d=4.10, h=1.20, half=.80, struts=.34, chord=.28), strakes=()),
    "porsche-959": dict(  # after photographs of the road car: round lamps, a slotted bumper, louvred corners and a hoop over the tail
        base=1.42, header=2.02, roof_end=2.72, deck=3.95, rear_glass=3.44, glass_end=3.02, belt_h=.865, door0=1.60, door1=2.62, valance=.30, screen_bow=.24,
        lamps=[("round", (.36, .655, .640, .122))], louvre=(3.508, 3.755, 9, .41), lip_spoiler=None, lamp_look=(-.95, .08, .32),
        grille=[box(-1, .84, .02, .15), box(-1, .84, .20, .33)], grille_mesh=False, grille_round=.010, corner=[],
        markers=[box(.42, .90, .345, .390)],
        side_slots=[*(box(.40, .66, y, y + .030) for y in (.205, .255, .305)), *(box(3.90, 4.13, y, y + .032) for y in (.335, .385, .435, .485))],
        hood=(.20, .44, .68), bonnet_vents=[[(1.30, -1), (1.30, .26), (1.325, .26), (1.325, -1)], [(3.49, -1), (3.49, .44), (3.77, .50), (3.77, -1)]],
        lamp_red=[box(-1, .97, -.135, -.060)], amber_ends=.60, tail_vents=[box(-1, .30, .205, .270), box(.36, .60, .205, .270), box(.66, .86, .215, .270)],
        pipes=[(.58, .25, .036)], reflectors=False, strakes=(), lid=(3.47, 4.16, .78),
        hoop=dict(d=4.235, half=.790, top=.920, foot=.665, chord=.28, foot_chord=.60),
        intakes=[[(2.665, .610), (2.755, .580), (2.800, .675), (2.780, .770), (2.690, .750)]], intake_look="dark", flap_top=(1.20, .40, .062)),

    # ── Saloons, SUVs and front-engined cars
    "rolls-royce-phantom-viii": dict(
        lean=.02, bow=.26, grille_frame=.010,
        top=[(0, .97), (.03, 1.02), (.12, 1.05), (.9, 1.11), (1.95, 1.15), (2.72, 1.60), (3.35, 1.646), (4.15, 1.57), (4.95, 1.21), (5.5, 1.16), (5.762, 1.08)],
        base=1.98, header=2.72, roof_end=4.12, deck=4.98, rear_glass=4.84, belt_h=1.07, glass_end=4.55, lamps=[("bar-face", (.60, .93, .74, .86))],
        grille=[box(-1, .36, .34, 1.02), box(-1, .60, .04, .17)], corner=[box(.66, .88, .06, .20)], grille_bars=23, grille_mesh=False, frame_look="chrome",
        lamp_red=[box(.76, .90, -.30, -.06)], pipes=[(.62, .24, .040)], hood=(.06, .50, .62), handle_look="chrome", side_trim=[box(.5, 5.4, .300, .318)], projectors=0, drl=True),
    "rolls-royce-spectre": dict(
        lean=.08, bow=.34, grille_frame=.009,
        top=[(0, .86), (.03, .92), (.12, .97), (1.08, 1.05), (2.05, 1.11), (2.85, 1.53), (3.15, 1.573), (3.75, 1.50), (4.95, 1.09), (5.25, 1.04), (5.475, .97)],
        base=2.05, header=2.84, roof_end=3.72, deck=4.98, rear_glass=4.70, belt_h=1.02, glass_end=4.05, door1=3.35, lamps=[("bar-face", (.58, .95, .80, .845)), ("bar-face", (.66, .92, .58, .68))],
        grille=[box(-1, .44, .36, .98), box(-1, .60, .04, .18)], corner=[], grille_bars=23, grille_mesh=False, frame_look="chrome", lamp_red=[box(.80, .88, -.26, -.06)], pipes=[], hood=(.06, .52, .66), projectors=0, drl=True),
    "mercedes-maybach-s-680": dict(
        lean=.05, bow=.32, grille_frame=.010,
        top=[(0, .80), (.03, .84), (.12, .89), (.97, .99), (1.78, 1.07), (2.52, 1.47), (3.05, 1.51), (3.95, 1.43), (4.78, 1.12), (5.2, 1.09), (5.469, 1.01)],
        base=1.78, header=2.52, roof_end=3.92, deck=4.80, rear_glass=4.66, belt_h=1.0, glass_end=4.42, lamps=[("strip", [(.14, .56), (.20, .54), (.50, .86), (.58, .95), (.34, .95), (.22, .80)])],
        grille=[[(-1, .30), (.40, .30), (.44, .62), (.38, .98), (-1, 1.0)], box(-1, .56, .04, .20)], corner=[box(.62, .90, .05, .28)], grille_bars=19, grille_mesh=False, frame_look="chrome",
        lamp_red=[[(.46, -.15), (.95, -.17), (.95, -.08), (.44, -.085)]], pipes=[(.58, .25, .045), (.48, .25, .045)], handle_look="chrome", side_trim=[box(.6, 5.1, .315, .330)]),
    "bentley-flying-spur-speed": dict(
        lean=.07, bow=.38, fall=.035, slim=.04, grille_frame=.009,
        top=[(0, .84), (.03, .89), (.12, .94), (.9, 1.01), (1.82, 1.07), (2.54, 1.445), (3.05, 1.483), (3.85, 1.41), (4.62, 1.11), (5.05, 1.08), (5.316, 1.0)],
        base=1.82, header=2.54, roof_end=3.82, deck=4.64, rear_glass=4.50, belt_h=.98, glass_end=4.28, lamps=[("oval-face", (.68, .76, .150, .088))],
        grille=[box(-1, .38, .30, .97), box(-1, .58, .04, .18)], corner=[box(.64, .90, .05, .24)], grille_bars=17, grille_mesh=False, frame_look="chrome", lamp_red=[box(.66, .96, -.23, -.09)], pipes=[(.62, .25, .050)], handle_look="chrome"),
    "bentley-continental-gt-speed": dict(
        lean=.10, bow=.40, fall=.045, slim=.05, grille_frame=.009, mesh_look="chrome",
        top=[(0, .78), (.03, .83), (.12, .88), (.985, .95), (1.86, 1.01), (2.56, 1.365), (2.88, 1.399), (3.4, 1.32), (4.42, 1.03), (4.7, 1.0), (4.895, .94)],
        base=1.86, header=2.56, roof_end=3.36, deck=4.45, rear_glass=4.20, belt_h=.90, glass_end=3.75, door1=3.12, lamps=[("oval-face", (.68, .69, .150, .088))],
        grille=[box(-1, .40, .30, .95), box(-1, .56, .04, .18)], corner=[box(.63, .90, .05, .26)], grille_mesh=True, frame_look="chrome", lamp_red=[[(.60, -.21), (.95, -.20), (.95, -.08), (.60, -.09)]], pipes=[(.62, .24, .055)], handle_look="chrome"),
    "porsche-taycan-turbo-gt": dict(
        lean=.10, bow=.40,
        top=[(0, .60), (.03, .65), (.12, .71), (.95, .82), (1.45, .95), (2.26, 1.34), (2.72, 1.378), (3.3, 1.29), (4.55, .985), (4.8, .96), (4.968, .90)],
        base=1.45, header=2.26, roof_end=3.28, deck=4.58, rear_glass=4.38, belt_h=.875, glass_end=4.0, lamps=[("strip", [(.22, .62), (.28, .60), (.46, .74), (.58, .92), (.36, .92), (.26, .78)])],
        grille=[box(-1, .44, .05, .30)], corner=[[(.60, .06), (.88, .10), (.90, .74), (.70, .62)]], lamp_red=[box(-1, .96, -.115, -.085)], pipes=[], wing=dict(d=4.60, h=1.13, half=.78, struts=.36, chord=.26), diffuser=(.60, .18), strakes=(-.4, -.15, .15, .4)),
    "aston-martin-dbx707": dict(
        lean=.17, bow=.42, fall=.05, slim=.05, grille_frame=.009, grille_vanes=6, grille_mesh=False,
        top=[(0, .88), (.03, .95), (.12, 1.01), (.92, 1.09), (1.52, 1.16), (2.22, 1.635), (2.85, 1.68), (3.95, 1.56), (4.78, 1.19), (4.92, 1.20), (5.039, 1.17)],
        base=1.52, header=2.22, roof_end=3.95, deck=4.80, rear_glass=4.62, belt_h=1.08, glass_end=4.55, lamps=[("oval", (.25, .735, .135, .115))],
        grille=[[(-1, .20), (.46, .20), (.62, .46), (.42, .86), (-1, .92)], box(-1, .62, .03, .13)], corner=[box(.70, .90, .10, .42)], lamp_red=[[(-1, -.16), (.80, -.16), (.95, -.24), (.95, -.19), (.80, -.11), (-1, -.11)]],
        pipes=[(.60, .33, .055), (.47, .33, .055)], diffuser=(.66, .24), arch_trim=.030, lip_spoiler=(.16, .16, .020, .70)),
    "lamborghini-urus-performante": dict(
        lean=.20, bow=.34, fall=.05, slim=.04,
        drop=.055,
        top=[(0, .86), (.03, .92), (.12, .97), (1.03, 1.06), (1.52, 1.13), (2.24, 1.58), (2.8, 1.618), (4.0, 1.49), (4.86, 1.13), (5.0, 1.12), (5.137, 1.06)],
        base=1.52, header=2.24, roof_end=4.0, deck=4.88, rear_glass=4.70, belt_h=1.05, glass_end=4.60, lamps=[("slit", [(.14, .56), (.20, .54), (.44, .84), (.52, .95), (.36, .95)])],
        grille=[[(-1, .34), (.52, .34), (.58, .72), (-1, .80)], box(-1, .48, .04, .24)], corner=[[(.56, .04), (.92, .08), (.94, .70), (.68, .44)]], lamp_red=[[(.42, -.20), (.95, -.17), (.95, -.11), (.42, -.14)]],
        tail_panel=[box(-1, .40, -.24, -.10)], pipes=[(.56, .36, .052), (.42, .36, .052)], diffuser=(.70, .28), arch_trim=.055, lip_spoiler=(.20, .20, .030, .72)),
    "ferrari-purosangue": dict(
        lean=.12, bow=.46, fall=.06, slim=.06,
        top=[(0, .70), (.03, .76), (.12, .83), (.985, .97), (1.74, 1.08), (2.48, 1.55), (2.95, 1.589), (3.85, 1.47), (4.74, 1.14), (4.85, 1.14), (4.973, 1.08)],
        base=1.74, header=2.48, roof_end=3.85, deck=4.76, rear_glass=4.55, belt_h=.99, glass_end=4.45, lamps=[("slit", [(.16, .56), (.20, .54), (.40, .80), (.50, .93), (.36, .93)])],
        grille=[box(-1, .56, .05, .34)], corner=[[(.66, .08), (.90, .12), (.92, .66), (.72, .56)]], lamp_red=[[(.50, -.20), (.95, -.17), (.95, -.13), (.50, -.15)]], pipes=[(.64, .30, .046), (.53, .30, .046)], diffuser=(.66, .24), arch_trim=.040, bonnet_vents=[[(.95, .46), (1.25, .40), (1.30, .50), (1.00, .56)]]),
    "aston-martin-one-77": dict(
        lean=.14, bow=.38, grille_frame=.008, grille_vanes=5, grille_mesh=False,
        top=[(0, .55), (.03, .60), (.12, .67), (.96, .80), (1.92, .92), (2.56, 1.20), (2.80, 1.222), (3.3, 1.13), (4.32, .935), (4.45, .945), (4.601, .92)],
        base=1.92, header=2.56, roof_end=3.26, deck=4.34, rear_glass=4.02, belt_h=.80, glass_end=3.55, lamps=[("tall", [(.26, .74), (.36, .64), (.66, .76), (.92, .86), (.80, .94), (.44, .90)])],
        grille=[[(-1, .18), (.46, .18), (.62, .46), (.38, .84), (-1, .90)]], corner=[[(.68, .10), (.88, .16), (.90, .62), (.74, .48)]], bonnet_vents=[[(1.00, .44), (1.55, .36), (1.58, .46), (1.05, .54)]],
        lamp_red=[arc(.70, -.16, .22, .075, .025, 20, 340)], pipes=[(.22, .30, .050)], intakes=[[(1.62, .46), (1.78, .44), (1.86, .70), (1.68, .68)]], lip_spoiler=(.14, .13, .016, .72)),
    "aston-martin-vanquish-2025": dict(
        lean=.16, bow=.40, grille_frame=.008, grille_vanes=6, grille_mesh=False,
        top=[(0, .58), (.03, .64), (.12, .71), (.94, .83), (1.97, .96), (2.64, 1.265), (2.90, 1.29), (3.42, 1.20), (4.55, 1.0), (4.72, 1.02), (4.85, 1.01)],
        base=1.97, header=2.64, roof_end=3.38, deck=4.56, rear_glass=4.05, belt_h=.84, glass_end=3.62, lamps=[("strip", [(.20, .62), (.28, .58), (.54, .80), (.66, .94), (.40, .95)])],
        grille=[[(-1, .12), (.50, .12), (.66, .44), (.44, .84), (-1, .90)]], corner=[box(.74, .90, .08, .40)], bonnet_vents=[[(1.05, .36), (1.50, .30), (1.53, .42), (1.10, .48)]],
        tail_panel=[box(-1, .86, -.30, -.06)], lamp_red=[box(.60, .84, -.10, -.075), box(.60, .84, -.16, -.135), box(.60, .84, -.22, -.195), box(.60, .84, -.28, -.255)], pipes=[(.32, .30, .046), (.20, .30, .046)], diffuser=(.66, .20), roof_look="carbon"),
    "ferrari-12cilindri": dict(
        lean=.13, bow=.40, fall=.05, slim=.05,
        top=[(0, .55), (.03, .62), (.12, .69), (1.14, .82), (2.02, .95), (2.68, 1.27), (2.95, 1.292), (3.42, 1.20), (4.42, .98), (4.58, .99), (4.733, .95)],
        base=2.02, header=2.68, roof_end=3.38, deck=4.44, rear_glass=4.06, belt_h=.83, glass_end=3.62, lamps=[("slit", [(.16, .52), (.27, .52), (.37, .92), (.25, .92)])],
        bands=[[(.13, -1), (.13, .50), (.27, .50), (.27, -1)]], grille=[box(-1, .62, .05, .36)], corner=[box(.74, .90, .06, .40)], tail_panel=[box(-1, .92, -.17, -.06)], lamp_red=[box(.54, .88, -.135, -.095)], pipes=[(.62, .28, .046), (.51, .28, .046)], diffuser=(.60, .18), hood=(.20, .78, .88)),
    "lexus-lfa": dict(
        lean=.10, bow=.40,
        top=[(0, .54), (.03, .60), (.12, .66), (1.045, .77), (1.64, .89), (2.32, 1.20), (2.55, 1.22), (3.1, 1.13), (4.16, .93), (4.32, .935), (4.505, .90)],
        base=1.64, header=2.32, roof_end=3.06, deck=4.18, rear_glass=3.85, belt_h=.79, glass_end=3.40, lamps=[("strip", [(.24, .62), (.32, .58), (.56, .78), (.68, .92), (.42, .94)])],
        grille=[box(-1, .44, .06, .34)], corner=[[(.54, .06), (.90, .10), (.92, .62), (.62, .48)]], bonnet_vents=[[(1.06, .22), (1.24, .20), (1.26, .40), (1.08, .42)]], lamp_red=[], round_lamps=[(.79, -.13, .058), (.62, -.13, .058)], round_plain=True,
        tail_vents=[box(.36, .90, .34, .56)], pipes=[(.085, .40, .042), (0, .47, .042)], intakes=[[(3.02, .68), (3.20, .68), (3.24, .80), (3.06, .80)], [(2.92, .24), (3.10, .24), (3.14, .44), (2.98, .44)]], lip_spoiler=(.20, .20, .030, .60)),
    "mercedes-amg-sl-63-e-perf": dict(
        lean=.11, bow=.38, grille_frame=.008,
        top=[(0, .60), (.03, .67), (.12, .74), (.93, .87), (1.74, .98), (2.36, 1.325), (2.60, 1.359), (2.95, 1.31), (3.66, 1.0), (4.4, .97), (4.705, .90)],
        base=1.74, header=2.36, roof_end=2.95, deck=3.68, rear_glass=3.55, belt_h=.87, glass_end=3.22, door1=2.98, roof_look="carbon", lamps=[("strip", [(.18, .56), (.26, .54), (.52, .84), (.60, .94), (.36, .94)])],
        grille=[[(-1, .28), (.48, .28), (.54, .62), (.46, .88), (-1, .90)]], corner=[[(.62, .06), (.92, .10), (.92, .46), (.64, .36)]], grille_bars=15, grille_mesh=False, lamp_red=[[(.50, -.16), (.95, -.17), (.95, -.09), (.48, -.10)]], pipes=[(.60, .25, .045), (.48, .25, .045)], lid=(3.72, 4.62, .70), lip_spoiler=(.16, .14, .020, .66)),
    "mercedes-benz-300-sl": dict(
        lean=.10, bow=.40, fall=.09, slim=.09, grille_frame=.010, grille_vanes=1,
        top=[(0, .58), (.03, .66), (.12, .75), (1.05, .88), (1.74, .96), (2.26, 1.27), (2.50, 1.30), (2.90, 1.22), (3.76, .94), (4.2, .84), (4.52, .62)],
        base=1.74, header=2.26, roof_end=2.88, deck=3.78, rear_glass=3.50, belt_h=.87, glass_end=3.20, door1=2.86, lamps=[("oval", (.34, .78, .12, .105))], projectors=1, drl=False,
        grille=[[(-1, .28), (.46, .30), (.56, .52), (.46, .76), (-1, .80)]], corner=[], grille_mesh=False, frame_look="chrome", handle_look="chrome", side_trim=[arc(1.05, .315, .52, .415, .022, 20, 160), arc(3.45, .315, .52, .44, .022, 20, 160)],
        intakes=[box(1.56, 1.86, .52, .68)], bonnet_vents=[], lamp_red=[], round_lamps=[(.72, -.10, .048)], round_plain=True, pipes=[(.40, .24, .028)], strakes=(), dark_lower=False, hood=(.34, .46, .60)),

    # ── Bugatti
    "bugatti-chiron-super-sport": dict(
        lamps=[("slit", [(.20, .46), (.27, .44), (.40, .74), (.50, .93), (.38, .94)])], grille=[[(-1, .05), (.17, .05), (.215, .45), (.16, .84), (-1, .98)]], corner=[[(.30, .08), (.56, .10), (.56, .44), (.34, .44)], [(.64, .10), (.88, .16), (.90, .66), (.68, .52)]],
        side_trim=[arc(2.42, .60, .64, .48, .034, -82, 98)], intakes=[[(2.66, .36), (2.84, .34), (2.96, .60), (2.86, .86), (2.70, .88)]], tail_panel=[box(-1, .95, -.30, -.10)], lamp_red=[box(-1, .94, -.085, -.055)], pipes=[(.56, .30, .046), (.56, .41, .046)], cover_width=(.22, .26), diffuser=(.72, .28)),
    "bugatti-tourbillon": dict(
        pull=.050,
        lamps=[("slit", [(.20, .48), (.25, .46), (.38, .78), (.48, .94), (.34, .94)])], grille=[[(-1, .05), (.19, .05), (.235, .45), (.17, .84), (-1, .98)]], corner=[[(.32, .08), (.86, .14), (.88, .64), (.38, .44)]],
        side_trim=[arc(2.42, .58, .66, .47, .032, -82, 98)], intakes=[[(2.72, .34), (2.92, .32), (3.02, .58), (2.90, .82), (2.74, .84)]], tail_panel=[box(-1, .92, -.30, -.10)], lamp_red=[box(-1, .94, -.080, -.050)], pipes=[], cover_width=(.24, .34), slats=5, diffuser=(.78, .32), hood=(.30, .30, .44)),
    "bugatti-veyron-16-4": dict(
        lamps=[("strip", [(.22, .58), (.32, .55), (.56, .80), (.60, .90), (.38, .92)])], grille=[[(-1, .08), (.17, .08), (.205, .45), (.15, .84), (-1, .96)]], corner=[[(.28, .12), (.56, .14), (.56, .48), (.32, .48)], box(.64, .86, .16, .50)],
        side_trim=[arc(2.30, .62, .66, .46, .024, -75, 95)], intakes=[[(2.58, .34), (2.78, .34), (2.84, .52), (2.66, .54)]], tail_panel=[box(-1, .50, -.24, -.06)], lamp_red=[], round_lamps=[(.80, -.15, .066), (.60, -.15, .066)], round_plain=True, pipes=[(0, .30, .070)], cover_width=(.26, .30), lip_spoiler=(.42, .30, .020, .66)),
    "bugatti-eb110-super-sport": dict(
        lamps=[("twin", [(.18, .58), (.34, .56), (.44, .90), (.28, .92)])], grille=[[(-1, .30), (.075, .30), (.095, .55), (.06, .76), (-1, .80)], box(-1, .60, .04, .22)], corner=[box(.68, .88, .06, .36)], drl=False,
        intakes=[box(2.58, 2.80, .68, .78), [(2.52, .28), (2.74, .28), (2.78, .44), (2.58, .44)]], tail_panel=[box(-1, .92, -.26, -.05)], lamp_red=[], round_lamps=[(.78, -.155, .068), (.58, -.155, .068)], pipes=[(.12, .28, .046)], wing=dict(d=3.98, h=.98, half=.72, struts=.50, chord=.30, look="paint", end_low=.10), slats=6, cover_width=(.40, .46)),

    # ── Ferrari, mid-engined
    "ferrari-288-gto": dict(
        lamps=[("popup", None)], projectors=0, drl=False, corner=[box(.62, .86, .30, .62)], grille=[box(-1, .54, .30, .64)], intakes=[[(2.52, .46), (2.78, .48), (2.80, .66), (2.58, .66)]], tail_panel=[box(-1, .90, -.24, -.06)], lamp_red=[], round_lamps=[(.74, -.15, .072), (.52, -.15, .072)],
        pipes=[(.58, .24, .040), (.47, .24, .040)], tail_vents=[], dark_lower=False, lip_spoiler=(.20, .20, .060, .92), slats=5, cover_look="trim", waist=.44, bonnet_vents=[]),
    "ferrari-458-speciale": dict(
        lamps=[("tall", [(.26, .76), (.32, .68), (.66, .78), (1.02, .90), (.88, .95), (.46, .92)])], grille=[box(-1, .52, .08, .42)], corner=[box(.64, .88, .10, .46)], bonnet_vents=[[(.62, .14), (.84, .12), (.86, .34), (.66, .38)]],
        intakes=[[(2.84, .24), (3.02, .26), (3.08, .40), (2.94, .40)]], lamp_red=[], round_lamps=[(.76, -.06, .070)], tail_panel=[box(-1, .60, -.24, -.10)], pipes=[(.28, .48, .050)], slats=3, cover_width=(.42, .46), lip_spoiler=(.16, .14, .030, .66), diffuser=(.72, .24)),
    "ferrari-laferrari": dict(
        pull=.085, drop=.060,
        lamps=[("tall", [(.30, .74), (.36, .66), (.66, .74), (1.00, .88), (.84, .94), (.46, .90)])], grille=[box(-1, .16, .10, .40), [(.20, .06), (.62, .08), (.62, .34), (.22, .44)]], corner=[[(.68, .08), (.90, .14), (.92, .62), (.74, .50)]], bonnet_vents=[[(.62, .08), (.98, .06), (1.02, .30), (.74, .36)]],
        intakes=[[(2.70, .30), (3.02, .28), (3.10, .46), (3.00, .74), (2.90, .72)]], roof_look="carbon", lamp_red=[], round_lamps=[(.74, -.07, .068)], round_plain=True, tail_panel=[box(-1, .88, -.28, -.14)], pipes=[(.56, .46, .044), (.44, .46, .044)], cover_width=(.34, .42), slats=4, diffuser=(.74, .30), lip_spoiler=(.16, .15, .020, .56)),
    "ferrari-sf90-stradale": dict(
        drop=.060,
        lamps=[("slit", [(.20, .52), (.25, .50), (.40, .78), (.52, .94), (.34, .94)])], grille=[box(-1, .44, .08, .30)], corner=[[(.52, .06), (.90, .12), (.92, .56), (.60, .40)]], bonnet_vents=[[(.46, .20), (.58, .18), (.60, .50), (.50, .52)]],
        intakes=[[(2.74, .56), (3.04, .54), (3.12, .74), (2.92, .78)], [(2.80, .22), (3.00, .22), (3.06, .38), (2.90, .38)]], lamp_red=[box(.66, .90, -.13, -.085), box(.40, .62, -.13, -.085)], tail_panel=[box(-1, .92, -.28, -.15)], pipes=[(.34, .58, .055)], cover_width=(.36, .44), slats=3, diffuser=(.74, .26), roof_look="carbon"),
    "ferrari-296-gtb": dict(
        lamps=[("strip", [(.24, .64), (.30, .61), (.48, .78), (.58, .93), (.36, .92)])], grille=[box(-1, .50, .08, .34)], corner=[[(.60, .08), (.90, .14), (.90, .48), (.66, .42)]], intakes=[[(2.66, .52), (3.00, .58), (3.10, .78), (2.86, .78)]],
        lamp_red=[box(.52, .90, -.12, -.085)], tail_panel=[box(-1, .88, -.27, -.14)], pipes=[(0, .56, .060)], cover_width=(.34, .40), slats=3, diffuser=(.74, .26)),
    "ferrari-f80": dict(
        drop=.045,
        lamps=[("slit", [(.14, .50), (.26, .50), (.36, .93), (.24, .94)])], grille=[box(-1, .30, .06, .26)], corner=[[(.38, .05), (.92, .10), (.94, .58), (.46, .34)]], bonnet_vents=[[(.60, .06), (1.00, .06), (1.10, .46), (.72, .52)]],
        intakes=[[(2.66, .60), (2.98, .54), (3.10, .74), (2.80, .80)], [(2.70, .20), (3.00, .20), (3.06, .46), (2.84, .46)]], roof_look="carbon", tail_panel=[box(-1, .94, -.16, -.03)], lamp_red=[box(.30, .92, -.115, -.080)], pipes=[(0, .46, .060)], cover_width=(.24, .28), slats=6, cover_look="trim", diffuser=(.80, .32), wing=dict(d=4.46, h=.99, half=.80, struts=.46, chord=.30, ends=False)),

    # ── Lamborghini
    "lamborghini-miura-p400sv": dict(
        pull=.02,
        lamps=[("oval", (.62, .68, .17, .135))], projectors=1, drl=False, grille=[box(-1, .62, .30, .66)], corner=[], bonnet_vents=[[(.72, .10), (1.00, .10), (1.00, .30), (.72, .30)]], intakes=[[(2.46, .52), (2.60, .50), (2.72, .70), (2.52, .72)], box(2.44, 2.64, .22, .32)],
        lamp_red=[box(.56, .88, -.17, -.10)], tail_panel=[box(-1, .50, -.24, -.04)], pipes=[(.34, .22, .036), (.24, .22, .036)], slats=6, cover_look="trim", cover_width=(.44, .52), dark_lower=False, strakes=(), sill=.11, side_trim=[], diffuser=(.40, .05)),
    "lamborghini-huracan-sto": dict(
        drop=.045,
        lamps=[("strip", [(.18, .62), (.26, .58), (.48, .82), (.58, .94), (.36, .94)])], grille=[box(-1, .26, .06, .26)], corner=[[(.34, .05), (.92, .10), (.94, .66), (.66, .50), (.56, .28)]], bonnet_vents=[[(.66, .30), (.94, .26), (.98, .52), (.72, .58)], [(.98, .62), (1.24, .60), (1.26, .72), (1.02, .76)]],
        intakes=[[(2.64, .30), (2.92, .28), (3.00, .50), (2.86, .74), (2.74, .70)]], lamp_red=[[(.56, -.17), (.92, -.14), (.92, -.10), (.56, -.12)]], tail_panel=[box(-1, .94, -.32, -.19)], pipes=[(.18, .54, .060)], slats=5, cover_look="trim", cover_width=(.36, .46), wing=dict(d=4.16, h=1.13, half=.82, struts=.40, chord=.32, end_look="paint"), diffuser=(.78, .28), scoop=(1.98, .17, .07, .9)),
    "lamborghini-revuelto": dict(
        drop=.040,
        lamps=[("slit", [(.20, .56), (.25, .54), (.42, .80), (.50, .94), (.38, .94)])], grille=[box(-1, .30, .05, .22)], corner=[[(.36, .05), (.92, .08), (.94, .62), (.72, .46), (.54, .24)]], intakes=[[(2.72, .56), (3.06, .50), (3.16, .72), (2.84, .80)], [(2.78, .22), (3.06, .20), (3.12, .40), (2.90, .42)]],
        tail_panel=[box(-1, .95, -.24, -.06)], lamp_red=[[(.50, -.15), (.70, -.11), (.94, -.11), (.94, -.085), (.68, -.085), (.50, -.12)], [(.50, -.19), (.70, -.22), (.94, -.22), (.94, -.195), (.72, -.195), (.50, -.165)]], pipes=[(.11, .60, .062)], slats=5, cover_width=(.26, .34), cover_look="trim", diffuser=(.82, .36), roof_look="paint"),

    # ── McLaren
    "mclaren-f1": dict(
        lamps=[("oval", (.34, .74, .21, .125))], drl=False, grille=[box(-1, .10, .14, .34), [(.18, .10), (.58, .12), (.62, .42), (.24, .42)]], corner=[], intakes=[[(2.66, .26), (2.84, .26), (2.90, .46), (2.74, .48)]], lamp_red=[], round_lamps=[(.74, -.11, .062), (.55, -.11, .062)], tail_panel=[box(-1, .88, -.20, -.02)],
        pipes=[(.07, .30, .040), (.19, .30, .040)], slats=3, cover_width=(.22, .30), scoop=(1.95, .105, .050, .9), bonnet_vents=[[(.72, .52), (.96, .48), (.98, .60), (.78, .66)]], dark_lower=False),
    "mclaren-f1-gtr": dict(plate=False, reflectors=False, 
        lamps=[("oval", (.34, .74, .21, .125))], drl=False, grille=[box(-1, .50, .10, .46)], corner=[box(.62, .84, .14, .48)], intakes=[[(2.62, .26), (2.84, .26), (2.90, .50), (2.72, .50)], box(2.60, 2.78, .62, .72)], lamp_red=[], round_lamps=[(.74, -.11, .062), (.55, -.11, .062)], tail_panel=[box(-1, .90, -.22, -.02)],
        pipes=[(.10, .26, .050)], slats=5, cover_width=(.24, .32), scoop=(1.95, .12, .060, .9), wing=dict(d=3.96, h=1.05, half=.90, struts=.28, chord=.30), bonnet_vents=[[(.56, .10), (.80, .10), (.82, .44), (.60, .46)]], diffuser=(.74, .24)),
    "mclaren-p1": dict(
        pull=.080,
        lamps=[("strip", arc(.46, .76, .26, .18, .070, -170, 60, 16))], projectors=0, grille=[box(-1, .30, .06, .26)], corner=[[(.38, .05), (.88, .10), (.90, .60), (.60, .44), (.48, .24)]], bonnet_vents=[[(.66, .16), (1.06, .12), (1.10, .44), (.76, .50)]], intakes=[[(2.62, .34), (2.96, .30), (3.08, .56), (2.90, .78), (2.76, .72)]],
        tail_panel=[box(-1, .92, -.26, -.05)], lamp_red=[[(-1, -.030), (.60, -.030), (.92, -.10), (.92, -.20), (.895, -.20), (.895, -.11), (.58, -.050), (-1, -.050)]], pipes=[(0, .52, .075)], slats=0, cover_width=(.18, .24), scoop=(2.0, .11, .060, 1.0), roof_look="carbon", diffuser=(.80, .32), wing=dict(d=4.22, h=.96, half=.80, struts=.34, chord=.30, ends=False, look="paint")),
    "mclaren-675lt": dict(
        pull=.065,
        lamps=[("strip", arc(.44, .76, .25, .17, .075, -170, 60, 16))], projectors=1, grille=[box(-1, .32, .05, .24)], corner=[[(.40, .05), (.92, .10), (.94, .58), (.58, .36)]], intakes=[[(2.56, .34), (2.92, .28), (3.08, .52), (2.94, .76), (2.76, .66)]],
        tail_panel=[box(-1, .94, -.27, -.05)], lamp_red=[[(.50, -.085), (.92, -.10), (.92, -.20), (.895, -.20), (.895, -.125), (.50, -.110)]], pipes=[(.14, .58, .058)], slats=4, cover_width=(.26, .32), cover_look="trim", diffuser=(.80, .30), lip_spoiler=(.24, .24, .050, .90), lip_look="trim"),
    "mclaren-750s": dict(
        pull=.060,
        lamps=[("twin", [(.26, .62), (.34, .56), (.68, .74), (.80, .90), (.54, .94), (.34, .84)])], projectors=1, grille=[box(-1, .56, .05, .26)], corner=[[(.64, .05), (.92, .10), (.94, .44), (.70, .34)]], intakes=[[(2.44, .66), (2.92, .62), (3.02, .74), (2.60, .775)]], handles=False,
        tail_panel=[box(-1, .94, -.26, -.05)], lamp_red=[[(.42, -.075), (.93, -.10), (.93, -.21), (.905, -.21), (.905, -.12), (.42, -.095)]], pipes=[(.13, .62, .062)], slats=3, cover_width=(.24, .32), diffuser=(.80, .30), lip_spoiler=(.26, .26, .030, .86), lip_look="trim", roof_look="carbon"),
    "mclaren-artura": dict(
        lamps=[("slit", [(.26, .60), (.32, .56), (.52, .78), (.64, .93), (.42, .93)])], grille=[box(-1, .34, .05, .22)], corner=[[(.42, .05), (.90, .10), (.92, .52), (.56, .32)]], intakes=[[(2.54, .32), (2.88, .30), (2.98, .54), (2.84, .76), (2.68, .68)]],
        tail_panel=[box(-1, .94, -.27, -.05)], lamp_red=[[(.46, -.095), (.93, -.110), (.93, -.130), (.46, -.115)], [(.46, -.16), (.93, -.175), (.93, -.190), (.46, -.175)]], pipes=[(.14, .60, .060)], slats=3, cover_width=(.24, .30), diffuser=(.76, .28)),
    "mclaren-w1": dict(
        drop=.055, pull=.070,
        lamps=[("slit", [(.22, .58), (.28, .54), (.50, .76), (.62, .92), (.40, .92)])], grille=[box(-1, .40, .05, .28)], corner=[[(.48, .05), (.94, .10), (.95, .66), (.66, .46)]], bonnet_vents=[[(.58, .14), (1.00, .10), (1.04, .48), (.70, .54)]], intakes=[[(2.44, .26), (2.96, .22), (3.08, .54), (2.90, .78), (2.66, .66)]],
        tail_panel=[box(-1, .94, -.30, -.07)], lamp_red=[box(.52, .93, -.125, -.100)], pipes=[(.11, .56, .060)], slats=3, cover_width=(.18, .24), scoop=(2.0, .10, .055, 1.0), diffuser=(.84, .40), wing=dict(d=4.20, h=.92, half=.86, struts=.42, chord=.34, ends=False, look="paint"), roof_look="carbon"),
}

CARS |= {
    # ── Other mid-engined road cars
    "aston-martin-valkyrie": dict(
        pull=.110, drop=.050,
        lamps=[("twin", [(.40, .66), (.46, .60), (.66, .72), (.72, .84), (.56, .86)])], grille=[box(-1, .22, .10, .44)], corner=[[(.30, .04), (.90, .08), (.90, .40), (.40, .34)]], intakes=[[(2.36, .22), (2.90, .20), (3.00, .44), (2.60, .50)]], roof_look="carbon",
        tail_panel=[], lamp_red=[box(.56, .90, -.05, -.030)], pipes=[], top_pipes=[(3.95, .055, .045)], slats=0, cover_width=(.12, .14), scoop=(1.85, .13, .070, 1.3), diffuser=(.90, .42), strakes=(-.6, -.3, .3, .6), handles=False, flap=None),
    "rimac-nevera": dict(
        lamps=[("strip", [(.22, .60), (.30, .57), (.50, .78), (.60, .93), (.38, .93)])], grille=[box(-1, .40, .06, .30)], corner=[[(.50, .05), (.90, .10), (.92, .52), (.58, .38)]], side_trim=[arc(2.62, .60, .48, .32, .026, -80, 80)], side_trim_look="trim", intakes=[[(2.66, .40), (2.94, .36), (3.02, .58), (2.86, .74), (2.70, .66)]],
        tail_panel=[box(-1, .92, -.32, -.14)], lamp_red=[box(-1, .94, -.110, -.080)], pipes=[], slats=0, cover_width=(.34, .42), diffuser=(.78, .32), bonnet_vents=[[(.62, .20), (.92, .16), (.96, .46), (.70, .52)]], roof_look="carbon"),
    "koenigsegg-jesko": dict(
        lamps=[("twin", [(.30, .66), (.38, .58), (.66, .74), (.78, .90), (.50, .92)])], grille=[box(-1, .46, .05, .28)], corner=[[(.56, .05), (.92, .10), (.94, .60), (.66, .42)]], bonnet_vents=[[(.60, .28), (.90, .24), (.94, .50), (.68, .56)]], intakes=[[(2.58, .44), (2.96, .36), (3.06, .60), (2.84, .78), (2.66, .74)]],
        tail_panel=[box(-1, .94, -.28, -.07)], lamp_red=[arc(.70, -.155, .24, .070, .020, 0, 359)], pipes=[(0, .40, .085)], slats=5, cover_width=(.28, .36), diffuser=(.84, .36), wing=dict(d=4.14, h=1.12, half=.86, struts=.30, chord=.34, end_low=.05, ends=True), roof_look="carbon"),
    "pagani-zonda-cinque": dict(
        lamps=[("twin", [(.34, .66), (.40, .58), (.72, .64), (.78, .76), (.66, .84), (.40, .80)])], drl=False, grille=[box(-1, .16, .10, .46), [(.22, .06), (.60, .08), (.64, .40), (.26, .40)]], corner=[[(.68, .08), (.90, .14), (.90, .56), (.72, .46)]], intakes=[[(2.44, .24), (2.72, .24), (2.80, .46), (2.56, .48)], box(2.50, 2.78, .62, .74)],
        tail_panel=[box(-1, .90, -.26, -.03)], lamp_red=[], round_lamps=[(.80, -.06, .040), (.80, -.15, .040)], round_plain=True, pipes=[(.060, .50, .050), (.060, .61, .050)], slats=5, cover_width=(.34, .42), scoop=(1.72, .12, .080, 1.0), wing=dict(d=3.98, h=1.08, half=.84, struts=.26, chord=.32), diffuser=(.80, .28), roof_look="carbon"),
    "pagani-huayra-bc": dict(
        lamps=[("twin", [(.34, .68), (.40, .60), (.70, .68), (.78, .82), (.60, .88), (.40, .84)])], grille=[[(-1, .28), (.24, .30), (.30, .50), (.22, .70), (-1, .74)], box(-1, .50, .05, .20)], corner=[[(.56, .05), (.92, .10), (.92, .54), (.60, .38)]], intakes=[[(2.62, .26), (2.90, .24), (2.96, .48), (2.74, .50)], [(2.62, .62), (2.84, .60), (2.90, .72), (2.68, .74)]],
        tail_panel=[box(-1, .90, -.26, -.05)], lamp_red=[], round_lamps=[(.80, -.07, .040), (.68, -.14, .040), (.80, -.20, .040)], round_plain=True, pipes=[(.060, .46, .050), (.060, .57, .050)], slats=4, cover_width=(.30, .36), wing=dict(d=4.14, h=1.05, half=.84, struts=.30, chord=.32), diffuser=(.82, .32), roof_look="carbon"),
    "pagani-utopia": dict(
        lamps=[("oval", (.52, .72, .24, .125))], grille=[[(-1, .22), (.34, .26), (.46, .44), (.34, .64), (-1, .68)]], corner=[[(.60, .10), (.88, .14), (.88, .46), (.66, .40)]], side_trim=[arc(2.66, .60, .36, .26, .020, -90, 90)], intakes=[[(2.70, .44), (2.92, .42), (2.96, .62), (2.78, .70)]],
        tail_panel=[box(-1, .56, -.26, -.04)], lamp_red=[], round_lamps=[(.82, -.02, .046), (.82, -.13, .046)], pipes=[(.055, .44, .048), (.055, .55, .048)], slats=3, cover_width=(.30, .36), dark_lower=False, diffuser=(.76, .26)),
    "maserati-mc20": dict(
        lamps=[("tall", [(.34, .78), (.42, .68), (.74, .78), (.94, .88), (.78, .94), (.50, .92)])], grille=[[(-1, .14), (.52, .16), (.66, .32), (.50, .50), (-1, .54)]], corner=[[(.72, .10), (.90, .14), (.90, .40), (.76, .34)]], grille_bars=9, grille_mesh=False, intakes=[[(2.84, .60), (3.06, .58), (3.12, .74), (2.92, .76)]],
        lamp_red=[[(.44, -.13), (.93, -.115), (.93, -.075), (.44, -.10)]], pipes=[(.20, .50, .055)], slats=5, cover_width=(.38, .44), diffuser=(.76, .26)),
    "ford-gt-2017": dict(
        drop=.050, pull=.075,
        lamps=[("strip", [(.30, .70), (.38, .62), (.64, .74), (.82, .88), (.56, .93)])], grille=[box(-1, .46, .06, .30)], corner=[[(.56, .06), (.90, .12), (.90, .56), (.62, .42)]], bonnet_vents=[[(.62, .10), (.92, .08), (.96, .36), (.70, .42)]], intakes=[[(2.50, .26), (3.02, .22), (3.10, .56), (2.90, .78), (2.66, .70)]],
        tail_panel=[box(-1, .50, -.24, -.06)], lamp_red=[], round_lamps=[(.72, -.15, .092)], round_plain=True, pipes=[(.10, .60, .060)], slats=3, cover_width=(.18, .22), diffuser=(.80, .32), roof_look="paint", lip_spoiler=(.24, .24, .030, .86)),
    "ford-gt40-mk2": dict(plate=False, reflectors=False, 
        drop=.095, pull=.02,
        lamps=[("twin", [(.34, .60), (.56, .58), (.72, .80), (.66, .90), (.42, .88)])], drl=False, grille=[box(-1, .40, .22, .48)], corner=[box(.54, .74, .22, .46)], bonnet_vents=[[(.62, .08), (.84, .08), (.84, .44), (.62, .40)]], intakes=[[(2.38, .28), (2.58, .28), (2.62, .46), (2.44, .46)], box(2.44, 2.60, .58, .70)],
        tail_panel=[box(-1, .92, -.24, -.04)], lamp_red=[], round_lamps=[(.72, -.12, .052)], round_plain=True, pipes=[(.07, .50, .050)], slats=3, cover_width=(.30, .36), dark_lower=False, strakes=(), lip_spoiler=(.10, .10, .030, .90), side_trim=[box(1.45, 2.95, .17, .20)], flap=None),
    "gordon-murray-t50": dict(
        lamps=[("oval", (.48, .74, .20, .115))], grille=[[(-1, .14), (.42, .16), (.50, .30), (-1, .36)]], corner=[[(.58, .12), (.82, .16), (.82, .42), (.62, .36)]], intakes=[[(2.66, .30), (2.86, .30), (2.90, .48), (2.72, .50)]], tail_panel=[box(-1, .92, -.34, -.05)], lamp_red=[], round_lamps=[(.74, -.13, .068)], round_plain=True,
        pipes=[(.50, .60, .050)], slats=3, cover_width=(.24, .30), scoop=(1.82, .11, .075, 1.3), dark_lower=False, fan=(0, .58, .20), diffuser=(.80, .28)),
    "chevrolet-corvette-zr1-c8": dict(
        drop=.050,
        lamps=[("strip", [(.22, .62), (.30, .58), (.56, .80), (.70, .93), (.42, .93)])], grille=[box(-1, .36, .06, .36)], corner=[[(.44, .05), (.92, .10), (.94, .62), (.62, .46)]], bonnet_vents=[[(.66, .18), (.94, .14), (.98, .46), (.74, .50)]], intakes=[[(2.80, .34), (3.04, .30), (3.16, .56), (3.06, .80), (2.92, .74)]],
        tail_panel=[box(-1, .54, -.24, -.08)], lamp_red=[[(.62, -.19), (.93, -.18), (.95, -.10), (.60, -.10)]], pipes=[(.06, .34, .046), (.18, .34, .046)], slats=5, cover_width=(.42, .48), wing=dict(d=4.38, h=1.12, half=.88, struts=.40, chord=.30), diffuser=(.66, .22), roof_look="carbon", fin=None),
    "jaguar-xj220": dict(
        pull=.02,
        lamps=[("slit", [(.44, .54), (.58, .52), (.70, .80), (.60, .88), (.48, .80)])], drl=False, projectors=0, grille=[[(-1, .28), (.44, .30), (.52, .42), (-1, .48)]], corner=[], intakes=[[(2.62, .50), (2.96, .46), (3.02, .66), (2.78, .70)]], tail_panel=[box(-1, .88, -.24, -.08)], lamp_red=[box(.48, .86, -.17, -.12)],
        pipes=[(.36, .22, .040), (.25, .22, .040)], slats=0, cover_width=(.42, .50), dark_lower=False, lip_spoiler=(.18, .18, .030, .80), diffuser=(.70, .20)),
    "porsche-918-spyder": dict(
        lamps=[("strip", [(.32, .68), (.40, .60), (.68, .74), (.84, .88), (.62, .94), (.42, .88)])], grille=[box(-1, .26, .06, .28)], corner=[[(.34, .05), (.90, .10), (.92, .52), (.44, .34)]], intakes=[[(2.72, .40), (2.96, .36), (3.04, .58), (2.88, .74), (2.76, .68)]],
        tail_panel=[box(-1, .86, -.26, -.09)], lamp_red=[[(.54, -.115), (.93, -.095), (.93, -.060), (.54, -.085)]], pipes=[], top_pipes=[(3.35, .17, .050)], slats=0, cover_width=(.14, .18), roof_look="carbon", diffuser=(.80, .32), wing=dict(d=4.22, h=.99, half=.76, struts=.40, chord=.24, ends=False)),
    "porsche-carrera-gt": dict(
        lamps=[("oval", (.56, .73, .26, .120))], grille=[box(-1, .30, .10, .36)], corner=[[(.38, .08), (.84, .12), (.86, .54), (.48, .42)]], intakes=[[(2.70, .34), (2.96, .30), (3.04, .54), (2.88, .74), (2.76, .66)]], lamp_red=[[(.56, -.14), (.93, -.10), (.93, -.055), (.56, -.085)]],
        tail_panel=[box(-1, .88, -.32, -.18)], pipes=[(.34, .30, .060)], slats=7, cover_look="trim", cover_width=(.26, .32), roof_look="carbon", lip_spoiler=(.26, .22, .025, .72), diffuser=(.74, .24)),
    "mercedes-amg-one": dict(
        pull=.060, drop=.055,
        lamps=[("slit", [(.28, .62), (.34, .57), (.54, .74), (.66, .90), (.44, .91)])], grille=[box(-1, .56, .05, .32)], corner=[[(.64, .05), (.92, .10), (.93, .52), (.70, .36)]], bonnet_vents=[[(.66, .22), (1.00, .18), (1.04, .48), (.76, .54)]], intakes=[[(2.66, .26), (3.00, .22), (3.08, .46), (2.84, .54)]], roof_look="carbon",
        tail_panel=[box(-1, .92, -.28, -.05)], lamp_red=[box(.56, .92, -.085, -.068), box(.56, .92, -.120, -.103), box(.56, .92, -.155, -.138)], pipes=[(0, .44, .085), (.14, .44, .035)], slats=0, cover_width=(.14, .18), scoop=(1.95, .12, .070, 1.2), diffuser=(.84, .38), wing=dict(d=4.30, h=1.04, half=.78, struts=.36, chord=.30, ends=False)),

    # ── Le Mans cars and their road versions
    "mercedes-benz-clk-gtr": dict(
        lamps=[("twin", [(.20, .58), (.40, .56), (.50, .86), (.30, .90)])], drl=False, grille=[[(-1, .42), (.18, .42), (.24, .72), (-1, .84)], box(-1, .56, .06, .28)], corner=[box(.64, .88, .08, .40)], bonnet_vents=[[(.66, .30), (.96, .28), (.98, .56), (.70, .58)]], intakes=[[(2.66, .26), (2.98, .24), (3.04, .48), (2.80, .50)], box(2.72, 2.96, .60, .72)],
        lamp_red=[[(.50, -.17), (.92, -.17), (.92, -.10), (.50, -.10)]], tail_panel=[box(-1, .92, -.34, -.20)], pipes=[(0.5, .24, .045)], slats=4, cover_width=(.24, .32), scoop=(2.1, .15, .075, 1.1), wing=dict(d=4.50, h=1.09, half=.92, struts=.34, chord=.30, look="paint"), diffuser=(.78, .26)),
    "nissan-r390-gt1": dict(
        lamps=[("oval", (.44, .74, .22, .115))], drl=False, grille=[box(-1, .48, .08, .38)], corner=[box(.58, .84, .10, .44)], bonnet_vents=[[(.60, .10), (.88, .10), (.90, .46), (.66, .50)]], intakes=[[(2.66, .24), (2.98, .22), (3.04, .44), (2.82, .46)], box(2.66, 2.90, .58, .70)],
        lamp_red=[], round_lamps=[(.78, -.12, .056), (.62, -.12, .056)], round_plain=True, tail_panel=[box(-1, .92, -.30, -.03)], pipes=[(.50, .22, .048)], slats=5, cover_width=(.26, .34), wing=dict(d=4.24, h=1.06, half=.90, struts=.30, chord=.30, look="paint"), diffuser=(.80, .28)),
    "porsche-911-gt1-strassenversion": dict(
        lamps=[("oval", (.42, .74, .24, .125))], drl=False, grille=[box(-1, .36, .08, .38)], corner=[[(.46, .08), (.84, .12), (.86, .50), (.54, .42)]], intakes=[[(2.58, .26), (2.84, .24), (2.90, .44), (2.70, .46)], box(2.60, 2.86, .62, .74)], lamp_red=[[(.44, -.16), (.94, -.12), (.94, -.06), (.44, -.10)]],
        tail_panel=[box(-1, .88, -.32, -.19)], pipes=[(.42, .24, .055)], slats=6, cover_look="trim", cover_width=(.30, .38), scoop=(2.0, .14, .080, 1.1), wing=dict(d=4.30, h=1.07, half=.88, struts=.40, chord=.30, look="paint"), diffuser=(.74, .24)),
    "toyota-gt-one-ts020": dict(
        lamps=[("twin", [(.30, .70), (.38, .64), (.62, .72), (.72, .86), (.48, .90)])], drl=False, grille=[box(-1, .46, .06, .46)], corner=[], bonnet_vents=[[(.50, .12), (1.10, .10), (1.16, .50), (.60, .54)]], intakes=[[(2.30, .24), (2.96, .22), (3.06, .48), (2.66, .56)]], tail_panel=[box(-1, .94, -.24, -.03)], lamp_red=[box(.74, .92, -.15, -.09)], pipes=[(.44, .20, .050)], slats=3, cover_width=(.18, .24),
        scoop=(2.0, .13, .080, 1.2), wing=dict(d=4.50, h=1.03, half=.94, struts=.24, chord=.30, look="paint"), diffuser=(.86, .30), handles=False, flap=None),
    "porsche-917k": dict(plate=False, reflectors=False, 
        drop=.110, pull=.02,
        lamps=[("twin", [(.34, .60), (.60, .56), (.78, .74), (.66, .88), (.42, .84)])], drl=False, grille=[box(-1, .36, .16, .44)], corner=[], bonnet_vents=[[(.56, .08), (.78, .08), (.80, .40), (.58, .40)]], intakes=[[(2.32, .44), (2.50, .44), (2.54, .60), (2.38, .62)]], tail_panel=[box(-1, .90, -.28, -.06)], lamp_red=[], round_lamps=[(.74, -.12, .048)], round_plain=True,
        pipes=[(.48, .26, .046), (.34, .26, .046)], slats=7, cover_width=(.30, .46), cover_look="trim", dark_lower=False, strakes=(), lip_spoiler=(.34, .34, .060, .88), handles=False, flap=None),
    "sauber-mercedes-c9": dict(plate=False, reflectors=False, 
        lamps=[("twin", [(.24, .62), (.42, .60), (.52, .84), (.34, .88)])], drl=False, grille=[box(-1, .44, .10, .44)], corner=[], intakes=[[(2.44, .36), (2.72, .34), (2.80, .54), (2.56, .56)]], tail_panel=[box(-1, .94, -.28, -.04)], lamp_red=[box(.72, .90, -.16, -.09)], pipes=[(.40, .24, .060)], slats=4, cover_width=(.20, .28), dark_lower=False, handles=False, flap=None,
        lip_spoiler=(.34, .34, .100, .94), diffuser=(.84, .24)),
}


# ── Fronts redrawn from the photo checklists of the mid-engined cars. These win over the entries above and over fleet_forms.py.
def arch(foot, wide, top):
    """A horseshoe, as half an outline: half width at the foot, at its widest, and the height of the crown."""
    return [(-1, .05), (foot, .05), (foot + (wide - foot) * .7, .22), (wide, .42), (wide * .97, .58 * top + .06), (wide * .84, .76 * top + .05), (wide * .62, .90 * top + .03), (wide * .34, .97 * top + .01), (-1, top)]


FRONTS = {
    "aston-martin-valkyrie": dict(
        broad=1.3, wing_up=.055,
        lamps=[("oval", (.33, .80, .15, .105))], eyes=(3, .019), drl=False, grille=[], splitter=True, corner_mesh=False,
        corner=[[(.13, .05), (.93, .08), (.93, .46), (.60, .56), (.17, .50)]], blades=[("corner0", .42, "trim", .010)],
        bonnet_vents=[[(.86, -1), (.86, .24), (1.00, .28), (1.00, -1)]]),
    "bugatti-chiron-super-sport": dict(
        lean=.09, lamps=[("slit", [(.16, .42), (.24, .41), (.40, .78), (.46, .95), (.30, .95)])], eyes=(4, .021), drl_top=True, corner_mesh=True,
        grille=[arch(.155, .215, .98)], grille_round=.006, grille_frame=.011, frame_metal="trim",
        corner=[[(.27, .06), (.74, .08), (.75, .58), (.33, .54)], [(.80, .10), (.92, .14), (.93, .64), (.82, .58)]], blades=[("corner0", .5, "trim", .009)], spine=(.10, 1.16, .012, .10)),
    "bugatti-tourbillon": dict(
        lean=.11, lamps=[("slit", [(.15, .46), (.21, .45), (.36, .82), (.42, .95), (.27, .95)])], eyes=(4, .016), drl=True, corner_mesh=True, splitter=True,
        grille=[arch(.215, .285, .88)], grille_round=.006, grille_frame=.010, frame_metal="trim",
        corner=[[(.33, .05), (.93, .11), (.95, .78), (.43, .56)]], blades=[("corner0", .46, "paint", .015)], spine=(.10, 1.20, .015, .12)),
    "bugatti-veyron-16-4": dict(
        lamps=[("strip", [(.19, .58), (.34, .56), (.50, .84), (.47, .90), (.31, .89)])], eyes=(3, .036), drl=False, corner_mesh=True,
        grille=[arch(.155, .215, .97)], grille_round=.006, grille_frame=.015,
        corner=[[(.30, .08), (.86, .10), (.86, .46), (.31, .46)]], spine=(.10, 1.08, .008, .07)),
    "ferrari-288-gto": dict(
        popup_lid=True, corner=[], grille=[[(-1, .14), (.66, .14), (.66, .66), (-1, .66)]], grille_vanes=6, frame_metal="trim", grille_mesh=False,
        grille_lamps=[(.37, .315, .050, .034), (.54, .315, .050, .034)], 
        bonnet_vents=[[(.34, -1), (.34, .30), (.74, .34), (.74, -1)]], slats_in=[("vent0", 7, "paint")]),
    "ferrari-296-gtb": dict(
        lean=.07, bow=.52, lamps=[("strip", [(.25, .68), (.31, .64), (.50, .80), (.60, .92), (.42, .94)])], eyes=(2, .026), drl_top=True, corner_mesh=True,
        grille=[[(-1, .04), (.58, .04), (.64, .30), (.54, .46), (-1, .46)]], blades=[("grille0", .34, "paint", .013)], corner=[[(.71, .06), (.91, .10), (.93, .54), (.73, .46)]]),
    "ferrari-458-speciale": dict(
        bow=.46, eyes=(2, .030), corner=[], grille=[[(.07, .05), (.60, .05), (.66, .28), (.58, .52), (.11, .46)]],
        bonnet_vents=[[(.58, -1), (.58, .20), (.86, .30), (.90, -1)]]),
    "ferrari-f80": dict(
        bands=[[(.07, -1), (.07, .55), (.28, .55), (.28, -1)]], band_look="dark", lamps=[("slit", [(.08, .56), (.28, .56), (.37, .94), (.17, .95)])], eyes=(4, .015), drl=True, corner_mesh=True,
        grille=[[(-1, .05), (.24, .05), (.20, .40), (-1, .40)]], corner=[[(.46, .05), (.95, .09), (.96, .74), (.56, .52)], [(.29, .07), (.39, .07), (.44, .46), (.33, .46)]],
        bonnet_vents=[[(.44, -1), (.44, .30), (1.00, .46), (1.00, -1)]]),
    "ferrari-sf90-stradale": dict(
        lean=.08, lamps=[("slit", [(.15, .54), (.20, .53), (.32, .80), (.52, .94), (.30, .95)])], eyes=(3, .016), drl_top=True, corner_mesh=True,
        grille=[[(.09, .04), (.58, .04), (.63, .34), (.18, .44)]], corner=[[(.68, .05), (.93, .10), (.95, .66), (.74, .46)]]),
    "lamborghini-miura-p400sv": dict(
        lean=.07, bow=.50, lamps=[("oval", (.55, .66, .20, .145))], eyes=(1, .072), grille_round=.040, grille_frame=.007, frame_metal="trim",
        grille=[[(-1, .20), (.56, .20), (.66, .42), (.56, .66), (-1, .66)]], grille_lamps=[(.43, .275, .050, .020)],
        bonnet_vents=[[(.66, .05), (1.02, .05), (1.02, .32), (.66, .32)]], slats_in=[("vent0", 6, "trim")]),
    "mclaren-f1": dict(
        bow=.40, eyes=(2, .050), grille=[[(.12, .07), (.64, .08), (.69, .36), (.60, .44), (.15, .42)]], markers=[[(.24, .318), (.56, .318), (.56, .342), (.24, .342)]],
        bonnet_vents=[[(.64, -1), (.64, .17), (.80, .22), (.80, -1)]]),
    "porsche-917k": dict(
        broad=1, wing_up=.030,
        eyes=(2, .052), grille=[[(-1, .12), (.33, .12), (.33, .46), (-1, .46)]], corner=[[(.45, .14), (.66, .16), (.66, .46), (.45, .46)]], corner_mesh=True,
        blades=[], bonnet_vents=[[(.70, -1), (.70, .12), (.86, .14), (.86, -1)]]),
    "rimac-nevera": dict(
        lean=.08, lamps=[("strip", [(.24, .67), (.30, .63), (.46, .80), (.56, .94), (.36, .94)])], eyes=(2, .024), drl=True, corner_mesh=True,
        grille=[[(-1, .05), (.34, .05), (.47, .40), (.42, .48), (-1, .50)]], corner=[[(.45, .05), (.93, .09), (.95, .74), (.60, .50)]], blades=[("corner0", .42, "trim", .010)],
        bonnet_vents=[[(.44, -1), (.44, .28), (.94, .44), (.94, -1)]]),
}

# The other mid- and rear-engined cars, drawn by eye from what each is known for; no photo checklist yet.
SIDE = lambda x0, x1, x2, x3, h, low=.05: [(x0, low), (x1, low + .04), (x2, h), (x3, h - .14)]  # an opening at the corner: foot in and out, top out and in
FRONTS.update({
    "bugatti-eb110-super-sport": dict(
        lamps=[("strip", [(.16, .50), (.32, .48), (.36, .84), (.24, .90)])], eyes=(3, .028), drl=False, corner=[], grille_frame=.006, frame_metal="trim", grille_round=.006,
        grille=[[(-1, .10), (.055, .10), (.085, .30), (.075, .50), (.045, .60), (-1, .63)], [(.16, .07), (.80, .09), (.80, .30), (.16, .30)], [(.16, .36), (.60, .36), (.60, .46), (.16, .46)]]),
    "chevrolet-corvette-zr1-c8": dict(
        grille=[[(-1, .05), (.42, .05), (.48, .36), (-1, .36)]], corner=[SIDE(.54, .93, .94, .62, .78)], corner_mesh=True, blades=[("corner0", .45, "trim", .012)],
        bonnet_vents=[[(.60, -1), (.60, .30), (1.00, .44), (1.00, -1)]], splitter=True),
    "ferrari-laferrari": dict(
        lean=.08, grille=[[(.09, .05), (.52, .05), (.60, .44), (.15, .50)]], corner=[SIDE(.64, .93, .94, .70, .68)], corner_mesh=True, broad=1, wing_up=.01),
    "ford-gt-2017": dict(
        grille=[[(-1, .06), (.32, .06), (.42, .34), (.34, .54), (-1, .54)]], blades=[("grille0", .5, "paint", .014)], corner=[SIDE(.50, .93, .93, .58, .66)], corner_mesh=True),
    "ford-gt40-mk2": dict(
        eyes=(2, .052), grille_round=.030, grille=[[(-1, .12), (.40, .12), (.46, .32), (.40, .52), (-1, .52)]], corner=[[(.57, .16), (.75, .16), (.75, .46), (.57, .46)]], corner_mesh=True),
    "gordon-murray-t50": dict(
        eyes=(2, .034), grille=[[(.07, .06), (.50, .06), (.55, .30), (.10, .32)]], corner=[[(.66, .08), (.90, .10), (.90, .38), (.69, .34)]], corner_mesh=True),
    "jaguar-xj220": dict(
        bow=.52, eyes=(2, .036), grille_round=.030, grille_frame=.006, frame_metal="trim", grille=[[(-1, .20), (.36, .20), (.46, .34), (.36, .48), (-1, .48)]], corner=[[(.52, .06), (.84, .09), (.82, .28), (.54, .26)]], corner_mesh=True),
    "koenigsegg-jesko": dict(
        grille=[[(-1, .05), (.50, .05), (.60, .32), (.46, .44), (-1, .36)]], corner=[SIDE(.68, .94, .95, .72, .74)], corner_mesh=True, blades=[("grille0", .45, "trim", .010)], splitter=True),
    "lamborghini-huracan-sto": dict(
        grille=[[(-1, .05), (.30, .05), (.25, .26), (-1, .26)]], corner=[[(.38, .05), (.93, .08), (.95, .62), (.62, .66)]], corner_mesh=True, blades=[("corner0", .42, "paint", .013)]),
    "lamborghini-revuelto": dict(
        broad=1, wing_up=.03,
        grille=[[(-1, .05), (.24, .05), (.20, .24), (-1, .24)]], corner=[[(.32, .05), (.93, .08), (.95, .80), (.72, .76), (.52, .40)]], corner_mesh=True, blades=[("corner0", .36, "paint", .013)], drl=True),
    "maserati-mc20": dict(
        bow=.50, grille_round=.040, grille=[[(-1, .05), (.54, .05), (.70, .26), (.58, .50), (-1, .56)]], grille_frame=.006, frame_metal="trim", corner=[[(.79, .10), (.92, .12), (.92, .44), (.80, .40)]], corner_mesh=True),
    "mclaren-675lt": dict(
        grille=[[(-1, .04), (.40, .04), (.46, .26), (-1, .26)]], corner=[SIDE(.52, .94, .95, .66, .76, .04)], corner_mesh=True, blades=[("corner0", .40, "trim", .010)], splitter=True),
    "mclaren-750s": dict(
        lamps=[("strip", [(.19, .62), (.28, .56), (.56, .72), (.76, .90), (.52, .95), (.27, .92)])], eyes=(3, .024), drl_top=True,
        grille=[[(-1, .05), (.60, .05), (.68, .28), (.56, .36), (-1, .34)]], corner=[SIDE(.77, .93, .94, .80, .62)], corner_mesh=True),
    "mclaren-artura": dict(
        lamps=[("strip", [(.22, .64), (.27, .60), (.47, .80), (.55, .93), (.35, .93)])], eyes=(2, .024), drl_top=True,
        grille=[[(-1, .04), (.28, .04), (.34, .22), (-1, .22)]], corner=[[(.38, .04), (.93, .08), (.95, .74), (.66, .56)]], corner_mesh=True, blades=[("corner0", .44, "paint", .012)]),
    "mclaren-f1-gtr": dict(
        eyes=(2, .050), splitter=True, grille=[[(-1, .08), (.54, .08), (.62, .40), (.52, .50), (-1, .50)]], corner=[[(.71, .10), (.89, .12), (.89, .46), (.73, .44)]], corner_mesh=True),
    "mclaren-p1": dict(
        grille=[[(-1, .04), (.30, .04), (.34, .22), (-1, .22)]], corner=[[(.40, .04), (.93, .08), (.96, .88), (.76, .66), (.52, .32)]], corner_mesh=True, blades=[("corner0", .36, "trim", .012)]),
    "mclaren-w1": dict(
        grille=[[(-1, .04), (.28, .04), (.22, .40), (-1, .44)]], corner=[[(.36, .04), (.94, .08), (.96, .90), (.60, .62)]], corner_mesh=True, blades=[("corner0", .40, "trim", .012)], broad=1, wing_up=.02),
    "mercedes-amg-one": dict(
        grille_round=.030, grille=[[(-1, .05), (.50, .05), (.62, .30), (.48, .50), (-1, .50)]], blades=[("grille0", .5, "trim", .010)], corner=[SIDE(.73, .94, .95, .78, .74)], corner_mesh=True, broad=1, wing_up=.02),
    "mercedes-benz-clk-gtr": dict(
        lamps=[("oval", (.24, .56, .085, .085)), ("oval", (.33, .77, .115, .105))], eyes=(1, .050), drl=False, grille_frame=.007, grille_vanes=3, grille_mesh=False,
        grille=[[(-1, .60), (.20, .60), (.27, .88), (-1, .88)], [(-1, .08), (.56, .08), (.58, .40), (-1, .40)]], corner=[[(.67, .08), (.92, .11), (.92, .50), (.69, .46)]], corner_mesh=True),
    "nissan-r390-gt1": dict(
        eyes=(2, .046), splitter=True, grille=[[(-1, .07), (.38, .07), (.42, .40), (-1, .40)]], corner=[[(.52, .07), (.91, .10), (.91, .50), (.56, .46)]], corner_mesh=True),
    "pagani-huayra-bc": dict(
        eyes=(2, .036), grille_frame=.008, grille_round=.030, splitter=True, grille=[[(-1, .38), (.20, .38), (.28, .54), (.20, .70), (-1, .70)], [(-1, .05), (.46, .05), (.52, .26), (-1, .26)]], corner=[SIDE(.62, .93, .94, .68, .68)], corner_mesh=True),
    "pagani-utopia": dict(
        eyes=(2, .046), grille_frame=.010, grille_round=.036, grille=[[(-1, .14), (.36, .14), (.50, .34), (.38, .55), (-1, .55)]], corner=[[(.64, .09), (.87, .11), (.87, .42), (.67, .40)]], corner_mesh=True),
    "pagani-zonda-cinque": dict(
        broad=1, wing_up=.03,
        eyes=(2, .044), splitter=True, grille=[[(-1, .06), (.20, .06), (.20, .40), (-1, .40)], [(.26, .06), (.56, .06), (.58, .44), (.26, .40)]], corner=[[(.66, .08), (.92, .10), (.93, .52), (.68, .46)]], corner_mesh=True),
    "porsche-911-gt1-strassenversion": dict(
        eyes=(2, .046), grille=[[(-1, .06), (.34, .06), (.38, .38), (-1, .38)]], corner=[[(.46, .06), (.91, .10), (.91, .50), (.53, .46)]], corner_mesh=True, blades=[("corner0", .5, "trim", .009)]),
    "porsche-911-gt3-rs-4-0-997": dict(
        eyes=(1, .078), grille=[[(-1, .06), (.33, .06), (.37, .44), (-1, .44)]], corner=[[(.45, .08), (.90, .11), (.89, .52), (.47, .48)]], corner_mesh=True, blades=[("corner0", .5, "trim", .010)]),
    "porsche-918-spyder": dict(
        eyes=(4, .018), grille=[[(-1, .05), (.38, .05), (.42, .28), (-1, .28)]], corner=[[(.49, .05), (.93, .08), (.95, .70), (.68, .56)]], corner_mesh=True, blades=[("corner0", .46, "paint", .012)]),
    "porsche-carrera-gt": dict(
        bow=.46, eyes=(2, .040), grille=[[(-1, .07), (.26, .07), (.30, .42), (-1, .42)]], corner=[[(.38, .07), (.92, .10), (.91, .52), (.45, .48)]], corner_mesh=True, blades=[("corner0", .5, "trim", .009)]),
    "sauber-mercedes-c9": dict(
        eyes=(2, .040), broad=1.2, wing_up=.03, grille_deep=.006, grille_mesh=False, grille=[[(-1, .20), (.32, .20), (.34, .52), (-1, .52)]], corner=[]),
    "toyota-gt-one-ts020": dict(
        eyes=(3, .030), broad=1.2, wing_up=.03, grille_deep=.006, grille_mesh=False, grille=[[(-1, .20), (.32, .20), (.34, .56), (-1, .56)]], corner=[[(.73, .22), (.90, .25), (.90, .62), (.77, .54)]]),
})
