import sys
from PIL import Image
sal=sys.argv[1]; cols=int(sys.argv[2]); nombres=sys.argv[3:]; w=1600//cols
ims=[Image.open(f'/tmp/f/{n}.png').convert('RGB') for n in nombres]
h=int(ims[0].height*w/ims[0].width); f=(len(ims)+cols-1)//cols
o=Image.new('RGB',(cols*w,f*h))
for i,im in enumerate(ims): o.paste(im.resize((w,h),Image.LANCZOS),((i%cols)*w,(i//cols)*h))
o.save(sal,quality=90)
