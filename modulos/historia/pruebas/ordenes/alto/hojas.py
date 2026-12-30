# hojas.py id [cols=4] [filas=4]: hojas de contactos con las fotos del robot en el orden en que salieron
import sys,re
from PIL import Image, ImageDraw
D='/home/user/trabajo/alto/'; i=sys.argv[1]; C=int(sys.argv[2]) if len(sys.argv)>2 else 4; F=int(sys.argv[3]) if len(sys.argv)>3 else 4
n=[l.split()[1] for l in open(D+i+'.txt',encoding='utf8') if l.startswith('foto ')]; W=2000//C; H=W*9//16
for k in range(0,len(n),C*F):
    q=n[k:k+C*F]; m=Image.new('RGB',(W*C,H*((len(q)+C-1)//C)))
    for j,x in enumerate(q):
        try: im=Image.open(f'{D}{i}-{x}.png').convert('RGB').resize((W-4,H-4),Image.LANCZOS)
        except Exception as e: continue
        d=ImageDraw.Draw(im); d.rectangle((W-10-7*len(x)-6,H-22,W-4,H-4),fill=(0,0,0)); d.text((W-10-7*len(x)-2,H-19),x,fill=(255,255,120)); m.paste(im,((j%C)*W,(j//C)*H))
    m.save(f'{D}hojas/{i}-{k//(C*F)}.png')
print(len(n), (len(n)+C*F-1)//(C*F))
