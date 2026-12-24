import sys
from PIL import Image, ImageDraw
S='/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad/shots/'
sal, cols, ancho, *n = sys.argv[1:]; cols=int(cols); ancho=int(ancho)
im=[Image.open(S+x+'.png').convert('RGB') for x in n]; alto=max(round(i.height*ancho/i.width) for i in im); filas=-(-len(im)//cols)
o=Image.new('RGB',(cols*ancho,filas*alto)); d=ImageDraw.Draw(o)
for k,i in enumerate(im):
    x,y=(k%cols)*ancho,(k//cols)*alto; o.paste(i.resize((ancho,round(i.height*ancho/i.width)),Image.LANCZOS),(x,y)); d.text((x+6,y+4),n[k],fill=(255,255,0))
o.save(S+sal+'.png')
