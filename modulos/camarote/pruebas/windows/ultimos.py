# Qué módulo termina de montarse el último y cuándo acaba cada uno:  python3 -I ultimos.py <visita> <caso> <carpeta> …
import json,glob,sys,statistics as st
v,caso=sys.argv[1:3]
for c in sys.argv[3:]:
    M={}; colas=[]; emb=[]
    for f in sorted(glob.glob(f'{c}/{caso}-*-{v}.json')):
        d=json.load(open(f)); a=[(x['fase'].strip(),(x['desde']+x['ms'])/1000,x['desde']/1000) for x in d['arranque'] if x['fase'].startswith('  ')]
        for n,t,_ in a: M.setdefault(n,[]).append(t)
        u=sorted(a,key=lambda x:-x[1])[:4]; colas.append(' > '.join(f'{n} {t:.1f}' for n,t,_ in u)); f=[x for x in d['arranque'] if x['fase'].strip() in('módulos','preparar','telón','lista')]
    print('==',c.split('/')[-1],caso,'visita',v); [print('   ',x) for x in colas]
    print('    medianas:',' · '.join(f'{n} {st.median(t):.1f}' for n,t in sorted(M.items(),key=lambda x:-st.median(x[1]))[:10]))
