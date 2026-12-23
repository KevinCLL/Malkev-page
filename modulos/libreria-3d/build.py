#!/usr/bin/env python3
"""Genera los datos de la librería 3D a partir del export de la POC.

Uso:  python3 -I build.py RUTA/coleccion.json CARPETA_SALIDA [CARPETA_CACHE]

coleccion.json sale de la rama claude/project-thread-6obski (poc/coleccion.json).
Escribe en CARPETA_SALIDA:
  libreria-datos.js     LIBROS + ATLAS
  portadas.jpg          atlas de portadas pequeñas para las estanterías (y portadas-2.jpg... si no caben)
  portadas-hd/NN.webp   láminas con 12 portadas grandes cada una (la suya se carga solo al sacar un libro)
"""
import colorsys, concurrent.futures as cf, glob, io, json, os, re, sys, unicodedata, urllib.request
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
cache = sys.argv[3] if len(sys.argv) > 3 else os.path.join(out, '.cache')
os.makedirs(os.path.join(out, 'portadas-hd'), exist_ok=True)
os.makedirs(cache, exist_ok=True)

items = [i for i in json.load(open(src, encoding='utf-8'))['items']
         if i['kind'] in ('book', 'manga') and not i.get('hidden')]

def urls(i):
    u = i.get('cover_url') or ''
    if not u: return []
    grande = u
    if 's4.anilist.co' in u: grande = u.replace('/cover/medium/', '/cover/large/').replace('/cover/small/', '/cover/large/')
    elif 'gr-assets.com' in u: grande = re.sub(r'\._S[XY]\d+_(?=\.\w+$)', '', u)
    return [grande, u] if grande != u else [u]

def fetch(ix):
    p = os.path.join(cache, f'{ix}.img')
    if os.path.exists(p) and os.path.getsize(p) > 0: return p
    for u in urls(items[ix]):
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'cover-sheet-builder/1.0'})
            data = urllib.request.urlopen(req, timeout=30).read()
            Image.open(io.BytesIO(data)).verify()
            open(p, 'wb').write(data); return p
        except Exception as e:
            print('aviso: portada', ix, u, e, file=sys.stderr)
    return None

with cf.ThreadPoolExecutor(16) as ex:
    paths = list(ex.map(fetch, range(len(items))))

# Atlas: celdas de 128x192 con 2 px de margen repetido para que el mipmap no mezcle portadas vecinas
CW, CH, PAD, COLS, MAXH = 128, 192, 2, 16, 4096
PW, PH = CW + 2 * PAD, CH + 2 * PAD
POR_PAGINA = COLS * (MAXH // PH)
# Láminas de portadas grandes: 4x3 celdas de 400x600
HW, HH, HCOLS, HFILAS = 400, 600, 4, 3
POR_LAMINA = HCOLS * HFILAS

def recorte_2x3(im):
    w, h = im.size; r = 2 / 3
    if w / h > r: nw = round(h * r); return im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    nh = round(w / r); return im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))

def color_dominante(im):
    sm = im.resize((24, 36)).quantize(6).convert('RGB')
    cnt = sm.getcolors(2000)
    best = max(cnt, key=lambda c: c[0] * (0.35 + colorsys.rgb_to_hsv(*[x / 255 for x in c[1]])[1]))
    return '#%02x%02x%02x' % best[1]

def serie_bonita(texto):
    # "Discworld, #14; Witches #4" -> "Discworld #14 · Witches #4"
    partes = []
    for p in texto.split(';'):
        m = re.match(r'\s*(.*?),?\s*#\s*([\d.]+)\s*$', p)
        partes.append(f'{m.group(1).strip()} #{m.group(2)}' if m else p.strip())
    return ' · '.join(x for x in partes if x)

# El libro escrito a bordo se expone de frente al principio de la biblioteca (campo "destacado").
AUTOR_DE_A_BORDO = re.compile(r'kevin caracuel', re.I)
ESTADO = {'done': 'leido', 'reading': 'leyendo', 'wishlist': 'pendiente', 'owned': 'en-estanteria'}
n = len(items)
paginas = []
for pi in range(0, n, POR_PAGINA):
    filas = (min(POR_PAGINA, n - pi) + COLS - 1) // COLS
    paginas.append(Image.new('RGB', (PW * COLS, PH * filas), (30, 20, 50)))

libros, grandes = [], {}
for ix, (i, p) in enumerate(zip(items, paths)):
    color = None; tiene = False
    if p:
        try:
            im = recorte_2x3(Image.open(p).convert('RGB'))
            # portada grande para el libro en la mano y la ficha (va a una lámina, más abajo)
            grandes[ix] = im.resize((HW, HH), Image.LANCZOS)
            # celda del atlas: primero la versión con margen, encima la buena
            pag, k = divmod(ix, POR_PAGINA)
            x, y = (k % COLS) * PW, (k // COLS) * PH
            paginas[pag].paste(im.resize((PW, PH), Image.LANCZOS), (x, y))
            paginas[pag].paste(im.resize((CW, CH), Image.LANCZOS), (x + PAD, y + PAD))
            color = color_dominante(im.resize((CW, CH))); tiene = True
        except Exception as e:
            print('aviso: imagen', ix, e, file=sys.stderr)
    t = re.sub(r'\s*\((Spanish|English) Edition\)', '', i['title'])
    serie = None
    m = re.search(r'\s*\(([^()]*#\s*[\d.]+[^()]*)\)\s*$', t)
    if m: serie = serie_bonita(m.group(1)); t = t[:m.start()]
    meta = i.get('meta') or {}
    b = {'id': ix, 'tipo': 'libro' if i['kind'] == 'book' else 'manga', 'titulo': t.strip(), 'autor': i.get('creator') or '',
         'anio': i.get('year'), 'nota': i.get('rating'), 'estado': ESTADO.get(i['status'], i['status']),
         'color': color or i.get('color') or '#6b4fb3', 'portada': ix if tiene else None}
    if serie: b['serie'] = serie
    if AUTOR_DE_A_BORDO.search(b['autor']): b['destacado'] = True
    for k_src, k_dst in (('pages', 'paginas'), ('chapters_read', 'capitulosLeidos'), ('chapters', 'capitulos'),
                         ('origin', 'origen'), ('title_native', 'tituloOriginal'), ('goodreads_id', 'goodreads'), ('anilist_id', 'anilist')):
        if meta.get(k_src): b[k_dst] = meta[k_src]
    libros.append(b)

# Las láminas siguen el orden de la estantería (tipo, estado, apellido, serie): al pasar de un libro al de al lado
# casi siempre toca la misma lámina, ya descargada.
def llano(t): return ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c))
def natural(t): return [(0, float(x)) if re.fullmatch(r'\d+(\.\d+)?', x) else (1, x) for x in re.split(r'(\d+(?:\.\d+)?)', llano(t)) if x]
ORDEN = {'leyendo': 0, 'leido': 1, 'en-estanteria': 2, 'pendiente': 3}
def clave(b):
    autor = re.sub(r'^(Dr\.|Dra\.|Sir)\s+', '', b['autor'], flags=re.I).split()
    return (not b.get('destacado'), b['tipo'] == 'manga', ORDEN.get(b['estado'], 9), llano(autor[-1] if autor else ''), natural(b.get('serie') or b['titulo']))
enlamina = sorted((b for b in libros if b['id'] in grandes), key=clave)
for viejo in glob.glob(os.path.join(out, 'portadas-hd', '*.webp')): os.remove(viejo)
laminas = []
for k in range(0, len(enlamina), POR_LAMINA):
    grupo = enlamina[k:k + POR_LAMINA]
    lam = Image.new('RGB', (HW * HCOLS, HH * ((len(grupo) + HCOLS - 1) // HCOLS)), (30, 20, 50))
    for j, b in enumerate(grupo):
        lam.paste(grandes[b['id']], ((j % HCOLS) * HW, (j // HCOLS) * HH)); b['hd'] = k + j
    nombre = f'portadas-hd/{k // POR_LAMINA:02d}.webp'
    lam.save(os.path.join(out, nombre), quality=80, method=6); laminas.append(nombre)

nombres = []
for k, im in enumerate(paginas):
    nombre = 'portadas.jpg' if k == 0 else f'portadas-{k + 1}.jpg'
    im.save(os.path.join(out, nombre), quality=84, optimize=True, progressive=True)
    nombres.append({'archivo': nombre, 'rows': im.height // PH})

atlas = {'cols': COLS, 'rows': nombres[0]['rows'], 'cellW': CW, 'cellH': CH, 'pad': PAD, 'porPagina': POR_PAGINA, 'paginas': nombres,
         'hd': {'cols': HCOLS, 'w': HW, 'h': HH, 'porLamina': POR_LAMINA, 'laminas': laminas}}
cab = ('// Datos REALES de la biblioteca de Malkev (export de la POC: Goodreads + AniList). Generado por build.py, no editar a mano.\n'
       '// portada = índice en el atlas (página = floor(portada / ATLAS.porPagina)); hd = índice en las láminas de portadas grandes (ATLAS.hd)\n')
with open(os.path.join(out, 'libreria-datos.js'), 'w', encoding='utf-8') as f:
    f.write(cab + 'export const ATLAS = ' + json.dumps(atlas, ensure_ascii=False) + ';\n')
    f.write('export const LIBROS = [\n' + ',\n'.join(json.dumps(b, ensure_ascii=False) for b in libros) + '\n];\n')
print(len(libros), 'libros;', sum(1 for b in libros if b['portada'] is not None), 'con portada;', len(nombres), 'página(s) de atlas;', len(laminas), 'láminas HD')
