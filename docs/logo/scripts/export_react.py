"""Schreibt die Pfaddaten des Logos nach src/components/ui/logo-paths.ts.

Aufruf im Projektordner (nach trace_logo.py):
    python docs/logo/scripts/export_react.py
So stammen Website-Logo und Logo-Paket aus denselben Master-Dateien.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_kit import WORD, WORD_AXES, WORD_FONT, WORD_TRACKING  # noqa: E402
from wordmark import set_text, text_bounds  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PROJECT = os.path.join(ROOT, "..", "..")
OUT = os.path.join(PROJECT, "src", "components", "ui", "logo-paths.ts")


def main():
    s = open(os.path.join(ROOT, "master", "rushda-zeichen.svg"), encoding="utf-8").read()
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    paths = re.findall(r'<path([^>]*)d="([^"]+)"', s)
    letters = [d for a, d in paths if "evenodd" in a][0]
    dots = [d for a, d in paths if "evenodd" not in a][0]

    wd, _w, _cap, _ = set_text(WORD_FONT, WORD, WORD_AXES, WORD_TRACKING)
    x0, y0, x1, y1 = text_bounds(WORD_FONT, WORD, WORD_AXES, WORD_TRACKING)
    word_vb = f"{x0:.0f} {y0:.0f} {x1 - x0:.0f} {y1 - y0:.0f}"

    ts = f"""// Automatisch erzeugt von docs/logo/scripts/export_react.py – nicht von Hand ändern.
// Quelle: docs/logo/master/rushda-zeichen.svg (nachgezeichnet aus der Logo-Vorlage)
// und „{WORD}“ in Literata (SIL Open Font License) als Pfade.

/** Zeichen: Kalligrafie (Buchstaben mit Loch im ة) und die fünf Rautenpunkte. */
export const markViewBox = "{vb}";
export const markLetters =
  "{letters}";
export const markDots =
  "{dots}";

/** Schriftzug „{WORD}“, Grundlinie bei y = 0. */
export const wordmarkViewBox = "{word_vb}";
export const wordmarkPath =
  "{wd}";
"""
    open(OUT, "w", encoding="utf-8").write(ts)
    print("geschrieben:", os.path.normpath(OUT), f"({len(ts) // 1024} KB)")


if __name__ == "__main__":
    main()
