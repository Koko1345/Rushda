"""Erzeugt alle Icons für Website, PWA und spätere Handy-App aus den Master-Zeichen.

Aufruf im Projektordner (nach trace_logo.py und build_kit.py):
    python docs/logo/scripts/build_icons.py
Zeichnen über render_png.py des Skills logo-design (Chrome ohne Fenster), .ico ebenfalls von dort.

Regeln:
- Bis 48 px die kräftige Fassung (rushda-zeichen-klein.svg), darüber das Original.
- Favicon und Browser-Icons: Navy-Kachel mit abgerundeten Ecken – ein weißes Zeichen auf
  transparentem Grund verschwände auf hellen Tabs.
- iOS/App-Store und apple-touch-icon: quadratisch, randlos, ohne Transparenz (Apple rundet selbst).
- Android/PWA „maskable“: Zeichen innerhalb der sicheren Kreisfläche (80 % Durchmesser).
"""
import os
import re
import sys

from PIL import Image

SKILL = os.path.expanduser("~/.claude/skills/logo-design/scripts")
sys.path.insert(0, SKILL)
sys.dont_write_bytecode = True
import render_png  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SVG_OUT = os.path.join(ROOT, "icons-svg")
WEB = os.path.join(ROOT, "web")
APP = os.path.join(ROOT, "app")

NAVY = "#0F1829"
TURQUOISE = "#6EC1D6"
WHITE = "#FFFFFF"
EMERALD = "#0F6E56"
GOLD = "#D4A54A"  # auf Smaragd heller als #B8862B, sonst zu wenig Kontrast
SAND = "#FAF6EE"


def master(name):
    s = open(os.path.join(ROOT, "master", name), encoding="utf-8").read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', s).group(1).split()]
    paths = re.findall(r'<path([^>]*)d="([^"]+)"', s)
    letters = [d for a, d in paths if "evenodd" in a][0]
    dots = [d for a, d in paths if "evenodd" not in a][0]
    return vb[2], vb[3], letters, dots


def icon_svg(size, mark, mark_h, tile=None, radius=0.0, fg=WHITE, dot=TURQUOISE, lift=0.01):
    """Quadrat `size`; Zeichen mit Höhe `mark_h` (Anteil), optisch leicht über der Mitte."""
    w, h, letters, dots = mark
    s = size * mark_h / h
    tx = (size - w * s) / 2
    ty = (size - h * s) / 2 - lift * size
    bg = ""
    if tile:
        bg = f'<rect width="{size}" height="{size}" rx="{radius * size:.1f}" fill="{tile}"/>'
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">'
        f"<title>Rushda</title>{bg}"
        f'<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.5f})">'
        f'<path fill="{fg}" fill-rule="evenodd" d="{letters}"/><path fill="{dot}" d="{dots}"/></g></svg>\n'
    )


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(text)
    return path


def png(svg, out, size, opaque=False, h=None):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    render_png.render(svg, out, size, h or size)
    if opaque:  # App Store / Play Store: keine Transparenz erlaubt
        Image.open(out).convert("RGB").save(out)
    return out


def main():
    big = master("rushda-zeichen.svg")
    small = master("rushda-zeichen-klein.svg")
    S = 1024
    R = 0.225  # Eckenradius der Kachel (22,5 %, wie übliche App-Symbole)

    svgs = {
        # Kachel mit Ecken, transparent außen (Favicon, Browser, PWA „any“)
        "kachel-klein": icon_svg(S, small, 0.86, NAVY, 0.18, lift=0.0),
        "kachel": icon_svg(S, big, 0.70, NAVY, R),
        # randlos (iOS, apple-touch, Play Store)
        "randlos": icon_svg(S, big, 0.66, NAVY),
        # maskable / Android adaptive: Zeichen kleiner (sichere Zone)
        "maskable": icon_svg(S, big, 0.52, NAVY),
        "android-vordergrund": icon_svg(S, big, 0.50, None),
        "android-monochrom": icon_svg(S, big, 0.50, None, fg="#000000", dot="#000000"),
        # Alternative im Schema „Sand“
        "kachel-sand": icon_svg(S, big, 0.70, EMERALD, R, fg=SAND, dot=GOLD),
        "randlos-sand": icon_svg(S, big, 0.66, EMERALD, fg=SAND, dot=GOLD),
    }
    paths = {k: write(os.path.join(SVG_OUT, f"rushda-icon-{k}.svg"), v) for k, v in svgs.items()}

    # --- Website / PWA ---
    for n in (16, 32, 48):
        png(paths["kachel-klein"], os.path.join(WEB, f"favicon-{n}.png"), n)
    render_png.write_ico([os.path.join(WEB, f"favicon-{n}.png") for n in (16, 32, 48)], os.path.join(WEB, "favicon.ico"))
    write(os.path.join(WEB, "favicon.svg"), svgs["kachel-klein"])
    png(paths["randlos"], os.path.join(WEB, "apple-touch-icon.png"), 180, opaque=True)
    png(paths["kachel"], os.path.join(WEB, "icon-192.png"), 192)
    png(paths["kachel"], os.path.join(WEB, "icon-512.png"), 512)
    png(paths["maskable"], os.path.join(WEB, "maskable-512.png"), 512, opaque=True)
    # Safari „pinned tab“ / einfarbige Maske
    w, h, letters, dots = big
    write(
        os.path.join(WEB, "mask-icon.svg"),
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.0f}"><path fill-rule="evenodd" d="{letters}"/><path d="{dots}"/></svg>\n',
    )
    # Vorschaubild für Links (WhatsApp, Telegram, soziale Netze): 1200 × 630
    # zweifarbige Queranordnung (weiß + türkise Punkte) ohne ihre eigene Fläche
    lock = open(os.path.join(ROOT, "svg", "rushda-quer-nacht.svg"), encoding="utf-8").read()
    lw, lh = [float(v) for v in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', lock).groups()]
    inner = re.sub(r"<rect[^>]*/>", "", re.search(r"</title>(.*)</svg>", lock, re.S).group(1))
    k = min(1000 / lw, 470 / lh)
    og = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">'
        f'<rect width="1200" height="630" fill="{NAVY}"/>'
        f'<g transform="translate({(1200 - lw * k) / 2:.1f} {(630 - lh * k) / 2:.1f}) scale({k:.5f})">{inner}</g></svg>\n'
    )
    og_svg = write(os.path.join(SVG_OUT, "rushda-og-bild.svg"), og)
    png(og_svg, os.path.join(WEB, "og-image.png"), 1200, opaque=True, h=630)

    write(
        os.path.join(WEB, "site.webmanifest"),
        """{
  "name": "Rushda",
  "short_name": "Rushda",
  "lang": "de",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "theme_color": "#0F1829",
  "background_color": "#0F1829",
  "display": "standalone"
}
""",
    )

    # --- Handy-App (für später) ---
    png(paths["randlos"], os.path.join(APP, "ios-app-store-1024.png"), 1024, opaque=True)
    for n in (180, 167, 152, 120, 87, 80, 60, 58, 40):
        png(paths["randlos"], os.path.join(APP, "ios", f"icon-{n}.png"), n, opaque=True)
    png(paths["randlos"], os.path.join(APP, "google-play-512.png"), 512, opaque=True)
    png(paths["android-vordergrund"], os.path.join(APP, "android-adaptiv-vordergrund-432.png"), 432)
    png(paths["android-monochrom"], os.path.join(APP, "android-adaptiv-monochrom-432.png"), 432)
    bg = Image.new("RGB", (432, 432), NAVY)
    bg.save(os.path.join(APP, "android-adaptiv-hintergrund-432.png"))
    png(paths["randlos-sand"], os.path.join(APP, "alternativ-sand-1024.png"), 1024, opaque=True)
    print("Icons fertig:", WEB, APP)


if __name__ == "__main__":
    main()
