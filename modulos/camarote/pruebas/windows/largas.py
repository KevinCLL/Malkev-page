# Tareas largas de cualquier hilo de Chrome en un rato, con sus argumentos y lo que llevan dentro:  python3 -I largas.py <carpeta>/<nombre> <desde s> <hasta s> [mínimo ms] [filtro de hilo]
import gzip,json,sys,collections
r,a,z=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); mn=float(sys.argv[4])*1e3 if len(sys.argv)>4 else 300e3; f=sys.argv[5] if len(sys.argv)>5 else ''
S=json.load(open(r+'.sonda.json')); T=None; H={}; P={}; ev=[]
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
    j=l.find('"dur":')
    if j<0: continue
    k=j+6
    while l[k].isdigit(): k+=1
    if int(l[j+6:k])<mn: continue
    try: ev.append(json.loads(l[i:l.rfind('}')+1]))
    except Exception: pass
A,Z=T+a*1e6,T+z*1e6
g=collections.defaultdict(list)
for e in ev:
    if e['ts']<Z and e['ts']+e['dur']>A and f in P.get(e['pid'],'?')+' · '+H.get((e['pid'],e['tid']),'?'): g[(e['pid'],e['tid'])].append(e)
for k,l in g.items():
    print(f"-- {P.get(k[0],'?')} · {H.get(k,'?')} ({k[1]})"); pila=[]
    for e in sorted(l,key=lambda e:(e['ts'],-e['dur'])):
        while pila and pila[-1]<=e['ts']: pila.pop()
        print(f"   {(e['ts']-T)/1e6:7.2f} {e['dur']/1e3:7.0f} ms {'  '*len(pila)}{e['name']}  {json.dumps(e.get('args',{}))[:420]}"); pila.append(e['ts']+e['dur'])
