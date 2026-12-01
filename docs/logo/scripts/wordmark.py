"""Setzt „Rushda“ als Pfade (keine Schrift-Abhängigkeit im fertigen Logo).

Liest eine variable Schrift (woff2/ttf), stellt Gewicht/optische Größe ein und gibt die
Umrisse als SVG-Pfad zurück – mit Unterschneidung (kern) aus der GPOS-Tabelle, soweit
vorhanden, plus optionaler Laufweite. Schriften: Literata und Inter (beide SIL Open Font
License – Nutzung im Logo erlaubt).
"""
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer


def _kern_pairs(font):
    """Einfache Paar-Unterschneidung aus GPOS (Format 1 und 2)."""
    pairs = {}
    if "GPOS" not in font:
        return pairs
    for lookup in font["GPOS"].table.LookupList.Lookup:
        if lookup.LookupType not in (2, 9):
            continue
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                st = st.ExtSubTable
            if getattr(st, "LookupType", 2) != 2:
                continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for i, first in enumerate(cov):
                    for pvr in st.PairSet[i].PairValueRecord:
                        v = pvr.Value1.XAdvance if pvr.Value1 and hasattr(pvr.Value1, "XAdvance") else 0
                        pairs.setdefault((first, pvr.SecondGlyph), v or 0)
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs
                c2 = st.ClassDef2.classDefs
                for first in cov:
                    r1 = st.Class1Record[c1.get(first, 0)]
                    for second, k2 in c2.items():
                        v1 = r1.Class2Record[k2].Value1
                        v = getattr(v1, "XAdvance", 0) if v1 else 0
                        if v:
                            pairs.setdefault((first, second), v)
    return pairs


def set_text(font_path, text, axes, tracking=0.0):
    """Gibt (pfad_d, breite, cap_hoehe) in Schrifteinheiten zurück, Grundlinie y=0, y nach unten."""
    font = TTFont(font_path)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, axes)
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    upm = font["head"].unitsPerEm
    kern = _kern_pairs(font)
    names = [cmap[ord(ch)] for ch in text]
    pen = SVGPathPen(gs)
    x = 0.0
    for i, g in enumerate(names):
        tp = TransformPen(pen, (1, 0, 0, -1, x, 0))  # y spiegeln: SVG zeigt nach unten
        gs[g].draw(tp)
        x += gs[g].width + tracking * upm
        if i + 1 < len(names):
            x += kern.get((g, names[i + 1]), 0)
    width = x - tracking * upm
    cap = getattr(font["OS/2"], "sCapHeight", 0) or int(upm * 0.7)
    bp = BoundsPen(gs)
    gs[cmap[ord("H")]].draw(bp)
    if bp.bounds:
        cap = bp.bounds[3]
    import re

    d = re.sub(r"-?\d+\.\d+", lambda m: f"{float(m.group()):.1f}".rstrip("0").rstrip("."), pen.getCommands())
    return d, width, cap, upm


def text_bounds(font_path, text, axes, tracking=0.0):
    """Umrandung (x0, y0, x1, y1) des gesetzten Textes – gleiche Lage wie set_text (y nach unten)."""
    font = TTFont(font_path)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, axes)
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    upm = font["head"].unitsPerEm
    kern = _kern_pairs(font)
    names = [cmap[ord(ch)] for ch in text]
    bp = BoundsPen(gs)
    x = 0.0
    for i, g in enumerate(names):
        gs[g].draw(TransformPen(bp, (1, 0, 0, -1, x, 0)))
        x += gs[g].width + tracking * upm
        if i + 1 < len(names):
            x += kern.get((g, names[i + 1]), 0)
    return bp.bounds
