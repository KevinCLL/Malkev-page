#!/usr/bin/env python3
"""Los dibujos difusos del casco (hud.js, const DIB), ya hechos: python3 dibujos.py [--ver carpeta]

El navegador prepara un programa gráfico para cada combinación de sombra, desenfoque, degradado y máscara que encuentra, y con el casco lleno de ellos la imagen
se quedaba parada medio segundo al empezar el paseo. Un dibujo ya hecho es siempre el mismo programa. Escribe las líneas de DIB dentro de ../../hud.js.
"""
import base64, io, os, re, sys, zlib
import numpy as np
from PIL import Image
from math import erf, sqrt

def suave(a, s):
    """Desenfoque gaussiano separable, con el borde repetido."""
    r = int(np.ceil(3.2 * s)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for eje in (0, 1):
        a = np.apply_along_axis(lambda f: np.convolve(np.pad(f, r, 'edge'), k, 'valid'), eje, a)
    return a

def redondeado(n, borde, radio, m=4):
    """Rectángulo de esquinas redondas (1 dentro, 0 fuera) a `borde` del filo de una imagen de n×n, con m×m muestras por píxel."""
    c = (np.arange(n * m) + .5) / m - n / 2; q = np.abs(c) - (n / 2 - borde - radio); x, y = np.meshgrid(q, q)
    d = np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - radio
    return (d < 0).astype(float).reshape(n, m, n, m).mean((1, 3))

def png(rgb, a):
    a = np.clip(np.round(a * 255), 0, 255).astype(np.uint8); im = np.zeros(a.shape + (4,), np.uint8); im[..., :3] = rgb; im[..., 3] = a
    b = io.BytesIO(); Image.fromarray(im, 'RGBA').save(b, 'PNG', optimize=True); return b.getvalue(), im

D = {}
# velo: lo oscuro de detrás de los paneles, en nueve trozos. Un píxel son cuatro de pantalla; 60 de falda por fuera de la caja y 48 de esquina
E = 4; n = 2 * 27 + 1
g = suave(redondeado(n * 2, 2 * (60 - 24) / E, 2 * 50 / E), 2 * 17 / E).reshape(n, 2, n, 2).mean((1, 3)); g -= g[0, n // 2]; g = np.clip(g / g[n // 2, n // 2], 0, 1)
D['velo'] = png((7, 3, 18), .72 * g)
# aura: el brillo violeta de la tarjeta «Haz clic…», igual
D['aura'] = png((140, 100, 245), .30 * g)
# trazo: los dos corchetes de un lado, a doble resolución: 18 de ancho y 34 cada punta; en medio, nada
def trazo():
    m = 4; e = 2 * m; w, h = 18 * e, 34 * e; y, x = np.mgrid[0:h, 0:w]; x = (x + .5) / e; y = (y + .5) / e; r = 14
    fuera = np.where((x < r) & (y < r), np.hypot(x - r, y - r) - r, np.maximum(-x, -y)); dentro = (fuera < 0) & (fuera > -1) & ~((x >= r) & (y >= r))
    a = dentro.astype(float).reshape(34 * 2, m, 18 * 2, m).mean((1, 3)); f = (np.arange(34 * 2) + .5) / 2; return a * np.clip(1 - (f - 8) / 26, 0, 1)[:, None]
t = trazo(); D['trazo'] = png((206, 186, 255), .62 * np.vstack([t, np.zeros((2, t.shape[1])), t[::-1]]))
# halo: el brillo de los puntos y las balizas; el punto ocupa 3 de cada 10 partes
n = 28; c = (np.arange(n * 6) + .5) / 6 - n / 2; x, y = np.meshgrid(c, c); R = n / 2; disco = (np.hypot(x, y) < R * .32).astype(float).reshape(n, 6, n, 6).mean((1, 3))
h = suave(disco, R * .30); h -= h[0, n // 2]; h = np.clip(h / h.max(), 0, 1) * .62
for nombre, rgb in dict(lila=(185, 156, 255), cian=(127, 227, 255), ambar=(255, 194, 122), rosa=(255, 106, 213), verde=(155, 231, 196)).items(): D[nombre] = png(rgb, h)
# raya: el relleno de la barra de presión, de 480 de largo; el dibujo se repite cada 40
m = 4; e = 2 * m; y, x = np.mgrid[0:6 * e, 0:480 * e]; ang = np.radians(115); p = ((x + .5) / e * np.sin(ang) - (y + .5) / e * np.cos(ang)) ; paso = 40 * np.sin(ang) / 3
r = ((p % paso) / paso > .667).astype(float).reshape(6 * 2, m, 480 * 2, m).mean((1, 3))
r = np.tile(r[:, :80], (1, 12)); b = io.BytesIO(); im = np.zeros(r.shape + (4,), np.uint8)
for i, (base, luz) in enumerate(((127, 255), (227, 255), (255, 255))): im[..., i] = np.round((base * .55 * (1 - .28 * r) + luz * .28 * r) / (.55 * (1 - .28 * r) + .28 * r))
im[..., 3] = np.round((.55 * (1 - .28 * r) + .28 * r) * 255); Image.fromarray(im, 'RGBA').save(b, 'PNG', optimize=True); D['raya'] = (b.getvalue(), im)

if '--ver' in sys.argv:
    d = sys.argv[sys.argv.index('--ver') + 1]; os.makedirs(d, exist_ok=True)
    for k, (b, im) in D.items(): open(os.path.join(d, k + '.png'), 'wb').write(b)
lineas = 'const DIB = {\n' + ''.join(f"  {k}: '{base64.b64encode(b).decode()}',\n" for k, (b, _) in D.items()) + '};'
f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'hud.js'); s = open(f, encoding='utf-8').read()
nuevo, veces = re.subn(r'const DIB = \{\n(.*?\n)?\};', lambda _: lineas, s, flags=re.S)
if veces: open(f, 'w', encoding='utf-8').write(nuevo)
print('puesto en hud.js' if veces else 'no encuentro DIB en hud.js', {k: len(b) for k, (b, _) in D.items()}, sum(len(b) for b, _ in D.values()))
