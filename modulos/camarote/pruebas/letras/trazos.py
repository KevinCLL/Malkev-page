# Saca de una letra con licencia OFL el contorno de los pocos textos del camarote que no están en las letras de la nave.
#   python trazos.py <carpeta con los paquetes @fontsource desempaquetados>
# Escribe la tabla TRAZOS de a-datos.js: texto -> [ancho, contorno SVG], con 250 unidades por cuadratín y la línea base en y = 0.
import sys, glob, io
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
raiz, U = sys.argv[1], 250

def abre(patron, signos):
    for f in sorted(glob.glob(f'{raiz}/{patron}')):
        t = TTFont(f)
        if all(ord(c) in t.getBestCmap() for c in signos): return t
    raise SystemExit(f'nadie tiene {signos} en {patron}')

class Compacta(BasePen):
    """Contorno con órdenes relativas y números enteros: es lo que menos ocupa."""
    def __init__(self, gs, k, dx): super().__init__(gs); self.k, self.dx, self.o, self.p, self.u = k, dx, [], (0, 0), ''
    def q(self, p): return (round((p[0] + self.dx) * self.k), round(-p[1] * self.k))
    def pon(self, orden, *pts):
        n = [str(v) for a in pts for v in a]; s = ''
        for v in n: s += v if (not s or v[0] == '-') else ' ' + v
        self.o.append((orden, s))
    def rel(self, p): return (p[0] - self.p[0], p[1] - self.p[1])
    def _moveTo(self, p): p = self.q(p); self.pon('m', self.rel(p)); self.p = self.ini = p
    def _lineTo(self, p):
        p = self.q(p); d = self.rel(p)
        if d == (0, 0): return
        if d[1] == 0: self.o.append(('h', str(d[0])))
        elif d[0] == 0: self.o.append(('v', str(d[1])))
        else: self.pon('l', d)
        self.p = p
    def _qCurveToOne(self, c, p):
        c, p = self.q(c), self.q(p); a, b = self.rel(c), self.rel(p)
        if (a[0] * b[1] == a[1] * b[0]):      # al redondear se ha quedado recta
            if b != (0, 0): self.pon('l', b)
        else: self.pon('q', a, b)
        self.p = p
    def _curveToOne(self, a, b, p): a, b, p = self.q(a), self.q(b), self.q(p); self.pon('c', self.rel(a), self.rel(b), self.rel(p)); self.p = p
    def _closePath(self): self.o.append(('z', '')); self.p = self.ini
    def texto(self):
        s, u = '', ''
        for orden, n in self.o:
            if orden == u and orden not in 'mz': s += n if n[0] == '-' else ' ' + n
            else: s += orden + n
            u = orden
        return s

def palabra(t, texto):
    b = io.BytesIO(); t.flavor = None; t.save(b); f = hb.Font(hb.Face(b.getvalue())); q = hb.Buffer(); q.add_str(texto); q.guess_segment_properties(); hb.shape(f, q, {'kern': True, 'liga': False})
    gs, orden, k, x, d = t.getGlyphSet(), t.getGlyphOrder(), U / t['head'].unitsPerEm, 0, []
    pen = None; partes = []; pos = (0, 0)
    pen = Compacta(gs, k, 0)
    for i, p in zip(q.glyph_infos, q.glyph_positions): pen.dx = x + p.x_offset; gs[orden[i.codepoint]].draw(pen); x += p.x_advance
    return round(x * k), pen.texto()

# palabras en japonés, trozo a trozo: cada fichero de la letra lleva unos cuantos signos
def suelta(patron, texto):
    x, pen = 0, None
    for c in texto:
        t = abre(patron, c); gs = t.getGlyphSet(); n = t.getBestCmap()[ord(c)]
        if pen is None: pen = Compacta(gs, U / t['head'].unitsPerEm, 0)
        pen.glyphSet = gs; pen.dx = x; gs[n].draw(pen); x += gs[n].width
    return round(x * U / t['head'].unitsPerEm), pen.texto()

if __name__ == '__main__':
    peso = sys.argv[2] if len(sys.argv) > 2 else '700'
    r = {
        '20世紀少年': suelta(f'm-plus-1p/package/files/m-plus-1p-*-{peso}-normal.woff2', '20世紀少年'),
        'ドラゴンボール': suelta(f'm-plus-1p/package/files/m-plus-1p-*-{peso}-normal.woff2', 'ドラゴンボール'),
        'IZARO': palabra(abre('gelasio/package/files/gelasio-latin-700-normal.woff2', 'IZARO'), 'IZARO'),
        'Proyecto Arca': palabra(abre('gelasio/package/files/gelasio-latin-400-italic.woff2', 'Proyecto Arca'), 'Proyecto Arca'),
    }
    for k, (w, d) in r.items(): print(f"  '{k}': [{w}, '{d}'],")
    print('// bytes', sum(len(d) for _, d in r.values()), file=sys.stderr)
