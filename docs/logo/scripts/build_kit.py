"""Baut das Rushda-Logo-Paket aus dem Master-Zeichen.

Aufruf im Projektordner:
    python docs/logo/scripts/build_kit.py
Liest  docs/logo/master/rushda-zeichen.svg (aus trace_logo.py)
Schreibt docs/logo/svg/*.svg  (Zeichen, quer, gestapelt, Schriftzug – in allen Farben)
         docs/logo/master/rushda-zeichen-klein.svg (kräftigere Fassung für 16–32 px)
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wordmark import set_text  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
MASTER = os.path.join(ROOT, "master", "rushda-zeichen.svg")
OUT = os.path.join(ROOT, "svg")
FONTS = os.path.join(ROOT, "quelle", "schriften")

# ---- Marke: Farben ----
NAVY = "#0F1829"  # Seite im Schema „Nacht“
TURQUOISE = "#6EC1D6"  # Akzent „Nacht“
EMERALD = "#0F6E56"  # Marke im Schema „Sand“
GOLD = "#B8862B"
SAND = "#FAF6EE"
WHITE = "#FFFFFF"
BLACK = "#000000"

# Name: (Buchstaben, Punkte, Schriftzug, Hintergrund oder None)
COLORWAYS = {
    "weiss": (WHITE, WHITE, WHITE, None),  # Hauptfassung auf dunklem Grund
    "navy": (NAVY, NAVY, NAVY, None),  # Hauptfassung auf hellem Grund
    "schwarz": (BLACK, BLACK, BLACK, None),
    "tuerkis": (TURQUOISE, TURQUOISE, TURQUOISE, None),
    "smaragd": (EMERALD, EMERALD, EMERALD, None),
    "nacht": (WHITE, TURQUOISE, WHITE, NAVY),  # zweifarbig auf Navy-Fläche
    "sand": (EMERALD, GOLD, EMERALD, SAND),  # zweifarbig auf Sand-Fläche
}

# ---- Schriftzug ----
WORD = "Rushda"
WORD_FONT = os.path.join(FONTS, "literata-latin.woff2")
WORD_AXES = {"wght": 560, "opsz": 72}
WORD_TRACKING = 0.03  # Laufweite in em


def read_master():
    s = open(MASTER, encoding="utf-8").read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', s).group(1).split()]
    paths = re.findall(r'<path([^>]*)d="([^"]+)"', s)
    letters = [d for attrs, d in paths if "evenodd" in attrs][0]
    dots = [d for attrs, d in paths if "evenodd" not in attrs][0]
    return vb[2], vb[3], letters, dots


def svg_doc(w, h, body, title="Rushda", bg=None):
    rect = f'<rect width="{w:.0f}" height="{h:.0f}" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" '
        f'role="img" aria-labelledby="title"><title id="title">{title}</title>{rect}{body}</svg>\n'
    )


def symbol_group(letters, dots, c_letters, c_dots, tx=0.0, ty=0.0, s=1.0):
    return (
        f'<g id="symbol" transform="translate({tx:.1f} {ty:.1f}) scale({s:.4f})">'
        f'<path fill="{c_letters}" fill-rule="evenodd" d="{letters}"/>'
        f'<path fill="{c_dots}" d="{dots}"/></g>'
    )


def word_group(d, color, tx, ty, s):
    return f'<g id="wordmark" transform="translate({tx:.1f} {ty:.1f}) scale({s:.5f})"><path fill="{color}" d="{d}"/></g>'


def main():
    os.makedirs(OUT, exist_ok=True)
    sw, sh, letters, dots = read_master()
    wd, ww, cap, _upm = set_text(WORD_FONT, WORD, WORD_AXES, WORD_TRACKING)

    # Freiraum = 1/4 der Zeichenhöhe rundum (Schutzzone der Gestaltungsregeln kleiner, s. LIESMICH)
    pad = 0.12 * sh

    # quer: Zeichen links, Schriftzug rechts; Versalhöhe = 24 % der Zeichenhöhe,
    # Schriftzug optisch auf die Mitte des Zeichens gesetzt
    cap_h = 0.24 * sh
    k = cap_h / cap
    gap = 0.17 * sh
    hx_w = ww * k
    hz_w = pad + sw + gap + hx_w + pad
    hz_h = sh + 2 * pad
    base_y = pad + sh * 0.52 + cap_h / 2

    # gestapelt: Zeichen oben, Schriftzug darunter mittig
    cap_s = 0.145 * sh
    ks = cap_s / cap
    st_word_w = ww * ks
    st_w = max(sw, st_word_w) + 2 * pad
    st_gap = 0.13 * sh
    st_h = pad + sh + st_gap + cap_s + pad

    # Schriftzug allein
    wm_pad = cap * 0.35
    wm_w = ww + 2 * wm_pad
    wm_h = cap + 2 * wm_pad

    count = 0
    for name, (cl, cd, cw, bg) in COLORWAYS.items():
        files = {
            f"rushda-zeichen-{name}.svg": svg_doc(sw + 2 * pad, sh + 2 * pad, symbol_group(letters, dots, cl, cd, pad, pad), bg=bg),
            f"rushda-quer-{name}.svg": svg_doc(
                hz_w, hz_h, symbol_group(letters, dots, cl, cd, pad, pad) + word_group(wd, cw, pad + sw + gap, base_y, k), bg=bg
            ),
            f"rushda-gestapelt-{name}.svg": svg_doc(
                st_w,
                st_h,
                symbol_group(letters, dots, cl, cd, (st_w - sw) / 2, pad)
                + word_group(wd, cw, (st_w - st_word_w) / 2, pad + sh + st_gap + cap_s, ks),
                bg=bg,
            ),
            f"rushda-schriftzug-{name}.svg": svg_doc(wm_w, wm_h, word_group(wd, cw, wm_pad, wm_pad + cap, 1.0), bg=bg),
        }
        for fn, doc in files.items():
            open(os.path.join(OUT, fn), "w", encoding="utf-8").write(doc)
            count += 1
    # Masterdateien ohne Rand und ohne Fläche (für die Skripte des Skills / die Website)
    open(os.path.join(ROOT, "master", "rushda-quer.svg"), "w", encoding="utf-8").write(
        svg_doc(sw + gap + hx_w, sh, symbol_group(letters, dots, BLACK, BLACK) + word_group(wd, BLACK, sw + gap, sh * 0.52 + cap_h / 2, k))
    )
    print(f"{count} SVG-Dateien in {OUT}")


if __name__ == "__main__":
    main()
