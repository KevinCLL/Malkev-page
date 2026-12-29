import json,sys
ms=json.load(open('/tmp/direct3d/ms.json')); det=json.load(open('/tmp/direct3d/det.json'))
for s in sys.argv[2:]:
    ix=json.load(open(f'/tmp/sh/{s}/indice.json')); print('==',s)
    for p in sorted(ix,key=lambda p:-(ms.get(p['hf'],0)+ms.get(p['hv'],0)))[:int(sys.argv[1])]:
        d=det.get(p['hf'],{}); print(f"{ms.get(p['hf'],'?')!s:>5s} + {ms.get(p['hv'],'?')!s:>4s} ms {d.get('ins','?')!s:>5s} instr  usos {p['n']:3d}  {p['hf']}  {' ; '.join(p['quien'])[:110]}")
