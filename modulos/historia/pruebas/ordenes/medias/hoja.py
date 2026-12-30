import sys,glob,os
from PIL import Image,ImageDraw
D=os.environ.get('DE','/home/user/trabajo/medias/'); cap=sys.argv[1]; C=int(sys.argv[2]) if len(sys.argv)>2 else 3; fs=sorted(glob.glob(D+cap+'-[0-9]*.jpg')); W=800; H=450
if len(sys.argv)>3: a,b=map(int,sys.argv[3].split('-')); fs=fs[a-1:b]
fil=(len(fs)+C-1)//C; h=Image.new('RGB',(C*W,fil*(H+16)),(10,8,18)); d=ImageDraw.Draw(h)
for i,f in enumerate(fs):
    x,y=(i%C)*W,(i//C)*(H+16); h.paste(Image.open(f).resize((W-4,H),Image.LANCZOS),(x,y+16)); d.text((x+6,y+2),os.path.basename(f)[:-4],fill=(235,225,255))
h.save(D+'hoja-'+cap+(sys.argv[3] if len(sys.argv)>3 else '')+'.jpg',quality=86); print(h.size)
