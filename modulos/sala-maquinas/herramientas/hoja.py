# Hoja de contactos: python3 herramientas/hoja.py salida.png columnas ancho img1 img2 …
import sys
from PIL import Image, ImageDraw
sal, cols, an, *f = sys.argv[1:]; cols = int(cols); an = int(an)
ims = []
for p in f:
    im = Image.open(p).convert('RGB'); im = im.resize((an, round(im.height * an / im.width)), Image.LANCZOS)
    d = ImageDraw.Draw(im); n = p.split('/')[-1][:-4]; d.rectangle([0, 0, 8 + 7 * len(n), 16], fill=(0, 0, 0)); d.text((4, 2), n, fill=(255, 255, 255)); ims.append(im)
h = max(i.height for i in ims); filas = -(-len(ims) // cols)
o = Image.new('RGB', (cols * an, filas * h))
for k, im in enumerate(ims): o.paste(im, ((k % cols) * an, (k // cols) * h))
o.save(sal)
