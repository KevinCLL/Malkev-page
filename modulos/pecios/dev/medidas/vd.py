# vd.py nombre salida.jpg k [salta] : junta antes | después | diferencia ampliada alrededor de la zona que cambia
import sys,json
from PIL import Image, ImageChops
n,sal,k=sys.argv[1],sys.argv[2],int(sys.argv[3]); L=[json.loads(l.split('HUECO ',1)[1]) for l in open(f'/tmp/hu-{n}.txt') if l.startswith('HUECO {')][:k]
o=Image.new('RGB',(320*6,180*((len(L)+1)//2)))
for i,h in enumerate(L):
    a=Image.open(f'/tmp/f/vh-{n}-{i}a.png').convert('RGB'); b=Image.open(f'/tmp/f/vh-{n}-{i}b.png').convert('RGB'); W,H=a.size; cx,cy=h['donde'][0]*W/100,h['donde'][1]*H/100; w,hh=W/3,H/3; x0=min(max(0,cx-w/2),W-w); y0=min(max(0,cy-hh/2),H-hh); box=tuple(int(v) for v in (x0,y0,x0+w,y0+hh))
    d=ImageChops.difference(a,b).point(lambda v:min(255,v*4)); X=(i%2)*960; Y=180*(i//2)
    for j,im in enumerate((a.crop(box),b.crop(box),d)): o.paste(im.resize((320,180)),(X+320*j,Y))
o.save(sal,quality=88)
