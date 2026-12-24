import sys
from PIL import Image
sal, izq, der, *fs = sys.argv[1:]
ims=[Image.open(f).convert('RGB') for f in fs]
w,h=ims[0].size
cs=[i.crop((int(w*float(izq)),0,int(w*float(der)),h)) for i in ims]
o=Image.new('RGB',(sum(c.width for c in cs),h)); x=0
for c in cs: o.paste(c,(x,0)); x+=c.width
o.save(sal); print(o.size)
