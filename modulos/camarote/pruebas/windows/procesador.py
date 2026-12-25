# Procesador que gasta cada hilo de Chrome durante la carga (suma de tdur de las tareas de fuera):  python3 -I procesador.py <desde> <hasta|fin> <carpeta>/<nombre> …
import gzip,json,sys
A,B=float(sys.argv[1]),sys.argv[2]; F={}; nombres=[]
for r in sys.argv[3:]:
    S=json.load(open(r+'.sonda.json')); T=None; H={}; P={}; ev={}; fin=S['h']['loaded'][0]/1000 if B=='fin' else float(B)
    n=r.split('/')[-2][-1]+'·'+r.split('/')[-1]; nombres.append(n)
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        i=l.find('{"args"')
        if i<0: continue
        if T is None and '"name":"cero"' in l:
            e=json.loads(l[i:l.rfind('}')+1]); T=e['ts']-S['cero']*1000; continue
        if '"thread_name"' in l or '"process_name"' in l:
            try: e=json.loads(l[i:l.rfind('}')+1])
            except Exception: continue
            (H if e['name']=='thread_name' else P)[(e['pid'],e['tid']) if e['name']=='thread_name' else e['pid']]=e['args']['name']; continue
        if '"tdur"' not in l: continue
        try: e=json.loads(l[i:l.rfind('}')+1])
        except Exception: continue
        ev.setdefault((e['pid'],e['tid']),[]).append((e['ts'],e.get('dur',0),e['tdur']))
    for k,v in ev.items():
        v.sort(key=lambda x:(x[0],-x[1])); s=0; hasta=-1
        for ts,d,td in v:
            t=(ts-T)/1e6
            if ts>=hasta:
                hasta=ts+d
                if A<=t<=fin: s+=td
        q=f"{P.get(k[0],'?')} · {H.get(k,'?')}"; F.setdefault(q,{}).setdefault(n,0); F[q][n]+=s/1e6
    F.setdefault('(segundos medidos)',{})[n]=fin-A
print(' '*52+''.join(f'{n:>9}' for n in nombres))
for q,v in sorted(F.items(),key=lambda x:-max(x[1].values()))[:26]: print(f'{q[:51]:52}'+''.join(f'{v.get(n,0):9.2f}' for n in nombres))
