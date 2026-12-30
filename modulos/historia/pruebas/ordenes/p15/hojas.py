import os,sys
from PIL import Image,ImageDraw
# hojas.py carpeta columnas filas ancho [desde-epoch]
D=sys.argv[1].rstrip('/')+'/'; C,R,W=int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); desde=float(sys.argv[5]) if len(sys.argv)>5 else 0
fs=sorted([f for f in os.listdir(D) if f.endswith('.png') and os.path.getmtime(D+f)>=desde],key=lambda f:os.path.getmtime(D+f)); n=os.path.basename(D[:-1]); print(n,len(fs))
os.makedirs('/home/user/trabajo/p15/hojas',exist_ok=True)
for k in range(0,len(fs),C*R):
    lote=fs[k:k+C*R]; im0=Image.open(D+lote[0]); H=round(W*im0.height/im0.width); filas=(len(lote)+C-1)//C; hoja=Image.new('RGB',(C*W,filas*(H+16)),(12,10,20)); d=ImageDraw.Draw(hoja)
    for i,f in enumerate(lote):
        im=Image.open(D+f).convert('RGB').resize((W,H),Image.LANCZOS); x,y=(i%C)*W,(i//C)*(H+16); hoja.paste(im,(x,y+16)); d.text((x+4,y+2),f,fill=(230,220,255))
    p=f'/home/user/trabajo/p15/hojas/{n}-{k//(C*R)+1}.jpg'; hoja.save(p,quality=88); print(p,hoja.size)
