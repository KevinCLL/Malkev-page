# Quién trabaja en Chrome durante un rato: por hilo, segundos ocupado y sus tareas más largas.   python3 -I hueco.py <carpeta>/<nombre> <desde s> <hasta s>
import gzip,json,sys,collections
r,a,z=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); S=json.load(open(r+'.sonda.json')); T=None; H={}; P={}; ev=collections.defaultdict(list)
for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
    i=l.find('{"args"')
    if i<0: continue
    if '"ph":"M"' in l or T is None and '"name":"cero"' in l:
        e=json.loads(l[i:l.rfind('}')+1])
        if e['ph']=='M':
            if e['name']=='thread_name': H[(e['pid'],e['tid'])]=e['args']['name']
            if e['name']=='process_name': P[e['pid']]=e['args']['name']
        elif 'user_timing' in e['cat']: T=e['ts']-S['cero']*1000
        continue
    if '"ph":"X"' not in l: continue
    try: e=json.loads(l[i:l.rfind('}')+1])
    except Exception: continue
    ev[(e['pid'],e['tid'])].append((e['ts'],e.get('dur',0),e['name'],e.get('args')))
A,Z=T+a*1e6,T+z*1e6; filas=[]
for k,l in ev.items():
    l=sorted((x for x in l if x[0]<Z and x[0]+x[1]>A),key=lambda x:(x[0],-x[1])); fin=0; ocupado=0; propios=collections.Counter(); pila=[]
    for t,d,n,_ in l:
        ini,f=max(t,A),min(t+d,Z)
        if ini>=fin: ocupado+=f-ini; fin=f
        elif f>fin: ocupado+=f-fin; fin=f
        while pila and pila[-1][0]<=t: pila.pop()
        propios[n]+=f-ini
        if pila: propios[pila[-1][1]]-=f-ini
        pila.append((t+d,n))
    if ocupado>=3e4: filas.append((ocupado/1e6,P.get(k[0],'?'),H.get(k,'?'),propios.most_common(5),max(l,key=lambda x:x[1])))
for o,p,h,c,m in sorted(filas,reverse=True)[:22]: print(f"{o:6.2f} s  {p} · {h}: {' · '.join('%s %.0f'%(n[:46],d/1000) for n,d in c)}")
