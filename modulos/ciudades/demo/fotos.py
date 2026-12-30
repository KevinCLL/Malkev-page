# fotos.py CARPETA : pasa los PNG de fotos.cjs a JPEG en demo/fotos/ (a: 900×1200, b: 1600×900, c: 400×225)
import sys, os
from PIL import Image
de = sys.argv[1]; a = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fotos'); os.makedirs(a, exist_ok=True); n = 0
for f in sorted(os.listdir(de)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(de, f)).convert('RGB'); base = f[:-4]; im.save(f'{a}/{base}.jpg', quality=84, optimize=True, progressive=True, subsampling='4:2:0'); n += os.path.getsize(f'{a}/{base}.jpg')
    if base.endswith('-b'): q = f'{a}/{base[:-1]}c.jpg'; im.resize((400, 225), Image.LANCZOS).save(q, quality=80, optimize=True, progressive=True); n += os.path.getsize(q)
print(len(os.listdir(a)), 'fotos,', round(n / 1e6, 1), 'MB')
