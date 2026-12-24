import sys
from PIL import Image, ImageDraw
# grid.py out cols cellw files...
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]; ch = max(round(i.height * cw / i.width) for i in ims); rows = -(-len(ims) // cols)
g = Image.new('RGB', (cw * cols, ch * rows))
for k, (i, f) in enumerate(zip(ims, fs)):
    r = i.resize((cw, round(i.height * cw / i.width)), Image.LANCZOS); x, y = (k % cols) * cw, (k // cols) * ch; g.paste(r, (x, y)); ImageDraw.Draw(g).text((x + 6, y + 4), f.split('/')[-1][:-4], fill=(255, 255, 0))
g.save(out)
