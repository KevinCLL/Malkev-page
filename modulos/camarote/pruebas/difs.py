import glob,sys
from PIL import Image, ImageChops
import warnings; warnings.filterwarnings('ignore')
for a in sorted(glob.glob(sys.argv[1]+'/*-antes.png')):
    p=Image.open(a).convert('RGB'); q=Image.open(a.replace('antes','despues')).convert('RGB'); d=ImageChops.difference(p,q); px=list(d.getdata()); n=sum(1 for v in px if max(v)>2); print(a.split('/')[-1], p.size, 'distintos', n, 'de', len(px), 'mayor', max(max(v) for v in px), d.getbbox())
