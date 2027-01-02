"""
The painted surface of any car, from its record's dimensions and a few curves along its length.

Coordinates: d metres behind the nose, x half width, h height. Every curve is a list of (d, value) points.
"""

import json
import os

import math

import numpy as np

from body_surface import Patch, skin

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FLEET = json.load(open(os.path.join(ROOT, "blender", "specs", "fleet.json")))


def ramp(x, a, b):
    k = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def curve(points):
    """Monotone cubic through the points: smooth, and never overshoots."""
    p = np.array(sorted(points), float)
    p = p[np.concatenate([[True], np.diff(p[:, 0]) > .004])]
    x, y = p[:, 0], p[:, 1]
    step = np.diff(x)
    slope = np.diff(y) / step
    m = np.empty(len(x))
    m[0], m[-1] = slope[0], slope[-1]
    a, b = slope[:-1], slope[1:]
    m[1:-1] = np.where(a * b <= 0, 0, 2 * a * b / np.where(a + b == 0, 1, a + b))

    def at(d):
        q = np.clip(d, x[0], x[-1])
        k = np.clip(np.searchsorted(x, q, "right") - 1, 0, len(x) - 2)
        t = (q - x[k]) / step[k]
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * y[k] + (t3 - 2 * t2 + t) * step[k] * m[k] + (3 * t2 - 2 * t3) * y[k + 1] + (t3 - t2) * step[k] * m[k + 1]
    return at


class Shape:
    """One car's outline. `o` holds what was drawn by hand for it; the rest follows from its traits."""

    def __init__(self, slug, o):
        f = FLEET[slug]
        self.slug, self.o, self.ids, self.type = slug, o, f["ids"], f["type"]
        self.t = t = {"plan": [.42, .965, .43], "corner": [.2, .2], "tumble": .42, **f["traits"], **o.get("traits", {})}
        self.L, self.H, self.gc, self.HW = f["L"], f["H"], f["gc"], f["W"] / 2
        self.nose, self.axF, self.axR, self.front, self.rear = f["nose"], f["axF"], f["axR"], f["front"], f["rear"]
        self.archF, self.archR = f["front"]["r"] + .034, f["rear"]["r"] + .034
        L, H, up = self.L, self.H, lambda s: self.gc + (self.H - self.gc) * s
        self.up = up
        wF, wR = t.get("wings", [0, 0])
        self.base = o.get("base", t["cowl"][0] * L)  # windscreen base and top on the centre line
        self.header = o.get("header", self.base + t["roofFront"] * L)
        self.roof_end = o.get("roof_end", max(self.header + .3, L * (1 - t["roofRear"][0])))
        self.deck = o.get("deck", max(self.roof_end + .12, L - max(.06, L * t["deck"][0])))
        low = self.type == "mid"
        clear = lambda h, r, gap: max(h, 2 * r + gap - (.055 if low else 0))  # a mid-engined car's bonnet dips between its wings
        top = [(0, up(t["nose"][0])), (.03, up(t["nose"][0] * .62 + t["nose"][1] * .38)), (.12, up(t["nose"][1])),
               (self.axF, clear(up(t["fender"]), f["front"]["r"], .09 - wF)), (self.base, up(t["cowl"][1])),
               (self.header, H * .984), (min(self.header + .35, (self.header + self.roof_end) / 2), H), (self.roof_end, up(t["roofRear"][1]))]
        if t.get("haunch") and self.roof_end + .3 < self.axR < self.deck - .1:
            top.append((self.axR, clear(up(t["haunch"]), f["rear"]["r"], .09 - wR)))
        top += [(self.deck, up(t["deck"][1])), (L, up(t["tail"]))]
        if "top" not in o and low:  # a finer nose: lower leading edge, same bonnet
            top[0], top[1], top[2] = ((d, self.gc + (h - self.gc) * k) for (d, h), k in zip(top[:3], (.80, .84, .92)))
        top = [(d, max(h, 2 * f["front"]["r"] - .015) if d == self.axF else h) for d, h in top]
        self.C = curve(o.get("top", top))
        C = self.C
        door = o.get("belt_h", up({"mid": .645, "rear": .62, "gt": .615, "saloon": .60, "suv": .595}.get(self.type, .62)))
        kb = min(float(C(self.base)) - .015, door + .012)
        kr = min(max(kb + .03 + wR * .6, 2 * f["rear"]["r"] + .11), float(C(self.axR)) + wR)
        # The bonnet falls away towards the corners of the nose, and the wings rise out of it behind the lamps.
        fall = o.get("fall", {"mid": .060, "rear": .035, "gt": .030}.get(self.type, .012))
        crest = [(0, C(0) - .008 - fall), (.12, C(.12) - .012 - fall), (.35, C(.35) - .002 + wF * .5 - fall * .55), (self.axF, max(C(self.axF) + wF * .8 + .022, 2 * f["front"]["r"] + .105)), (self.base, kb),
                 ((self.base + self.axR) / 2, min(door, kb)), (self.axR, kr), (self.deck, min(kr, C(self.deck) + wR * .4 - .004)), (L, C(L) - .012)]
        if "wing_up" in o:  # wings that stand clear of a low nose, and run on beside the foot of the windscreen
            r = f["front"]["r"]
            crest[3:5] = [(self.axF, crest[3][1] + o["wing_up"]), (self.axF + .24, 2 * r + .085), (self.axF + .52, kb + .03)]
        self.K = curve(o.get("crest", crest))
        need = lambda w: min(1, (w["x"] + w["w"] / 2 + .012) / self.HW)
        nose_w = .62 + (t["plan"][0] - .4) * 1.2
        slim = o.get("slim", {"mid": .07, "rear": .05, "gt": .04}.get(self.type, 0))  # how much the nose narrows, seen from above
        half = [(0, nose_w - slim), (.03, .90 - slim * 1.4), (.12, .945 - slim), (.3, .972 - slim * .45), (self.axF, max(need(f["front"]), .965)), ((self.axF + self.axR) / 2, t["plan"][1]),
                (self.axR, 1.0), (L - .3, .975 if low else .99), (L, .915 if low else .95)]
        rel = curve(o.get("half", half))
        self.X = lambda d: rel(d) * self.HW
        self.bowF = o.get("bow", (.17 + .62 * t["corner"][0]) * {"mid": 1.35, "rear": 1.15, "gt": .95}.get(self.type, .72))
        self.bowR = o.get("bow_rear", .05 + .6 * t["corner"][1])
        self.pull = o.get("pull", {"mid": .042, "rear": .020, "gt": .030}.get(self.type, .014))
        self.drop = o.get("drop", float(np.clip(.14 - .01 * t.get("edge", 3.6), .062, .115)))
        self.rail = o.get("rail", self.HW * (.90 - .72 * t.get("tumble", .45)))
        self.belt = o.get("belt", self.HW * (.90 - .14 * t.get("tumble", .45)))
        # The underside climbs behind the rear wheels, so that the tail looks light.
        kick = o.get("tail_rise", max(.15, .62 * o.get("diffuser", (0, .20))[1]) if low else .10)
        self.lo = curve([(0, self.gc + .095), (.03, self.gc + .025), (.12, self.gc + .005), (.4, self.gc), (self.axR, self.gc + .015), (L - .3, self.gc + kick * .5), (L, self.gc + kick)])
        self.crisp = o.get("crisp", 0)  # 0 soft as soap, 1 a folded edge along the top of the flanks
        self.sail = o.get("buttress", 0)  # how far the engine cover lies below the sails on both sides of it

    def bow(self, d, x):
        """How far the corners fall behind the nose and ahead of the tail."""
        k = np.abs(x) / (self.HW * .965)
        return self.bowF * k ** 3 * np.maximum(0, 1 - d / 1.0) ** 1.5 - self.bowR * k ** 2.6 * np.maximum(0, 1 - (self.L - d) / .5) ** 1.5

    def lean(self, d, h):
        """How far the upper half of the nose lies back behind the bumper."""
        foot, top = self.gc + .38 * (float(self.C(0)) - self.gc), float(self.C(0))
        k = np.clip((np.asarray(h, float) - foot) / (top - foot), 0, 1.15)
        return self.o.get("lean", 0) * k ** 1.7 * np.maximum(0, 1 - d / .85) ** 1.4

    def rows(self, d, shrink=0.0):
        X, C, K, lo = (float(f(d)) for f in (self.X, self.C, self.K, self.lo))
        C, X, K = C - shrink, X - shrink * .8, K - shrink
        drop = min(self.drop * (1 - .62 * self.crisp), .28 * (K - lo))
        mid = lo + (K - lo) * .50
        tuck = self.pull * float(ramp(d, self.axF + self.archF - .05, self.axF + self.archF + .45) * (1 - ramp(d, self.axR - self.archR - .30, self.axR - self.archR + .10)))
        xc = X - (.045 + drop * .28) * min(1, X / self.HW)
        B = min(K + .015, C)
        g = float(ramp(C - B, .03, .24))  # 0 on the bonnet and deck, 1 through the cabin
        R = C - .037 * min(1, max(C - B, 0) / .25)
        k = X / self.HW
        broad = self.o.get("broad", 0) * math.cos(min(1, abs(d - self.axF) / .62) * math.pi / 2) ** 2  # wings kept high right across the front tyres
        flat = [(X * s, K + (C - K) * w * (1 - broad * b)) for s, w, b in ((.80, .20, 1), (.63, .52, .80), (.45, .80, .15), (.22, .96, 0))]
        flat[0] = (flat[0][0] + (xc - .035 - flat[0][0]) * self.crisp, flat[0][1] + (K + (C - K) * .03 - flat[0][1]) * self.crisp)
        low = self.sail * float(ramp(d, self.roof_end - .04, self.roof_end + .16) * (1 - ramp(d, self.deck - .45, self.deck)))
        C -= low
        cabin = [(self.belt * min(1, k * 1.03), B), (self.belt - (self.belt - self.rail) * .47, B + (R - B) * .63), (self.rail * (1 + .12 * (low > 0)), R), (self.rail * (.55 + .25 * min(1, low / .05)), C - .006)]
        gs = [g * max(0, 1 - broad), g * max(0, 1 - broad * .7), g, g]
        over = [(a * (1 - j) + c * j, b * (1 - j) + e * j) for (a, b), (c, e), j in zip(flat, cabin, gs)]
        over[0] = (over[0][0] - .07 * X * broad, over[0][1])
        over[0] = (min(over[0][0], xc - .012), over[0][1])
        return [(0, lo), (.55 * X, lo), (X * .935, lo + .008), (X * .982 - tuck * .55, lo + (mid - lo) * .40), (X - tuck, mid), (X - .010 - tuck * .15, K - drop), (xc, K), *over, (0, C)]

    def hollow(self, d, h, held=False):
        """How far the flank is pressed in at each point: channels that open into the intakes, folds, and flared arches.
        held: a channel keeps its depth past its end, for the floor of the intake it leads into."""
        o, out = self.o, np.zeros(np.shape(d))
        for d0, h0, d1, lo, hi, depth in o.get("channels", ()):  # from a point (d0, h0) to an opening lo..hi at d1
            k = np.clip((d - d0) / (d1 - d0), 0, 1)
            edge = np.minimum(h - (h0 + (lo - h0) * k), (h0 + (hi - h0) * k) - h)
            past = (d - d1) * np.sign(d1 - d0)  # a channel may also run forwards, to a vent behind the front wheel
            out += depth * k ** 1.25 * ((k > 0) if held else ramp(edge, -.010, .045) * (1 - ramp(past, .02, .10)))
        for line, depth, fade in o.get("folds", ()):  # a sharp line, with the metal below it falling away and coming back
            line = np.array(line, float)
            below = np.interp(d, line[:, 0], line[:, 1]) - h
            ends = ramp(d, line[0, 0], line[0, 0] + .25) * (1 - ramp(d, line[-1, 0] - .25, line[-1, 0]))
            out += depth * ends * ramp(below, -.006, .018) * np.exp(-np.maximum(below, 0) / fade)
        between = ramp(d, self.axF - .05, self.axF + .15)  # the nose ahead of the wheels keeps its width, and its lamps
        lip = o.get("flare", .012 if self.type in ("mid", "rear") else .008)
        away = np.minimum(*(np.hypot(d - at, np.maximum(h - w["h"], -.5)) - r for at, w, r in ((self.axF, self.front, self.archF), (self.axR, self.rear, self.archR))))
        out += lip * between * (1 - np.exp(-(np.maximum(away, 0) / .055) ** 2))
        return out

    def sculpt(self, q, held=False):
        """The patch with its flank pressed in, and the normals that follow from it exactly."""
        e, d, h = 1e-3, q.d, q.h
        face = ramp(q.t, 2.1, 3.0) * (1 - ramp(q.t, 6.05, 6.9))
        deep = self.hollow(d, h, held) * face
        slope = np.stack([(self.hollow(d + e, h, held) - self.hollow(d - e, h, held)) / (2 * e), np.zeros(len(d)), (self.hollow(d, h + e, held) - self.hollow(d, h - e, held)) / (2 * e)], 1)
        n = q.n + slope * (q.n[:, 1] * face)[:, None]
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        p = q.p.copy()
        p[:, 1] -= deep
        return Patch(p, n, q.st, q.tri)

    def busy(self, q):
        """True where the flank bends sharply and needs small triangles."""
        e, side = .012, (q.t > 2.3) & (q.t < 6.9)
        mid = self.hollow(q.d, q.h)
        bend = np.maximum(np.abs(self.hollow(q.d, q.h + e) + self.hollow(q.d, q.h - e) - 2 * mid), np.abs(self.hollow(q.d + e, q.h) + self.hollow(q.d - e, q.h) - 2 * mid))
        return side & (bend > .0005)

    def skin(self, ns=200, nt=116):
        L = self.L
        ds = sorted({0, .03, .12, .30, .5, .75, L - .058, *np.linspace(self.axF, L - .28, max(10, round((L - 1.3) / .2)))})
        # Nose and tail close on a short line, well inside their corners, so that no corner is pinched.
        def toward(rows, k):
            middle = .5 * (rows[0][1] + rows[-1][1])
            return [(x * (1 - .4 * k), h + (middle - h) * k) for x, h in rows]

        first, last = self.rows(0), self.rows(L, .024)
        net = [(0, toward(first, 1)), (0, toward(first, .5))] + [(d, self.rows(d)) for d in ds]
        net += [(L - .013, self.rows(L - .013, .009)), (L, last), (L, toward(last, .5)), (L, toward(last, 1))]
        body = skin([[(d + self.bow(d, x) + self.lean(d, h), x, h) for x, h in rows] for d, rows in net], ns, nt)
        lo, hi = body.p[:, 0].min(), body.p[:, 0].max()
        body.p[:, 0] = (body.p[:, 0] - lo) * L / (hi - lo)
        body.p[:, 1] *= self.HW / body.p[:, 1].max()
        body.p[:, 2] *= self.H / body.p[:, 2].max()
        p = body.p.reshape(ns, nt, 3)
        n = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
        size = np.linalg.norm(n, axis=2, keepdims=True)
        n = np.where(size < 1e-12, body.n.reshape(ns, nt, 3), n / np.maximum(size, 1e-12)).reshape(-1, 3)
        # The end faces are flat but for their bow, so their normals follow from it directly.
        at, x = body.st[:, 0], body.p[:, 1]
        for d, sign, k in ((0, -1, 1 - ramp(at, 1.0, 1.9)), (L, 1, ramp(at, len(net) - 2.9, len(net) - 2.0))):
            slope = (self.bow(d, x + .002) - self.bow(d, np.maximum(x - .002, 0))) / .004 * -sign
            z = body.p[:, 2]
            rise = (self.lean(d, z + .002) - self.lean(d, z - .002)) / .004 if sign < 0 else np.zeros_like(x)
            end = np.stack([np.full_like(x, sign), slope * sign, rise], 1)
            end /= np.linalg.norm(end, axis=1, keepdims=True)
            n = n * (1 - k[:, None]) + end * k[:, None]
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        return Patch(body.p, n, body.st, body.tri)
