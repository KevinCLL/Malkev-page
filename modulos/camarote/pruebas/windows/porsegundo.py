# Procesador por segundo de los hilos que más gastan, a lo largo de la carga:  python3 -I porsegundo.py <hasta s> <carpeta>/<nombre> …
import gzip,json,sys
N=int(sys.argv[1])
for r in sys.argv[2:]:
    S=json.load(open(r+'.sonda.json')); T=None; H={}; P={}; ev={}
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        i=l.find('{"args"')
        if i<0: continue
        if T is None and '"name":"cero"' in l: e=json.loads(l[i:l.rfind('}')+1]); T=e['ts']-S['cero']*1000; continue
        if '"thread_name"' in l or '"process_name"' in l:
            try: e=json.loads(l[i:l.rfind('}')+1])
            except Exception: continue
            (H if e['name']=='thread_name' else P)[(e['pid'],e['tid']) if e['name']=='thread_name' else e['pid']]=e['args']['name']; continue
        if '"tdur"' not in l: continue
        try: e=json.loads(l[i:l.rfind('}')+1])
        except Exception: continue
        ev.setdefault((e['pid'],e['tid']),[]).append((e['ts'],e.get('dur',0),e['tdur']))
    F={}
    for k,v in ev.items():
        v.sort(key=lambda x:(x[0],-x[1])); hasta=-1; q=f"{P.get(k[0],'?')[:12]} · {H.get(k,'?')[:26]}"; f=F.setdefault(q,[0]*N)
        for ts,d,td in v:
            if ts<hasta: continue
            hasta=ts+d; a=(ts-T)/1e6; b=a+d/1e6
            if d<=0: continue
            for s in range(max(0,int(a)),min(N,int(b)+1)): f[s]+=td/1e6*max(0,min(b,s+1)-max(a,s))/(d/1e6)
    fases=S['h']; print('==',r.split('/')[-2][-1],r.split('/')[-1],'módulos',fases.get('modules'),fases.get('loaded'),'lista',fases.get('prepared') or fases.get('preparada') or '')
    print(' '*42+''.join(f'{s:5}' for s in range(N)))
    for q,f in sorted(F.items(),key=lambda x:-sum(x[1]))[:7]: print(f'{q:42}'+''.join(f'{x:5.1f}' if x>=.05 else '    ·' for x in f))
