"""Cuts a car's surface into panels, glass, lamps and openings. Each field is negative inside its piece."""

import numpy as np

from body_surface import carve, ellipse, polygon, refine, split
from car_shape import ramp

GAP = 0.0016
most = lambda *f: np.maximum.reduce(f)

# Headlamp outlines seen from above: metres behind the nose edge, share of half width.
LAMPS = {
    "strip": [(.20, .58), (.27, .55), (.50, .80), (.66, .93), (.44, .955), (.28, .84)],
    "slit": [(.17, .50), (.215, .48), (.36, .78), (.47, .95), (.37, .965), (.25, .80)],
    "tall": [(.20, .72), (.26, .64), (.58, .74), (.86, .86), (.70, .93), (.36, .90)],
    "twin": [(.16, .56), (.38, .52), (.58, .86), (.34, .91)],
    "popup": [(.50, .50), (.76, .50), (.78, .82), (.54, .82)],
}


def cut(c):
    """c: car_shape.Shape. Returns {name: Patch} for one half of the car."""
    o, t, HW, L, up = c.o, c.t, c.HW, c.L, c.up
    body, out = c.skin(), {}
    mid = c.type == "mid"

    def take(name, field, gap=GAP, fine=True):
        nonlocal body
        for reach in (.030, .014) if fine else ():
            body = refine(body, lambda q: np.abs(field(q)) < reach, reach * .8)
        out[name], body = carve(body, field(body), gap)

    def glazed(name, field, width=.011):
        take(name, field)
        out[name + "_frame"], out[name] = split(out[name], -field(out[name]) - width)

    top = lambda q: np.where(q.n[:, 2] > .15, -1, 1)
    side = lambda q: np.where(q.n[:, 1] > .5, -1, 1)
    ahead = lambda q: most(q.d - .60, (q.n[:, 0] + .10) * .3)
    behind = lambda q: most(L - .22 - q.d, (.28 - q.n[:, 0]) * .3)
    dn = lambda q: q.d - c.bow(np.minimum(q.d, 1), q.x)  # distance behind the nose edge at that width
    poly = lambda pts, r: (lambda a, b: polygon(a, b, pts, r))

    out["underside"], body = split(body, most(body.h - c.lo(body.d) - .045, body.n[:, 2] + .55))
    for cd, w, r in ((c.axF, c.front, c.archF), (c.axR, c.rear, c.archR)):
        ring = lambda q, cd=cd, w=w, r=r: most(np.hypot(q.d - cd, np.maximum(q.h - w["h"], -.5)) - r, .55 * HW - q.x)
        body = refine(body, lambda q: np.abs(ring(q)) < .03, .02)
        _, body = split(body, ring(body))

    # ── Glass
    cowl = lambda x: c.base + o.get("screen_bow", .20) * (np.abs(x) / .70) ** 2.2
    glazed("windscreen", lambda q: most(cowl(q.x) - q.d, q.d - c.header - .03 * (q.x / .6) ** 2, (8.74 - q.t) * .10))
    d0 = o.get("door0", max(c.axF + c.archF + .085, c.base - .25))
    four = any(i.startswith("15-42") for i in c.ids)
    d1 = o.get("door1", d0 + (c.axR - d0) * .50 if four else c.axR - c.archR - .48 if mid else min(d0 + 1.32, c.axR - c.archR - .06))
    d2 = o.get("door2", c.axR - c.archR * .35)
    # ── Side intakes, and the hollows that lead into them
    k0 = float(c.K(d1))
    intakes = o.get("intakes")
    if intakes is None:
        intakes = {"tall": [[(d1 + .07, c.gc + .26), (d1 + .24, c.gc + .24), (d1 + .31, k0 - .06), (d1 + .20, k0 - .05)]],
                   "high": [[(d1 + .05, k0 - .20), (d1 + .20, k0 - .19), (d1 + .24, k0 - .06), (d1 + .07, k0 - .07)]]}.get(t.get("side"), []) if mid else []
    for i, pts in enumerate(intakes):
        take(f"intake{i}", lambda q: polygon(q.d, q.h, pts, .014) + np.maximum(side(q), 0), 0.0)
    for size in (.024, .012):
        body = refine(body, c.busy, size)
    body = c.sculpt(body)
    for i in range(len(intakes)):
        out[f"intake{i}_floor"], out[f"intake{i}"] = c.sculpt(out[f"intake{i}"], True), c.sculpt(out[f"intake{i}"])
    samples = np.linspace(c.header, L - .1, 200)
    tall = samples[c.C(samples) - c.K(samples) > o.get("quarter_height", .22)]
    g1 = o.get("glass_end", float(tall[-1]) if len(tall) else d1)
    c.door, c.glass_end = (d0, d1), g1
    band = lambda q: most((7.34 - q.t) * .075, (q.t - 8.46) * .11)
    pillar = float(cowl(c.belt * .92)) - .03
    slope = (c.header + .10 - pillar) / 1.12 * .30
    tail = lambda q: q.d - g1 + .24 * np.clip(q.t - 7.45, 0, 2) ** 1.3
    if o.get("side_glass", True):
        glazed("door_window", lambda q: most(band(q), max(pillar, d0 + .045) - q.d + slope * (q.t - 7.34), q.d - min(d1 - .032, 99), tail(q)))
        if four:
            glazed("rear_window_side", lambda q: most(band(q), d1 + .030 - q.d, q.d - d2 + .06, tail(q)))
            if g1 > d2 + .14:
                glazed("quarter_window", lambda q: most(band(q), d2 - .01 - q.d, tail(q)))
        elif g1 > d1 + .16:
            glazed("quarter_window", lambda q: most(band(q), d1 - q.d, tail(q)))
    rw1 = o.get("rear_glass", c.roof_end + (c.deck - c.roof_end) * max(t["rearGlass"], .5 if mid else 0))
    if mid:
        rw0, a, b = o.get("cover0", c.roof_end + .05), *o.get("cover_width", (.40, .50))
        if rw1 > rw0 + .15:
            take("screen", lambda q: most(polygon(q.d, q.x, [(rw0, -.9), (rw0, a * HW), (rw1 - .01, b * HW), (rw1, -.9)], .05), top(q)))
            n = o.get("slats", 0)
            if n:
                sc, f = out["screen"], np.full(len(out["screen"].p), 1e3)
                for i in range(n):
                    e0 = rw0 + .07 + i * (rw1 - rw0 - .11) / n
                    w = HW * (a + (b - a) * (i + .5) / n) - .07
                    f = np.minimum(f, polygon(sc.d, sc.x, [(e0, -.9), (e0, w), (e0 + .048, w), (e0 + .048, -.9)], .012))
                out["slots"], out["screen"] = split(sc, f)
    else:
        glazed("screen", lambda q: most(c.roof_end + .03 + .04 * (q.x / .6) ** 2 - q.d, q.d - rw1 + .05 * (q.x / .6) ** 2, (o.get("rear_glass_t", 8.80) - q.t) * .1))
    c.rw1 = rw1

    # ── Nose
    for i, (kind, pts) in enumerate(o.get("lamps", [(t.get("lamp", "strip"), None)])):
        name = f"lamp{i}"
        if kind == "oval":
            a, b, ra, rb = pts or (.42, .76, .20, .115)
            take(name, lambda q: most(ellipse(dn(q), q.x / HW, a, b, ra, rb), top(q)))
        elif kind == "round":  # a true circle on a sloping wing: (d, x, h) on its axis, the way it looks, radius
            (*at, r), look = pts, np.array(o.get("lamp_look", (-.74, .16, .65)))
            look = look / np.linalg.norm(look)
            def ring(q):
                v = q.p - np.array(at)
                return np.linalg.norm(v - (v @ look)[:, None] * look, axis=1) - r
            take(name, lambda q: most(ring(q), (.25 - q.n @ look) * .3, q.d - at[0] - .40))
        elif kind == "round-face":
            for j, (x, h, r) in enumerate(pts or [(.80, c.C(0) - .03, .095), (.60, c.C(0) - .045, .068)]):
                take(f"{name}_{j}", lambda q: most(ellipse(q.x, q.h, x * HW, h, r, r), ahead(q)))
        elif kind == "oval-face":  # one wide lamp beside the grille: centre, half width, half height
            x, hh, rx, ry = pts
            take(name, lambda q: most(ellipse(q.x, q.h, x * HW, hh, rx, ry), ahead(q)))
        elif kind == "bar-face":
            x0, x1, h0, h1 = pts or (.62, .93, c.C(0) - .10, c.C(0) - .02)
            take(name, lambda q: most(polygon(q.x, q.h, [(x0 * HW, h0), (x1 * HW, h0), (x1 * HW, h1), (x0 * HW, h1)], .012), ahead(q)))
        elif kind == "face":  # any outline drawn from the front: (share of half width, height)
            take(name, lambda q: most(polygon(q.x, q.h, [(x * HW, h) for x, h in pts], .012), ahead(q)))
        else:
            shape = [(a, b * HW) for a, b in (pts or LAMPS[kind])]
            take(name, lambda q: most(polygon(dn(q), q.x, shape, .014), top(q)))
    c.lamp_names = [k for k in out if k.startswith("lamp")]

    lo, n0 = c.gc + .055, float(c.C(0))
    h = lambda s: lo + (n0 - lo) * ((1.7 - .7 * s) * s if mid else s)  # height on the nose face, 0 at the lip and 1 at the leading edge
    default = {
        "wide": ([[(-1, .18), (.46, .18), (.50, .62), (-1, .66)]], [[(.60, .18), (.82, .22), (.80, .66), (.58, .62)]]),
        "split": ([[(-1, .12), (.30, .12), (.36, .42), (-1, .42)]], [[(.44, .12), (.84, .18), (.86, .78), (.56, .58)]]),
        "mouth": ([[(-1, .16), (.50, .22), (.58, .58), (-1, .62)]], []),
        "oval": ([[(-1, .30), (.46, .30), (.60, .52), (.36, .86), (-1, .92)], [(-1, .04), (.60, .04), (.60, .18), (-1, .18)]], []),
        "upright": ([[(-1, .30), (.34, .30), (.36, .93), (-1, .95)], [(-1, .03), (.55, .03), (.52, .20), (-1, .20)]], [[(.62, .05), (.88, .10), (.86, .30), (.62, .28)]]),
        "arched": ([[(-1, .05), (.17, .05), (.205, .45), (.15, .84), (-1, .96)]], [[(.30, .08), (.84, .16), (.86, .60), (.34, .46)]]),
    }[t.get("grille", "wide")]
    for name, shapes in (("grille", o.get("grille", default[0])), ("corner", o.get("corner", default[1]))):
        for i, pts in enumerate(shapes):
            take(f"{name}{i}", lambda q: most(polygon(q.x, q.h, [(x * HW, h(s)) for x, s in pts], o.get("grille_round", .022)), ahead(q)), 0.0)

    for i, pts in enumerate(o.get("markers", [])):  # amber side lights on the nose face: (share of half width, height)
        take(f"marker{i}", lambda q: most(polygon(q.x, q.h, [(x * HW, y) for x, y in pts], .010), q.d - .75, (q.n[:, 0] + .10) * .3), 0.0)
    for i, pts in enumerate(o.get("side_slots", [])):  # louvres on the corners, drawn from the side
        take(f"side_slot{i}", lambda q: polygon(q.d, q.h, pts, .010) + np.where(q.n[:, 1] > .22, 0, 1), 0.0)
    for i, pts in enumerate(o.get("bands", [])):  # dark bands across the nose, seen from above
        take(f"band{i}", lambda q: most(polygon(dn(q), q.x, [(d, x * HW) for d, x in pts], .010), top(q)), 0.0)
    for i, pts in enumerate(o.get("bonnet_vents", [])):
        take(f"vent{i}", lambda q: most(polygon(q.d, q.x, [(d, x * HW) for d, x in pts], .010), top(q)), 0.0)
    hood0, w0, w1 = o.get("hood", (.42, .50, .66) if mid else (.14, .60, .76))
    take("bonnet", lambda q: most(polygon(dn(q), q.x, [(hood0, -1.5), (hood0 + .03, w0 * HW), (c.base - .10, w1 * HW), (c.base + .6, w1 * HW), (c.base + .6, -1.5)], .03),
                                  q.d - np.minimum(cowl(q.x) - .022, c.base + .12), top(q)))

    # ── Tail
    T = float(c.C(L)) - .03
    ty = lambda y: T + y if y <= 0 else y  # tail heights: zero and below count down from the tail edge
    for name, default in (("lamp_red", None), ("tail_panel", [])):
        shapes = o.get(name, default)
        if shapes is None:
            shapes = {
                "slim": [[(.48, T - .155), (.94, T - .125), (.94, T - .070), (.48, T - .115)]],
                "bar": [[(-1, T - .125), (.94, T - .125), (.94, T - .080), (-1, T - .085)]],
                "block": [[(.58, T - .20), (.90, T - .19), (.90, T - .08), (.58, T - .09)]],
                "tall": [[(.74, T - .30), (.88, T - .28), (.88, T - .06), (.74, T - .06)]],
            }.get(t.get("tailLamp", "slim"), [])
        for i, pts in enumerate(shapes):
            take(f"{name}{i}", lambda q: most(polygon(q.x, q.h, [(x * HW, ty(y)) for x, y in pts], .010), behind(q)), 0.0)
    rounds = o.get("round_lamps", {"round": [(.68, T - .15, .075)], "round2": [(.76, T - .15, .066), (.55, T - .15, .066)]}.get(t.get("tailLamp"), []) if "lamp_red" not in o else [])  # share of half width, height, radius
    rounds = [(x, ty(y), r) for x, y, r in rounds]
    c.rounds = rounds
    if not o.get("tail_panel"):
        for i, (x, y, r) in enumerate(rounds):
            take(f"well{i}", lambda q: most(ellipse(q.x, q.h, x * HW, y, r + .010, r + .010), behind(q)), 0.0)
    for i, pts in enumerate(o.get("tail_vents", [])):
        take(f"tail_vent{i}", lambda q: most(polygon(q.x, q.h, [(x * HW, ty(y)) for x, y in pts], .016), behind(q)), 0.0)
    for i, (x, y, r) in enumerate(o.get("pipes", [])):
        take(f"pipe_well{i}", lambda q: most(ellipse(q.x, q.h, x * HW, y, r + .012, r + .012), behind(q)), 0.0)
    # A blank number plate in a shallow pocket, and reflectors low on the corners, wherever the tail has room
    busy = [(x * HW - r, x * HW + r, y - r, y + r) for x, y, r in [*rounds, *o.get("pipes", [(.30, c.gc + .17, .042)])]]
    busy += [(float(q.x.min()), float(q.x.max()), float(q.h.min()), float(q.h.max())) for k, q in out.items() if k.startswith(("lamp_red", "tail_panel", "tail_vent")) and len(q.tri)]
    def free(x0, x1, y0, y1):
        return not any(x0 < b + .02 and x1 > a - .02 and y0 < d + .02 and y1 > e - .02 for a, b, e, d in busy)
    def pocket(name, x0, x1, heights, half):
        for y in heights:
            if free(x0, x1, y - half, y + half):
                shape = lambda q: polygon(q.x, q.h, [(x0, y - half), (x1, y - half), (x1, y + half), (x0, y + half)], .008)
                take(name, lambda q: most(shape(q), behind(q)), 0.0)
                out[name + "_blank"] = split(out[name], shape(out[name]) + .013)[0]
                return
    low = c.gc + .30
    if o.get("plate", True):
        pocket("plate", -1, .275, sorted(np.arange(low + .02, T - .10, .01), key=lambda y: abs(y - (low + (T - low) * (.42 if mid else .55)))), .066)
    if o.get("reflectors", True):
        pocket("reflector", .70 * HW, .86 * HW, np.arange(low - .06, low + .12, .01), .013)
    w, rise = o.get("diffuser", (.66, .20) if mid else (.50, .13))
    take("diffuser", lambda q: most(q.h - c.gc - .03 - rise * ramp(w * HW + .07 - q.x, 0, .11), L - .42 - q.d, q.x - w * HW - .07), 0.0)

    # ── Sides
    for i, pts in enumerate(o.get("side_trim", [])):
        take(f"side_trim{i}", lambda q: polygon(q.d, q.h, pts, .004) + np.maximum(side(q), 0), 0.0)
    kh = o.get("handle_h", float(c.K(d1)) - .115)
    for name, e in (("handle", d1), ("handle_rear", d2)):
        if o.get("handles", True) and (name == "handle" or four):
            boxes = [(min(d for d, _ in pts), max(d for d, _ in pts), min(y for _, y in pts), max(y for _, y in pts)) for pts in intakes]
            while any(a < e - .03 and b > e - .22 and lo_ < kh + .04 and hi_ > kh - .02 for a, b, lo_, hi_ in boxes):
                e -= .04  # clear of a side intake
            take(name, lambda q, e=e: polygon(q.d, q.h, [(e - .20, kh), (e - .05, kh + .004), (e - .05, kh + .026), (e - .20, kh + .022)], .008) + np.maximum(side(q), 0), .001)
    flap = o.get("flap", (c.axR + .16, float(c.K(c.axR)) - .055, .05) if 2 * c.rear["r"] + .15 < c.K(c.axR) else None)
    if o.get("flap_top"):  # in the bonnet: (d, x, r)
        take("flap_top", lambda q: most(ellipse(q.d, q.x, *o["flap_top"][:2], o["flap_top"][2], o["flap_top"][2]), top(q)))
    elif flap:
        take("flap", lambda q: most(ellipse(q.d, q.h, *flap[:2], flap[2], flap[2]), side(q)))

    # ── Shut lines
    sill = c.gc + o.get("sill", .105 if mid else .09)
    lower = lambda q: most(q.h - sill, c.axF + .25 - q.d, q.d - c.axR + .25)
    roofline = 9.9 if o.get("no_roof") else 7.32
    def door(a, b, cut_in):
        pts = [(a, sill + .006), (b - cut_in, sill + .006), (b - cut_in * .2, sill + .24), (b, c.gc + .58), (b, 9), (a, 9)]
        return lambda q: most(polygon(q.d, q.h, pts, .025), .5 * HW - q.x, (q.t - o.get("door_top", 7.32)) * .08)
    take("door", door(d0, d1, .22 if mid else .05))
    if four:
        take("rear_door", door(d1 + .004, d2, c.archR * .75))
    take("skirt", lower, 0.0)
    take("valance", lambda q: most(q.h - o.get("valance", c.gc + .30), L - .42 - q.d))
    take("lip", lambda q: most(q.h - c.gc - .045, q.d - c.axF + .3), 0.0)
    lid0, lid1, lw = o.get("lid", (c.roof_end + .01, L - .07, .68) if mid else (rw1 + .03, L - .05, .70))
    if lid1 > lid0 + .12:
        flat = lambda q: most(polygon(q.d, q.x, [(lid0, -1.5), (lid0, lw * HW), (lid1, lw * HW), (lid1, -1.5)], .05), top(q))
        if mid or o.get("hatch"):
            take("decklid", flat)
        else:  # a boot lid folds over the tail edge and ends above the bumper
            sill_h = low + .10
            over = lambda q: most(polygon(q.d, q.x, [(lid0, -1.5), (lid0, lw * HW), (L + .3, lw * HW), (L + .3, -1.5)], .05), sill_h + .04 * (q.x / HW) ** 2 - q.h, L - .5 - q.d - np.where(q.n[:, 2] > .15, 9, 0))
            take("decklid", over)
    take("roof", lambda q: most((roofline - q.t) * .08, c.header - .1 - q.d, q.d - lid0 - .4), 0.0)
    for cd, w, r, name in ((c.axF, c.front, c.archF, "arch_f"), (c.axR, c.rear, c.archR, "arch_r")):
        if o.get("arch_trim"):
            take(name, lambda q: most(np.hypot(q.d - cd, q.h - w["h"]) - r - o["arch_trim"], .55 * HW - q.x), 0.0)
    if o.get("waist"):
        y = o["waist"]
        take("stripe", lambda q: np.abs(q.h - y) - .007, 0.0)
    out["shell"] = body
    return out
