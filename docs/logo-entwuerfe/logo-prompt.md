# Logo-Prompt für eine Bild-KI

Stand: Kalligrafischer Stil · Symbol + Name · Farben „Nacht“ (Navy + Türkis).
Bild-KIs verstehen Englisch am besten, deshalb ist der Prompt auf Englisch.

## Haupt-Prompt (ChatGPT-Bilder, Ideogram, Recraft)

```text
Design a professional logo for "Rushda", an online platform for learning Islamic knowledge and reading Arabic, aimed at a German-speaking audience. The name comes from the Arabic word رُشْد (rushd) – "right guidance, maturity, sound understanding".

Symbol: an elegant emblem built from Arabic calligraphy strokes, drawn as if with a reed pen (qalam) – strong thick-thin contrast, tapered ends, in the spirit of Thuluth or Diwani calligraphy. The strokes form one simple, memorable shape that suggests guidance and knowledge – for example a flowing stroke that becomes a flame of light, an open book, or the tip of a reed pen. Abstract calligraphic strokes only, no legible Arabic words (they would be wrong).

Wordmark: the name "Rushda" to the right of the symbol, in a refined modern serif (or a clean geometric sans-serif), medium weight, slightly wide letter spacing. Spell it exactly: R-u-s-h-d-a.

Style: calligraphic but clean and timeless, premium, calm and dignified – not busy, not kitsch. Flat vector logo, solid colors, no gradients, no 3D, no shadows, no textures, no mockup. The symbol alone must stay recognizable as a small app icon.

Colors: deep navy background #0F1829, symbol in turquoise #6EC1D6, wordmark in white.

Avoid: mosque, dome, minaret, crescent moon, lantern, eight-pointed star, Quran on a stand, generic clip-art, heavy ornament borders, fake or garbled Arabic letters.

Layout: horizontal lockup, symbol on the left, name on the right, centered on a plain navy background with generous empty space. Show 4 clearly different variations.
```

## Zusatz für Midjourney

Midjourney schreibt Text unzuverlässig: lieber nur das Symbol erzeugen lassen
(Wortmarke-Absatz weglassen) und den Namen später setzen. Am Ende anhängen:

```text
--style raw --no mosque, dome, minaret, crescent, lantern, star, 3d, gradient, shadow, mockup, text
```

## Nachfass-Prompts (im selben Chat)

- „Take variation 2. Make the symbol simpler – fewer strokes, bolder, so it still works at 32 pixels.“
- „Same logo, but turquoise on white background, and a one-color white version on navy.“
- „Show the symbol alone, centered in a rounded square app icon.“

## Danach

Das Lieblingsbild zurück in den Chat mit Claude geben. Daraus entsteht eine saubere
SVG-Fassung (Recraft kann auch direkt SVG exportieren). Kontrolle der Kalligrafie:
Wenn doch arabische Buchstaben vorkommen, von jemandem prüfen lassen, der Arabisch liest.
