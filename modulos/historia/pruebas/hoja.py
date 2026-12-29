# hoja.py salida.jpg columnas ancho fich1 fich2 … → una sola imagen con varias fotos
import sys
from PIL import Image, ImageDraw
sal, col, an = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]; ims = []
for f in fs:
    i = Image.open(f).convert('RGB'); i = i.resize((an, round(i.height * an / i.width)), Image.LANCZOS); d = ImageDraw.Draw(i); t = f.split('/')[-1].rsplit('.', 1)[0]; d.rectangle((0, 0, 7 * len(t) + 6, 14), fill=(0, 0, 0)); d.text((3, 1), t, fill=(255, 255, 255)); ims.append(i)
al = max(i.height for i in ims); fi = (len(ims) + col - 1) // col; h = Image.new('RGB', (col * an, fi * al))
for k, i in enumerate(ims): h.paste(i, (k % col * an, k // col * al))
h.save(sal, quality=88)
