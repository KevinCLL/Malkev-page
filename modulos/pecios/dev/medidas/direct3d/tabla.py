import json,os,sys
ms=json.load(open('/tmp/direct3d/ms.json')); det=json.load(open('/tmp/direct3d/det.json'))
L=sys.argv[1:] or sorted(os.listdir('/tmp/sh'))
print(f"{'sitio':12s} progr  frag(ms)  vert(ms)  suma   mayor  sin medir")
F=[]
for s in L:
    ix=json.load(open(f'/tmp/sh/{s}/indice.json')); hf={p['hf'] for p in ix}; hv={p['hv'] for p in ix}
    a=sum(ms.get(p['hf'],0) for p in ix); b=sum(ms.get(p['hv'],0) for p in ix); sin=sum(p['hf'] not in ms or p['hv'] not in ms for p in ix)
    F.append((a+b,s,len(ix),a,b,max(ms.get(p['hf'],0) for p in ix),sin))
for t,s,n,a,b,m,sin in sorted(F,reverse=True): print(f"{s:12s} {n:4d}  {a:7d}  {b:7d}  {t:6d}  {m:5d}  {sin}")
