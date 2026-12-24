import sys,glob
from PIL import Image, ImageChops
import numpy as np
for f in sorted(glob.glob('shots/cmp-antes-*.png')):
    g=f.replace('antes','ahora')
    try: a=np.asarray(Image.open(f).convert('RGB')).astype(int); b=np.asarray(Image.open(g).convert('RGB')).astype(int)
    except Exception as e: print(f,e); continue
    d=np.abs(a-b); m=d.max(axis=2); y,x=np.unravel_index(m.argmax(),m.shape)
    print(f[16:-4].ljust(12),'media %.4f'%d.mean(),'max',m.max(),'en',(int(x),int(y)),'>8:',int((m>8).sum()),'>32:',int((m>32).sum()))
