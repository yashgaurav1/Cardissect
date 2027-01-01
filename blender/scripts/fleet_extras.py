"""What sits on a fleet body: rear wing or spoiler, exhausts through the cover, fan, roof scoop and fin."""

import math

import numpy as np

from body_aero import aerofoil, span
from body_mesh import drum, merge, plate
from body_surface import cap, capped


def hoop(d, half, top, foot, chord, foot_chord, thick=.040, power=3.2, pitch=.10):
    """One aerofoil carried along an arch. d: trailing edge; top, foot: heights at the middle and where it meets the wings."""
    rows, n = [], 61
    a = np.linspace(-math.pi / 2, math.pi / 2, n)
    X = half * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / power)
    H = foot + (top - foot) * np.abs(np.cos(a)) ** (2 / power)
    tx, th = np.gradient(X), np.gradient(H)
    size = np.hypot(tx, th)
    nx, nh = -th / size, tx / size
    for i in range(n):
        k = np.clip((top - H[i]) / (top - foot), 0, 1)
        ch = chord + (foot_chord - chord) * k ** 1.4
        sec = aerofoil(0, 0, ch, thick * (1 + .25 * k), pitch * (1 - k))
        end = d - .13 * (abs(X[i]) / half) ** 4  # the corners sweep forwards, as the tail's do
        rows.append([(end - ch + q, X[i] + nx[i] * b, H[i] + nh[i] * b) for q, b in sec])
    return capped(rows, merge)


def extras(part, c, o, lift):
    """Rear wing, roof scoop and fin."""
    HW, L = c.HW, c.L
    w = o.get("wing", {} if "65-12-L-wing-endplate-l" in c.ids else None)
    if "hoop" in o:  # a wing that grows out of both rear wings and arches over the tail
        part.put("65-10-C-rear-wing", "Hoop", "paint", hoop(**o["hoop"]))
        w = None
    if w is not None and "65-10-C-rear-wing" in c.ids:
        look, chord = w.get("look", "trim"), w.get("chord", .27)
        d = w.get("d", L - chord - .03)
        h = min(w.get("h", float(c.C(L - .2)) + .20), c.H - .045)
        half = w.get("half", HW * .84)
        foil = aerofoil(d, h, chord, w.get("thick", .030), .07)
        part.put("65-10-C-rear-wing", "Wing", look, span(foil, half, merge))
        if w.get("ends", True):
            for s, k in (("L", -1), ("R", 1)):
                e = [(d - .015, h - w.get("end_low", .09)), (d - .02, h + .035), (d + chord * .5, h + .045), (d + chord + .02, h + .042), (d + chord + .02, h - w.get("end_low", .09) + .01)]
                part.put(f"65-12-{s}-wing-endplate-{s.lower()}", f"End{s}", w.get("end_look", look), merge(plate([(a, k * half, b) for a, b in (e[0], e[1], e[3], e[4])], .012)))
        x = w.get("struts", .32)
        for s, k in (("L", -1), ("R", 1)):
            d1 = d + chord * .45
            foot = lift(min(d1, L - .08), x) - .01
            part.put(f"65-14-{s}-wing-stanchion-{s.lower()}", f"Strut{s}", look, plate([(d1 - .09, k * x, foot), (d1 - .05, k * x, h - .012), (d1 + .07, k * x, h - .004), (d1 + .05, k * x, foot)], .014))
            at = min(d1, L - .08)
            part.put(f"65-15-{s}-wing-base-plate-{s.lower()}", f"StrutBase{s}", "trim", plate([(at - .11, k * (x - .03), lift(at - .11, x) + .004), (at - .11, k * (x + .03), lift(at - .11, x) + .004), (at + .07, k * (x + .03), lift(at + .07, x) + .004), (at + .07, k * (x - .03), lift(at + .07, x) + .004)], .006))
    lip = o.get("lip_spoiler", None if w is not None or "65-10-C-rear-wing" not in c.ids else (.13, .12, .012, .60))
    if lip:  # (distance from the tail, chord, rise, half width share)
        d, chord, rise, half = L - lip[0], lip[1], lip[2], lip[3] * HW
        rows = []
        for x in np.linspace(-half, half, 61):
            b = .05 * (abs(x) / HW) ** 2.5
            base = lift(d - b, min(abs(x), HW * .84)) - .004
            rows.append([(d - b, x, base - .022), (d - b + .012, x, base + .005), (d - b + chord * .6, x, base + rise * .55), (d - b + chord, x, base + rise), (d - b + chord + .004, x, base + rise - .012), (d - b + chord * .85, x, base - .02)])
        part.put("65-10-C-rear-wing", "LipSpoiler", o.get("lip_look", "paint" if "lip_spoiler" in o else "trim"), capped(rows, merge))
    for d, x, r in o.get("top_pipes", []):  # pipes that open through the engine cover
        for s in (-1, 1):
            h = lift(d, x)
            part.put("15-10-C-body-envelope", f"TopPipe{s}", "steel", drum((d, s * x, h + .012), np.array([.25, 0, .97]), r, .05))
            part.put("15-10-C-body-envelope", f"TopPipeHole{s}", "dark", drum((d + .002, s * x, h + .016), np.array([.25, 0, .97]), r * .86, .01))
    if "fan" in o:  # the ground-effect fan in the tail
        x, y, r = o["fan"]
        q = np.array([L - .035, x, y])
        part.put("65-20-C-diffuser", "FanRing", "trim", drum(q, np.array([1.0, 0, 0]), r, .06))
        part.put("65-20-C-diffuser", "FanHole", "dark", drum(q + [.050, 0, 0], np.array([1.0, 0, 0]), r * .92, .012))
        for k in range(13):
            a = 2 * math.pi * k / 13
            u, v, w = (np.array([0, math.cos(b), math.sin(b)]) for b in (a, a + .35, a + .2 + math.pi / 2))
            part.put("65-20-C-diffuser", f"Blade{k}", "steel", plate([q + [.064, 0, 0] + u * r * .25, q + [.064, 0, 0] + v * r * .88, q + [.072, 0, 0] + v * r * .88 + w * r * .10, q + [.072, 0, 0] + u * r * .25 + w * r * .10], .003))
        part.put("65-20-C-diffuser", "FanHub", "trim", drum(q + [.055, 0, 0], np.array([1.0, 0, 0]), r * .28, .03))
    if "15-82-C-roof-intake-scoop" in c.ids:
        d, width, tall, length = o.get("scoop", (c.header + .30, .13, .085, .75))
        rows = []
        for k in np.linspace(0, 1, 12):
            a = np.linspace(0, math.pi, 21)
            h = max(0.004, tall * (1 - k ** 1.6))
            base = lift(d + k * length, 0) - .02
            rows.append([(d + k * length, width * (1 - .35 * k) * math.cos(q), base + .02 * 0 + h * math.sin(q) ** .6 + .0) for q in a] + [(d + k * length, 0, base - .02)])
        geo = capped(rows, merge)
        part.put("15-82-C-roof-intake-scoop", "Scoop", "paint", geo)
        mouth = np.array(rows[0])
        mid = mouth.mean(0)
        part.put("15-82-C-roof-intake-scoop", "ScoopMouth", "dark", cap(mid + (mouth - mid) * .84 + [-.002, 0, 0], [-1, 0, 0]))
    if "15-84-C-dorsal-fin" in c.ids:
        d = o.get("fin", c.roof_end - .05)
        end = L - .12
        ds = np.linspace(d, end, 9)
        low = [lift(a, 0) - .015 for a in ds]
        high = [min(b + .02 + .17 * k ** 1.3, c.H - .01) for b, k in zip(low, np.linspace(0, 1, 9))]
        part.put("15-84-C-dorsal-fin", "Fin", "trim", merge(*[plate([(ds[i], 0, low[i]), (ds[i + 1], 0, low[i + 1]), (ds[i + 1], 0, high[i + 1]), (ds[i], 0, high[i])], .012) for i in range(8)]))
