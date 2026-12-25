# Saca de Caveat (licencia OFL) la letra a mano del camarote: los signos del castellano y los dos gruesos que usa, en base64.
#   python letra-a-mano.py <caveat-latin-wght-normal.woff2, de @fontsource-variable/caveat> [funciones]
# Escribe lo que va en LETRA_A_MANO, en a-datos.js.
import sys, io, base64
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
SIGNOS = ''.join(map(chr, range(0x20, 0x7f))) + 'áéíóúüñÁÉÍÓÚÜÑ¿¡·…—–«»“”‘’ºª×'
f = TTFont(sys.argv[1])
o = subset.Options(); o.hinting = False; o.name_IDs = [0, 1, 2, 13, 14]; o.notdef_outline = True
o.layout_features = sys.argv[2].split(',') if len(sys.argv) > 2 else ['kern', 'mark', 'mkmk', 'ccmp', 'liga', 'calt', 'locl']
s = subset.Subsetter(o); s.populate(text=SIGNOS); s.subset(f)
b = io.BytesIO(); f.flavor = None; f.save(b); b.seek(0); f = instancer.instantiateVariableFont(TTFont(b), {'wght': (600, 600, 700)})
f.flavor = 'woff2'; b = io.BytesIO(); f.save(b); b = b.getvalue()
sys.stderr.write(f'{len(b)} bytes, {len(base64.b64encode(b))} en base64, {len(f.getGlyphOrder())} dibujos, faltan {[c for c in SIGNOS if ord(c) not in f.getBestCmap()]}\n')
print(base64.b64encode(b).decode(), end='')
