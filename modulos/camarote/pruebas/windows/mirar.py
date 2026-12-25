# Lee un rato de una traza guardada por traza.mjs:   python3 -I mirar.py <carpeta> <nombre> <desde s> <hasta s> [hilo] [ms mínimos] [nombre que contenga]
import gzip,json,sys,collections
car,nom,a,z=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]); hilo=sys.argv[5] if len(sys.argv)>5 else 'CrRendererMain'; minimo=float(sys.argv[6]) if len(sys.argv)>6 else 1; busca=sys.argv[7] if len(sys.argv)>7 else ''
S=json.load(open(f'{car}/{nom}.sonda.json')); T=None; hilos={}; ev=[]
for l in gzip.open(f'{car}/{nom}.json.gz','rt',encoding='utf8',errors='replace'):
    i=l.find('{"args"'); 
    if i<0: continue
    try: e=json.loads(l[i:l.rfind('}')+1])
    except Exception: continue
    if e.get('ph')=='M':
        if e['name']=='thread_name': hilos[(e['pid'],e['tid'])]=e['args']['name']
        continue
    if e['name']=='cero' and T is None and 'user_timing' in e['cat']: T=e['ts']-S['cero']*1000
    ev.append(e)
ev=[e for e in ev if e.get('ts') and a*1e6<=e['ts']-T<=z*1e6 and hilo in hilos.get((e['pid'],e['tid']),'')]
ev.sort(key=lambda e:(e['tid'],e['ts'],-e.get('dur',0)))
pila=collections.defaultdict(list)
for e in ev:
    d=e.get('dur',0)/1000; k=(e['pid'],e['tid']); p=pila[k]
    while p and p[-1]<=e['ts']: p.pop()
    h=len(p)
    if e['ph']=='X': p.append(e['ts']+e.get('dur',0))
    if (d>=minimo or (busca and e['ph'] in 'IinN')) and (not busca or busca.lower() in (e['name']+json.dumps(e.get('args',{}))).lower()): print('%9.3f %7.1f ms %s%s %s'%((e['ts']-T)/1e6,d,'  '*min(h,14),e['name'],json.dumps(e.get('args',{}),ensure_ascii=False)[:230]))
