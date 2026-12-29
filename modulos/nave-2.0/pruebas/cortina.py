import json,sys
from PIL import Image
d=sys.argv[1]; L=json.load(open(d+'/lista.json')); l=L['lista']; v=[]
for n,t in l:
    m=Image.open(d+'/'+n).convert('L').resize((64,36)); px=list(m.getdata()); v.append((t,sum(px)/len(px),max(px),n))
marcas=L['marcas'][:]; i=0; ult=None
def clase(m,x): return 'negro' if x<12 else 'oscuro' if m<9 else 'claro'
run=[]
for t,m,x,n in v:
    while marcas and marcas[0][1]<=t: print('---',*marcas.pop(0)); run=[]; ult=None
    c=clase(m,x)
    if c!=ult: print(f'{t:7.2f} {c:7s} media {m:5.1f} max {x:3d} {n}'); ult=c
# tramos en negro y cuánto duran
ini=None
for k,(t,m,x,n) in enumerate(v):
    b=x<12
    if b and ini is None: ini=(t,n)
    if not b and ini: print('negro de',round(ini[0],2),'a',round(t,2),'=',round(t-ini[0],2),'s'); ini=None
