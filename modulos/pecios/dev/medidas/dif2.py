import sys; from PIL import Image, ImageChops; import numpy as np
a,b=sys.argv[1:3]
for n in sys.argv[3:]:
    x=np.asarray(Image.open(f'/tmp/f/{a}-{n}.png').convert('RGB')).astype(int); y=np.asarray(Image.open(f'/tmp/f/{b}-{n}.png').convert('RGB')).astype(int); d=np.abs(x-y).max(axis=2)
    print(f'{n:12s} media {d.mean():6.3f}  max {d.max():3d}  >4: {(d>4).mean()*100:6.3f} %  >16: {(d>16).mean()*100:6.3f} %')
