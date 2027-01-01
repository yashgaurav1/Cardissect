"""
Surface tools for car bodies: one smooth B-spline skin, cut into panels.

Coordinates: d = metres behind the nose, x = half width, h = height above ground.
Every vertex keeps the smooth skin's normal through each cut, so reflections run
unbroken across panel gaps.
"""

import numpy as np


def bspline_basis(u, n):
    """Uniform cubic B-spline weights for n control points, clamped at both ends. u runs 0..n-1."""
    k = np.clip(np.floor(u).astype(int), 0, n - 2)
    f = u - k
    w = np.stack([(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6], 1)
    out = np.zeros((len(u), n))
    for j in range(4):
        idx = k - 1 + j
        # Phantom end points (2*P0 - P1) make the surface reach its first and last control points.
        low, high = idx < 0, idx > n - 1
        mid = ~(low | high)
        rows = np.arange(len(u))
        np.add.at(out, (rows[mid], idx[mid]), w[mid, j])
        np.add.at(out, (rows[low], np.zeros(low.sum(), int)), 2 * w[low, j])
        np.add.at(out, (rows[low], np.ones(low.sum(), int)), -w[low, j])
        np.add.at(out, (rows[high], np.full(high.sum(), n - 1)), 2 * w[high, j])
        np.add.at(out, (rows[high], np.full(high.sum(), n - 2)), -w[high, j])
    return out


class Patch:
    """Triangle mesh whose vertices carry position (d, x, h), normal, and surface parameters (s, t)."""

    def __init__(self, p, n, st, tri):
        self.p, self.n, self.st, self.tri = p, n, st, tri

    def copy_with(self, tri):
        used, inv = np.unique(tri, return_inverse=True)
        return Patch(self.p[used], self.n[used], self.st[used], inv.reshape(-1, 3))

    @property
    def d(self): return self.p[:, 0]

    @property
    def x(self): return self.p[:, 1]

    @property
    def h(self): return self.p[:, 2]

    @property
    def s(self): return self.st[:, 0]

    @property
    def t(self): return self.st[:, 1]


def skin(net, ns=260, nt=150):
    """Evaluate a control net (stations, rows, 3) as a smooth half-body."""
    net = np.asarray(net, float)
    S, T = net.shape[:2]
    us, ut = np.linspace(0, S - 1, ns), np.linspace(0, T - 1, nt)
    bs, bt = bspline_basis(us, S), bspline_basis(ut, T)
    p = np.einsum("is,jt,stk->ijk", bs, bt, net)
    ds, dt = np.gradient(p, axis=0), np.gradient(p, axis=1)
    n = np.cross(dt, ds)
    ln = np.linalg.norm(n, axis=2, keepdims=True)
    n = n / np.where(ln < 1e-12, 1, ln)
    st = np.stack(np.meshgrid(us, ut, indexing="ij"), 2)
    i, j = np.meshgrid(np.arange(ns - 1), np.arange(nt - 1), indexing="ij")
    a, b, c, e = i * nt + j, (i + 1) * nt + j, (i + 1) * nt + j + 1, i * nt + j + 1
    tri = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3), np.stack([a, c, e], 2).reshape(-1, 3)])
    return Patch(p.reshape(-1, 3), n.reshape(-1, 3), st.reshape(-1, 2), tri)


def split(patch, field):
    """Cut along field == 0. Returns (inside: field < 0, outside: field > 0) with exact, smooth borders."""
    f = np.where(np.abs(field) < 1e-7, 1e-7, field)
    p, n, st = list(patch.p), list(patch.n), list(patch.st)
    cache, inside, outside = {}, [], []
    neg = f < 0
    count = neg[patch.tri].sum(1)
    inside.extend(patch.tri[count == 3].tolist())
    outside.extend(patch.tri[count == 0].tolist())

    def cut(a, b):
        key = (a, b) if a < b else (b, a)
        if key not in cache:
            a, b = key
            w = f[a] / (f[a] - f[b])
            nn = patch.n[a] * (1 - w) + patch.n[b] * w
            cache[key] = len(p)
            p.append(patch.p[a] * (1 - w) + patch.p[b] * w)
            n.append(nn / max(np.linalg.norm(nn), 1e-9))
            st.append(patch.st[a] * (1 - w) + patch.st[b] * w)
        return cache[key]

    for tri in patch.tri[(count == 1) | (count == 2)]:
        lone_is_neg = neg[tri].sum() == 1
        k = int(np.argmax(neg[tri] == lone_is_neg))
        a, b, c = int(tri[k]), int(tri[(k + 1) % 3]), int(tri[(k + 2) % 3])
        ab, ac = cut(a, b), cut(a, c)
        lone, rest = (inside, outside) if lone_is_neg else (outside, inside)
        lone.append([a, ab, ac])
        rest.extend([[ab, b, c], [ab, c, ac]])
    whole = Patch(np.array(p), np.array(n), np.array(st), None)
    return tuple(whole.copy_with(np.array(t, int).reshape(-1, 3)) for t in (inside, outside))


def refine(patch, near, size=0.0):
    """Split triangles flagged by near(patch) and longer than size into four, and their neighbours to match."""
    tri = patch.tri
    corner = patch.p[tri]
    flagged = near(patch)[tri].any(1) & (np.linalg.norm(corner - np.roll(corner, 1, 1), axis=2).max(1) > size)
    e = np.sort(np.stack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]], 1), 2)
    key = e[..., 0].astype(np.int64) * (len(patch.p) + 1) + e[..., 1]
    wanted = np.unique(key[flagged])
    if not len(wanted):
        return patch
    a, b = wanted // (len(patch.p) + 1), wanted % (len(patch.p) + 1)
    n = patch.n[a] + patch.n[b]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    slot = np.searchsorted(wanted, key)
    slot[slot == len(wanted)] = 0
    hit = wanted[slot] == key
    mid = slot + len(patch.p)
    out = [tri[~hit.any(1)]]
    count = hit.sum(1)
    t, m = tri[count == 3], mid[count == 3]
    out += [np.stack(q, 1) for q in ((t[:, 0], m[:, 0], m[:, 2]), (m[:, 0], t[:, 1], m[:, 1]), (m[:, 2], m[:, 1], t[:, 2]), (m[:, 0], m[:, 1], m[:, 2]))]
    for k in range(3):
        i, j, l = k, (k + 1) % 3, (k + 2) % 3
        one = (count == 1) & hit[:, k]
        t, m = tri[one], mid[one]
        out += [np.stack([t[:, i], m[:, k], t[:, l]], 1), np.stack([m[:, k], t[:, j], t[:, l]], 1)]
        two = (count == 2) & ~hit[:, k]  # the edge i-j stays whole
        t, m = tri[two], mid[two]
        out += [np.stack([t[:, i], t[:, j], m[:, j]], 1), np.stack([t[:, i], m[:, j], m[:, l]], 1), np.stack([m[:, l], m[:, j], t[:, l]], 1)]
    return Patch(np.concatenate([patch.p, (patch.p[a] + patch.p[b]) / 2]), np.concatenate([patch.n, n]),
                 np.concatenate([patch.st, (patch.st[a] + patch.st[b]) / 2]), np.concatenate(out))


def press(patch, depth):
    """Push the side of the car in by depth(d, h), with exact normals."""
    e, d, h, face = 1e-4, patch.d, patch.h, patch.n[:, 1:2]
    slope = np.stack([(depth(d + e, h) - depth(d - e, h)) / (2 * e), np.zeros(len(d)), (depth(d, h + e) - depth(d, h - e)) / (2 * e)], 1)
    n = patch.n + slope * face
    p = patch.p - np.stack([np.zeros(len(d)), depth(d, h), np.zeros(len(d))], 1)
    side = patch.n[:, 1] > .3
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return Patch(np.where(side[:, None], p, patch.p), np.where(side[:, None], n, patch.n), patch.st, patch.tri)


def carve(patch, field, gap=0.0):
    """Take a panel out of the skin, leaving a gap of 2 * gap around it. field must be in metres."""
    panel, _ = split(patch, field + gap)
    _, rest = split(patch, field - gap)
    return panel, rest


def rim_edges(patch):
    """Directed boundary edges, skipping the car's centre line (x = 0), where the halves meet."""
    e = np.concatenate([patch.tri[:, [0, 1]], patch.tri[:, [1, 2]], patch.tri[:, [2, 0]]])
    key = np.sort(e, 1)
    _, idx, cnt = np.unique(key, axis=0, return_index=True, return_counts=True)
    b = e[idx[cnt == 1]]
    return b[~((patch.x[b[:, 0]] < 1e-5) & (patch.x[b[:, 1]] < 1e-5))]


SHARED_FOLDS = False  # True: folded edges share their vertices, so they simplify like the rest of the panel


def solid(patch, depth, mirror=True, direction=None):
    """Fold the panel's edge inwards by depth, then mirror. Returns (vertices, normals, triangles)."""
    p, n, tri = patch.p, patch.n, patch.tri
    P, N, T = [p], [n], [tri]
    if depth:
        b = rim_edges(patch)
        a, c = b[:, 0], b[:, 1]
        inward = -n * depth if direction is None else np.broadcast_to(np.asarray(direction, float) * depth, n.shape)
        side = np.cross(p[c] - p[a], inward[a])
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        m, base = len(b), len(p)
        if SHARED_FOLDS:
            used, at = np.unique(b, return_inverse=True)
            at = at.reshape(-1, 2)
            mean = np.zeros((len(used), 3))
            np.add.at(mean, at[:, 0], side), np.add.at(mean, at[:, 1], side)
            mean /= np.maximum(np.linalg.norm(mean, axis=1, keepdims=True), 1e-9)
            P.append(np.concatenate([p[used], p[used] + inward[used]])), N.append(np.concatenate([mean, mean]))
            i, j, k = at[:, 0] + base, at[:, 1] + base, len(used)
            T += [np.stack([j, i, i + k], 1), np.stack([j, i + k, j + k], 1)]
        else:
            P.append(np.concatenate([p[a], p[c], p[c] + inward[c], p[a] + inward[a]]))
            N.append(np.concatenate([side] * 4))
            q = np.arange(m) + base
            T += [np.stack([q + m, q, q + 3 * m], 1), np.stack([q + m, q + 3 * m, q + 2 * m], 1)]
    P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T)
    if mirror:
        flip = np.array([1, -1, 1])
        T = np.concatenate([T, T[:, ::-1] + len(P)])
        P, N = np.concatenate([P, P * flip]), np.concatenate([N, N * flip])
    return P, N, T


def inset(patch, depth):
    return Patch(patch.p - patch.n * depth, patch.n, patch.st, patch.tri)


# ─── 2D shapes, as signed distance in metres (negative inside) ────────────────────────
def polygon(px, py, pts, radius=0.0):
    """Distance to a closed polygon, with corners rounded by radius."""
    pts = np.asarray(pts, float)
    if radius:
        c = pts.mean(0)
        area = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
        sgn = 1 if area > 0 else -1
        new = []
        for i in range(len(pts)):
            a, b, e = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
            u, v = (b - a) / np.linalg.norm(b - a), (e - b) / np.linalg.norm(e - b)
            nu, nv = sgn * np.array([-u[1], u[0]]), sgn * np.array([-v[1], v[0]])
            m = nu + nv
            new.append(b + m * radius / max(np.dot(m, nu), 0.35))
        pts = np.array(new)
        del c
    q = np.stack([px, py], 1)
    best = np.full(len(q), 1e9)
    inside = np.zeros(len(q), bool)
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        ab = b - a
        w = np.clip(((q - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(q - a - w[:, None] * ab, axis=1))
        cond = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
        with np.errstate(divide="ignore", invalid="ignore"):
            xi = a[0] + (q[:, 1] - a[1]) * ab[0] / (ab[1] if ab[1] else 1e-12)
        inside ^= cond & (q[:, 0] < xi)
    return np.where(inside, -best, best) - radius


def ellipse(px, py, cx, cy, rx, ry, angle=0.0, power=2.0):
    ca, sa = np.cos(angle), np.sin(angle)
    u, v = (px - cx) * ca + (py - cy) * sa, -(px - cx) * sa + (py - cy) * ca
    r = (np.abs(u / rx) ** power + np.abs(v / ry) ** power) ** (1 / power)
    return (r - 1) * min(rx, ry)


# ─── Lofted solids ────────────────────────────────────────────────────────────────────
def sheet(points, wrap=False):
    """Smooth grid of points [rows][columns]. With wrap, each row is a closed loop and normals face out."""
    p = np.asarray(points, float)
    m, k = p.shape[:2]
    du = np.gradient(p, axis=0)
    dv = np.roll(p, -1, 1) - np.roll(p, 1, 1) if wrap else np.gradient(p, axis=1)
    n = np.cross(dv, du)
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-12)
    if wrap and np.einsum("ijk,ijk->", n, p - p.mean(1, keepdims=True)) < 0:
        n = -n
    i, j = np.meshgrid(np.arange(m - 1), np.arange(k if wrap else k - 1), indexing="ij")
    j2 = (j + 1) % k
    a, b, c, e = i * k + j, (i + 1) * k + j, (i + 1) * k + j2, i * k + j2
    tri = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3), np.stack([a, c, e], 2).reshape(-1, 3)])
    return p.reshape(-1, 3), n.reshape(-1, 3), tri


def cap(loop, outward):
    """Flat lid over a closed loop."""
    loop = np.asarray(loop, float)
    k = len(loop)
    p = np.concatenate([[loop.mean(0)], loop])
    nn = np.asarray(outward, float) / np.linalg.norm(outward)
    return p, np.repeat(nn[None], k + 1, 0), np.array([[0, i + 1, (i + 1) % k + 1] for i in range(k)])


def capped(rows, merge):
    """Closed solid from a stack of loops."""
    rows = np.asarray(rows, float)
    mid = rows.mean(1)
    return merge(sheet(rows, True), cap(rows[0], mid[0] - mid[1]), cap(rows[-1], mid[-1] - mid[-2]))


def smooth_path(points, count=32):
    """Even samples along a smooth curve through the area of the given points."""
    pts = np.asarray(points, float)
    u = np.linspace(0, len(pts) - 1, count)
    return bspline_basis(u, len(pts)) @ pts


def sweep(points, across, half_width, half_depth, merge, count=32, segs=20, power=3.0):
    """Bar with a rounded-rectangle section. across: direction of half_width; sizes may vary along the path."""
    path = smooth_path(points, count)
    tan = np.gradient(path, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    at = np.linspace(0, 1, count)
    size = [np.interp(at, np.linspace(0, 1, len(np.atleast_1d(s))), np.atleast_1d(s)) for s in (half_width, half_depth)]
    a = np.linspace(0, 2 * np.pi, segs, endpoint=False)
    cu, cv = (np.sign(f) * np.abs(f) ** (2 / power) for f in (np.cos(a), np.sin(a)))
    rows = []
    for q, t, w, d in zip(path, tan, *size):
        u = np.asarray(across, float) - t * np.dot(across, t)
        u /= np.linalg.norm(u)
        v = np.cross(t, u)
        rows.append(q + np.outer(cu * w, u) + np.outer(cv * d, v))
    return capped(rows, merge)
