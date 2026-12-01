"""Zeichnet das Rushda-Zeichen aus der Rastervorlage als saubere SVG-Pfade nach.

Ablauf: Bild 4-fach vergrößern und weichzeichnen -> Schwelle -> Umrisse (mit Löchern)
-> Umrisse glätten -> Ecken finden (Spitzen der Schwünge, Rautenpunkte)
-> zwischen den Ecken kubische Bézierkurven einpassen (Algorithmus von Philip Schneider,
"An Algorithm for Automatically Fitting Digitized Curves", Graphics Gems 1990).

Aufruf im Projektordner:
    python docs/logo/scripts/trace_logo.py docs/logo/quelle/rushda-logo-vorlage.jpg docs/logo/master/rushda-zeichen.svg
    kräftige Fassung für 16–48 px (Flächen um 18 Pixel des 4-fach-Bildes = 4,5 px der Vorlage dicker):
    python docs/logo/scripts/trace_logo.py docs/logo/quelle/rushda-logo-vorlage.jpg docs/logo/master/rushda-zeichen-klein.svg 18
Nur Standardpakete von Anaconda (numpy, opencv) – keine Projekt-Abhängigkeit.
"""
import math
import sys

import cv2
import numpy as np

UPSCALE = 4
SMOOTH = 6.0  # Glättung der Schwünge (Pixel im 4-fach-Bild)
DOT_MAX_AREA = 3500 * UPSCALE**2  # kleinere Teile sind Rautenpunkte
OUT_HEIGHT = 1000.0  # Höhe des Zeichens im SVG-Koordinatensystem
PAD = 0.0


# ---------- Bézier-Einpassung (Schneider) ----------
def bez(ctrl, t):
    t = np.asarray(t)[:, None]
    u = 1 - t
    return u**3 * ctrl[0] + 3 * u**2 * t * ctrl[1] + 3 * u * t**2 * ctrl[2] + t**3 * ctrl[3]


def bez_d1(ctrl, t):
    t = np.asarray(t)[:, None]
    u = 1 - t
    return 3 * u**2 * (ctrl[1] - ctrl[0]) + 6 * u * t * (ctrl[2] - ctrl[1]) + 3 * t**2 * (ctrl[3] - ctrl[2])


def bez_d2(ctrl, t):
    t = np.asarray(t)[:, None]
    u = 1 - t
    return 6 * u * (ctrl[2] - 2 * ctrl[1] + ctrl[0]) + 6 * t * (ctrl[3] - 2 * ctrl[2] + ctrl[1])


def chord_params(pts):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    return d / d[-1] if d[-1] > 0 else np.linspace(0, 1, len(pts))


def generate(pts, u, t1, t2):
    a1 = np.outer(3 * (1 - u) ** 2 * u, t1)
    a2 = np.outer(3 * (1 - u) * u**2, t2)
    c = np.array([[np.sum(a1 * a1), np.sum(a1 * a2)], [np.sum(a1 * a2), np.sum(a2 * a2)]])
    p0, p3 = pts[0], pts[-1]
    tmp = pts - bez(np.array([p0, p0, p3, p3]), u)
    x = np.array([np.sum(a1 * tmp), np.sum(a2 * tmp)])
    det = c[0, 0] * c[1, 1] - c[0, 1] * c[1, 0]
    seg = np.linalg.norm(p3 - p0)
    if abs(det) > 1e-12:
        al = (x[0] * c[1, 1] - x[1] * c[0, 1]) / det
        ar = (c[0, 0] * x[1] - c[1, 0] * x[0]) / det
    else:
        al = ar = seg / 3
    if al < 1e-6 * seg or ar < 1e-6 * seg:
        al = ar = seg / 3
    return np.array([p0, p0 + t1 * al, p3 + t2 * ar, p3])


def reparam(ctrl, pts, u):
    p = bez(ctrl, u)
    d1 = bez_d1(ctrl, u)
    d2 = bez_d2(ctrl, u)
    num = np.sum((p - pts) * d1, axis=1)
    den = np.sum(d1 * d1, axis=1) + np.sum((p - pts) * d2, axis=1)
    with np.errstate(divide="ignore", invalid="ignore"):
        nu = np.where(np.abs(den) > 1e-12, u - num / den, u)
    return np.clip(nu, 0, 1)


def max_err(ctrl, pts, u):
    d = np.linalg.norm(bez(ctrl, u) - pts, axis=1)
    i = int(np.argmax(d))
    return d[i], i


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def fit(pts, t1, t2, err):
    if len(pts) == 2:
        d = np.linalg.norm(pts[1] - pts[0]) / 3
        return [np.array([pts[0], pts[0] + t1 * d, pts[1] + t2 * d, pts[1]])]
    u = chord_params(pts)
    ctrl = generate(pts, u, t1, t2)
    e, split = max_err(ctrl, pts, u)
    if e < err:
        return [ctrl]
    if e < err * 4:
        for _ in range(20):
            u = reparam(ctrl, pts, u)
            ctrl = generate(pts, u, t1, t2)
            e, split = max_err(ctrl, pts, u)
            if e < err:
                return [ctrl]
    split = min(max(split, 1), len(pts) - 2)
    tc = unit(pts[split - 1] - pts[split + 1])
    return fit(pts[: split + 1], t1, tc, err) + fit(pts[split:], -tc, t2, err)


# ---------- Umrisse ----------
def smooth_closed(pts, sigma):
    n = len(pts)
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    ext = np.vstack([pts[-r:], pts, pts[:r]])
    return np.column_stack([np.convolve(ext[:, i], k, mode="valid") for i in range(2)])[:n]


def resample_closed(pts, step):
    closed = np.vstack([pts, pts[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(closed, axis=0), axis=1))]
    s = np.arange(0, d[-1], step)
    return np.column_stack([np.interp(s, d, closed[:, i]) for i in range(2)])


def smooth_open(seg, sigma):
    """Offene Kurve glätten; zu den Enden hin immer weniger, damit Spitzen scharf bleiben."""
    n = len(seg)
    if n < 5:
        return seg
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    ext = np.vstack([np.repeat(seg[:1], r, 0), seg, np.repeat(seg[-1:], r, 0)])
    sm = np.column_stack([np.convolve(ext[:, i], k, mode="valid") for i in range(2)])
    d = np.minimum(np.arange(n), np.arange(n)[::-1]).astype(float)
    w = np.clip(d / (2.5 * sigma), 0, 1)[:, None]
    return w * sm + (1 - w) * seg


def find_corners(pts, win, thresh_deg):
    """Ecke = Richtung ändert sich über ein kurzes Fenster stark (lokales Maximum)."""
    n = len(pts)
    ang = np.zeros(n)
    for i in range(n):
        a = pts[(i - win) % n]
        b = pts[i]
        c = pts[(i + win) % n]
        v1 = unit(b - a)
        v2 = unit(c - b)
        ang[i] = math.degrees(math.acos(max(-1.0, min(1.0, float(np.dot(v1, v2))))))
    corners = []
    for i in range(n):
        if ang[i] >= thresh_deg and ang[i] == max(ang[(i + j) % n] for j in range(-win, win + 1)):
            if not corners or i - corners[-1] > win:
                corners.append(i)
    return corners


def contour_to_path(raw, scale, ox, oy, err):
    pts = raw.astype(float)
    pts = resample_closed(pts, 1.0)
    pts = smooth_closed(pts, 2.2)
    pts = resample_closed(pts, 2.0)
    corners = find_corners(pts, 6, 38)
    n = len(pts)
    segs = []
    if not corners:
        # geschlossene glatte Kurve: an der obersten Stelle aufschneiden
        start = int(np.argmin(pts[:, 1]))
        ring = smooth_closed(np.vstack([pts[start:], pts[:start]]), SMOOTH)
        ring = np.vstack([ring, ring[:1]])
        t = unit(ring[1] - ring[-2])
        segs = fit(ring, t, -t, err)
    else:
        for k, c0 in enumerate(corners):
            c1 = corners[(k + 1) % len(corners)]
            idx = [(c0 + j) % n for j in range(((c1 - c0) % n or n) + 1)]
            seg = smooth_open(pts[idx], SMOOTH)
            if len(seg) < 2:
                continue
            m = min(3, len(seg) - 1)
            t1 = unit(seg[m] - seg[0])
            t2 = unit(seg[-1 - m] - seg[-1])
            segs += fit(seg, t1, t2, err)

    def P(p):
        return f"{(p[0] - ox) * scale:.1f} {(p[1] - oy) * scale:.1f}"

    d = [f"M{P(segs[0][0])}"]
    for c in segs:
        if np.linalg.norm(c[1] - c[0]) < 0.5 and np.linalg.norm(c[2] - c[3]) < 0.5:
            d.append(f"L{P(c[3])}")
        else:
            d.append(f"C{P(c[1])} {P(c[2])} {P(c[3])}")
    d.append("Z")
    return " ".join(d), len(segs)


def rounded_rhombus(cx, cy, hx, hy, cut):
    """Raute (Spitzen oben/rechts/unten/links) mit leicht stumpfen Ecken (quadratische Bögen)."""
    v = [(cx, cy - hy), (cx + hx, cy), (cx, cy + hy), (cx - hx, cy)]
    parts = []
    for i in range(4):
        p, a, b = np.array(v[i]), np.array(v[i - 1]), np.array(v[(i + 1) % 4])
        pa = p + unit(a - p) * cut
        pb = p + unit(b - p) * cut
        parts.append((pa, p, pb))
    return parts


def dots_geometry(dot_mask):
    """Mittelpunkte der Rautenpunkte: Paare berühren sich nur an einer Spitze -> leicht
    erodieren trennt sie. Größe aus dem Mittel aller Punkte."""
    er = cv2.erode(dot_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    n, lab, st, cen = cv2.connectedComponentsWithStats(er)
    centers = [tuple(cen[i]) for i in range(1, n) if st[i, 4] > 50]
    # Halbe Diagonalen aus der Fläche: Raute = 2*hx*hy; Seitenverhältnis aus dem Einzelpunkt
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(dot_mask)
    singles = [st2[i] for i in range(1, n2) if abs(st2[i, 2] - st2[i, 3]) < 0.3 * st2[i, 3]]
    w, h = (np.mean([s[2] for s in singles]), np.mean([s[3] for s in singles])) if singles else (180, 188)
    hx, hy = w / 2, h / 2
    # Paare berühren sich an den Seitenspitzen: halbe Breite = halber Mittelpunktabstand
    # (+ ein Hauch Überlappung, damit die stumpfen Spitzen verbunden bleiben)
    pair = [abs(a[0] - b[0]) for i, a in enumerate(centers) for b in centers[i + 1 :]
            if abs(a[1] - b[1]) < 0.2 * hy and abs(a[0] - b[0]) < 3 * hx]
    if pair:
        k = (np.mean(pair) / 2 + 0.03 * hx) / hx
        hx, hy = hx * k, hy * k
    # exakte 45°-Raute (Vorlage 45 × 47 px – der Unterschied ist Pixel-Rauschen)
    hx = hy = (hx + hy) / 2
    return centers, hx, hy


def main(src, dst, bold=0):
    im = cv2.imread(src, cv2.IMREAD_GRAYSCALE)
    big = cv2.resize(im, None, fx=UPSCALE, fy=UPSCALE, interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), 2.0)
    _, bw = cv2.threshold(big, 128, 255, cv2.THRESH_BINARY)
    # Flecken < 0,05 % entfernen (JPEG-Reste)
    n, lab, st, _ = cv2.connectedComponentsWithStats(bw)
    keep = np.zeros_like(bw)
    for i in range(1, n):
        if st[i, 4] > 200:
            keep[lab == i] = 255
    # Rautenpunkte abtrennen
    dots = np.zeros_like(keep)
    n, lab, st, _ = cv2.connectedComponentsWithStats(keep)
    for i in range(1, n):
        if st[i, 4] < DOT_MAX_AREA:
            dots[lab == i] = 255
    letters = cv2.subtract(keep, dots)
    if bold:
        # Kräftigere Fassung für kleine Größen: Buchstaben gleichmäßig nach außen wachsen lassen,
        # Punkte werden unten geometrisch vergrößert
        letters = cv2.dilate(letters, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * bold + 1, 2 * bold + 1)))
        keep = cv2.max(letters, dots)
    contours, hier = cv2.findContours(letters, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    ys, xs = np.where(keep > 0)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    scale = OUT_HEIGHT / (y1 - y0)
    w = (x1 - x0) * scale
    paths, total = [], 0
    for c in contours:
        if cv2.contourArea(c) < 150:
            continue
        d, k = contour_to_path(c[:, 0, :], scale, x0, y0, err=2.2)
        paths.append(d)
        total += k
    centers, hx, hy = dots_geometry(dots)
    hx, hy = hx + bold * 0.5, hy + bold * 0.5

    def P(p):
        return f"{(p[0] - x0) * scale:.1f} {(p[1] - y0) * scale:.1f}"

    dot_d = []
    for cx, cy in sorted(centers):
        parts = rounded_rhombus(cx, cy, hx, hy, cut=hx * 0.09)
        d = f"M{P(parts[0][2])}"
        for k in range(1, 5):
            pa, p, pb = parts[k % 4]
            d += f" L{P(pa)} Q{P(p)} {P(pb)}"
        dot_d.append(d + " Z")
    print(f"Punkte: {len(centers)}, halbe Diagonalen {hx / UPSCALE:.1f} x {hy / UPSCALE:.1f} px (Vorlage)")
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {OUT_HEIGHT:.0f}" '
        f'width="{w:.0f}" height="{OUT_HEIGHT:.0f}" role="img" aria-labelledby="title">'
        f'<title id="title">Rushda</title>'
        f'<g id="symbol" fill="#000000"><path fill-rule="evenodd" d="{" ".join(paths)}"/>'
        f'<path d="{" ".join(dot_d)}"/></g></svg>\n'
    )
    open(dst, "w", encoding="utf-8").write(svg)
    print(f"{dst}: {len(paths)} Umrisse, {total} Kurvenstücke, viewBox {w:.1f}x{OUT_HEIGHT:.0f}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0)
