# Rushda – Logo und Regeln

Vorlage: `quelle/rushda-logo-vorlage.jpg` (vom Nutzer gewählt). Daraus als saubere Vektorgrafik
nachgezeichnet: 97,8 % deckungsgleich, Kanten geglättet, die fünf Rautenpunkte als exakte
45°-Rauten neu gebaut. Übersicht aller Dateien: `index.html` im Browser öffnen.

## 1. Das Logo

- **Zeichen**: die Kalligrafie (Schwung + Wort) – allein für Icons, Avatare, Wasserzeichen.
- **Schriftzug**: „Rushda“ in **Literata** (halbfett, 560), als Pfade – keine Schrift nötig.
- **Fassungen**: quer (Standard für Kopfzeile und Briefkopf) · gestapelt (quadratische Flächen,
  Titelbilder) · nur Zeichen · nur Schriftzug.

| Ordner       | Inhalt                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `master/`    | Originale ohne Rand und Farbe: Zeichen, kräftige Kleinfassung, quer                              |
| `svg/`       | `rushda-{zeichen,quer,gestapelt,schriftzug}-{farbe}.svg` – 28 Dateien                            |
| `web/`       | Favicon (.ico/.svg/PNG), apple-touch-icon, PWA-Icons, maskable, Manifest, Link-Vorschau          |
| `app/`       | iOS (App Store 1024 + Größen), Google Play 512, Android adaptiv (Vorder-/Hintergrund, einfarbig) |
| `icons-svg/` | Vektor-Quellen aller Icons                                                                       |
| `scripts/`   | Nachzeichnen und Erzeugen (siehe unten)                                                          |

Farben im Dateinamen: `nacht` (weiß + türkise Punkte auf Navy-Fläche) · `sand` (Smaragd + Gold
auf Sand-Fläche) · `weiss` · `navy` · `schwarz` · `tuerkis` · `smaragd` (einfarbig, transparent).

## 2. Schutzzone

Rund um das Logo frei lassen: **die Breite eines Rautenpunkts × 2**. Die `svg/`-Dateien haben
diesen Rand schon eingebaut; in den `master/`-Dateien fehlt er.

## 3. Mindestgröße

| Fassung | Bildschirm                                                  | Druck       |
| ------- | ----------------------------------------------------------- | ----------- |
| quer    | 120 px breit                                                | 30 mm breit |
| Zeichen | 32 px hoch (darunter: `rushda-zeichen-klein.svg`, ab 16 px) | 10 mm hoch  |

## 4. Farben

| Name    | HEX                               | RGB         | Einsatz                 |
| ------- | --------------------------------- | ----------- | ----------------------- |
| Navy    | `#0F1829`                         | 15 24 41    | Hauptfarbe, Icon-Fläche |
| Türkis  | `#6EC1D6`                         | 110 193 214 | Akzent: die Punkte      |
| Weiß    | `#FFFFFF`                         | 255 255 255 | Zeichen auf Navy        |
| Smaragd | `#0F6E56`                         | 15 110 86   | Schema „Sand“           |
| Gold    | `#B8862B` (auf Smaragd `#D4A54A`) | –           | Punkte im Schema „Sand“ |

Erlaubte Paare: weiß/zweifarbig auf Navy · Navy auf Weiß oder Sand · Smaragd auf Sand ·
Schwarz auf Weiß. Auf Fotos: weiße oder schwarze Fassung auf einer ruhigen Stelle.

## 5. Bitte nicht

Nicht verzerren, drehen oder spiegeln · keine Schatten, Konturen, Verläufe · Zeichen und
Schriftzug nicht neu anordnen oder einzeln vergrößern · den Schriftzug nicht nachtippen
(immer die Datei nehmen) · nicht auf unruhigem Hintergrund ohne Fläche.

## 6. Neu erzeugen (im Projektordner)

```bash
python docs/logo/scripts/trace_logo.py docs/logo/quelle/rushda-logo-vorlage.jpg docs/logo/master/rushda-zeichen.svg
python docs/logo/scripts/trace_logo.py docs/logo/quelle/rushda-logo-vorlage.jpg docs/logo/master/rushda-zeichen-klein.svg 18
python docs/logo/scripts/build_kit.py
python docs/logo/scripts/build_icons.py
python docs/logo/scripts/export_react.py   # Pfade für src/components/ui/logo-paths.ts
```

Danach für die Website kopieren: `web/favicon.ico` → `src/app/favicon.ico`, `web/favicon.svg` →
`src/app/icon.svg`, `web/apple-touch-icon.png` → `src/app/apple-icon.png`, `web/og-image.png` →
`src/app/opengraph-image.png`, `web/icon-192.png`, `icon-512.png`, `maskable-512.png` → `public/icons/`.

Braucht Python mit numpy, opencv, fontTools, Pillow (in Anaconda enthalten) und für die PNGs den
Skill `logo-design` (`~/.claude/skills/logo-design`, rendert mit Chrome ohne Fenster).
Farben, Größen und Abstände stehen oben in `build_kit.py` und `build_icons.py`.

## 7. Offen

- **Markenrecht**: nicht geprüft – vor öffentlicher Nutzung recherchieren.
- **Druck**: CMYK-/Pantone-Werte fehlen noch; für Druck PDF aus den SVGs erzeugen lassen.
- **Schreibweise**: Das Zeichen liest sich als **رشدة** (mit Tā marbūṭa); auf der Website steht
  bisher **رُشْدَا** (mit Alif).
