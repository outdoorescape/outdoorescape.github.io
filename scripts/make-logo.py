# Builds the Outdoor Escape logo files from the landing page's mark, with the
# wordmark's letters as outlines (Space Grotesk Bold), so they look the same anywhere.
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FONT = str(Path(__file__).resolve().parent.parent / "app/node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2")
# Usage: python3 scripts/make-logo.py app/public/brand  (the PNGs were rendered from these SVGs in a browser)
OUT = sys.argv[1]
INK, CANVAS, TERRA, BRASS = "#1c1917", "#fbf7f0", "#c4532b", "#d4952a"

def mark(tile, ring, ticks, mountain, mstroke, arrow, x=0, y=0, size=44):
    s = size / 44
    inner = 28 / 36 * s
    return f'''<g transform="translate({x} {y}) scale({s})">
  <rect width="44" height="44" rx="12" fill="{tile}"/>
  <g transform="translate(8 8) scale({28/36})">
    <circle cx="18" cy="18" r="14.5" fill="none" stroke="{ring}" stroke-width="1.8" stroke-dasharray="3 2"/>
    <path d="M18 3.5V6.5M18 29.5V32.5M3.5 18H6.5M29.5 18H32.5" stroke="{ticks}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M8.5 24.5L15 13.5L19.2 19.8L22.5 15.2L27.5 24.5H8.5Z" fill="{mountain}" stroke="{mstroke}" stroke-width="1.4" stroke-linejoin="round"/>
    <polygon points="18,7 20.2,13 18,11.5 15.8,13" fill="{arrow}"/>
  </g>
</g>'''

font = TTFont(FONT)
gs = font.getGlyphSet()
cmap = font.getBestCmap()
upm = font["head"].unitsPerEm
hmtx = font["hmtx"]

def text_path(text, size, x0, baseline, tracking=-0.025):
    pen = SVGPathPen(gs)
    x = 0.0
    k = size / upm
    for ch in text:
        name = cmap[ord(ch)]
        tp = TransformPen(pen, (k, 0, 0, -k, x0 + x, baseline))
        gs[name].draw(tp)
        x += hmtx[name][0] * k + tracking * size
    return pen.getCommands(), x - tracking * size

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n<title>Outdoor Escape</title>\n{body}\n</svg>\n'

def write(name, text):
    open(f"{OUT}/{name}", "w").write(text)

colour = dict(tile=INK, ring=BRASS, ticks=CANVAS, mountain=TERRA, mstroke=CANVAS, arrow=BRASS)
mono = dict(tile="#000", ring="#fff", ticks="#fff", mountain="#fff", mstroke="#000", arrow="#fff")

# The mark alone.
write("outdoorescape-mark.svg", svg(44, 44, mark(**colour)))
write("outdoorescape-mark-mono.svg", svg(44, 44, mark(**mono)))

# The mark and the name side by side. Cap height of Space Grotesk ≈ 0.7 em.
size = 24
gap = 12
d, tw = text_path("Outdoor Escape", size, 44 + gap, 22 + 0.35 * size)
W = round(44 + gap + tw + 1, 2)
for name, m, ink in [("outdoorescape-logo.svg", colour, INK), ("outdoorescape-logo-on-dark.svg", dict(colour, tile=CANVAS, ticks=INK, mstroke=INK), CANVAS), ("outdoorescape-logo-mono.svg", mono, "#000")]:
    write(name, svg(W, 44, mark(**m) + f'\n<path d="{d}" fill="{ink}"/>'))
print("width", W)
