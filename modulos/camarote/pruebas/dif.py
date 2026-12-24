# compara parejas de fotos: python3 -I dif.py <prefA> <prefB> nombres…
import sys
from PIL import Image, ImageStat, ImageChops
S='/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad/shots/'
a,b,*n=sys.argv[1:]
for x in n:
    A=Image.open(f'{S}{a}-{x}.png').convert('RGB'); B=Image.open(f'{S}{b}-{x}.png').convert('RGB'); ma=ImageStat.Stat(A).mean; mb=ImageStat.Stat(B).mean; d=ImageStat.Stat(ImageChops.difference(A,B)).mean
    print(f'{x:24s} media {[round(v,1) for v in ma]} -> {[round(v,1) for v in mb]}  dif {round(sum(d)/3,2)}')
