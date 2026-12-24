# Parejas nombre-a.png / nombre-b.png de una carpeta: cuánto cambian y una hoja con antes, después y diferencia. python3 diferencia.py <carpeta> <hoja.png>
import sys, glob, numpy as np
from PIL import Image
d, out = sys.argv[1:3]; filas = []
for a in sorted(glob.glob(d + '/*-a.png')):
    A = np.asarray(Image.open(a).convert('RGB')).astype(int); B = np.asarray(Image.open(a[:-6] + '-b.png').convert('RGB')).astype(int); D = abs(A - B)
    print(f"{a.split('/')[-1][:-6]:24s} media {D.mean():.3f}  >8: {(D.max(2) > 8).mean() * 100:.2f} %  >40: {(D.max(2) > 40).mean() * 100:.3f} %  brillo {A.mean():.2f} → {B.mean():.2f}")
    filas.append(np.hstack([A, B, np.clip(D * 4, 0, 255)]).astype('uint8'))
im = Image.fromarray(np.vstack(filas)); im.thumbnail((1800, 12000)); im.save(out)
